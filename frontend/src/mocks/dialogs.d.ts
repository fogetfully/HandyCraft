import type { Dialog, Message, Page } from "../api/types";

export const dialog: Dialog;
export const dialogCompleted: Dialog;
export const dialogsPage: Page<Dialog>;
export const messages: Message[];
export const messagesPage: Page<Message>;
export const readResponse: { unreadCount: number };
