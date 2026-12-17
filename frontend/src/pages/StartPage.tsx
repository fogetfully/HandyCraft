import { useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  Box,
  Button,
  Card,
  CardActions,
  CardContent,
  Container,
  IconButton,
  Skeleton,
  Stack,
  Typography,
} from "@mui/material";
import { Link } from "react-router";
import { getPosts } from "../api/posts";
import type { Post, PostType } from "../api/types";

const inspirationCards = [
  {
    title: "Керамика",
    image: "/home_page_ceramic.jpg",
    backgroundColor: "var(--header-nav-bg)",
    top: "1%",
    left: "0%",
    width: "27.3%",
    height: "47.8%",
    rotation: "-1deg",
    zIndex: 1,
  },
  {
    title: "Вязание",
    image: "/home_page_knitted.jpg",
    backgroundColor: "var(--bg)",
    top: "calc(10.9% - 25px)",
    left: "29.5%",
    width: "39.4%",
    height: "78.3%",
    rotation: "0.8deg",
    zIndex: 3,
  },
  {
    title: "Пэчворк",
    image: "/home_page_patchwork.jpg",
    backgroundColor: "var(--header-logo-bg)",
    top: "48%",
    left: "1.5%",
    width: "25.8%",
    height: "52%",
    rotation: "1.5deg",
    zIndex: 2,
  },
  {
    title: "Украшения",
    image: "/home_page_Bijouterie.jpg",
    backgroundColor: "var(--accent)",
    top: "-75px",
    left: "71.2%",
    width: "28.8%",
    height: "37%",
    rotation: "-0.7deg",
    zIndex: 1,
  },
  {
    title: "Тафтинг",
    image: "/home_page_tafting.jpg",
    backgroundColor: "var(--header-nav-border)",
    top: "calc(48% - 85px)",
    left: "71.2%",
    width: "28.8%",
    height: "41.3%",
    rotation: "-1.5deg",
    zIndex: 2,
  },
];

const formats: Array<{
  title: string;
  description: string;
  buttonLabel: string;
  type: PostType;
}> = [
  {
    title: "Черпайте идеи",
    description:
      "Находите вдохновение, схемы, референсы и мастер-классы от других авторов.",
    buttonLabel: "Смотреть идеи",
    type: "idea",
  },
  {
    title: "Покупайте ручную работу",
    description:
      "Выбирайте уникальные готовые изделия, созданные руками мастеров с душой.",
    buttonLabel: "Перейти к товарам",
    type: "product",
  },
  {
    title: "Выполняйте заказы",
    description:
      "Берите индивидуальные заказы, пробуйте новые техники и монетизируйте хобби.",
    buttonLabel: "Найти заказы",
    type: "order",
  },
];

const postTypeLabels: Record<PostType, string> = {
  idea: "Идея",
  product: "Товар",
  order: "Заказ",
};

const cardSurface = {
  bgcolor: "var(--surface-card)",
  border: "1px solid var(--header-nav-border)",
  borderRadius: "20px",
  boxShadow: "none",
  color: "var(--text)",
  fontFamily: "var(--sans)",
};

