/**
 * Notifications (sprint 13) : formes du serveur (`services/notifications.py`,
 * `routers/notifications.py`) et modèle de l'interface.
 */

/** Types connus ; le serveur peut en ajouter, l'interface retombe alors sur une cloche. */
export type NotificationTypeValue =
  | "analyse_terminee"
  | "analyse_echouee"
  | "analyse_rouverte"
  | "analyse_confiee"
  | "demande_acces";

export type NotificationTone = "success" | "danger" | "warning" | "info";

/** Nom d'icône (`@/shared/ui`). */
export type NotificationIcon = "check" | "alert" | "refresh" | "eye" | "users" | "bell";

export interface NotificationLook {
  icon: NotificationIcon;
  tone: NotificationTone;
}

/** Une notification telle que le serveur l'envoie (liste ou flux). */
export interface NotificationDto {
  id: string;
  type: string;
  titre: string;
  message?: string;
  analyse_id?: string | null;
  reference?: string | null;
  /** Page de l'application (chemin relatif) ; tout autre lien est ignoré. */
  lien?: string | null;
  /** ISO, UTC. */
  cree_le: string;
  lue: boolean;
}

/** `GET /moi/notifications`. */
export interface NotificationPageDto {
  non_lues?: number;
  notifications?: NotificationDto[];
  /** Curseur de la page suivante, ou null. */
  suivant?: string | null;
}

/** Message du flux (WebSocket), avant contrôle. */
export interface StreamMessageDto {
  type?: string;
  non_lues?: number;
  notification?: NotificationDto;
}

/** Notification côté interface. */
export interface AppNotification extends NotificationLook {
  id: string;
  type: string;
  title: string;
  message: string;
  analysisId: string | null;
  reference: string | null;
  createdAt: string;
  read: boolean;
  /** Page à ouvrir, ou null. */
  href: string | null;
}

export interface NotificationPage {
  unread: number;
  items: AppNotification[];
  next: string | null;
}

/** Message du flux reconnu : compte des non lues, et la notification arrivée s'il y en a une. */
export interface StreamMessage {
  unread: number;
  notification?: AppNotification;
}

/** Paramètres de `GET /moi/notifications`. */
export interface NotificationQuery {
  avant?: string;
  limite?: number;
}

/** Store du centre de notifications. */
export interface NotificationState extends NotificationPage {
  loading: boolean;
  connected: boolean;
  enabled: boolean;
  reset: () => void;
  /** `false` si le serveur ne répond pas. */
  reload: () => Promise<boolean>;
  receive: (m: StreamMessage) => void;
  markRead: (id: string) => Promise<void>;
  markAllRead: () => Promise<void>;
  loadMore: () => Promise<void>;
}

/** Options de `useNotificationStream`. */
export interface NotificationStreamOptions {
  enabled: boolean;
  onArrive?: (notification: AppNotification) => void;
}
