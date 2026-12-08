import { useInfiniteQuery } from "@tanstack/react-query";
import { Alert, Box, Button, CircularProgress } from "@mui/material";
import PostList from "../components/PostList";
import { getPosts } from "../api/posts";
import "./PostsPage.css";

export default function PostsPage() {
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
      <Box sx={{ display: "flex", justifyContent: "center", py: 4 }}>
        <CircularProgress />
      </Box>
    );
  }

  if (isError && !data) {
    return (
      <Alert severity="error">
        Не удалось загрузить публикации
        {error instanceof Error ? `: ${error.message}` : ""}
      </Alert>
    );
  }

  const posts = data.pages.flatMap((page) => page.items);

  return (
    <main className="main">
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
