import {
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type KeyboardEvent,
} from "react";
import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import type { InfiniteData } from "@tanstack/react-query";
import {
  Alert,
  Dialog as MuiDialog,
  Skeleton,
} from "@mui/material";
import { isAxiosError } from "axios";
import { Link, Navigate, useParams } from "react-router";
import { uploadImage } from "../api/images";
import {
  confirmDialogCompletion,
  getDialog,
  getDialogs,
  getMessages,
  markDialogRead,
  sendMessage,
  type MessagePage,
} from "../api/dialogs";
import { subscribeToEvents } from "../api/realtime";
import type {
  Dialog,
  DialogRole,
  Image,
  Message,
  UserBrief,
} from "../api/types";
import DialogListItem from "../components/DialogListItem";
import { useCurrentUser } from "../hooks/useCurrentUser";
import "./ChatDetailPage.css";

const roleLabels: Record<DialogRole, string> = {
  master: "Вы — мастер",
  customer: "Заказчик",
  buyer: "Покупатель",
  seller: "Продавец",
};

const postTypeLabels = {
  order: "Заказ",
  product: "Товар",
} as const;

type SelectedFile = {
  file: File;
  url: string;
};

function formatTime(value: string) {
  return new Intl.DateTimeFormat("ru-RU", {
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(value));
}

function formatDay(value: string) {
  const date = new Date(value);
  const today = new Date();
  const yesterday = new Date();
  yesterday.setDate(today.getDate() - 1);

  if (date.toDateString() === today.toDateString()) return "Сегодня";
  if (date.toDateString() === yesterday.toDateString()) return "Вчера";
  return new Intl.DateTimeFormat("ru-RU", {
    day: "numeric",
    month: "long",
    year:
      date.getFullYear() === today.getFullYear() ? undefined : "numeric",
  }).format(date);
}

function completionLabel(dialog: Dialog) {
  if (dialog.completion.completed) return "Сделка завершена";
  if (dialog.completion.confirmedByMe) return "Вы подтвердили завершение";
  if (dialog.completion.confirmedByPeer) {
    return "Собеседник подтвердил завершение";
  }
  return "Сделка активна";
}

function ChatAvatar({ peer }: { peer: UserBrief }) {
  const initials =
    peer.name
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase())
      .join("") || "?";

  return (
    <div className="chat-detail-avatar" aria-hidden="true">
      {peer.avatar?.url ? (
        <img src={peer.avatar.url} alt="" />
      ) : (
        <span>{initials}</span>
      )}
    </div>
  );
}

function MessageBubble({
  message,
  own,
  onImage,
}: {
  message: Message;
  own: boolean;
  onImage: (image: Image) => void;
}) {
  return (
    <div className={`chat-message-row${own ? " is-own" : ""}`}>
      <article
        className={`chat-message${message.images.length > 0 ? " has-images" : ""}`}
      >
        {message.content && (
          <p className="chat-message__text">{message.content}</p>
        )}
        {message.images.length > 0 && (
          <div className="chat-message__images">
            {message.images.map((image) => (
              <button
                key={image.id}
                type="button"
                aria-label="Открыть изображение"
                onClick={() => onImage(image)}
              >
                <img src={image.url} alt="" />
              </button>
            ))}
          </div>
        )}
        <div className="chat-message__meta">
          <time dateTime={message.createdAt}>{formatTime(message.createdAt)}</time>
          {own && (
            <span className="chat-message__read" aria-label={message.isRead ? "Прочитано" : "Отправлено"}>
              {message.isRead ? "✓✓" : "✓"}
            </span>
          )}
        </div>
      </article>
    </div>
  );
}

function ChatLoading() {
  return (
    <main className="chat-detail-page">
      <div className="chat-detail-shell">
        <aside className="chat-detail-sidebar">
          <Skeleton variant="rounded" height={64} />
          <Skeleton variant="rounded" height={96} />
          <Skeleton variant="rounded" height={96} />
        </aside>
        <section className="chat-detail-main">
          <Skeleton variant="rounded" height={94} />
          <div className="chat-detail-messages">
            <Skeleton variant="rounded" height={72} />
            <Skeleton variant="rounded" height={72} />
          </div>
          <Skeleton variant="rounded" height={76} />
        </section>
      </div>
    </main>
  );
}

