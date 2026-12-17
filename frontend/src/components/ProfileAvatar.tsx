import { useState } from "react";
import "./ProfileAvatar.css";

type ProfileAvatarProps = {
  name: string;
  avatarUrl?: string | null;
};

export default function ProfileAvatar({
  name,
  avatarUrl,
}: ProfileAvatarProps) {
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const imageFailed = avatarUrl !== null && failedUrl === avatarUrl;

  const initials =
    name
      .trim()
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase())
      .join("") || "?";

  return (
    <div className="profile-avatar" aria-label={`Аватар ${name}`}>
      {avatarUrl && !imageFailed ? (
        <img
          src={avatarUrl}
          alt=""
          onError={() => setFailedUrl(avatarUrl)}
        />
      ) : (
        <span aria-hidden="true">{initials}</span>
      )}
    </div>
  );
}