function PostPreviewCard({ post }: { post: Post }) {
  const imageUrl = post.images[0]?.url;

  return (
    <Card
      component={Link}
      to={`/posts/${post.id}`}
      elevation={0}
      sx={{
        ...cardSurface,
        display: "flex",
        flex: { xs: "0 0 calc((100% - 16px) / 1.3)", md: "0 0 calc((100% - 32px) / 3)", lg: "0 0 calc((100% - 64px) / 5)" },
        flexDirection: "column",
        minWidth: 0,
        overflow: "hidden",
        scrollSnapAlign: "start",
        textAlign: "left",
        textDecoration: "none",
        transition: "background-color 0.15s ease, border-color 0.15s ease",
        "&:hover, &:focus, &:focus-visible": {
          borderColor: "var(--header-logo-bg)",
          boxShadow: "none",
        },
      }}
    >
      {imageUrl ? (
        <Box
          component="img"
          src={imageUrl}
          alt={post.title}
          sx={{ width: "100%", height: 190, objectFit: "cover" }}
        />
      ) : (
        <Box
          aria-label="Изображение пока не добавлено"
          sx={{
            height: 190,
            bgcolor: "var(--header-nav-border)",
          }}
        />
      )}
      <CardContent sx={{ flexGrow: 1, p: 2 }}>
        <Typography
          component="span"
          sx={{
            display: "inline-block",
            bgcolor: "var(--header-logo-bg)",
            borderRadius: "9999px",
            color: "var(--surface-card)",
            fontSize: 12,
            fontWeight: 600,
            mb: 1,
            px: 1.25,
            py: 0.25,
          }}
        >
          {postTypeLabels[post.type]}
        </Typography>
        <Typography
          component="h3"
          sx={{
            color: "var(--text-h)",
            fontFamily: "var(--sans)",
            fontSize: 16,
            fontWeight: 600,
            lineHeight: 1.35,
            overflow: "hidden",
            textOverflow: "ellipsis",
            display: "-webkit-box",
            WebkitLineClamp: 2,
            WebkitBoxOrient: "vertical",
          }}
        >
          {post.title}
        </Typography>
      </CardContent>
    </Card>
  );
}

