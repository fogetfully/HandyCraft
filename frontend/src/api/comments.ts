import { apiClient } from "./apiClient";
import type { Comment, CommentCreate, CursorParams, Page } from "./types";

export type CommentListParams = CursorParams & {
  parentId?: number;
};

export async function getPostComments(
  postId: number,
  params?: CommentListParams,
): Promise<Page<Comment>> {
  const { data } = await apiClient.get<Page<Comment>>(
    `/posts/${postId}/comments`,
    { params },
  );
  return data;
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
