import { useEffect, useRef, useState } from "react";
import type { ChangeEvent, DragEvent, FormEvent, KeyboardEvent } from "react";
import { Alert, Button, CircularProgress, ThemeProvider, TextField, createTheme } from "@mui/material";
import { uploadImage } from "../api/images";
import type { Post, PostType } from "../api/types";
import "./PostForm.css";

const maxImages = 10;

const postTypes: Array<{ value: PostType; label: string }> = [
  { value: "idea", label: "Идея" },
  { value: "order", label: "Заказ" },
  { value: "product", label: "Товар" },
];

type SelectedImage = {
  key: string;
  url: string;
  alt: string;
  file?: File;
  imageId?: number;
};

export type PostFormValues = {
  type: PostType;
  title: string;
  description: string;
  status: "draft" | "active";
  imageIds: number[];
  desiredDeadline?: string;
  desiredPayment?: number;
  price?: number;
  quantity?: number;
};

const textInputTheme = createTheme({
  components: {
    MuiInputBase: {
      styleOverrides: {
        input: {
          fontSize: 14,
          "&::-webkit-datetime-edit, &::-webkit-datetime-edit-fields-wrapper, &::-webkit-datetime-edit-text, &::-webkit-datetime-edit-month-field, &::-webkit-datetime-edit-day-field, &::-webkit-datetime-edit-year-field": {
            fontFamily: '"Inter", sans-serif',
            fontWeight: 400,
          },
        },
      },
    },
    MuiInputLabel: {
      styleOverrides: {
        root: {
          fontFamily: '"Inter", sans-serif',
          fontSize: 14,
        },
      },
    },

  },
});

type PostFormProps = {
  onSubmit: (values: PostFormValues) => Promise<void>;
  isSubmitting?: boolean;
  initialPost?: Post;
};

function parseOptionalAmount(value: string, label: string): number | undefined {
  if (!value.trim()) return undefined;

  const amount = Number(value);
  if (!Number.isFinite(amount) || amount < 0) {
    throw new Error(`${label}: укажите число не меньше нуля.`);
  }
  return amount;
}

