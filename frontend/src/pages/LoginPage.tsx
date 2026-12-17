import { useState, type FormEvent } from "react";
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  IconButton,
  InputAdornment,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Link, useNavigate } from "react-router";
import { login } from "../api/auth";
import { getAuthErrorMessage } from "./authFormUtils";

const fieldSx = {
  "& .MuiOutlinedInput-root": {
    borderRadius: "14px",
    bgcolor: "var(--bg)",
    "& fieldset": { borderColor: "var(--header-nav-border)" },
    "&:hover fieldset": { borderColor: "var(--header-nav-border)" },
    "&.Mui-focused fieldset": {
      borderColor: "var(--header-logo-bg)",
      borderWidth: "1px",
    },
  },
  "& .MuiInputLabel-root": { color: "var(--text)" },
  "& .MuiInputLabel-root.Mui-focused": { color: "var(--header-logo-bg)" },
};

const alertSx = {
  bgcolor: "var(--bg)",
  border: "1px solid var(--header-nav-border)",
  borderRadius: "14px",
  boxShadow: "none",
  color: "var(--text)",
};

export default function LoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const mutation = useMutation({
    mutationFn: login,
    onSuccess: (auth) => {
      queryClient.setQueryData(["current-user"], auth.user);
      void queryClient.invalidateQueries({ queryKey: ["current-user"] });
      navigate("/posts", { replace: true });
    },
  });

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const normalizedEmail = email.trim();

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
      setValidationError("Введите корректный email.");
      return;
    }
    if (!password) {
      setValidationError("Введите пароль.");
      return;
    }

    setValidationError(null);
    mutation.mutate({ email: normalizedEmail, password });
  };

  const errorMessage =
    validationError ??
    (mutation.error
      ? getAuthErrorMessage(
          mutation.error,
          "Не удалось войти. Проверьте данные и попробуйте ещё раз.",
        )
      : null);

  return (
    <Box
      component="main"
      className="page-container"
      sx={{
        alignItems: "center",
        bgcolor: "var(--bg)",
        display: "flex",
        justifyContent: "center",
        minHeight: "calc(100svh - 68px)",
        py: 4,
      }}
    >
      <Card
        elevation={0}
        sx={{
          bgcolor: "var(--header-nav-bg)",
          border: "1px solid var(--header-nav-border)",
          borderRadius: "24px",
          boxShadow: "none",
          maxWidth: 440,
          p: { xs: 3, sm: 4 },
          width: "100%",
        }}
      >
        <CardContent sx={{ p: 0, "&:last-child": { pb: 0 } }}>
          <Stack spacing={2.5}>
            <Box>
              <Typography
                component="h1"
                sx={{
                  color: "var(--text-h)",
                  fontFamily: "var(--heading)",
                  fontSize: { xs: 27, sm: 30 },
                  fontWeight: 700,
                  lineHeight: 1.2,
                  mb: 1,
                }}
              >
                Вход в{" "}
                <Box
                  component="span"
                  sx={{
                    color: "var(--header-logo-bg)",
                    fontFamily: "var(--header-logo-font)",
                  }}
                >
                  HandyCraft
                </Box>
              </Typography>
              <Typography sx={{ color: "var(--text)", lineHeight: 1.5 }}>
                Войдите, чтобы публиковать работы, сохранять идеи и общаться с
                мастерами
              </Typography>
            </Box>

            {errorMessage && (
              <Alert severity="error" icon={false} sx={alertSx}>
                {errorMessage}
              </Alert>
            )}

            <Box component="form" noValidate onSubmit={handleSubmit}>
              <Stack spacing={2}>
                <TextField
                  autoComplete="email"
                  fullWidth
                  label="Email"
                  onChange={(event) => {
                    setEmail(event.target.value);
                    setValidationError(null);
                    mutation.reset();
                  }}
                  required
                  sx={fieldSx}
                  type="email"
                  value={email}
                />
                <TextField
                  autoComplete="current-password"
                  fullWidth
                  label="Пароль"
                  onChange={(event) => {
                    setPassword(event.target.value);
                    setValidationError(null);
                    mutation.reset();
                  }}
                  required
                  sx={fieldSx}
                  type={showPassword ? "text" : "password"}
                  value={password}
                  slotProps={{
                    input: {
                      endAdornment: (
                        <InputAdornment position="end">
                          <IconButton
                            aria-label={
                              showPassword ? "Скрыть пароль" : "Показать пароль"
                            }
                            edge="end"
                            onClick={() => setShowPassword((visible) => !visible)}
                            onMouseDown={(event) => event.preventDefault()}
                            sx={{
                              color: "var(--text)",
                              "&:hover": { bgcolor: "var(--header-nav-border)" },
                              "&:focus-visible": {
                                outline: "2px solid var(--header-logo-bg)",
                              },
                            }}
                          >
                            <svg
                              aria-hidden="true"
                              fill="none"
                              height="20"
                              viewBox="0 0 24 24"
                              width="20"
                            >
                              <path
                                d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z"
                                stroke="currentColor"
                                strokeWidth="1.8"
                              />
                              <circle
                                cx="12"
                                cy="12"
                                r="3"
                                stroke="currentColor"
                                strokeWidth="1.8"
                              />
                              {showPassword && (
                                <path
                                  d="m4 4 16 16"
                                  stroke="currentColor"
                                  strokeWidth="1.8"
                                />
                              )}
                            </svg>
                          </IconButton>
                        </InputAdornment>
                      ),
                    },
                  }}
                />
                <Button
                  disableElevation
                  disabled={mutation.isPending}
                  fullWidth
                  type="submit"
                  variant="contained"
                  sx={{
                    bgcolor: "var(--header-logo-bg)",
                    borderRadius: "9999px",
                    boxShadow: "none",
                    color: "var(--header-text)",
                    fontFamily: "var(--sans)",
                    fontSize: 16,
                    fontWeight: 700,
                    height: 48,
                    textTransform: "none",
                    transition: "background-color 0.15s ease",
                    "&:hover": {
                      bgcolor: "var(--accent)",
                      boxShadow: "none",
                    },
                    "&:focus, &:focus-visible": { boxShadow: "none" },
                  }}
                >
                  {mutation.isPending ? "Входим..." : "Войти"}
                </Button>
              </Stack>
            </Box>

            <Typography sx={{ color: "var(--text)", textAlign: "center" }}>
              Ещё нет аккаунта?{" "}
              <Link
                to="/register"
                style={{
                  color: "var(--header-logo-bg)",
                  fontWeight: 700,
                  textDecoration: "none",
                }}
              >
                Стать мастером
              </Link>
            </Typography>
          </Stack>
        </CardContent>
      </Card>
    </Box>
  );
}