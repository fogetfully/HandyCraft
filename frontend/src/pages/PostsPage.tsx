import { useInfiniteQuery } from "@tanstack/react-query";
import { Alert, Box, Button, CircularProgress } from "@mui/material";
import { useLocation } from "react-router";
import PostList from "../components/PostList";
import { getPosts } from "../api/posts";
import "./PostsPage.css";

export default function PostsPage() {
  const location = useLocation();
  const routeState = location.state;
  const registrationNotice =
    routeState !== null &&
    typeof routeState === "object" &&
    "registrationNotice" in routeState &&
    typeof routeState.registrationNotice === "string"
      ? routeState.registrationNotice
      : null;
  const registrationAlert = registrationNotice ? (
    <Alert
      icon={false}
      severity="info"
      sx={{
        bgcolor: "var(--header-nav-bg)",
        border: "1px solid var(--header-nav-border)",
        borderRadius: "14px",
        boxShadow: "none",
        color: "var(--text)",
        mb: 2,
      }}
    >
      {registrationNotice}
    </Alert>
  ) : null;
  const {
    data,
    error,
    fetchNextPage,
    hasNextPage,
    isError,
    isFetchNextPageError,
    isFetchingNextPage,
    isPending,
  } = useInfiniteQuery({
    queryKey: ["posts"],
    initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam, signal }) =>
      getPosts({ cursor: pageParam, limit: 5 }, signal),
    getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,
  });

  if (isPending) {
    return (
      <main className="main">
        {registrationAlert}
        <Box sx={{ display: "flex", justifyContent: "center", py: 4 }}>
          <CircularProgress />
        </Box>
      </main>
    );
  }

  if (isError && !data) {
    return (
      <main className="main">
        {registrationAlert}
        <Alert severity="error">
          Не удалось загрузить публикации
          {error instanceof Error ? `: ${error.message}` : ""}
        </Alert>
      </main>
    );
  }

  const posts = data.pages.flatMap((page) => page.items);

  return (
    <main className="main">
      {registrationAlert}
      <PostList posts={posts} />

      {data.pages.some((page) => page.source === "demo") && (
        <Alert severity="info" sx={{ maxWidth: 600, mx: "auto", mt: 2 }}>
          Сервер пока недоступен — показаны демонстрационные публикации.
        </Alert>
      )}

      {isFetchNextPageError && (
        <Alert
          severity="error"
          action={
            <Button color="inherit" onClick={() => void fetchNextPage()}>
              Повторить
            </Button>
          }
          sx={{ maxWidth: 600, mx: "auto", mt: 2 }}
        >
          Не удалось загрузить следующую страницу
        </Alert>
      )}

      {hasNextPage && (
        <Box sx={{ display: "flex", justifyContent: "center", py: 4 }}>
          <Button
            variant="contained"
            disabled={isFetchingNextPage}
            onClick={() => void fetchNextPage()}
            startIcon={
              isFetchingNextPage ? (
                <CircularProgress size={18} color="inherit" />
              ) : undefined
            }
          >
            {isFetchingNextPage ? "Загружаем..." : "Загрузить ещё"}
          </Button>
        </Box>
      )}
    </main>
  );
}
