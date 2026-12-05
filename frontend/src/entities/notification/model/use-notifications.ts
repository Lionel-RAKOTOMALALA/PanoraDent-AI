import { useEffect, useRef } from "react";
import { create } from "zustand";
import { useShallow } from "zustand/react/shallow";

import { API_BASE_URL } from "@/shared/config";

import { fetchNotifications, markAllNotificationsRead, markNotificationRead } from "../api/notification-api";
import { CloseCode, mergeIncoming, parseStreamMessage, reconnectDelay, streamUrl } from "./notification";
import type { NotificationState, NotificationStreamOptions } from "./types";

const VIDE: Pick<NotificationState, "items" | "unread" | "next" | "loading" | "connected" | "enabled"> = { items: [], unread: 0, next: null, loading: false, connected: false, enabled: false };

/**
 * Centre de notifications de l'utilisateur (store Zustand, sprint 13) : liste,
 * compte des non lues, état du flux. Le flux lui-même (WebSocket) est ouvert
 * par `useNotificationStream`, une seule fois pour toute l'application.
 */
export const useNotificationStore = create<NotificationState>()((set, get) => ({
  ...VIDE,

  reset: () => set(VIDE),

  /** Relit la liste ; `false` si le serveur ne répond pas (session finie, panne). */
  reload: async () => {
    try {
      const page = await fetchNotifications();
      set(page);
      return true;
    } catch {
      return false;
    }
  },

  /** Message du flux : compte des non lues, et la notification arrivée en tête de liste. */
  receive: (m) => set((s) => ({ unread: m.unread, items: m.notification ? mergeIncoming(s.items, m.notification) : s.items })),

  markRead: async (id) => {
    const s = get();
    const cible = s.items.find((n) => n.id === id);
    if (cible && !cible.read) {
      set({ items: s.items.map((n) => (n.id === id ? { ...n, read: true } : n)), unread: Math.max(0, s.unread - 1) });
    }
    try {
      await markNotificationRead(id);
    } catch {
      get().reload();
    }
  },

  markAllRead: async () => {
    set((s) => ({ unread: 0, items: s.items.map((n) => ({ ...n, read: true })) }));
    try {
      await markAllNotificationsRead();
    } catch {
      get().reload();
    }
  },

  loadMore: async () => {
    const { next } = get();
    if (!next) return;
    try {
      const page = await fetchNotifications({ avant: next });
      set((s) => ({ items: [...s.items, ...page.items.filter((n) => !s.items.some((m) => m.id === n.id))], next: page.next }));
    } catch {
      /* la liste actuelle reste affichée */
    }
  },
}));

/**
 * Ouvre le flux des notifications (WebSocket) tant que `enabled`, avec
 * reconnexion à délai croissant ; chaque (re)connexion relit la liste : rien
 * n'est perdu pendant une coupure. `onArrive(notification)` à chaque arrivée.
 *
 * Fermeture 4401 (jeton expiré) : une requête ordinaire renouvelle le jeton,
 * puis on se reconnecte ; si la session est finie, la garde de session prend
 * le relais. Fermeture 4429 (trop d'onglets) : pas de reconnexion.
 */
export function useNotificationStream({ enabled, onArrive }: NotificationStreamOptions): void {
  const onArriveRef = useRef(onArrive);
  onArriveRef.current = onArrive;

  useEffect(() => {
    const { reset, reload, receive } = useNotificationStore.getState();
    if (!enabled || typeof window === "undefined" || typeof WebSocket === "undefined") {
      reset();
      return undefined;
    }
    useNotificationStore.setState({ enabled: true });
    let ws: WebSocket | undefined;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let tentative = 0;
    let arrete = false;

    const ouvrir = () => {
      ws = new WebSocket(streamUrl(API_BASE_URL, window.location));
      ws.onopen = () => {
        tentative = 0;
        useNotificationStore.setState({ connected: true });
        reload();
      };
      ws.onmessage = (event) => {
        const m = parseStreamMessage(event.data);
        if (!m) return;
        receive(m);
        if (m.notification) onArriveRef.current?.(m.notification);
      };
      ws.onclose = async (event) => {
        useNotificationStore.setState({ connected: false });
        if (arrete || event.code === CloseCode.TOO_MANY_TABS) return;
        if (event.code === CloseCode.UNAUTHENTICATED && !(await reload())) return;
        if (!arrete) timer = setTimeout(ouvrir, reconnectDelay(tentative++));
      };
    };

    useNotificationStore.setState({ loading: true });
    reload().finally(() => useNotificationStore.setState({ loading: false }));
    ouvrir();
    return () => {
      arrete = true;
      clearTimeout(timer);
      if (ws) {
        ws.onclose = null;
        ws.close();
      }
    };
  }, [enabled]);
}

/** Le centre de notifications : `{ enabled, items, unread, next, loading, connected, markRead, markAllRead, loadMore, reload }`. */
export function useNotificationCenter() {
  return useNotificationStore(
    useShallow((s) => ({
      enabled: s.enabled,
      items: s.items,
      unread: s.unread,
      next: s.next,
      loading: s.loading,
      connected: s.connected,
      markRead: s.markRead,
      markAllRead: s.markAllRead,
      loadMore: s.loadMore,
      reload: s.reload,
    })),
  );
}
