import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Alert, Button, Skeleton } from "@mui/material";
import { Link } from "react-router";
import {
  getUserPosts,
  type FeedPage,
} from "../api/posts";
import { useFrontendMocks } from "../api/apiClient";
import type {
  PostStatus,
  PostType,
} from "../api/types";
import { posts as demoPosts } from "../mocks/posts.js";
import PostList from "./PostList";
import PostTypeFilter from "./PostTypeFilter";
import "./ProfilePosts.css";

type ProfilePostsProps = {
  userId: number;
  isOwn: boolean;
  status?: PostStatus;
  readOnly?: boolean;
};

async function fetchUserPosts(
  userId: number,
  type?: PostType,
  status?: PostStatus,
): Promise<FeedPage> {
  if (useFrontendMocks) {
    return {
      items: demoPosts.filter(
        (post) =>
          post.author.id === userId &&
          (!type || post.type === type) &&
          (!status || post.status === status),
      ),
      nextCursor: null,
      source: "demo",
    };
  }

  return getUserPosts(userId, {
    limit: 50,
    type,
    status,
  });
}

export default function ProfilePosts({
  userId,
  isOwn,
  status,
  readOnly = false,
}: ProfilePostsProps) {
  const [selectedType, setSelectedType] = useState<PostType | "">("");
  const [visibleCount, setVisibleCount] = useState(6);
  const query = useQuery({
    queryKey: ["user-posts", userId, selectedType, status],
    queryFn: () =>
      fetchUserPosts(
        userId,
        selectedType || undefined,
        status,
      ),
  });

  const heading = isOwn ? "Мои публикации" : "Публикации пользователя";

  if (query.isPending) {
    return (
      <section className="profile-posts">
        <h2>{heading}</h2>
        <div className="profile-posts__loading">
          <Skeleton variant="rounded" height={260} />
          <Skeleton variant="rounded" height={260} />
          <Skeleton variant="rounded" height={260} />
        </div>
      </section>
    );
  }

  if (query.isError) {
    return (
      <section className="profile-posts">
        <h2>{heading}</h2>
        <Alert
          severity="error"
          action={
            <Button color="inherit" onClick={() => void query.refetch()}>
              Повторить
            </Button>
          }
        >
          Не удалось загрузить публикации.
        </Alert>
      </section>
    );
  }

  const posts = query.data.items;
  const visiblePosts = posts.slice(0, visibleCount);

  return (
    <section className={`profile-posts${readOnly ? " profile-posts--read-only" : ""}`}>
      <div className="profile-posts__header">
        <h2>{heading}</h2>
        {isOwn && !readOnly && (
          <Link className="profile-posts__create" to="/add-post">
            <svg
              aria-hidden="true"
              viewBox="0 0 24 24"
              width="16"
              height="16"
              fill="none"
            >
              <path
                d="M12 5v14M5 12h14"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
              />
            </svg>
            Создать публикацию
          </Link>
        )}
      </div>

      {readOnly ? (
        <p className="profile-posts__note">
          Публикации нельзя изменять в режиме редактирования.
        </p>
      ) : (
        <div className="profile-posts__filters">
          <PostTypeFilter
            value={selectedType}
            onChange={setSelectedType}
          />
        </div>
      )}

      {posts.length === 0 ? (
        <div className="profile-posts__empty">
          {isOwn ? (
            <>
              <p>Здесь пока нет публикаций. Добавьте первую работу или идею.</p>
              {!readOnly && (
                <Link
                  className="profile-posts__empty-create"
                  to="/add-post"
                >
                  Создать публикацию
                </Link>
              )}
            </>
          ) : (
            <p>У пользователя пока нет публикаций.</p>
          )}
        </div>
      ) : (
        <>
          <PostList posts={visiblePosts} interactive={!readOnly} />
          {posts.length > 6 && visibleCount < posts.length && (
            <div className="profile-posts__more">
              <Button
                variant="outlined"
                onClick={() => setVisibleCount(posts.length)}
              >
                Показать ещё
              </Button>
            </div>
          )}
          {posts.length > 6 && visibleCount >= posts.length && (
            <div className="profile-posts__more">
              <Button
                variant="outlined"
                onClick={() => setVisibleCount(6)}
              >
                Свернуть
              </Button>
            </div>
          )}
        </>
      )}
    </section>
  );
}
