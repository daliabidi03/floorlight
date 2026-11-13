/** Le message poussé sur /user/queue/notifications (EXT-53) : la notification et le nombre de non lues. */
export interface NotificationMessage {
  id: string;
  type: string;
  title: string;
  body: string;
  link: string | null;
  /** Ce qui s'est passé, en une ligne (EXT-101) ; absent d'un message d'avant ce champ. */
  summary?: string;
  unreadCount: number;
}

/** Message WebSocket → notification ; un message incomplet est ignoré. */
export function parseNotificationMessage(body: string): NotificationMessage | null {
  try {
    const message: unknown = JSON.parse(body);
    if (
      typeof message === "object" &&
      message !== null &&
      "id" in message &&
      typeof message.id === "string" &&
      "title" in message &&
      typeof message.title === "string" &&
      "unreadCount" in message &&
      typeof message.unreadCount === "number"
    ) {
      return message as NotificationMessage;
    }
    return null;
  } catch {
    return null;
  }
}