export default function StartPage() {
  const railRef = useRef<HTMLDivElement>(null);
  const [railScrollState, setRailScrollState] = useState({
    canScrollLeft: false,
    canScrollRight: false,
  });
  const { data, isError, isPending } = useQuery({
    queryKey: ["home-preview-posts"],
    queryFn: ({ signal }) => getPosts({ limit: 10 }, signal),
  });
  const posts = data?.items ?? [];

  useEffect(() => {
    const rail = railRef.current;
    if (!rail) return;

    const updateRailState = () => {
      const nextState = {
        canScrollLeft: rail.scrollLeft > 1,
        canScrollRight:
          rail.scrollLeft + rail.clientWidth < rail.scrollWidth - 1,
      };
      setRailScrollState(nextState);
    };

    const frame = window.requestAnimationFrame(updateRailState);
    rail.addEventListener("scroll", updateRailState);
    window.addEventListener("resize", updateRailState);

    return () => {
      window.cancelAnimationFrame(frame);
      rail.removeEventListener("scroll", updateRailState);
      window.removeEventListener("resize", updateRailState);
    };
  }, [isPending, posts.length]);

  const scrollRail = (direction: -1 | 1) => {
    if (!railRef.current) return;
    const rail = railRef.current;
    rail.scrollBy({
      left: direction * railRef.current.clientWidth * 0.8,
      behavior: "smooth",
    });
    window.requestAnimationFrame(() => {
      setRailScrollState({
        canScrollLeft: rail.scrollLeft > 1,
        canScrollRight:
          rail.scrollLeft + rail.clientWidth < rail.scrollWidth - 1,
      });
    });
  };

  return (
    <Box component="main" sx={{ bgcolor: "var(--bg)", fontFamily: "var(--sans)" }}>
      <Box
        component="section"
        sx={{
          alignItems: "center",
          display: "flex",
          minHeight: "calc(100svh - 80px)",
          py: { xs: 3, md: 0 },
        }}
      >
        <Container
          maxWidth={false}
          sx={{
            maxWidth: "var(--page-max-width)",
            px: "var(--page-padding-x)",
          }}
        >
          <Box
            sx={{
              alignItems: "center",
              display: "grid",
              gap: { xs: 5, md: 6 },
              gridTemplateColumns: { xs: "1fr", md: "minmax(0, 5fr) minmax(0, 7fr)" },
            }}
          >
            <Stack spacing={3} sx={{ alignItems: { xs: "center", md: "flex-start" }, textAlign: { xs: "center", md: "left" } }}>
              <Typography
                component="h1"
                sx={{
                  color: "var(--text-h)",
                  fontFamily: "var(--heading)",
                  fontSize: "clamp(1.5rem, 3.2vw, 3.1rem)",
                  fontWeight: 800,
                  letterSpacing: "0.02em",
                  lineHeight: 1.15,
                  maxWidth: 650,
                  textTransform: "uppercase",
                }}
              >
                <Box
                  component="span"
                  sx={{
                    display: "block",
                    fontWeight: 800,
                    whiteSpace: "nowrap",
                  }}
                >
                  ТВОЁ
                </Box>
                <Box
                  component="span"
                  sx={{
                    display: "block",
                    fontWeight: 800,
                    whiteSpace: "nowrap",
                  }}
                >
                  МАСТЕРСТВО
                </Box>
                <Box
                  component="span"
                  sx={{
                    display: "block",
                    fontWeight: 800,
                    whiteSpace: "nowrap",
                  }}
                >
                  НАЧИНАЕТСЯ С
                </Box>
                <Box
                  component="span"
                  sx={{
                    color: "var(--header-logo-bg)",
                    display: "block",
                    fontFamily: "var(--header-logo-font)",
                    fontWeight: 800,
                    letterSpacing: "0.06em",
                    whiteSpace: "nowrap",
                  }}
                >
                  HANDYCRAFT
                </Box>
              </Typography>
              <Typography
                sx={{
                  color: "var(--text)",
                  fontSize: { xs: 16, md: 18 },
                  fontWeight: 400,
                  maxWidth: 470,
                }}
              >
                Создавайте, находите вдохновение и делитесь любимым делом с
                сообществом мастеров.
              </Typography>
              <Stack
                direction={{ xs: "column", sm: "row" }}
                spacing={1.5}
                sx={{ alignItems: "center", pt: 1 }}
              >
                <Button
                  component={Link}
                  to="/register"
                  variant="contained"
                  disableElevation
                  sx={{
                    bgcolor: "var(--header-logo-bg)",
                    borderRadius: "9999px",
                    boxShadow: "none",
                    color: "var(--surface-card)",
                    fontFamily: "var(--sans)",
                    fontWeight: 600,
                    px: 3,
                    py: 1.2,
                    textTransform: "none",
                    transition: "background-color 0.15s ease, border-color 0.15s ease",
                    "&:hover": {
                      bgcolor: "var(--accent)",
                      boxShadow: "none",
                    },
                    "&:focus, &:focus-visible": { boxShadow: "none" },
                  }}
                >
                  Стать мастером
                </Button>
                <Button
                  component={Link}
                  to="/login"
                  variant="outlined"
                  disableElevation
                  sx={{
                    bgcolor: "var(--header-nav-bg)",
                    border: "1px solid var(--border)",
                    borderRadius: "9999px",
                    boxShadow: "none",
                    color: "var(--text-h)",
                    fontFamily: "var(--sans)",
                    fontWeight: 600,
                    px: 3,
                    py: 1.2,
                    textTransform: "none",
                    transition: "background-color 0.15s ease, border-color 0.15s ease",
                    "&:hover": {
                      bgcolor: "var(--header-tab-hover)",
                      borderColor: "var(--accent)",
                      boxShadow: "none",
                    },
                    "&:focus, &:focus-visible": { boxShadow: "none" },
                  }}
                >
                  Уже в сообществе
                </Button>
              </Stack>
            </Stack>

            <Box
              aria-label="Примеры работ сообщества"
              sx={{
                aspectRatio: "680 / 460",
                maxWidth: 680,
                mx: "auto",
                position: "relative",
                width: "100%",
              }}
            >
              {inspirationCards.map((item) => (
                <Box
                  key={item.title}
                  sx={{
                    backgroundColor: item.backgroundColor,
                    border: "1px solid var(--header-nav-border)",
                    borderRadius: "24px",
                    boxShadow: "none",
                    height: item.height,
                    left: item.left,
                    overflow: "hidden",
                    position: "absolute",
                    top: item.top,
                    transform: `rotate(${item.rotation})`,
                    width: item.width,
                    zIndex: item.zIndex,
                  }}
                >
                  <Box
                    component="img"
                    src={item.image}
                    alt={item.title}
                    sx={{
                      height: "100%",
                      inset: 0,
                      objectFit: "cover",
                      position: "absolute",
                      width: "100%",
                      borderRadius: "24px",
                    }}
                  />
                </Box>
              ))}
            </Box>
          </Box>
        </Container>
      </Box>

      <Container
        maxWidth={false}
        sx={{
          maxWidth: "var(--page-max-width)",
          px: "var(--page-padding-x)",
          pb: { xs: 6, md: 9 },
        }}
      >
        <Box
          component="section"
          aria-label="Возможности HandyCraft"
          sx={{
            display: "grid",
            gap: 2,
            gridTemplateColumns: { xs: "1fr", md: "repeat(3, minmax(0, 1fr))" },
          }}
        >
          {formats.map((format) => (
            <Card
              key={format.type}
              elevation={0}
              sx={{
                ...cardSurface,
                display: "flex",
                flexDirection: "column",
                justifyContent: "space-between",
                minHeight: 255,
                p: { xs: 2.5, md: 3 },
                textAlign: "left",
              }}
            >
              <CardContent sx={{ p: 0, "&:last-child": { pb: 0 } }}>
                <Typography
                  sx={{
                    color: "var(--accent)",
                    fontSize: 13,
                    fontWeight: 700,
                    letterSpacing: "0.08em",
                    mb: 1.25,
                    textTransform: "uppercase",
                  }}
                >
                  {format.type === "idea" ? "Идея" : format.type === "product" ? "Товар" : "Заказ"}
                </Typography>
                <Typography
                  component="h2"
                  sx={{
                    color: "var(--text-h)",
                    fontFamily: "var(--sans)",
                    fontSize: 23,
                    fontWeight: 750,
                    lineHeight: 1.2,
                    mb: 1.5,
                  }}
                >
                  {format.title}
                </Typography>
                <Typography sx={{ color: "var(--text)", lineHeight: 1.55 }}>
                  {format.description}
                </Typography>
              </CardContent>
              <CardActions sx={{ p: 0, pt: 3 }}>
                <Button
                  component={Link}
                  to={`/posts?type=${format.type}`}
                  disableElevation
                  sx={{
                    bgcolor: "var(--header-logo-bg)",
                    borderRadius: "9999px",
                    boxShadow: "none",
                    color: "var(--surface-card)",
                    fontFamily: "var(--sans)",
                    fontWeight: 600,
                    px: 2.25,
                    textTransform: "none",
                    transition: "background-color 0.15s ease, border-color 0.15s ease",
                    "&:hover": {
                      bgcolor: "var(--accent)",
                      boxShadow: "none",
                    },
                    "&:focus, &:focus-visible": { boxShadow: "none" },
                  }}
                >
                  {format.buttonLabel}
                </Button>
              </CardActions>
            </Card>
          ))}
        </Box>

        <Box component="section" aria-label="Свежие публикации" sx={{ mt: { xs: 7, md: 10 } }}>
          <Stack
            direction="row"
            sx={{ alignItems: "center", justifyContent: "space-between", mb: 2.5 }}
          >
            <Typography
              component="h2"
              sx={{
                color: "var(--text-h)",
                fontFamily: "var(--sans)",
                fontSize: { xs: 25, md: 32 },
                fontWeight: 900,
                letterSpacing: "normal",
              }}
            >
              Свежее в сообществе
            </Typography>
            <Stack direction="row" spacing={1} sx={{ display: { xs: "none", md: "flex" } }}>
              <IconButton
                aria-label="Прокрутить публикации влево"
                onClick={() => scrollRail(-1)}
                disabled={!railScrollState.canScrollLeft}
                sx={{
                  width: 40,
                  height: 40,
                  minWidth: 40,
                  padding: 0,
                  borderRadius: "50%",
                  flexShrink: 0,
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                  boxSizing: "border-box",
                  bgcolor: "var(--surface-card)",
                  border: "1px solid var(--border)",
                  color: "var(--text)",
                  transition:
                    "transform 180ms ease, background-color 180ms ease, border-color 180ms ease, color 180ms ease",
                  "&:hover:not(.Mui-disabled)": {
                    bgcolor: "var(--accent-bg)",
                    borderColor: "var(--accent)",
                    color: "var(--accent)",
                    transform: "translateY(-1px)",
                  },
                  "&:active:not(.Mui-disabled)": {
                    transform: "scale(0.96)",
                  },
                  "&.Mui-disabled": {
                    opacity: 0.55,
                    cursor: "default",
                  },
                  "&:focus-visible": {
                    outline: "2px solid var(--accent)",
                    outlineOffset: "2px",
                  },
                  "@media (prefers-reduced-motion: reduce)": {
                    transition: "none",
                    "&:hover:not(.Mui-disabled), &:active:not(.Mui-disabled)": {
                      transform: "none",
                    },
                  },
                }}
              >
                ‹
              </IconButton>
              <IconButton
                aria-label="Прокрутить публикации вправо"
                onClick={() => scrollRail(1)}
                disabled={!railScrollState.canScrollRight}
                sx={{
                  width: 40,
                  height: 40,
                  minWidth: 40,
                  padding: 0,
                  borderRadius: "50%",
                  flexShrink: 0,
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                  boxSizing: "border-box",
                  bgcolor: "var(--surface-card)",
                  border: "1px solid var(--border)",
                  color: "var(--text)",
                  transition:
                    "transform 180ms ease, background-color 180ms ease, border-color 180ms ease, color 180ms ease",
                  "&:hover:not(.Mui-disabled)": {
                    bgcolor: "var(--accent-bg)",
                    borderColor: "var(--accent)",
                    color: "var(--accent)",
                    transform: "translateY(-1px)",
                  },
                  "&:active:not(.Mui-disabled)": {
                    transform: "scale(0.96)",
                  },
                  "&.Mui-disabled": {
                    opacity: 0.55,
                    cursor: "default",
                  },
                  "&:focus-visible": {
                    outline: "2px solid var(--accent)",
                    outlineOffset: "2px",
                  },
                  "@media (prefers-reduced-motion: reduce)": {
                    transition: "none",
                    "&:hover:not(.Mui-disabled), &:active:not(.Mui-disabled)": {
                      transform: "none",
                    },
                  },
                }}
              >
                ›
              </IconButton>
            </Stack>
          </Stack>

          <Box
            ref={railRef}
            sx={{
              display: "flex",
              gap: 2,
              overflowX: "auto",
              pt: 1,
              pb: 2,
              scrollBehavior: "smooth",
              scrollSnapType: "x mandatory",
              scrollbarWidth: "none",
              msOverflowStyle: "none",
              "&::-webkit-scrollbar": { display: "none" },
              "& > *": { scrollSnapAlign: "start" },
            }}
          >
            {isPending &&
              Array.from({ length: 10 }, (_, index) => (
                <Card
                  key={`preview-skeleton-${index}`}
                  elevation={0}
                  sx={{
                    ...cardSurface,
                    flex: {
                      xs: "0 0 calc((100% - 16px) / 1.3)",
                      md: "0 0 calc((100% - 32px) / 3)",
                      lg: "0 0 calc((100% - 64px) / 5)",
                    },
                    overflow: "hidden",
                  }}
                >
                  <Skeleton animation={false} variant="rectangular" height={190} />
                  <CardContent>
                    <Skeleton animation={false} width="35%" />
                    <Skeleton animation={false} width="85%" />
                  </CardContent>
                </Card>
              ))}

            {isError && (
              <Card elevation={0} sx={{ ...cardSurface, minWidth: 260, p: 2.5, textAlign: "left" }}>
                <Typography sx={{ color: "var(--text-h)", fontWeight: 700 }}>
                  Не удалось загрузить публикации
                </Typography>
                <Typography sx={{ color: "var(--text)", mt: 0.5 }}>
                  Попробуйте посмотреть все работы сообщества.
                </Typography>
              </Card>
            )}

            {!isPending && !isError && posts.length === 0 && (
              <Card elevation={0} sx={{ ...cardSurface, minWidth: 260, p: 2.5, textAlign: "left" }}>
                <Typography sx={{ color: "var(--text-h)", fontWeight: 700 }}>
                  Здесь скоро появятся публикации
                </Typography>
                <Typography sx={{ color: "var(--text)", mt: 0.5 }}>
                  А пока загляните в ленту сообщества.
                </Typography>
              </Card>
            )}

            {!isError && posts.map((post) => <PostPreviewCard key={post.id} post={post} />)}

            {!isPending && (
              <Card
                component={Link}
                to="/posts"
                elevation={0}
                sx={{
                  ...cardSurface,
                  alignItems: "center",
                  display: "flex",
                  flex: {
                    xs: "0 0 calc((100% - 16px) / 1.3)",
                    md: "0 0 calc((100% - 32px) / 3)",
                    lg: "0 0 calc((100% - 64px) / 5)",
                  },
                  justifyContent: "center",
                  alignSelf: "stretch",
                  minHeight: 300,
                  p: 3,
                  gap: 1.5,
                  scrollSnapAlign: "start",
                  border: "1px solid var(--border)",
                  bgcolor: "var(--surface-card)",
                  flexDirection: "column",
                  textAlign: "center",
                  textDecoration: "none",
                  transition:
                    "transform 180ms cubic-bezier(0.2, 0, 0, 1), border-color 180ms ease",
                  "&:hover": {
                    transform: "translateY(-3px)",
                    borderColor: "var(--accent)",
                  },
                  "&:hover .start-all-card__title": {
                    color: "var(--accent)",
                  },
                  "&:hover .start-all-card__circle": {
                    bgcolor: "var(--accent)",
                  },
                  "&:hover .start-all-card__icon": {
                    color: "var(--surface-card)",
                    transform: "translateX(4px)",
                  },
                  "&:active": {
                    transform: "translateY(0) scale(0.99)",
                  },
                  "&:focus-visible": {
                    outline: "2px solid var(--accent)",
                    outlineOffset: "2px",
                  },
                  "@media (prefers-reduced-motion: reduce)": {
                    transition: "none",
                    "&:hover, &:active": {
                      transform: "none",
                    },
                    "&:hover .start-all-card__icon": {
                      transform: "none",
                    },
                  },
                }}
              >
                <Box
                  className="start-all-card__circle"
                  sx={{
                    width: 54,
                    height: 54,
                    display: "grid",
                    placeItems: "center",
                    borderRadius: "50%",
                    bgcolor: "var(--accent-bg)",
                    border: "1px solid var(--accent-border)",
                    transition: "background-color 180ms ease",
                  }}
                >
                  <Box
                    component="svg"
                    className="start-all-card__icon"
                    aria-hidden="true"
                    viewBox="0 0 24 24"
                    sx={{
                      width: 20,
                      height: 20,
                      color: "var(--accent)",
                      fill: "none",
                      transition: "transform 180ms ease, color 180ms ease",
                    }}
                  >
                    <path
                      d="M5 12h14m-5-5 5 5-5 5"
                      stroke="currentColor"
                      strokeWidth="1.8"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </Box>
                </Box>
                <Typography
                  className="start-all-card__title"
                  component="span"
                  sx={{
                    color: "var(--text-h)",
                    fontSize: 18,
                    fontWeight: 600,
                    transition: "color 180ms ease",
                  }}
                >
                  Посмотреть все
                </Typography>
                <Typography
                  component="span"
                  sx={{
                    maxWidth: 180,
                    color: "var(--text-muted)",
                    fontSize: 14,
                    fontWeight: 400,
                    lineHeight: 1.45,
                  }}
                >
                  Все идеи, заказы и товары сообщества
                </Typography>
              </Card>
            )}
          </Box>
        </Box>
      </Container>
    </Box>
  );
}