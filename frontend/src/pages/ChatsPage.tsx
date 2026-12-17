import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Alert, Skeleton } from "@mui/material";
import { Link, Navigate, useSearchParams } from "react-router";
import DialogListItem from "../components/DialogListItem";
import { getDialogs } from "../api/dialogs";
import { useCurrentUser } from "../hooks/useCurrentUser";
import "./ChatsPage.css";

export default function ChatsPage() {
  const currentUser = useCurrentUser();
  const [searchParams] = useSearchParams();
  const [filter, setFilter] = useState<"all" | "unread">("all");
  const [search, setSearch] = useState("");
  const dialogsQuery = useQuery({
    queryKey: ["dialogs"],
    queryFn: () => getDialogs({ limit: 50 }),
  });

  const filteredDialogs = useMemo(() => {
    const query = search.trim().toLowerCase();
    return (dialogsQuery.data?.items ?? []).filter((dialog) => {
      if (filter === "unread" && dialog.unreadCount === 0) return false;
      if (!query) return true;
      return (
        dialog.peer.name.toLowerCase().includes(query) ||
        dialog.post.title.toLowerCase().includes(query) ||
        dialog.lastMessage?.content?.toLowerCase().includes(query)
      );
    });
  }, [dialogsQuery.data?.items, filter, search]);

  if (currentUser.isPending) {
    return (
      <main className="chats-page">
        <div className="chats-page__loading">
          {Array.from({ length: 5 }, (_, index) => (
            <Skeleton
              key={index}
              variant="rounded"
              height={112}
              animation={false}
            />
          ))}
        </div>
      </main>
    );
  }

  if (!currentUser.data) {
    return <Navigate to="/login" replace />;
  }

  const hasQueryContext =
    searchParams.has("postId") || searchParams.has("authorId");

  return (
    <main className="chats-page">
      <div className="chats-page__heading">
        <div>
          <h1>Чаты</h1>
          <p>
            Ваши переписки по заказам, товарам и идеям
          </p>
        </div>
      </div>

      {hasQueryContext && (
        <Alert severity="info" sx={{ mb: 2 }}>
          Диалог можно открыть с карточки публикации через «Откликнуться».
        </Alert>
      )}

      <div className="chats-page__toolbar">
        <div className="chats-page__chips" role="group" aria-label="Фильтр чатов">
          <button
            className={`chats-page__chip${filter === "all" ? " is-active" : ""}`}
            type="button"
            aria-pressed={filter === "all"}
            onClick={() => setFilter("all")}
          >
            Все
          </button>
          <button
            className={`chats-page__chip${filter === "unread" ? " is-active" : ""}`}
            type="button"
            aria-pressed={filter === "unread"}
            onClick={() => setFilter("unread")}
          >
            Непрочитанные
          </button>
        </div>
        <input
          className="chats-page__search"
          type="search"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Поиск по собеседнику или публикации"
          aria-label="Поиск по чатам"
        />
      </div>

      {dialogsQuery.isPending ? (
        <div className="chats-page__loading">
          {Array.from({ length: 5 }, (_, index) => (
            <Skeleton
              key={index}
              variant="rounded"
              height={112}
              animation={false}
            />
          ))}
        </div>
      ) : dialogsQuery.isError ? (
        <Alert
          severity="error"
          action={
            <button
              className="chats-page__reset"
              type="button"
              onClick={() => void dialogsQuery.refetch()}
            >
              Повторить
            </button>
          }
        >
          Не удалось загрузить диалоги.
        </Alert>
      ) : dialogsQuery.data.items.length === 0 ? (
        <div className="chats-page__empty">
          <h2>Пока нет диалогов</h2>
          <p>
            Откликнитесь на заказ или напишите мастеру со страницы публикации.
          </p>
          <Link className="chats-page__empty-link" to="/posts">
            Перейти к ленте
          </Link>
        </div>
      ) : filteredDialogs.length === 0 ? (
        <div className="chats-page__empty">
          <h2>Ничего не найдено</h2>
          <p>Попробуйте изменить поисковый запрос или фильтр.</p>
          <button
            className="chats-page__reset"
            type="button"
            onClick={() => {
              setFilter("all");
              setSearch("");
            }}
          >
            Сбросить фильтры
          </button>
        </div>
      ) : (
        <div className="chats-page__list">
          {filteredDialogs.map((dialog) => (
            <DialogListItem key={dialog.id} dialog={dialog} />
          ))}
        </div>
      )}
    </main>
  );
}