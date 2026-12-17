import {
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
} from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Alert, MenuItem, TextField } from "@mui/material";
import { Link, Navigate, useNavigate } from "react-router";
import { uploadImage } from "../api/images";
import { updateMyProfile } from "../api/users";
import type {
  Me,
  Sex,
  UserUpdate,
} from "../api/types";
import ProfileAvatar from "../components/ProfileAvatar";
import ProfileLoading from "../components/ProfileLoading";
import ProfilePosts from "../components/ProfilePosts";
import { useCurrentUser } from "../hooks/useCurrentUser";
import "./ProfilePage.css";

const fieldSx = {
  "& .MuiOutlinedInput-root": {
    borderRadius: "14px",
    bgcolor: "var(--surface-card)",
    color: "var(--text)",
    fontWeight: 400,
    "& fieldset": { borderColor: "var(--border)" },
    "&:hover fieldset": { borderColor: "var(--border)" },
    "&.Mui-focused fieldset": {
      borderColor: "var(--accent)",
      borderWidth: "1px",
    },
  },
  "& .MuiInputBase-input": { color: "var(--text)", fontWeight: 400 },
  "& .MuiSelect-select": { color: "var(--text)", fontWeight: 400 },
};

const alertSx = {
  bgcolor: "var(--bg)",
  border: "1px solid var(--header-nav-border)",
  borderRadius: "14px",
  boxShadow: "none",
  color: "var(--text)",
};

type EditProfileFormProps = {
  user: Me;
};

