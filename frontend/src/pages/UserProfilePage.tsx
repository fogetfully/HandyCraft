import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Alert,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControlLabel,
  Radio,
  RadioGroup,
  TextField,
} from "@mui/material";
import { isAxiosError } from "axios";
import {
  Link,
  Navigate,
  useNavigate,
  useParams,
} from "react-router";
import ProfileHeader from "../components/ProfileHeader";
import ProfileLoading from "../components/ProfileLoading";
import ProfilePosts from "../components/ProfilePosts";
import { useFrontendMocks } from "../api/apiClient";
import { startDialog } from "../api/dialogs";
import { getUserPosts } from "../api/posts";
import { getUser } from "../api/users";
import { posts as demoPosts } from "../mocks/posts.js";
import { useCurrentUser } from "../hooks/useCurrentUser";
import "./ProfilePage.css";

type UserProfileActionsProps = {
  isAuthenticated: boolean;
  isWriting: boolean;
  writeDisabled: boolean;
  onWrite: () => void;
  onReport: () => void;
};

function UserProfileActions({
  isAuthenticated,
  isWriting,
  writeDisabled,
  onWrite,
  onReport,
}: UserProfileActionsProps) {
  const navigate = useNavigate();
  const [reportOpen, setReportOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [comment, setComment] = useState("");
  const [validationError, setValidationError] = useState<string | null>(null);

  const handleWrite = () => {
    if (!isAuthenticated) {
      navigate("/login", { replace: true });
      return;
    }

    // TODO: dialogs.ts умеет создавать диалог только через postId,
    // а страницы чатов пока заглушки. Поэтому здесь пока показывается подсказка.
    onWrite();
  };

  const handleReport = () => {
    if (!isAuthenticated) {
      navigate("/login", { replace: true });
      return;
    }
    setReportOpen(true);
  };

  const submitReport = () => {
    if (!reason) {
      setValidationError("Выберите причину жалобы.");
      return;
    }

    setValidationError(null);
    setReportOpen(false);
    setReason("");
    setComment("");
    // TODO: API жалоб в src/api отсутствует. Запрос не отправляется.
    onReport();
  };

  return (
    <>
      <button
        className="profile-header__write"
        type="button"
        disabled={writeDisabled}
        onClick={handleWrite}
      >
        <svg
          aria-hidden="true"
          viewBox="0 0 24 24"
          width="16"
          height="16"
          fill="none"
        >
          <path
            d="M21 11.5a8.5 8.5 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.5 8.5 0 0 1-3.8-.9L3 21l1.9-5.7a8.5 8.5 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.5 8.5 0 0 1 3.8-.9h.5a8.5 8.5 0 0 1 8 8v.5Z"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
        {isWriting ? "Открываем чат..." : "Написать"}
      </button>
      <button
        className="profile-header__report"
        type="button"
        onClick={handleReport}
      >
        <svg
          aria-hidden="true"
          viewBox="0 0 24 24"
          width="18"
          height="18"
          fill="none"
        >
          <path
            d="M5 21V4m0 0h10l-1.5 3L15 10H5"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
        Пожаловаться
      </button>

      <Dialog
        open={reportOpen}
        onClose={() => setReportOpen(false)}
        fullWidth
        maxWidth="xs"
      >
        <DialogTitle>Пожаловаться на пользователя</DialogTitle>
        <DialogContent>
          <RadioGroup
            value={reason}
            onChange={(event) => {
              setReason(event.target.value);
              setValidationError(null);
            }}
          >
            <FormControlLabel
              value="spam"
              control={<Radio />}
              label="Спам или реклама"
            />
            <FormControlLabel
              value="fraud"
              control={<Radio />}
              label="Подозрение на мошенничество"
            />
            <FormControlLabel
              value="offensive"
              control={<Radio />}
              label="Оскорбительное поведение"
            />
            <FormControlLabel
              value="other"
              control={<Radio />}
              label="Другое"
            />
          </RadioGroup>
          {validationError && (
            <Alert severity="error" sx={{ mt: 2 }}>
              {validationError}
            </Alert>
          )}
          <TextField
            fullWidth
            multiline
            minRows={3}
            label="Комментарий (необязательно)"
            value={comment}
            onChange={(event) => setComment(event.target.value)}
            sx={{ mt: 2 }}
          />
        </DialogContent>
        <DialogActions className="profile-report-actions">
          <button
            className="profile-report-button profile-report-button--secondary"
            type="button"
            onClick={() => setReportOpen(false)}
          >
            Отмена
          </button>
          <button
            className="profile-report-button profile-report-button--primary"
            type="button"
            onClick={submitReport}
          >
            Отправить
          </button>
        </DialogActions>
      </Dialog>
    </>
  );
}

function UserNotFound() {
  return (
    <main className="profile-page">
      <section className="profile-not-found">
        <h1>Пользователь не найден</h1>
        <p>Возможно, ссылка устарела или профиль был удалён.</p>
        <Button component={Link} to="/posts" variant="contained">
          Вернуться в ленту
        </Button>
      </section>
    </main>
  );
}

export default function UserProfilePage() {
  const [notice, setNotice] = useState<string | null>(null);
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const { id } = useParams();
  const userId = Number(id);
  const validUserId = Number.isInteger(userId) && userId > 0;
  const currentUser = useCurrentUser();
  const profile = useQuery({
    queryKey: ["user-profile", userId],
    queryFn: () => getUser(userId),
    enabled: validUserId,
  });
  const activePostQuery = useQuery({
    queryKey: ["profile-dialog-post", userId],
    queryFn: async () => {
      if (useFrontendMocks) {
        return (
          demoPosts.find(
            (post) =>
              post.author.id === userId &&
              post.status === "active" &&
              (post.type === "order" || post.type === "product"),
          ) ?? null
        );
      }

      const page = await getUserPosts(userId, {
        limit: 50,
        status: "active",
      });
      return (
        page.items.find(
          (post) => post.type === "order" || post.type === "product",
        ) ?? null
      );
    },
    enabled: validUserId,
  });
  const dialogMutation = useMutation({
    mutationFn: (postId: number) => startDialog(postId, {}),
    onSuccess: async (dialog) => {
      await queryClient.invalidateQueries({ queryKey: ["dialogs"] });
      navigate(`/chats/${dialog.id}`);
    },
  });

  const handleWrite = () => {
    setNotice(null);

    if (activePostQuery.isPending) {
      return;
    }

    if (activePostQuery.isError) {
      setNotice("Не удалось найти публикацию для открытия диалога.");
      return;
    }

    const post = activePostQuery.data;
    if (!post) {
      setNotice(
        "У пользователя нет активных публикаций для открытия диалога.",
      );
      return;
    }

    dialogMutation.mutate(post.id);
  };

  if (!validUserId) {
    return <UserNotFound />;
  }

  if (currentUser.isPending) {
    return <ProfileLoading />;
  }

  if (currentUser.isError) {
    return (
      <main className="profile-page">
        <Alert
          severity="error"
          action={
            <Button
              color="inherit"
              onClick={() => void currentUser.refetch()}
            >
              Повторить
            </Button>
          }
        >
          Не удалось определить текущего пользователя.
        </Alert>
      </main>
    );
  }

  if (currentUser.data?.id === userId) {
    return <Navigate to="/profile" replace />;
  }

  if (profile.isPending) {
    return <ProfileLoading />;
  }

  if (profile.isError) {
    if (
      isAxiosError(profile.error) &&
      profile.error.response?.status === 404 ||
      (profile.error instanceof Error &&
        profile.error.message === "Пользователь не найден")
    ) {
      return <UserNotFound />;
    }

    return (
      <main className="profile-page">
        <Alert
          severity="error"
          action={
            <Button
              color="inherit"
              onClick={() => void profile.refetch()}
            >
              Повторить
            </Button>
          }
        >
          Не удалось загрузить профиль пользователя.
        </Alert>
      </main>
    );
  }

  if (!profile.data) {
    return <UserNotFound />;
  }

  return (
    <main className="profile-page">
      <ProfileHeader
        user={profile.data}
        emptyAbout="Пользователь ещё не добавил описание."
        actions={
          <UserProfileActions
            isAuthenticated={Boolean(currentUser.data)}
            isWriting={dialogMutation.isPending}
            writeDisabled={
              activePostQuery.isPending || dialogMutation.isPending
            }
            onWrite={handleWrite}
            onReport={() =>
              setNotice(
                "Обращение зафиксировано локально — отправка на сервер будет подключена позже.",
              )
            }
          />
        }
      />
      {notice && (
        <Alert
          severity="info"
          sx={{
            bgcolor: "var(--surface-card)",
            border: "1px solid var(--header-nav-border)",
            borderRadius: "14px",
            boxShadow: "none",
            color: "var(--text)",
            mt: 2,
          }}
        >
          {notice}
        </Alert>
      )}
      {activePostQuery.isError && (
        <Alert
          severity="error"
          action={
            <button
              className="profile-page__retry"
              type="button"
              onClick={() => void activePostQuery.refetch()}
            >
              Повторить
            </button>
          }
          sx={{ mt: 2 }}
        >
          Не удалось загрузить публикации пользователя.
        </Alert>
      )}
      {dialogMutation.isError && (
        <Alert
          severity="error"
          action={
            <button
              className="profile-page__retry"
              type="button"
              onClick={() => {
                const post = activePostQuery.data;
                if (post) {
                  dialogMutation.mutate(post.id);
                }
              }}
            >
              Повторить
            </button>
          }
          sx={{ mt: 2 }}
        >
          Не удалось открыть чат. Попробуйте ещё раз.
        </Alert>
      )}
      <ProfilePosts userId={userId} isOwn={false} status="active" />
    </main>
  );
}