export default function PostForm({
  onSubmit,
  isSubmitting = false,
  initialPost,
}: PostFormProps) {
  const [type, setType] = useState<PostType>(initialPost?.type ?? "idea");
  const [title, setTitle] = useState(initialPost?.title ?? "");
  const [description, setDescription] = useState(initialPost?.description ?? "");
  const [desiredDeadline, setDesiredDeadline] = useState(
    initialPost?.type === "order" ? initialPost.desiredDeadline ?? "" : "",
  );
  const [desiredPayment, setDesiredPayment] = useState(
    initialPost?.type === "order" && initialPost.desiredPayment != null
      ? String(initialPost.desiredPayment)
      : "",
  );
  const [price, setPrice] = useState(
    initialPost?.type === "product" && initialPost.price != null
      ? String(initialPost.price)
      : "",
  );
  const [quantity, setQuantity] = useState(
    initialPost?.type === "product" ? String(initialPost.quantity) : "",
  );
  const [images, setImages] = useState<SelectedImage[]>(
    () =>
      initialPost?.images.map((image) => ({
        key: `existing-${image.id}`,
        url: image.url,
        alt: "Загруженная фотография",
        imageId: image.id,
      })) ?? [],
  );
  const [activeImageKey, setActiveImageKey] = useState(
    initialPost?.images[0] ? `existing-${initialPost.images[0].id}` : "",
  );
  const [draggingImageKey, setDraggingImageKey] = useState<string | null>(null);
  const [error, setError] = useState("");
  const fileInputRef = useRef<HTMLInputElement>(null);
  const nextImageKey = useRef(0);
  const draggedImageKey = useRef<string | null>(null);
  const objectUrls = useRef(new Set<string>());

  useEffect(
    () => () => {
      objectUrls.current.forEach((url) => URL.revokeObjectURL(url));
      objectUrls.current.clear();
    },
    [],
  );

  const activeImage = images.find((image) => image.key === activeImageKey) ?? images[0];

  function addImages(event: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(event.target.files ?? []);
    event.target.value = "";
    if (files.length === 0) return;

    if (files.some((file) => !file.type.startsWith("image/"))) {
      setError("Можно загружать только файлы изображений.");
      return;
    }

    if (images.length + files.length > maxImages) {
      setError(`Можно добавить не более ${maxImages} фотографий.`);
      return;
    }

    const additions = files.map((file) => {
      const url = URL.createObjectURL(file);
      objectUrls.current.add(url);
      return {
        key: `new-${nextImageKey.current++}`,
        url,
        alt: file.name,
        file,
      };
    });

    if (images.length === 0) setActiveImageKey(additions[0].key);
    setError("");
    setImages((current) => [...current, ...additions]);
  }

  function removeImage(key: string) {
    const removedIndex = images.findIndex((image) => image.key === key);
    const removed = images[removedIndex];
    if (!removed) return;

    if (objectUrls.current.has(removed.url)) {
      URL.revokeObjectURL(removed.url);
      objectUrls.current.delete(removed.url);
    }

    const remaining = images.filter((image) => image.key !== key);
    setImages(remaining);
    if (activeImageKey === key) {
      const replacement = remaining[Math.min(removedIndex, remaining.length - 1)];
      setActiveImageKey(replacement?.key ?? "");
    }
  }

  function moveImage(sourceKey: string, destinationKey: string) {
    setImages((current) => {
      const sourceIndex = current.findIndex((image) => image.key === sourceKey);
      const destinationIndex = current.findIndex((image) => image.key === destinationKey);
      if (sourceIndex < 0 || destinationIndex < 0 || sourceIndex === destinationIndex) {
        return current;
      }

      const next = [...current];
      const [movedImage] = next.splice(sourceIndex, 1);
      next.splice(destinationIndex, 0, movedImage);
      return next;
    });
  }

  function dropImage(event: DragEvent<HTMLButtonElement>, destinationKey: string) {
    event.preventDefault();
    const sourceKey = draggedImageKey.current;
    if (sourceKey) moveImage(sourceKey, destinationKey);
    draggedImageKey.current = null;
    setDraggingImageKey(null);
  }

  function reorderWithKeyboard(
    event: KeyboardEvent<HTMLButtonElement>,
    imageKey: string,
    index: number,
  ) {
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    event.preventDefault();
    const destination = images[index + (event.key === "ArrowLeft" ? -1 : 1)];
    if (destination) moveImage(imageKey, destination.key);
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const submitter = (event.nativeEvent as SubmitEvent).submitter;
    const status =
      submitter instanceof HTMLButtonElement && submitter.value === "draft"
        ? "draft"
        : "active";

    setError("");
    try {
      const trimmedTitle = title.trim();
      if (status === "active" && !trimmedTitle) {
        throw new Error("Укажите название публикации, чтобы её опубликовать.");
      }
      if (type === "product" && status === "active" && !quantity.trim()) {
        throw new Error("Укажите количество товара, чтобы его опубликовать.");
      }

      const parsedPayment =
        type === "order" ? parseOptionalAmount(desiredPayment, "Бюджет") : undefined;
      const parsedPrice = type === "product" ? parseOptionalAmount(price, "Цена") : undefined;
      const parsedQuantity =
        type === "product" ? parseOptionalAmount(quantity, "Количество") : undefined;
      if (parsedQuantity !== undefined && !Number.isInteger(parsedQuantity)) {
        throw new Error("Количество товара должно быть целым числом.");
      }

      const imageIds = await Promise.all(
        images.map(async (image) => {
          if (image.imageId !== undefined) return image.imageId;
          if (!image.file) throw new Error("Не удалось определить файл фотографии.");
          return (await uploadImage(image.file)).id;
        }),
      );

      const values: PostFormValues = {
        type,
        title: trimmedTitle,
        description: description.trim(),
        status,
        imageIds,
      };
      if (type === "order") {
        if (desiredDeadline) values.desiredDeadline = desiredDeadline;
        if (parsedPayment !== undefined) values.desiredPayment = parsedPayment;
      }
      if (type === "product") {
        if (parsedPrice !== undefined) values.price = parsedPrice;
        if (parsedQuantity !== undefined) values.quantity = parsedQuantity;
      }

      await onSubmit(values);
    } catch (submitError) {
      setError(
        submitError instanceof Error
          ? submitError.message
          : "Не удалось сохранить публикацию. Попробуйте ещё раз.",
      );
    }
  }

  return (
    <main className="post-form-page">
      <header className="post-form-page__header">
        <h1>Создание публикации</h1>
        <p>Расскажите о своей идее, товаре или заказе.</p>
      </header>

      <form className="post-form" onSubmit={submit} noValidate>
        <section className="post-form__gallery" aria-labelledby="post-images-heading">
          <div className="post-form__section-heading">
            <legend>Фотографии</legend>
            <span>{images.length}/{maxImages}</span>
          </div>

          <input
            ref={fileInputRef}
            className="post-form__file-input"
            type="file"
            accept="image/*"
            multiple
            onChange={addImages}
            disabled={isSubmitting || images.length >= maxImages}
            aria-label="Выбрать фотографии"
          />

          <div className="post-form__main-image">
            {activeImage ? (
              <>
                <img src={activeImage.url} alt={title || activeImage.alt} />
                <span className="post-form__image-count">
                  {images.findIndex((image) => image.key === activeImage.key) + 1} / {images.length}
                </span>
                <button
                  type="button"
                  className="post-form__remove-active-image"
                  aria-label="Удалить открытую фотографию"
                  onClick={() => removeImage(activeImage.key)}
                  disabled={isSubmitting}
                >
                  ×
                </button>
              </>
            ) : (
              <div className="post-form__empty-gallery">
                <p>Фотографий пока нет</p>
              </div>
            )}
          </div>

          <div className="post-form__thumbnails" aria-label="Фотографии публикации">
            {images.map((image, index) => (
              <button
                type="button"
                className={`post-form__thumbnail${activeImage?.key === image.key ? " is-active" : ""}${draggingImageKey === image.key ? " is-dragging" : ""}`}
                key={image.key}
                aria-label={`Фотография ${index + 1}${activeImage?.key === image.key ? ", выбрана" : ""}`}
                aria-pressed={activeImage?.key === image.key}
                draggable={!isSubmitting}
                onClick={() => setActiveImageKey(image.key)}
                onDragStart={(event) => {
                  draggedImageKey.current = image.key;
                  setDraggingImageKey(image.key);
                  event.dataTransfer.effectAllowed = "move";
                  event.dataTransfer.setData("text/plain", image.key);
                }}
                onDragOver={(event) => event.preventDefault()}
                onDrop={(event) => dropImage(event, image.key)}
                onDragEnd={() => {
                  draggedImageKey.current = null;
                  setDraggingImageKey(null);
                }}
                onKeyDown={(event) => reorderWithKeyboard(event, image.key, index)}
                disabled={isSubmitting}
              >
                <img src={image.url} alt="" />
              </button>
            ))}

            {images.length < maxImages && (
              <button
                type="button"
                className="post-form__thumbnail post-form__thumbnail-add"
                onClick={() => fileInputRef.current?.click()}
                disabled={isSubmitting}
                aria-label="Добавить фотографии"
              >
                <span aria-hidden="true">＋</span>
                <span>Добавить</span>
              </button>
            )}
          </div>

          {images.length > 2 && (
            <p className="post-form__reorder-hint">
              Перетащите фотографии, чтобы поменять их местами. Также можно выбрать миниатюру и нажать ← или →.
            </p>
          )}
        </section>

        <section className="post-form__details" aria-label="Данные публикации">
          <fieldset className="post-form__type-fieldset">
            <legend>Тип публикации</legend>
            <div className={`post-form__type-switch post-form__type-switch--${type}`}>
              <span className="post-form__type-indicator" aria-hidden="true" />
              {postTypes.map((postType) => (
                <label
                  className={type === postType.value ? "is-selected" : ""}
                  key={postType.value}
                >
                  <input
                    type="radio"
                    name="post-type"
                    value={postType.value}
                    checked={type === postType.value}
                    onChange={() => setType(postType.value)}
                    disabled={isSubmitting}
                  />
                  {postType.label}
                </label>
              ))}
            </div>
          </fieldset>

          <ThemeProvider theme={textInputTheme}>
            <TextField
              label="Название *"
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              inputProps={{ maxLength: 100 }}
              helperText={`${title.length}/100`}
              fullWidth
              disabled={isSubmitting}
            />
          </ThemeProvider>


          {type === "order" && (
            <div className="post-form__specific-fields">
              <ThemeProvider theme={textInputTheme}>

                <TextField
                  label="Желаемый срок выполнения"
                  type="date"
                  value={desiredDeadline}
                  onChange={(event) => setDesiredDeadline(event.target.value)}
                  InputLabelProps={{ shrink: true }}
                  fullWidth
                  disabled={isSubmitting}
                />
                <TextField
                  label="Бюджет, ₽"
                  type="number"
                  value={desiredPayment}
                  onChange={(event) => setDesiredPayment(event.target.value)}
                  inputProps={{ min: 0, step: "any" }}
                  fullWidth
                  disabled={isSubmitting}
                />
              </ThemeProvider>

            </div>
          )}

          {type === "product" && (
            <div className="post-form__specific-fields">
              <ThemeProvider theme={textInputTheme}>
                <TextField
                  label="Цена, ₽"
                  type="number"
                  value={price}
                  onChange={(event) => setPrice(event.target.value)}
                  inputProps={{ min: 0, step: "any" }}
                  fullWidth
                  disabled={isSubmitting}
                />
                <TextField
                  label="Количество *"
                  type="number"
                  value={quantity}
                  onChange={(event) => setQuantity(event.target.value)}
                  inputProps={{ min: 0, step: 1 }}
                  fullWidth
                  disabled={isSubmitting}
                />
              </ThemeProvider>

            </div>
          )}

          <ThemeProvider theme={textInputTheme}>
            <TextField
              label="Описание"
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              inputProps={{ maxLength: 5000 }}
              multiline
              minRows={7}
              fullWidth
              disabled={isSubmitting}
            />
          </ThemeProvider>

          {error && <Alert severity="error">{error}</Alert>}

          <div className="post-form__actions">
            <Button
              type="submit"
              name="status"
              value="draft"
              variant="outlined"
              disabled={isSubmitting}
            >
              Сохранить черновик
            </Button>
            <Button
              type="submit"
              name="status"
              value="active"
              variant="contained"
              disabled={isSubmitting}
            >
              {isSubmitting ? <CircularProgress size={22} color="inherit" /> : "Опубликовать"}
            </Button>
          </div>
        </section>
      </form>
    </main>
  );
}
