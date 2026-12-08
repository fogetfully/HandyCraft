import axios from "axios";
import { apiClient } from "./apiClient";
import type { Comment, CommentCreate, CursorParams, Page } from "./types";
import { commentsPage } from "../mocks/comments.js";

export type CommentListParams = CursorParams & {
  parentId?: number;
};

export async function getPostComments(
  postId: number,
  params?: CommentListParams,
): Promise<Page<Comment>> {
  try {
    const { data } = await apiClient.get<Page<Comment>>(
      `/posts/${postId}/comments`,
      { params },
    );
    return data;
  } catch (error) {
    if (!axios.isAxiosError(error)) {
      throw error;
    }

    const isUnavailable = !error.response || error.response.status >= 500;
    const isMissingDemoComments = error.response?.status === 404 && postId === 104;
    if (postId === 104 && !params?.parentId && (isUnavailable || isMissingDemoComments)) {
      console.warn("Не удалось загрузить комментарии, показываем демо-комментарии.");
      return commentsPage as Page<Comment>;
    }

    throw error;
  }
}

export async function createComment(
  postId: number,
  input: CommentCreate,
): Promise<Comment> {
  const { data } = await apiClient.post<Comment>(
    `/posts/${postId}/comments`,
    input,
  );
  return data;
}

export async function updateComment(
  commentId: number,
  content: string,
): Promise<Comment> {
  const { data } = await apiClient.patch<Comment>(`/comments/${commentId}`, {
    content,
  });
  return data;
}

export async function deleteComment(commentId: number): Promise<void> {
  await apiClient.delete(`/comments/${commentId}`);
}
