import axios from "axios";
import { apiClient, useFrontendMocks } from "./apiClient";
import { posts as demoPosts } from "../mocks/posts.js";
import type {
  CursorParams,
  LikeState,
  Page,
  Post,
  PostCreate,
  PostStatus,
  PostType,
  PostUpdate,
} from "./types";

export type FeedPage = Page<Post> & {
  source?: "demo";
};

export type PostListParams = CursorParams & {
  type?: PostType;
  city?: string;
};

export type UserPostParams = CursorParams & {
  type?: PostType;
  status?: PostStatus;
};

export async function getPosts(
  params?: PostListParams,
  signal?: AbortSignal,
): Promise<FeedPage> {
  if (useFrontendMocks) {
    return {
      items: demoPosts.filter((post) => {
        const matchesType = !params?.type || post.type === params.type;
        const matchesCity =
          !params?.city || post.author.city === params.city;
        return matchesType && matchesCity;
      }),
      nextCursor: null,
      source: "demo",
    };
  }

  try {
    const { data } = await apiClient.get<FeedPage>("/posts", { params, signal });
    return data;
  } catch (error) {
    if (signal?.aborted) {
      throw error;
    }

    if (
      !axios.isAxiosError(error) ||
      (error.response && error.response.status < 500)
    ) {
      throw error;
    }

    console.warn("Не удалось загрузить ленту с сервера, показываем демо-публикации.");
    return {
      items: demoPosts,
      nextCursor: null,
      source: "demo",
    };
  }
}

export async function getPost(
  postId: number,
  signal?: AbortSignal,
): Promise<Post> {
  if (useFrontendMocks) {
    const demoPost = demoPosts.find((post) => post.id === postId);
    if (!demoPost) {
      throw new Error(`Демо-публикация ${postId} не найдена.`);
    }
    return demoPost;
  }

  try {
    const { data } = await apiClient.get<Post>(`/posts/${postId}`, { signal });
    return data;
  } catch (error) {
    if (signal?.aborted) {
      throw error;
    }

    if (!axios.isAxiosError(error)) {
      throw error;
    }

    const demoPost = demoPosts.find((post) => post.id === postId);
    const isUnavailable = !error.response || error.response.status >= 500;
    if (!isUnavailable && error.response?.status !== 404) {
      throw error;
    }

    if (!demoPost) {
      throw error;
    }

    console.warn("Не удалось загрузить публикацию с сервера, показываем демо-публикацию.");
    return demoPost;
  }
}

export async function getUserPosts(
  userId: number,
  params?: UserPostParams,
): Promise<FeedPage> {
  const { data } = await apiClient.get<FeedPage>(`/users/${userId}/posts`, {
    params,
  });
  return data;
}

export async function createPost(input: PostCreate): Promise<Post> {
  const { data } = await apiClient.post<Post>("/posts", input);
  return data;
}

export async function updatePost(
  postId: number,
  input: PostUpdate,
): Promise<Post> {
  const { data } = await apiClient.patch<Post>(`/posts/${postId}`, input);
  return data;
}

export async function deletePost(postId: number): Promise<void> {
  await apiClient.delete(`/posts/${postId}`);
}

export async function likePost(postId: number): Promise<LikeState> {
  const { data } = await apiClient.put<LikeState>(`/posts/${postId}/like`);
  return data;
}

export async function unlikePost(postId: number): Promise<LikeState> {
  const { data } = await apiClient.delete<LikeState>(`/posts/${postId}/like`);
  return data;
}

export async function bookmarkPost(postId: number): Promise<void> {
  await apiClient.put(`/posts/${postId}/bookmark`);
}

export async function unbookmarkPost(postId: number): Promise<void> {
  await apiClient.delete(`/posts/${postId}/bookmark`);
}
