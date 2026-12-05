import type { CurrentUser, LoginMode } from "@/entities/session/@x/user";

/** Compte géré par l'administration : même modèle que le compte connecté. */
export type ManagedUser = CurrentUser;

/** `POST /utilisateurs` : l'administrateur ne choisit jamais le mot de passe. */
export interface NewUserInput {
  email: string;
  nom?: string;
  prenom?: string;
  roleId: string;
  loginModes?: LoginMode[];
}

/** `PATCH /utilisateurs/{id}` : champs absents inchangés ; `reason` exigé pour une désactivation ou un changement de rôle. */
export interface UserUpdateInput {
  nom?: string;
  prenom?: string;
  roleId?: string;
  isActive?: boolean;
  loginModes?: LoginMode[];
  reason?: string;
}

/** Corps envoyé par `PATCH /utilisateurs/{id}` (`UtilisateurModification`). */
export interface UserUpdateDto {
  nom?: string;
  prenom?: string;
  role_id?: string;
  actif?: boolean;
  modes_connexion?: LoginMode[];
  motif?: string;
}

/** Session ouverte d'un compte géré. */
export interface UserSession {
  id: string;
  agent: string;
  ip: string;
  createdAt: Date;
  expiresAt: Date;
}

/** Export CSV prêt à télécharger. */
export interface CsvExport {
  blob: Blob;
  fileName: string;
}

/** `POST /utilisateurs/renvoyer-liens`. */
export interface ResendAllDto {
  envoyes: number;
  comptes: string[];
}

export interface ResendAllResult {
  sent: number;
  emails: string[];
}
