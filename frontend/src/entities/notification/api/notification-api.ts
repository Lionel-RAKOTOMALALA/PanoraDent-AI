import { httpClient } from "@/shared/api";

import { normalizePage } from "../model/notification";
import type { NotificationPage, NotificationPageDto, NotificationQuery } from "../model/types";

/** `GET /moi/notifications` — les plus récentes et le compte des non lues. */
export async function fetchNotifications({ avant, limite = 20 }: NotificationQuery = {}): Promise<NotificationPage> {
  const { data } = await httpClient.get<NotificationPageDto>("/moi/notifications", { params: { limite, ...(avant ? { avant } : {}) } });
  return normalizePage(data);
}

export async function markNotificationRead(id: string): Promise<void> {
  await httpClient.post(`/moi/notifications/${encodeURIComponent(id)}/lue`);
}

export async function markAllNotificationsRead(): Promise<number> {
  const { data } = await httpClient.post<{ marquees: number }>("/moi/notifications/lues");
  return data.marquees;
}
