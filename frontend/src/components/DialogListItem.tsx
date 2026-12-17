import { Link } from "react-router";
import type { Dialog, DialogRole } from "../api/types";
import "./DialogListItem.css";

type DialogListItemProps = {
  dialog: Dialog;
  compact?: boolean;
  active?: boolean;
};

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

function formatDate(value: string) {
  const date = new Date(value);
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const messageDay = new Date(
    date.getFullYear(),
    date.getMonth(),
    date.getDate(),
  );
  const dayDiff = Math.round(
    (today.getTime() - messageDay.getTime()) / 86400000,
  );

  if (dayDiff === 0) {
    return new Intl.DateTimeFormat("ru-RU", {
      hour: "2-digit",
      minute: "2-digit",
    }).format(date);
  }
  if (dayDiff === 1) return "Вчера";
  if (date.getFullYear() === now.getFullYear()) {
    return new Intl.DateTimeFormat("ru-RU", {
      day: "numeric",
      month: "short",
    }).format(date);
  }
  return new Intl.DateTimeFormat("ru-RU", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(date);
}

function completionLabel(dialog: Dialog) {
  if (dialog.completion.completed) return "Завершён";
  if (dialog.completion.confirmedByMe || dialog.completion.confirmedByPeer) {
    return "Ожидает подтверждения";
  }
  return null;
}

export default function DialogListItem({
  dialog,
  compact = false,
  active = false,
}: DialogListItemProps) {
  const initials =
    dialog.peer.name
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase())
      .join("") || "?";
  const messagePreview =
    dialog.lastMessage?.content?.trim() ||
    (dialog.lastMessage?.images.length ? "Фото" : "Диалог создан");
  const completion = completionLabel(dialog);

  return (
    <Link
      className={`dialog-list-item${compact ? " dialog-list-item--compact" : ""}${active ? " is-active" : ""}`}
      to={`/chats/${dialog.id}`}
    >
      <div className="dialog-list-item__avatar" aria-hidden="true">
        {dialog.peer.avatar?.url ? (
          <img src={dialog.peer.avatar.url} alt="" />
        ) : (
          <span>{initials}</span>
        )}
      </div>

      <div className="dialog-list-item__body">
        <div className="dialog-list-item__top">
          <div className="dialog-list-item__identity">
            <strong>{dialog.peer.name}</strong>
            <span className="dialog-list-item__role">
              {roleLabels[dialog.myRole]}
            </span>
          </div>
          <time dateTime={dialog.lastActivityAt}>
            {formatDate(dialog.lastActivityAt)}
          </time>
        </div>

        <div className="dialog-list-item__post">
          <span className="dialog-list-item__post-type">
            {postTypeLabels[dialog.post.type]}
          </span>
          <span>{dialog.post.title}</span>
        </div>

        <div className="dialog-list-item__bottom">
          <span className="dialog-list-item__preview">{messagePreview}</span>
          {dialog.unreadCount > 0 && (
            <span className="dialog-list-item__unread">
              {dialog.unreadCount}
            </span>
          )}
        </div>

        {completion && (
          <span className="dialog-list-item__completion">{completion}</span>
        )}
      </div>
    </Link>
  );
}
