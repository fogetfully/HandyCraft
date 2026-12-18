$ErrorActionPreference = 'Stop'
$backend = Split-Path -Parent $PSScriptRoot
$previousURL = $env:PUBLICATIONS_TEST_DATABASE_URL
$password = [guid]::NewGuid().ToString('N')
$container = $null

Push-Location $backend
try {
    # Docker выбирает свободный порт. Доступ к тестовой БД есть только с этого компьютера.
    # --rm удалит контейнер вместе с его временными данными после остановки.
    $container = docker run --rm -d -p 127.0.0.1::5432 `
        -e "POSTGRES_PASSWORD=$password" -e POSTGRES_DB=publications_test postgres:17-alpine
    if ($LASTEXITCODE -ne 0) { throw 'PostgreSQL container failed to start' }

    $deadline = (Get-Date).AddSeconds(60)
    do {
        Start-Sleep -Seconds 1
        docker exec $container pg_isready -h 127.0.0.1 -U postgres -d publications_test | Out-Null
        if ($LASTEXITCODE -eq 0) { break }
        if ((Get-Date) -ge $deadline) { throw 'PostgreSQL startup timeout' }
    } while ($true)

    # Берём только миграции up в порядке их номеров. Рабочую базу проекта не трогаем.
    foreach ($migration in (Get-ChildItem ./migrations/*.up.sql | Sort-Object Name)) {
        docker cp $migration.FullName "${container}:/tmp/migration.sql"
        if ($LASTEXITCODE -ne 0) { throw "Cannot copy $migration" }
        docker exec $container psql -X -v ON_ERROR_STOP=1 -U postgres -d publications_test -f /tmp/migration.sql
        if ($LASTEXITCODE -ne 0) { throw "Migration failed: $migration" }
    }

    $address = docker port $container 5432/tcp
    if ($LASTEXITCODE -ne 0 -or $address -notmatch '^127\.0\.0\.1:\d+$') { throw 'Unexpected database address' }
    $env:PUBLICATIONS_TEST_DATABASE_URL = "postgres://postgres:$password@$address/publications_test?sslmode=disable"
    go test -count=1 -v ./internal/handler ./internal/usecase
    if ($LASTEXITCODE -ne 0) { throw 'Publications tests failed' }
}
finally {
    $env:PUBLICATIONS_TEST_DATABASE_URL = $previousURL
    if ($container -match '^[a-f0-9]{64}$') {
        docker stop $container | Out-Null
        if ($LASTEXITCODE -ne 0) { Write-Warning "Could not stop test container $container" }
    }
    Pop-Location
}
