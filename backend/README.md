# Локальный запуск HandyCraft

Нужен запущенный Docker с Linux-контейнерами. Из корня репозитория скопируйте
`.env.dev.example` в `.env.dev`, при необходимости измените `BACKEND_PORT`, затем
запустите локальный профиль:

```powershell
docker compose --profile dev --env-file .env.dev up --build
```

Команда запускает PostgreSQL 17, применяет SQL-миграции, запускает Go backend
и frontend. При первом запуске Docker скачает образы и зависимости.

Порядок: `db healthy → migrate up (exit 0) → backend → frontend`.
Backend проверяет соединение с PostgreSQL перед запуском HTTP-сервера.
Если миграция завершилась с ошибкой, новый контейнер backend не запускается.
При повторном запуске применённые миграции пропускаются по таблице
`schema_migrations`; сообщение `no change` нормально.

- Frontend: http://localhost:5173
- API: http://localhost:8080/api/v1/posts (или порт из `BACKEND_PORT`)
- PostgreSQL для IDE: `localhost:5432`, база `handycraft`, пользователь
  `handycraft`, пароль `handycraft_dev`.

Эти учётные данные предназначены только для локальной разработки.
Порты опубликованы только на `127.0.0.1`. Внутри Compose backend подключается
к `db:5432`, а frontend пересылает `/api` на `backend:8080`.
Подключение БД не заменяет существующие заглушки API рабочими обработчиками.
Локальный frontend запускается с `VITE_USE_FRONTEND_MOCKS=true`: лента, страницы
публикаций и комментарии берутся из моков в `frontend/src/mocks`, поэтому их вид
не зависит от ответов Go backend. Остальные API-запросы, включая запись, по-прежнему
идут в backend. Сам endpoint `GET /api/v1/posts` при прямом обращении возвращает
демо-публикации, заданные отдельно в коде backend.

Если порт занят, задайте другое значение в `.env.dev`:

```text
BACKEND_PORT=8081
```

## Запуск на сервере

Серверный профиль запускает PostgreSQL 17, миграции, backend и frontend в Docker
на одном сервере. Скопируйте `.env.server.example` в `.env.server` и задайте
сильный случайный пароль из букв и цифр. Файл `.env.server` не добавляйте в Git.
База доступна только внутри сети Compose и сохраняет данные в томе
`postgres_server_data`.

Из корня репозитория запустите:

```sh
docker compose --profile server --env-file .env.server up --build -d
```

Frontend будет доступен по `http://<публичный-IP-сервера>/`. Разрешите входящий
TCP-порт `80` в firewall. PostgreSQL и backend не публикуют порты наружу:
frontend обращается к backend, а backend и миграции — к PostgreSQL по внутренней
сети Compose. Проверить состояние и журналы можно командами:

```sh
docker compose --profile server --env-file .env.server ps
docker compose --profile server --env-file .env.server logs -f backend-server
docker compose --profile server --env-file .env.server logs migrate-server db-server
```

Остановить контейнеры, сохранив данные базы:

```sh
docker compose --profile server --env-file .env.server down
```

Не добавляйте `--volumes` к этой команде, если хотите сохранить данные
PostgreSQL.

## Остановка и сохранение данных

Для фонового локального запуска используйте
`docker compose --profile dev --env-file .env.dev up --build -d`.
Остановить и удалить контейнеры, сохранив базу:

```powershell
docker compose --profile dev --env-file .env.dev down
```

Данные находятся в именованном Docker-томе `postgres_data` этого Compose-проекта
и сохраняются после `down` и повторного `up`. Только если нужно намеренно
стереть всю локальную базу, используйте
`docker compose --profile dev --env-file .env.dev down --volumes`.

## Диагностика и проверка

```powershell
docker compose --profile dev --env-file .env.dev ps -a
docker compose --profile dev --env-file .env.dev logs migrate backend
docker compose --profile dev --env-file .env.dev run --rm migrate version
```

Контейнер `migrate` со статусом `Exited (0)` — ожидаемый результат:
он выполняет миграции и заканчивает работу. Для новой базы ожидается версия 1
без признака `dirty`. Применённую миграцию не редактируйте: добавляйте следующий
номер. Не исправляйте ошибки миграции слепым `force` или удалением тома с данными.

Автоматическая проверка всего запуска, из корня репозитория:

```powershell
./backend/scripts/test-local-startup.ps1
```

Она использует отдельный Compose-проект и свободные порты, проверяет API напрямую
и через frontend, версию миграции и сохранение записи после `down → up`.
В конце удаляет только свой тестовый проект и его том.
Проверка самих миграций `up/down/up`: `./backend/scripts/test-migrations.ps1`.

## Запуск Go без контейнера

Сначала из корня проекта подготовьте базу и миграции:

```powershell
docker compose --profile dev --env-file .env.dev up -d db
docker compose --profile dev --env-file .env.dev run --rm migrate up
```

Затем из каталога `backend` (контейнер backend на порту 8080 должен быть остановлен):

```powershell
$env:DATABASE_URL = 'postgres://handycraft:handycraft_dev@localhost:5432/handycraft?sslmode=disable'
go run ./cmd/app
```

Если меняли POSTGRES_PORT, укажите его в DATABASE_URL. Приложение не читает `.env`
автоматически. При отсутствии DATABASE_URL или недоступности базы оно завершится
с ошибкой; на подключение отводится 5 секунд. Строка подключения не выводится
в журнал. Подробности схемы и отката: [миграции](migrations/README.md).
