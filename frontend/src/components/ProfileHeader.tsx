import type { ReactNode } from "react";
import { Link } from "react-router";
import type { User } from "../api/types";
import ProfileAvatar from "./ProfileAvatar";
import "./ProfileHeader.css";

type ProfileHeaderProps = {
  user: User;
  email?: string;
  canEdit?: boolean;
  actions?: ReactNode;
  emptyAbout: string;
};

function formatDate(value: string) {
  return new Intl.DateTimeFormat("ru-RU", {
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(new Date(value));
}

export default function ProfileHeader({
  user,
  email,
  canEdit = false,
  actions,
  emptyAbout,
}: ProfileHeaderProps) {
  return (
    <section className="profile-header">
      <ProfileAvatar name={user.name} avatarUrl={user.avatar?.url} />

      <div className="profile-header__content">
        <h1>{user.name}</h1>

        {user.city && <p className="profile-header__city">{user.city}</p>}
        <p className="profile-header__about">
          {user.about?.trim() || emptyAbout}
        </p>

        <div className="profile-header__meta">
          <span>На HandyCraft с {formatDate(user.createdAt)}</span>
          {email && <span>{email}</span>}
        </div>
      </div>

      <div className="profile-header__actions">
        {actions ??
          (canEdit && (
            <Link
              className="profile-header__edit"
              to="/profile/edit"
            >
              Редактировать профиль
            </Link>
          ))}
      </div>
    </section>
  );
}
