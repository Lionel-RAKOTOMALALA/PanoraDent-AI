import { useEffect, useMemo } from "react";
import type { ReactNode } from "react";
import { create } from "zustand";
import { useShallow } from "zustand/react/shallow";

import { setSessionExpiredHandler } from "@/shared/api";

import { fetchMe, loginWithPassword, requestLogout } from "../api/session-api";
import type { CurrentUser, PermissionCode, SessionEndReasonValue, SessionStatusValue } from "./types";

export const SessionStatus = {
  LOADING: "loading",
  AUTHENTICATED: "authenticated",
  ANONYMOUS: "anonymous",
} as const satisfies Record<string, SessionStatusValue>;

/** Pourquoi la session s'est terminée : la page de connexion l'annonce. */
export const SessionEndReason = {
  EXPIRED: "expiree",
  SIGNED_OUT: "deconnecte",
} as const satisfies Record<string, SessionEndReasonValue>;

/** État et actions du store de session. */
export interface SessionState {
  status: SessionStatusValue;
  user: CurrentUser | null;
  endReason: SessionEndReasonValue | null;
  setAnonymous: (endReason?: SessionEndReasonValue | null) => void;
  login: (email: string, password: string) => Promise<CurrentUser>;
  reload: () => Promise<CurrentUser>;
  logout: () => Promise<void>;
  setUser: (user: CurrentUser) => void;
}

/**
 * Session de toute l'application (store Zustand). La session vit dans des
 * cookies `httpOnly` invisibles du JavaScript : `SessionProvider` demande
 * simplement `GET /moi` au montage — le client HTTP tente seul un
 * rafraîchissement sur 401. Réponse → `authenticated`, échec → `anonymous`.
 */
export const useSessionStore = create<SessionState>()((set, get) => ({
  status: SessionStatus.LOADING,
  user: null,
  endReason: null,

  setAnonymous: (endReason = null) => set({ status: SessionStatus.ANONYMOUS, user: null, endReason }),

  /** Connexion par mot de passe. Les erreurs (401, 423, 403) remontent telles quelles à l'écran. */
  login: async (email, password) => {
    const user = await loginWithPassword(email, password);
    set({ status: SessionStatus.AUTHENTICATED, user, endReason: null });
    return user;
  },

  /** Relit `/moi` : après une première connexion ou une réinitialisation, les cookies sont déjà posés. */
  reload: async () => {
    const user = await fetchMe();
    set({ status: SessionStatus.AUTHENTICATED, user, endReason: null });
    return user;
  },

  logout: async () => {
    try {
      await requestLogout();
    } catch {
      /* le serveur répond toujours 204 ; en cas de panne réseau, on vide quand même le client */
    }
    get().setAnonymous(SessionEndReason.SIGNED_OUT);
  },

  /** Remplace le profil courant (après un changement de photo, par exemple). */
  setUser: (user) => set((s) => (s.status === SessionStatus.AUTHENTICATED ? { user } : s)),
}));

/**
 * Amorce la session au montage de l'application : charge `/moi`, et branche
 * l'expiration du client HTTP sur le store. L'état lui-même vit dans
 * `useSessionStore` ; ce composant ne fournit aucun contexte.
 */
export function SessionProvider({ children }: { children?: ReactNode }): ReactNode {
  useEffect(() => {
    const { setAnonymous } = useSessionStore.getState();
    // Rafraîchissement impossible en cours de route : la garde de route renvoie
    // vers /connexion, qui annonce l'expiration. Au démarrage (pas encore de
    // session connue), ce n'est pas une expiration : simple visiteur anonyme.
    setSessionExpiredHandler(() => {
      if (useSessionStore.getState().status === SessionStatus.AUTHENTICATED) setAnonymous(SessionEndReason.EXPIRED);
    });

    let cancelled = false;
    fetchMe()
      .then((user) => {
        if (!cancelled) useSessionStore.setState({ status: SessionStatus.AUTHENTICATED, user, endReason: null });
      })
      .catch(() => {
        if (!cancelled) setAnonymous();
      });
    return () => {
      cancelled = true;
      setSessionExpiredHandler(null);
    };
  }, []);
  return children;
}

/**
 * Utilisateur courant : `{ status, user, endReason, login, reload, logout,
 * setUser, can, canAny }`, avec `user = { email, nom, prenom, fullName, role,
 * roleId, permissions, preferences, … }` (null hors session). La connexion
 * Google n'est pas un appel mais une navigation (`startGoogleSignIn`).
 *
 * `can` et `canAny` ne changent qu'avec les permissions : un écran peut les
 * mettre dans les dépendances d'un effet.
 */
export function useCurrentUser() {
  const session = useSessionStore(
    useShallow((s) => ({
      status: s.status,
      user: s.user,
      endReason: s.endReason,
      login: s.login,
      reload: s.reload,
      logout: s.logout,
      setUser: s.setUser,
    })),
  );
  const permissions = session.user?.permissions;
  const droits = useMemo(() => {
    const liste = permissions ?? [];
    return {
      can: (code: PermissionCode) => liste.includes(code),
      canAny: (codes: readonly PermissionCode[]) => codes.some((code) => liste.includes(code)),
    };
  }, [permissions]);
  return { ...session, ...droits };
}
