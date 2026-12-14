import { apiClient } from "./apiClient";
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

export type FeedPage = Page<Post>;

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
  const { data } = await apiClient.get<FeedPage>("/posts", { params, signal });
  return data;
}

export async function getPost(postId: number): Promise<Post> {
  const { data } = await apiClient.get<Post>(`/posts/${postId}`);
  return data;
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
