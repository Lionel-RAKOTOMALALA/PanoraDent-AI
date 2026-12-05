import type { ReactNode } from "react";

import { useNotificationStream } from "@/entities/notification";
import { SessionStatus, useCurrentUser } from "@/entities/session";
import { useToast } from "@/shared/ui";

/**
 * Une seule connexion aux notifications pour toute l'application, ouverte
 * dès que la session l'est et fermée à la déconnexion : changer de page ne la
 * coupe pas. Chaque arrivée s'annonce aussi par un message éphémère. L'état
 * (liste, non lues) vit dans le store `useNotificationStore`.
 */
export function NotificationsProvider({ children }: { children?: ReactNode }) {
  const { status } = useCurrentUser();
  const toast = useToast();
  useNotificationStream({ enabled: status === SessionStatus.AUTHENTICATED, onArrive: (n) => toast(n.title) });
  return children;
}