export default function ChatDetailPage() {
  const { id } = useParams();
  const dialogId = Number(id);
  const validDialogId = Number.isInteger(dialogId) && dialogId > 0;
  const currentUser = useCurrentUser();
  const queryClient = useQueryClient();
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const previewUrlsRef = useRef<string[]>([]);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const [content, setContent] = useState("");
  const [selectedFiles, setSelectedFiles] = useState<SelectedFile[]>([]);
  const [previewImage, setPreviewImage] = useState<Image | null>(null);
  const [completionConfirmOpen, setCompletionConfirmOpen] = useState(false);

  useEffect(() => {
    return () => {
      previewUrlsRef.current.forEach((url) => URL.revokeObjectURL(url));
    };
  }, []);

  const dialogQuery = useQuery({
    queryKey: ["dialog", dialogId],
    queryFn: () => getDialog(dialogId),
    enabled: validDialogId,
  });
  const dialogsQuery = useQuery({
    queryKey: ["dialogs"],
    queryFn: () => getDialogs({ limit: 50 }),
  });
  const messagesQuery = useInfiniteQuery({
    queryKey: ["messages", dialogId],
    initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam }) =>
      getMessages(dialogId, { limit: 50, cursor: pageParam }),
    getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,
    enabled: validDialogId && Boolean(dialogQuery.data),
  });
  const messageCount =
    messagesQuery.data?.pages.reduce(
      (count, page) => count + page.items.length,
      0,
    ) ?? 0;

  const sendMutation = useMutation({
    mutationFn: async () => {
      const uploaded = await Promise.all(
        selectedFiles.map(({ file }) => uploadImage(file)),
      );
      return sendMessage(dialogId, {
        content: content.trim() || undefined,
        imageIds: uploaded.length > 0
          ? uploaded.map((image) => image.id)
          : undefined,
      });
    },
    onSuccess: async () => {
      selectedFiles.forEach(({ url }) => URL.revokeObjectURL(url));
      previewUrlsRef.current = [];
      setSelectedFiles([]);
      setContent("");
      if (textareaRef.current) {
        textareaRef.current.style.height = "auto";
      }
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["messages", dialogId] }),
        queryClient.invalidateQueries({ queryKey: ["dialogs"] }),
      ]);
    },
  });

  const completionMutation = useMutation({
    mutationFn: () => confirmDialogCompletion(dialogId),
    onSuccess: async (dialog) => {
      setCompletionConfirmOpen(false);
      queryClient.setQueryData(["dialog", dialogId], dialog);
      await queryClient.invalidateQueries({ queryKey: ["dialogs"] });
    },
  });

  useEffect(() => {
    if (!validDialogId || !messagesQuery.data) return;
    const newest = messagesQuery.data.pages[0]?.items[0];
    if (!dialogQuery.data || dialogQuery.data.unreadCount === 0 || !newest) {
      return;
    }

    void markDialogRead(dialogId, newest.id)
      .then(() => {
        void queryClient.invalidateQueries({ queryKey: ["dialogs"] });
      })
      .catch((error: unknown) => {
        console.warn("Не удалось отметить сообщения прочитанными.", error);
      });
  }, [
    dialogId,
    dialogQuery.data,
    messagesQuery.data,
    queryClient,
    validDialogId,
  ]);

  useEffect(() => {
    if (!validDialogId) return;
    const controller = new AbortController();
    void subscribeToEvents({
      signal: controller.signal,
      onEvent: (event) => {
        if (event.type === "message.created") {
          if (event.data.dialogId !== dialogId) return;
          queryClient.setQueryData<InfiniteData<MessagePage>>(
            ["messages", dialogId],
            (current) => {
              if (!current) return current;
              if (
                current.pages.some((page) =>
                  page.items.some(
                    (item) => item.id === event.data.message.id,
                  ),
                )
              ) {
                return current;
              }
              return {
                ...current,
                pages: current.pages.map((page, index) =>
                  index === 0
                    ? {
                        ...page,
                        items: [event.data.message, ...page.items],
                      }
                    : page,
                ),
              };
            },
          );
        }
        if (event.type === "messages.read") {
          if (event.data.dialogId !== dialogId) return;
          queryClient.setQueryData<InfiniteData<MessagePage>>(
            ["messages", dialogId],
            (current) => {
              if (!current) return current;
              return {
                ...current,
                pages: current.pages.map((page) => ({
                  ...page,
                  items: page.items.map((message) =>
                    message.id <= event.data.upToMessageId
                      ? { ...message, isRead: true }
                      : message,
                  ),
                })),
              };
            },
          );
        }
        if (event.type === "dialog.updated") {
          if (event.data.dialog.id !== dialogId) return;
          queryClient.setQueryData(["dialog", dialogId], event.data.dialog);
          void queryClient.invalidateQueries({ queryKey: ["dialogs"] });
        }
      },
    }).catch((error: unknown) => {
      if (controller.signal.aborted) return;
      console.warn("Realtime-подписка недоступна.", error);
    });

    return () => controller.abort();
  }, [dialogId, queryClient, validDialogId]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ block: "end" });
  }, [messageCount]);

  if (!validDialogId) {
    return (
      <main className="chat-detail-page">
        <section className="chat-detail-not-found">
          <h1>Диалог не найден</h1>
          <Link to="/chats">Вернуться к чатам</Link>
        </section>
      </main>
    );
  }

  if (currentUser.isPending) return <ChatLoading />;
  if (currentUser.isError) {
    return (
      <main className="chat-detail-page">
        <Alert severity="error">Не удалось определить пользователя.</Alert>
      </main>
    );
  }
  if (!currentUser.data) return <Navigate to="/login" replace />;

  if (dialogQuery.isPending) return <ChatLoading />;
  if (dialogQuery.isError) {
    if (
      (isAxiosError(dialogQuery.error) &&
        dialogQuery.error.response?.status === 404) ||
      (dialogQuery.error instanceof Error &&
        dialogQuery.error.message === "Диалог не найден")
    ) {
      return (
        <main className="chat-detail-page">
          <section className="chat-detail-not-found">
            <h1>Диалог не найден</h1>
            <Link to="/chats">Вернуться к чатам</Link>
          </section>
        </main>
      );
    }
    return (
      <main className="chat-detail-page">
        <Alert severity="error">Не удалось загрузить диалог.</Alert>
      </main>
    );
  }

  const dialog = dialogQuery.data;
  const messageItems = messagesQuery.data
    ? messagesQuery.data.pages.flatMap((page) => page.items)
    : [];
  const messages = [...messageItems].reverse();
  const canSend =
    (content.trim().length > 0 || selectedFiles.length > 0) &&
    !sendMutation.isPending;

  const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files ?? []);
    event.target.value = "";
    const nextFiles = files.map((file) => {
      const url = URL.createObjectURL(file);
      previewUrlsRef.current.push(url);
      return { file, url };
    });
    setSelectedFiles((current) => [...current, ...nextFiles]);
  };

  const removeFile = (index: number) => {
    setSelectedFiles((current) => {
      const removed = current[index];
      if (removed) URL.revokeObjectURL(removed.url);
      previewUrlsRef.current = previewUrlsRef.current.filter(
        (url) => url !== removed?.url,
      );
      return current.filter((_, itemIndex) => itemIndex !== index);
    });
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      if (canSend) sendMutation.mutate();
    }
  };

  const handleTextareaChange = (
    event: ChangeEvent<HTMLTextAreaElement>,
  ) => {
    setContent(event.target.value);
    event.target.style.height = "auto";
    event.target.style.height = `${Math.min(event.target.scrollHeight, 120)}px`;
  };

  let previousDay = "";

  return (
    <main className="chat-detail-page">
      <div className="chat-detail-shell">
        <aside className="chat-detail-sidebar">
          <div className="chat-detail-sidebar__heading">
            <h2>Диалоги</h2>
          </div>
          {dialogsQuery.data?.items.map((item) => (
            <DialogListItem
              key={item.id}
              dialog={item}
              compact
              active={item.id === dialog.id}
            />
          ))}
        </aside>

        <section className="chat-detail-main">
          <header className="chat-detail-header">
            <Link className="chat-detail-back" to="/chats">
              ← К диалогам
            </Link>
            <div className="chat-detail-header__peer">
              <Link
                className="chat-detail-header__peer-link"
                to={`/users/${dialog.peer.id}`}
              >
                <ChatAvatar peer={dialog.peer} />
                <div className="chat-detail-header__identity">
                  <strong>{dialog.peer.name}</strong>
                  <span>{roleLabels[dialog.myRole]}</span>
                </div>
              </Link>
            </div>
            <div className="chat-detail-context">
              <Link
                className="chat-detail-post"
                to={`/posts/${dialog.post.id}`}
              >
                <span className="chat-detail-post__type">
                  {postTypeLabels[dialog.post.type]}
                </span>
                <strong>{dialog.post.title}</strong>
              </Link>
              <div className="chat-detail-completion">
                <span>{completionLabel(dialog)}</span>
                {!dialog.completion.completed &&
                  !dialog.completion.confirmedByMe && (
                    <button
                      type="button"
                      disabled={completionMutation.isPending}
                      onClick={() => setCompletionConfirmOpen(true)}
                    >
                      Подтвердить завершение
                    </button>
                  )}
              </div>
            </div>
          </header>

          <div className="chat-detail-messages">
            {messagesQuery.hasNextPage && (
              <button
                className="chat-detail-load-earlier"
                type="button"
                disabled={messagesQuery.isFetchingNextPage}
                onClick={() => void messagesQuery.fetchNextPage()}
              >
                {messagesQuery.isFetchingNextPage
                  ? "Загружаем..."
                  : "Загрузить ранние сообщения"}
              </button>
            )}
            {messagesQuery.isPending ? (
              <>
                <Skeleton variant="rounded" height={72} />
                <Skeleton variant="rounded" height={72} />
              </>
            ) : messagesQuery.isError ? (
              <Alert severity="error">Не удалось загрузить сообщения.</Alert>
            ) : messages.length === 0 ? (
              <div className="chat-detail-empty">
                <p>Напишите первое сообщение, чтобы обсудить детали</p>
              </div>
            ) : (
              messages.map((message) => {
                const day = formatDay(message.createdAt);
                const showDay = day !== previousDay;
                previousDay = day;
                return (
                  <div key={message.id}>
                    {showDay && (
                      <div className="chat-detail-day">{day}</div>
                    )}
                    <MessageBubble
                      message={message}
                      own={message.sender.id === currentUser.data?.id}
                      onImage={setPreviewImage}
                    />
                  </div>
                );
              })
            )}
            <div ref={messagesEndRef} />
          </div>

          {sendMutation.isError && (
            <Alert severity="error" sx={{ mx: 2, mb: 1 }}>
              Не удалось отправить сообщение. Текст и вложения сохранены.
            </Alert>
          )}

          <div className="chat-detail-composer">
            {selectedFiles.length > 0 && (
              <div className="chat-detail-composer__files">
                {selectedFiles.map((item, index) => (
                  <div
                    className="chat-detail-composer__file"
                    key={item.url}
                  >
                    <img src={item.url} alt="" />
                    <button
                      type="button"
                      aria-label="Удалить изображение"
                      onClick={() => removeFile(index)}
                    >
                      ×
                    </button>
                  </div>
                ))}
              </div>
            )}
            <div className="chat-detail-composer__row">
              <button
                className="chat-detail-composer__attach"
                type="button"
                aria-label="Прикрепить фото"
                onClick={() => fileInputRef.current?.click()}
              >
                <svg
                  aria-hidden="true"
                  viewBox="0 0 24 24"
                  width="20"
                  height="20"
                  fill="none"
                >
                  <path
                    d="m20.5 11.5-8.8 8.8a5 5 0 0 1-7.1-7.1l9.2-9.2a3.5 3.5 0 0 1 5 5l-9.2 9.2a2 2 0 0 1-2.8-2.8l8.8-8.8"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                  />
                </svg>
              </button>
              <input
                ref={fileInputRef}
                hidden
                accept="image/*"
                multiple
                type="file"
                onChange={handleFileChange}
              />
              <textarea
                ref={textareaRef}
                rows={1}
                value={content}
                placeholder="Напишите сообщение..."
                onChange={handleTextareaChange}
                onKeyDown={handleKeyDown}
              />
              <button
                className="chat-detail-composer__send"
                type="button"
                aria-label="Отправить сообщение"
                disabled={!canSend}
                onClick={() => sendMutation.mutate()}
              >
                <svg
                  aria-hidden="true"
                  viewBox="0 0 24 24"
                  width="20"
                  height="20"
                  fill="none"
                >
                  <path
                    d="m3 20 18-8L3 4l3 8-3 8Zm3-8h15"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </button>
            </div>
          </div>
        </section>
      </div>

      <MuiDialog
        open={completionConfirmOpen}
        onClose={() => setCompletionConfirmOpen(false)}
        maxWidth="xs"
        fullWidth
      >
        <div className="chat-completion-dialog">
          <h2>Подтвердить завершение сделки?</h2>
          <p>
            После подтверждения статус сделки будет обновлён.
          </p>
          <div className="chat-completion-dialog__actions">
            <button
              className="chat-completion-dialog__cancel"
              type="button"
              onClick={() => setCompletionConfirmOpen(false)}
            >
              Отмена
            </button>
            <button
              className="chat-completion-dialog__confirm"
              type="button"
              disabled={completionMutation.isPending}
              onClick={() => completionMutation.mutate()}
            >
              {completionMutation.isPending
                ? "Завершаем..."
                : "Завершить"}
            </button>
          </div>
        </div>
      </MuiDialog>

      <MuiDialog
        open={Boolean(previewImage)}
        onClose={() => setPreviewImage(null)}
        maxWidth="lg"
      >
        {previewImage && (
          <img
            src={previewImage.url}
            alt=""
            style={{ maxWidth: "100%", display: "block" }}
          />
        )}
      </MuiDialog>
    </main>
  );
}
