import { apiClient } from "./apiClient";
import type { CursorParams, Me, Page, Post, User, UserUpdate } from "./types";

export async function getMyProfile(): Promise<Me> {
  const { data } = await apiClient.get<Me>("/users/me");
  return data;
}

export async function updateMyProfile(input: UserUpdate): Promise<Me> {
  const { data } = await apiClient.patch<Me>("/users/me", input);
  return data;
}

export async function deleteMyProfile(): Promise<void> {
  await apiClient.delete("/users/me");
}

export async function getMyBookmarks(
  params?: CursorParams,
): Promise<Page<Post>> {
  const { data } = await apiClient.get<Page<Post>>("/users/me/bookmarks", {
    params,
  });
  return data;
}

export async function getUser(userId: number): Promise<User> {
  const { data } = await apiClient.get<User>(`/users/${userId}`);
  return data;
}

export async function updateUser(
  userId: number,
  input: UserUpdate,
): Promise<User> {
  const { data } = await apiClient.patch<User>(`/users/${userId}`, input);
  return data;
}

export async function deleteUser(userId: number): Promise<void> {
  await apiClient.delete(`/users/${userId}`);
}
