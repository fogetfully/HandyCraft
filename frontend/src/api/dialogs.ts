import { apiClient } from "./apiClient";
import type {
  CursorParams,
  Dialog,
  Message,
  MessageCreate,
  Page,
} from "./types";

export type MessagePage = Page<Message>;

export async function getDialogs(
  params?: CursorParams,
): Promise<Page<Dialog>> {
  const { data } = await apiClient.get<Page<Dialog>>("/dialogs", { params });
  return data;
}

export async function getDialog(dialogId: number): Promise<Dialog> {
  const { data } = await apiClient.get<Dialog>(`/dialogs/${dialogId}`);
  return data;
}

export async function deleteDialog(dialogId: number): Promise<void> {
  await apiClient.delete(`/dialogs/${dialogId}`);
}

export async function getMessages(
  dialogId: number,
  params?: CursorParams,
): Promise<MessagePage> {
  const { data } = await apiClient.get<MessagePage>(
    `/dialogs/${dialogId}/messages`,
    { params },
  );
  return data;
}

export async function sendMessage(
  dialogId: number,
  input: MessageCreate,
): Promise<Message> {
  const { data } = await apiClient.post<Message>(
    `/dialogs/${dialogId}/messages`,
    input,
  );
  return data;
}

export async function startDialog(
  postId: number,
  firstMessage: MessageCreate,
): Promise<Dialog> {
  const { data } = await apiClient.post<Dialog>(
    `/posts/${postId}/dialogs`,
    firstMessage,
  );
  return data;
}

export async function markDialogRead(
  dialogId: number,
  upToMessageId: number,
): Promise<{ unreadCount: number }> {
  const { data } = await apiClient.post<{ unreadCount: number }>(
    `/dialogs/${dialogId}/read`,
    { upToMessageId },
  );
  return data;
}

export async function confirmDialogCompletion(
  dialogId: number,
): Promise<Dialog> {
  const { data } = await apiClient.post<Dialog>(
    `/dialogs/${dialogId}/completion`,
  );
  return data;
}
