import { isAxiosError } from "axios";
import type { Problem } from "../api/types";

export function getAuthErrorMessage(
  error: unknown,
  fallback: string,
): string {
  if (!isAxiosError<Problem>(error)) return fallback;

  const problem = error.response?.data;
  if (problem?.code === "email_not_verified") {
    return "Подтвердите адрес электронной почты по ссылке из письма.";
  }
  if (problem?.code === "already_exists") {
    return "Аккаунт с таким email уже существует.";
  }

  const validationMessages = Array.isArray(problem?.errors)
    ? problem.errors.map(({ message }) => message)
    : [];
  if (validationMessages.length > 0) return validationMessages.join(" ");
  return problem?.detail || fallback;
}
