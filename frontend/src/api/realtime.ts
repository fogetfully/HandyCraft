import { apiClient, getAccessToken } from "./apiClient";
import type {
  DialogCreatedEvent,
  DialogDeletedEvent,
  DialogUpdatedEvent,
  MessageCreatedEvent,
  MessagesReadEvent,
  RealtimeEvent,
} from "./types";

type SubscribeToEventsOptions = {
  onEvent: (event: RealtimeEvent) => void;
  lastEventId?: string;
  signal?: AbortSignal;
};

export async function subscribeToEvents({
  onEvent,
  lastEventId,
  signal,
}: SubscribeToEventsOptions): Promise<void> {
  const headers = new Headers({ Accept: "text/event-stream" });
  const token = getAccessToken();

  if (token) {
    headers.set("Authorization", `Bearer ${token}`);
  }
  if (lastEventId) {
    headers.set("Last-Event-ID", lastEventId);
  }

  const response = await fetch(apiClient.getUri({ url: "/events" }), {
    headers,
    credentials: "include",
    signal,
  });
  if (!response.ok) {
    throw new Error(`GET /events: HTTP ${response.status}`);
  }
  if (!response.body) {
    throw new Error("GET /events: response has no readable body");
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";

  const dispatchFrame = (frame: string): void => {
    let eventType = "";
    let id: string | undefined;
    const dataLines: string[] = [];

    for (const line of frame.split(/\r?\n/)) {
      if (!line || line.startsWith(":")) continue;
      const separator = line.indexOf(":");
      const field = separator < 0 ? line : line.slice(0, separator);
      const value = separator < 0 ? "" : line.slice(separator + 1).replace(/^ /, "");

      if (field === "event") eventType = value;
      if (field === "id") id = value;
      if (field === "data") dataLines.push(value);
    }

    if (dataLines.length === 0) return;

    const data: unknown = JSON.parse(dataLines.join("\n"));
    let event: RealtimeEvent;

    switch (eventType) {
      case "message.created":
        event = { id, type: eventType, data: data as MessageCreatedEvent };
        break;
      case "messages.read":
        event = { id, type: eventType, data: data as MessagesReadEvent };
        break;
      case "dialog.created":
        event = { id, type: eventType, data: data as DialogCreatedEvent };
        break;
      case "dialog.updated":
        event = { id, type: eventType, data: data as DialogUpdatedEvent };
        break;
      case "dialog.deleted":
        event = { id, type: eventType, data: data as DialogDeletedEvent };
        break;
      default:
        throw new Error(`Unsupported event type: ${eventType}`);
    }

    onEvent(event);
  };

  while (true) {
    const { done, value } = await reader.read();
    buffer += decoder.decode(value, { stream: !done });

    let separator = buffer.search(/\r?\n\r?\n/);
    while (separator >= 0) {
      const delimiter = buffer.slice(separator).match(/^\r?\n\r?\n/)?.[0];
      if (!delimiter) break;
      dispatchFrame(buffer.slice(0, separator));
      buffer = buffer.slice(separator + delimiter.length);
      separator = buffer.search(/\r?\n\r?\n/);
    }

    if (done) {
      if (buffer.trim()) dispatchFrame(buffer);
      return;
    }
  }
}