function EditProfileForm({ user }: EditProfileFormProps) {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [name, setName] = useState(user.name);
  const [about, setAbout] = useState(user.about ?? "");
  const [city, setCity] = useState(user.city ?? "");
  const [sex, setSex] = useState<Sex | "">(user.sex ?? "");
  const [avatarId, setAvatarId] = useState<number | null>(
    user.avatar?.id ?? null,
  );
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const previewUrlRef = useRef<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [validationError, setValidationError] = useState<string | null>(null);

  useEffect(() => {
    return () => {
      if (previewUrlRef.current) {
        URL.revokeObjectURL(previewUrlRef.current);
      }
    };
  }, []);

  const mutation = useMutation({
    mutationFn: async (input: UserUpdate) => {
      const uploadedAvatarId = selectedFile
        ? (await uploadImage(selectedFile)).id
        : input.avatarId;

      return updateMyProfile({
        ...input,
        avatarId: uploadedAvatarId,
      });
    },
    onSuccess: async (updatedUser) => {
      queryClient.setQueryData(["current-user"], updatedUser);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["current-user"] }),
        queryClient.invalidateQueries({
          queryKey: ["user-profile", user.id],
        }),
        queryClient.invalidateQueries({
          queryKey: ["user-posts", user.id],
        }),
        queryClient.invalidateQueries({ queryKey: ["posts"] }),
      ]);
      navigate("/profile", { replace: true });
    },
  });

  const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";

    if (!file) {
      return;
    }

    if (!file.type.startsWith("image/")) {
      setValidationError("Выберите файл изображения.");
      return;
    }

    setValidationError(null);
    if (previewUrlRef.current) {
      URL.revokeObjectURL(previewUrlRef.current);
    }
    previewUrlRef.current = URL.createObjectURL(file);
    setPreviewUrl(previewUrlRef.current);
    setSelectedFile(file);
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const normalizedName = name.trim();

    if (!normalizedName || normalizedName.length > 45) {
      setValidationError("Имя должно содержать от 1 до 45 символов.");
      return;
    }

    setValidationError(null);
    mutation.mutate({
      name: normalizedName,
      about: about.trim() || null,
      city: city.trim() || null,
      sex: sex || null,
      avatarId,
    });
  };

  const errorMessage =
    validationError ??
    (mutation.error
      ? "Не удалось сохранить профиль. Проверьте данные и попробуйте ещё раз."
      : null);
  const avatarUrl = selectedFile
    ? previewUrl
    : avatarId !== null
      ? user.avatar?.url
      : null;

  return (
    <main className="profile-page">
      <section className="profile-edit-card">
        <div className="profile-edit-card__heading">
          <h1>Редактирование профиля</h1>
          <p>Обновите данные, которые видят другие пользователи.</p>
        </div>

        {errorMessage && (
          <Alert severity="error" icon={false} sx={alertSx}>
            {errorMessage}
          </Alert>
        )}

        <form onSubmit={handleSubmit}>
          <div className="profile-edit-card__avatar">
            <ProfileAvatar
              name={name || user.name}
              avatarUrl={avatarUrl}
            />
            <div>
              <button
                type="button"
                className="profile-edit-card__upload"
                disabled={mutation.isPending}
                onClick={() => fileInputRef.current?.click()}
              >
                <svg
                  aria-hidden="true"
                  viewBox="0 0 24 24"
                  width="16"
                  height="16"
                  fill="none"
                >
                  <path
                    d="M4 7h4l2-2h4l2 2h4v12H4V7Z"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                  <circle
                    cx="12"
                    cy="13"
                    r="3"
                    stroke="currentColor"
                    strokeWidth="1.8"
                  />
                </svg>
                Загрузить аватар
              </button>
              <input
                ref={fileInputRef}
                hidden
                accept="image/*"
                type="file"
                disabled={mutation.isPending}
                onChange={handleFileChange}
              />
              {(avatarId !== null || selectedFile) && (
                <button
                  type="button"
                  disabled={mutation.isPending}
                  className="profile-edit-card__remove"
                  onClick={() => {
                    setAvatarId(null);
                    setSelectedFile(null);
                    setPreviewUrl(null);
                    if (previewUrlRef.current) {
                      URL.revokeObjectURL(previewUrlRef.current);
                      previewUrlRef.current = null;
                    }
                  }}
                >
                  Удалить аватар
                </button>
              )}
              {selectedFile && (
                <p className="profile-edit-card__file">
                  Выбран файл: {selectedFile.name}
                </p>
              )}
            </div>
          </div>

          <div className="profile-edit-card__fields">
            <div className="profile-edit-field">
              <label htmlFor="profile-name">
                Имя <span aria-hidden="true">*</span>
              </label>
              <TextField
                id="profile-name"
                fullWidth
                required
                value={name}
                onChange={(event) => {
                  setName(event.target.value);
                  setValidationError(null);
                  mutation.reset();
                }}
                sx={fieldSx}
              />
            </div>
            <div className="profile-edit-field">
              <label htmlFor="profile-about">О себе</label>
              <TextField
                id="profile-about"
                fullWidth
                multiline
                minRows={4}
                value={about}
                onChange={(event) => {
                  setAbout(event.target.value);
                  setValidationError(null);
                  mutation.reset();
                }}
                sx={fieldSx}
              />
            </div>
            <div className="profile-edit-field">
              <label htmlFor="profile-city">Город</label>
              <TextField
                id="profile-city"
                fullWidth
                value={city}
                onChange={(event) => {
                  setCity(event.target.value);
                  setValidationError(null);
                  mutation.reset();
                }}
                sx={fieldSx}
              />
            </div>
            <div className="profile-edit-field">
              <label htmlFor="profile-sex">Пол</label>
              <TextField
                id="profile-sex"
                select
                fullWidth
                value={sex}
                onChange={(event) => {
                  const value = event.target.value;
                  setSex(
                    value === "male" || value === "female" ? value : "",
                  );
                  setValidationError(null);
                  mutation.reset();
                }}
                sx={fieldSx}
              >
                <MenuItem value="" sx={{ color: "var(--text)", fontWeight: 400 }}>
                  Не указан
                </MenuItem>
                <MenuItem
                  value="female"
                  sx={{ color: "var(--text)", fontWeight: 400 }}
                >
                  Женский
                </MenuItem>
                <MenuItem
                  value="male"
                  sx={{ color: "var(--text)", fontWeight: 400 }}
                >
                  Мужской
                </MenuItem>
              </TextField>
            </div>
          </div>

          <div className="profile-edit-card__actions">
            <button
              type="submit"
              disabled={mutation.isPending}
              className="profile-edit-card__save"
            >
              {mutation.isPending ? "Сохраняем..." : "Сохранить"}
            </button>
            <Link
              className="profile-edit-card__cancel"
              to="/profile"
              aria-disabled={mutation.isPending}
            >
              Отмена
            </Link>
          </div>
        </form>
      </section>

      <ProfilePosts userId={user.id} isOwn readOnly />
    </main>
  );
}

export default function EditProfilePage() {
  const currentUser = useCurrentUser();

  if (currentUser.isPending) {
    return <ProfileLoading />;
  }

  if (currentUser.isError) {
    return (
      <main className="profile-page">
        <Alert
          severity="error"
          action={
            <button
              className="profile-page__retry"
              type="button"
              onClick={() => void currentUser.refetch()}
            >
              Повторить
            </button>
          }
        >
          Не удалось загрузить профиль.
        </Alert>
      </main>
    );
  }

  if (!currentUser.data) {
    return <Navigate to="/login" replace />;
  }

  return <EditProfileForm user={currentUser.data} />;
}
