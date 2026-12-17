import { apiClient, useFrontendMocks } from "./apiClient";
import {
  dialog,
  dialogCompleted,
  messages,
  readResponse,
} from "../mocks/dialogs.js";
import { posts } from "../mocks/posts.js";
import { me } from "../mocks/users.js";
import { mockUploadedImages } from "./images";
import type {
  CursorParams,
  Dialog,
  Image,
  Message,
  MessageCreate,
  Page,
} from "./types";

export type MessagePage = Page<Message>;

const mockDialogs = new Map<number, Dialog>([[dialog.id, dialog]]);
const mockMessages = new Map<number, Message[]>([
  [dialog.id, messages],
]);

function getMockDialog(dialogId: number): Dialog {
  const mockDialog = mockDialogs.get(dialogId);
  if (!mockDialog) {
    throw new Error("Диалог не найден");
  }
  return mockDialog;
}

export async function getDialogs(
  params?: CursorParams,
): Promise<Page<Dialog>> {
  if (useFrontendMocks) {
    return {
      items: [...mockDialogs.values()],
      nextCursor: null,
    };
  }

  const { data } = await apiClient.get<Page<Dialog>>("/dialogs", { params });
  return data;
}

export async function getDialog(dialogId: number): Promise<Dialog> {
  if (useFrontendMocks) {
    return getMockDialog(dialogId);
  }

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
  if (useFrontendMocks) {
    getMockDialog(dialogId);
    return {
      items: mockMessages.get(dialogId) ?? [],
      nextCursor: null,
    };
  }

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
  if (useFrontendMocks) {
    const mockDialog = getMockDialog(dialogId);
    const dialogMessages = mockMessages.get(dialogId) ?? [];
    const message: Message = {
      id: Math.max(...dialogMessages.map((item) => item.id), 0) + 1,
      dialogId,
      sender: me,
      content: input.content?.trim() || null,
      images: (input.imageIds ?? [])
        .map((imageId) => mockUploadedImages.get(imageId))
        .filter((image): image is Image => Boolean(image)),
      isRead: false,
      createdAt: new Date().toISOString(),
    };
    dialogMessages.unshift(message);
    mockMessages.set(dialogId, dialogMessages);
    mockDialog.lastMessage = message;
    mockDialog.lastActivityAt = message.createdAt;
    return message;
  }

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
  if (useFrontendMocks) {
    const post = posts.find((item) => item.id === postId);
    if (!post || (post.type !== "order" && post.type !== "product")) {
      throw new Error("Публикация для диалога не найдена");
    }

    const mockDialogId = 10000 + post.id;
    const existingDialog = mockDialogs.get(mockDialogId);
    if (existingDialog) {
      return existingDialog;
    }

    const now = new Date().toISOString();
    const mockDialog: Dialog = {
      id: mockDialogId,
      post: {
        id: post.id,
        type: post.type,
        title: post.title,
      },
      peer: post.author,
      myRole: post.type === "order" ? "customer" : "buyer",
      lastMessage: null,
      unreadCount: 0,
      completion: {
        confirmedByMe: false,
        confirmedByPeer: false,
        completed: false,
      },
      createdAt: now,
      lastActivityAt: now,
    };

    mockDialogs.set(mockDialogId, mockDialog);
    mockMessages.set(mockDialogId, []);
    return mockDialog;
  }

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
  if (useFrontendMocks) {
    getMockDialog(dialogId).unreadCount = 0;
    return readResponse;
  }

  const { data } = await apiClient.post<{ unreadCount: number }>(
    `/dialogs/${dialogId}/read`,
    { upToMessageId },
  );
  return data;
}

export async function confirmDialogCompletion(
  dialogId: number,
): Promise<Dialog> {
  if (useFrontendMocks) {
    const mockDialog = getMockDialog(dialogId);
    mockDialog.completion = dialogCompleted.completion;
    return mockDialog;
  }

  const { data } = await apiClient.post<Dialog>(
    `/dialogs/${dialogId}/completion`,
  );
  return data;
}
