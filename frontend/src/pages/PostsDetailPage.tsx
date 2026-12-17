
import { useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Alert, Box, CircularProgress, TextField } from "@mui/material";
import { useLocation, useNavigate, useParams } from "react-router";
import { createComment, getPostComments } from "../api/comments";
import { bookmarkPost, getPost, likePost, unlikePost, unbookmarkPost } from "../api/posts";
import { startDialog } from "../api/dialogs";
import type { Comment } from "../api/types";
import { useCurrentUser } from "../hooks/useCurrentUser";
import "./PostsDetailPage.css";

const typeLabels = {
  idea: "Идея",
  order: "Заказ",
  product: "Товар",
} as const;

function formatDate(value: string) {
  return new Intl.DateTimeFormat("ru-RU", {
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(new Date(value));
}

function CommentItem({ comment }: { comment: Comment }) {
  return (
    <article className="post-comment">
      <div className="post-comment__avatar" aria-hidden="true">
        {comment.author?.name.slice(0, 1) ?? "?"}
      </div>
      <div className="post-comment__body">
        <div className="post-comment__meta">
          <strong>{comment.author?.name ?? "Комментарий удалён"}</strong>
          <time dateTime={comment.createdAt}>{formatDate(comment.createdAt)}</time>
        </div>
        <p>{comment.isDeleted ? "Этот комментарий был удалён." : comment.content}</p>
        {comment.repliesCount > 0 && (
          <span className="post-comment__replies">
            Ответов: {comment.repliesCount}
          </span>
        )}
      </div>
    </article>
  );
}

export default function PostsDetailPage() {
  const { id: idParam } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const postId = Number(idParam);
  const validPostId = Number.isInteger(postId) && postId > 0;
  const queryClient = useQueryClient();
  const commentInputRef = useRef<HTMLTextAreaElement>(null);
  const [imageSelection, setImageSelection] = useState({ postId: -1, index: 0 });
  const [interactionState, setInteractionState] = useState<{
    postId: number;
    liked: boolean;
    likesCount: number;
    bookmarked: boolean;
  } | null>(null);
  const [commentText, setCommentText] = useState("");
  const [interactionError, setInteractionError] = useState("");
  const currentUser = useCurrentUser();

  const postQuery = useQuery({
    queryKey: ["post", postId],
    queryFn: ({ signal }) => getPost(postId, signal),
    enabled: validPostId,
  });
  const post = postQuery.data;

  const commentsQuery = useQuery({
    queryKey: ["post-comments", postId],
    queryFn: () => getPostComments(postId, { limit: 50 }),
    enabled: Boolean(post),
  });
  const commentMutation = useMutation({
    mutationFn: () => createComment(postId, { content: commentText.trim() }),
    onSuccess: async () => {
      setCommentText("");
      await queryClient.invalidateQueries({ queryKey: ["post-comments", postId] });
      await queryClient.invalidateQueries({ queryKey: ["post", postId] });
      await queryClient.invalidateQueries({ queryKey: ["posts"] });
    },
  });
  const dialogMutation = useMutation({
    mutationFn: () => startDialog(postId, {}),
    onSuccess: async (dialog) => {
      await queryClient.invalidateQueries({ queryKey: ["dialogs"] });
      navigate(`/chats/${dialog.id}`);
    },
  });

  if (!validPostId) {
    return <Alert severity="error" className="post-detail-alert">Некорректная ссылка на публикацию.</Alert>;
  }

  if (postQuery.isPending) {
    return <Box className="post-detail-loading"><CircularProgress /></Box>;
  }

  if (postQuery.isError || !post) {
    return (
      <Alert severity="error" className="post-detail-alert">
        Не удалось загрузить публикацию. Проверьте ссылку и попробуйте ещё раз.
      </Alert>
    );
  }

  const loadedPost = post;
  const activeImage = imageSelection.postId === loadedPost.id ? imageSelection.index : 0;
  const currentInteractions = interactionState?.postId === loadedPost.id ? interactionState : null;
  const liked = currentInteractions?.liked ?? loadedPost.likedByMe ?? false;
  const likesCount = currentInteractions?.likesCount ?? loadedPost.likesCount;
  const bookmarked = currentInteractions?.bookmarked ?? loadedPost.bookmarkedByMe ?? false;
  const selectedImage = loadedPost.images[activeImage];
  const price = loadedPost.type === "product" ? loadedPost.price : loadedPost.type === "order" ? loadedPost.desiredPayment : null;

  async function toggleLike() {
    const nextLiked = !liked;
    setInteractionError("");
    setInteractionState({
      postId: loadedPost.id,
      liked: nextLiked,
      likesCount: likesCount + (nextLiked ? 1 : -1),
      bookmarked,
    });
    try {
      const state = nextLiked ? await likePost(loadedPost.id) : await unlikePost(loadedPost.id);
      setInteractionState((current) => ({
        postId: loadedPost.id,
        liked: state.likedByMe,
        likesCount: state.likesCount,
        bookmarked: current?.postId === loadedPost.id ? current.bookmarked : bookmarked,
      }));
    } catch (error) {
      setInteractionState({
        postId: loadedPost.id,
        liked,
        likesCount,
        bookmarked,
      });
      setInteractionError(error instanceof Error ? error.message : "Не удалось обновить отметку «Нравится».");
    }
  }

  async function toggleBookmark() {
    const nextBookmarked = !bookmarked;
    setInteractionError("");
    setInteractionState({
      postId: loadedPost.id,
      liked,
      likesCount,
      bookmarked: nextBookmarked,
    });
    try {
      if (nextBookmarked) {
        await bookmarkPost(loadedPost.id);
      } else {
        await unbookmarkPost(loadedPost.id);
      }
    } catch (error) {
      setInteractionState({
        postId: loadedPost.id,
        liked,
        likesCount,
        bookmarked,
      });
      setInteractionError(error instanceof Error ? error.message : "Не удалось обновить закладки.");
    }
  }

  function focusComments() {
    document.getElementById("post-comments")?.scrollIntoView({ behavior: "smooth" });
    commentInputRef.current?.focus({ preventScroll: true });
  }

  function handleRespond() {
    if (currentUser.isPending) {
      return;
    }

    if (!currentUser.data) {
      navigate("/login", {
        replace: true,
        state: { from: location.pathname },
      });
      return;
    }

    dialogMutation.mutate();
  }

  return (
    <main className="post-detail-page">

      <section className="post-detail-layout" aria-label="Подробная информация о публикации">
        <div className="post-gallery">
          <div className={selectedImage ? "post-gallery__main has-image" : "post-gallery__main"}>
            {selectedImage ? (
              <img src={selectedImage.url} alt={post.title} />
            ) : (
              <div className="post-gallery__empty">
                <span>HandyCraft</span>
                <p>У этой публикации пока нет фотографий</p>
              </div>
            )}
            <span className="post-gallery__badge">{typeLabels[post.type]}</span>
          </div>
          {post.images.length > 1 && (
            <div className="post-gallery__thumbs" aria-label="Фотографии публикации">
              {post.images.map((image, index) => (
                <button
                  key={image.id}
                  className={index === activeImage ? "post-gallery__thumb is-active" : "post-gallery__thumb"}
                  type="button"
                  aria-label={`Показать фотографию ${index + 1}`}
                  aria-pressed={index === activeImage}
                  onClick={() => setImageSelection({ postId: loadedPost.id, index })}
                >
                  <img src={image.url} alt="" />
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="post-detail-info">
          <h1>{post.title}</h1>

          {post.description && (
            <div className="post-detail-description">
              <p>{post.description}</p>
            </div>
          )}

          <div className="post-detail-actions">
            {post.type === "order" &&
              currentUser.data?.id !== post.author.id && (
              <button
                className="post-detail-action post-detail-action--primary"
                type="button"
                disabled={currentUser.isPending || dialogMutation.isPending}
                onClick={handleRespond}
              >
                {dialogMutation.isPending ? "Открываем чат..." : "Откликнуться"}
              </button>
            )}
            <button
              className={`post-detail-action post-detail-action--secondary${bookmarked ? " is-active" : ""}`}
              type="button"
              onClick={() => void toggleBookmark()}
            >
              {bookmarked ? "✓ В закладках" : "☆ В закладки"}
            </button>
          </div>
          {dialogMutation.isError && (
            <Alert
              severity="error"
              action={
                <button
                  className="post-detail-retry"
                  type="button"
                  onClick={() => dialogMutation.mutate()}
                >
                  Повторить
                </button>
              }
            >
              Не удалось открыть чат. Попробуйте ещё раз.
            </Alert>
          )}
          {interactionError && <Alert severity="error">{interactionError}</Alert>}

          <div className="post-detail-social">
            <div className="post-detail-counts">
              <button
                className={liked ? "post-detail-stat is-liked" : "post-detail-stat"}
                type="button"
                aria-label={liked ? "Убрать отметку «Нравится»" : "Поставить отметку «Нравится»"}
                aria-pressed={liked}
                onClick={() => void toggleLike()}
              >
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78Z" />
                </svg>
                <span>{likesCount}</span>
              </button>
              <button className="post-detail-stat" type="button" onClick={focusComments}>
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M21 11.5a8.5 8.5 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.5 8.5 0 0 1-3.8-.9L3 21l1.9-5.7a8.5 8.5 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.5 8.5 0 0 1 3.8-.9h.5a8.5 8.5 0 0 1 8 8v.5Z" />
                </svg>
                <span>{post.commentsCount}</span>
              </button>
            </div>
            <span className="post-detail-author" title={post.author.name}>
              {post.author.name}
            </span>
          </div>

          {post.type !== "idea" && (
            <div >
              {/* <h2>Подробности</h2> */}
              {price != null && (
                <div className="post-detail-fact">
                  <span>{post.type === "order" ? "Бюджет" : "Цена"}</span>
                  <strong>{price.toLocaleString("ru-RU")} ₽</strong>
                </div>
              )}
              {post.type === "product" && (
                <div className="post-detail-fact">
                  <span>Наличие</span>
                  <strong>{post.inStock ? `В наличии · ${post.quantity} шт.` : "Нет в наличии"}</strong>
                </div>
              )}
              {post.type === "order" && (
                <div className="post-detail-fact">
                  <span>Срок выполнения</span>
                  <strong>{post.desiredDeadline ? `До ${formatDate(post.desiredDeadline)}` : "Обсуждается"}</strong>
                </div>
              )}
            </div>
          )}

          <time className="post-detail-date" dateTime={post.createdAt}>
            Опубликовано {formatDate(post.createdAt)}
          </time>
        </div>
      </section>

      <section className="post-comments" id="post-comments">
        <div className="post-comments__heading">
          <div>
            <p className="post-detail-eyebrow">Общайтесь и задавайте вопросы</p>
            <h2>Комментарии <span>{post.commentsCount}</span></h2>
          </div>
        </div>

        <form
          className="post-comment-form"
          onSubmit={(event) => {
            event.preventDefault();
            if (commentText.trim()) commentMutation.mutate();
          }}
        >
          <TextField
            inputRef={commentInputRef}
            fullWidth
            multiline
            minRows={2}
            maxRows={5}
            placeholder="Напишите комментарий или задайте вопрос..."
            value={commentText}
            onChange={(event) => setCommentText(event.target.value)}
          />
          <button
            className="post-comment-submit"
            type="submit"
            disabled={!commentText.trim() || commentMutation.isPending}
          >
            {commentMutation.isPending ? "Отправляем..." : "Отправить"}
          </button>
        </form>

        {commentMutation.isError && (
          <Alert severity="error">
            Не удалось отправить комментарий: {commentMutation.error.message}
          </Alert>
        )}
        {commentsQuery.isError && (
          <Alert severity="info">
            Комментарии временно недоступны. Попробуйте обновить страницу позже.
          </Alert>
        )}
        {commentsQuery.isPending ? (
          <Box className="post-comments__loading"><CircularProgress size={24} /></Box>
        ) : commentsQuery.data?.items.length ? (
          <div className="post-comments__list">
            {commentsQuery.data.items.map((comment) => (
              <CommentItem key={comment.id} comment={comment} />
            ))}
          </div>
        ) : !commentsQuery.isError ? (
          <p className="post-comments__empty">Пока нет комментариев — начните обсуждение первым.</p>
        ) : null}
      </section>
    </main>
  );
}