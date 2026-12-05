import type { PermissionCode, ScreenProfile, SystemRoleName } from "./types";

/**
 * Libellés des rôles système (cf. backend). Les autres rôles sont
 * personnalisés : leur libellé est choisi par l'administrateur.
 */
export const SystemRole = {
  ADMIN: "Administrateur",
  PRACTITIONER: "Praticien",
  VIEWER: "Lecteur",
} as const satisfies Record<string, SystemRoleName>;

/** Ordre d'affichage des rôles système. */
export const SYSTEM_ROLE_ORDER: readonly SystemRoleName[] = [SystemRole.ADMIN, SystemRole.PRACTITIONER, SystemRole.VIEWER];

/** Libellé affiché d'un rôle : le backend renvoie déjà le libellé français. */
export function roleLabel(role: string | { libelle?: string | null } | null | undefined): string {
  return (typeof role === "string" ? role : role?.libelle) || "—";
}

/** Nom affiché d'un utilisateur : « Prénom Nom », à défaut l'e-mail. */
export function displayName(user: { fullName?: string | null; email?: string | null } | null | undefined): string {
  return user?.fullName?.trim() || user?.email || "";
}

/** Codes de permission (cf. backend). */
export const Permission = {
  ANALYSIS_CREATE: "analysis:create",
  ANALYSIS_READ: "analysis:read",
  /** Sans elle, seules les analyses confiées au compte sont visibles (lecteur). */
  ANALYSIS_READ_ALL: "analysis:read_all",
  ANALYSIS_DELETE: "analysis:delete",
  DETECTION_REVIEW: "detection:review",
  ANALYSIS_REOPEN: "analysis:reopen",
  REPORT_GENERATE: "report:generate",
  MODEL_READ: "model:read",
  MODEL_MANAGE: "model:manage",
  USER_MANAGE: "user:manage",
  ROLE_MANAGE: "role:manage",
  CABINET_MANAGE: "cabinet:manage",
  ASSISTANT_USE: "assistant:use",
  DOCUMENT_MANAGE: "document:manage",
} as const satisfies Record<string, PermissionCode>;

/**
 * Profil d'écran (« admin » | « practitioner » | « viewer »), déduit des
 * PERMISSIONS seules : rôles système et rôles personnalisés sont traités de la
 * même façon. Sert à choisir les indicateurs et textes d'accueil.
 */
export function screenProfile(user: { permissions?: readonly string[] | null } | null | undefined): ScreenProfile {
  const perms = user?.permissions ?? [];
  if (perms.includes(Permission.USER_MANAGE)) return "admin";
  if (perms.includes(Permission.ANALYSIS_CREATE)) return "practitioner";
  return "viewer";
}

/**
 * Page d'arrivée après connexion : l'administration pour qui gère les comptes,
 * le tableau de bord pour les autres. Cosmétique : le serveur fait foi.
 */
export function homePathFor(user: { permissions?: readonly string[] | null } | null | undefined): "/admin" | "/tableau-de-bord" {
  return user?.permissions?.includes(Permission.USER_MANAGE) ? "/admin" : "/tableau-de-bord";
}
