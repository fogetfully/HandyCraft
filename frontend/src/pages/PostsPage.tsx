import { useState } from "react";
import { useInfiniteQuery, useQueryClient } from "@tanstack/react-query";
import type { InfiniteData } from "@tanstack/react-query";
import { Alert, Box, Button, CircularProgress } from "@mui/material";
import { useLocation, useSearchParams } from "react-router";
import PostList from "../components/PostList";
import CityFilter from "../components/CityFilter";
import PostTypeFilter from "../components/PostTypeFilter";
import { getPosts, type FeedPage } from "../api/posts";
import type { PostType } from "../api/types";
import "./PostsPage.css";

export default function PostsPage() {
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  const queryClient = useQueryClient();
  const requestedType = searchParams.get("type");
  const selectedType: PostType | "" =
    requestedType === "idea" ||
    requestedType === "order" ||
    requestedType === "product"
      ? requestedType
      : "";
  const [selectedCity, setSelectedCity] = useState("");
  const handleTypeChange = (value: PostType | "") => {
    const nextSearchParams = new URLSearchParams(searchParams);
    if (value) {
      nextSearchParams.set("type", value);
    } else {
      nextSearchParams.delete("type");
    }
    setSearchParams(nextSearchParams);
  };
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
    queryKey: ["posts", selectedType, selectedCity],
    initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam, signal }) =>
      getPosts(
        {
          cursor: pageParam,
          limit: 5,
          type: selectedType || undefined,
          city: selectedCity || undefined,
        },
        signal,
      ),
    getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,
  });

  const cachedPostQueries =
    queryClient.getQueriesData<InfiniteData<FeedPage>>({
      queryKey: ["posts"],
    });
  const availableCities = [
    ...new Set(
      cachedPostQueries.flatMap(([, cachedData]) =>
        cachedData?.pages.flatMap((page) =>
          page.items.flatMap((post) =>
            post.author.city ? [post.author.city] : [],
          ),
        ) ?? [],
      ),
    ),
  ].sort((a, b) => a.localeCompare(b, "ru"));

  const postFilters = (
    <div className="post-filters">
      <PostTypeFilter value={selectedType} onChange={handleTypeChange} />
      <CityFilter
        cities={availableCities}
        value={selectedCity}
        onChange={setSelectedCity}
      />
    </div>
  );

  if (isPending) {
    return (
      <main className="main">
        {registrationAlert}
        {postFilters}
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
      {postFilters}
      {posts.length > 0 ? (
        <PostList posts={posts} />
      ) : (
        <Alert severity="info">По выбранным фильтрам публикаций нет.</Alert>
      )}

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
