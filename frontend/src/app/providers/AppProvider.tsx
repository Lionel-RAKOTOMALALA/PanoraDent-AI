import type { ReactNode } from "react";

import { SessionProvider } from "@/entities/session";
import { ToastProvider } from "@/shared/ui";

import { MotionProvider } from "./MotionProvider";
import { NotificationsProvider } from "./NotificationsProvider";

/**
 * Point d'accroche unique des amorces globales. L'état partagé vit dans des
 * stores Zustand, rangés dans le segment `model` de leur tranche ; ces
 * composants ne fournissent aucun contexte, ils démarrent ce qui doit l'être.
 *
 * - `SessionProvider` : charge la session (`useSessionStore`) au démarrage.
 * - `ToastProvider` : rend la zone des messages éphémères (`useToastStore`).
 * - `MotionProvider` : socle des composants animés beUI (français, mouvement réduit).
 * - `NotificationsProvider` : ouvre le flux des notifications
 *   (`useNotificationStore`), une seule connexion pour toute l'application.
 */
export function AppProvider({ children }: { children?: ReactNode }) {
  return (
    <MotionProvider>
      <SessionProvider>
        <ToastProvider>
          <NotificationsProvider>{children}</NotificationsProvider>
        </ToastProvider>
      </SessionProvider>
    </MotionProvider>
  );
}
