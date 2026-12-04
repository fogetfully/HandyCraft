import { apiClient } from "./apiClient";
import type { CursorParams, Page, Review } from "./types";

export async function getUserReviews(
  userId: number,
  params?: CursorParams,
): Promise<Page<Review>> {
  const { data } = await apiClient.get<Page<Review>>(
    `/users/${userId}/reviews`,
    { params },
  );
  return data;
}

export async function createDialogReview(
  dialogId: number,
  content: string,
): Promise<Review> {
  const { data } = await apiClient.post<Review>(
    `/dialogs/${dialogId}/reviews`,
    { content },
  );
  return data;
}

export async function updateReview(
  reviewId: number,
  content: string,
): Promise<Review> {
  const { data } = await apiClient.patch<Review>(`/reviews/${reviewId}`, {
    content,
  });
  return data;
}

export async function deleteReview(reviewId: number): Promise<void> {
  await apiClient.delete(`/reviews/${reviewId}`);
}
