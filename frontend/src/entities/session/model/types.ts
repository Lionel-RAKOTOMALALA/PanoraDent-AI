/**
 * Types du compte connecté et de la session. Les DTO reprennent les schémas
 * du backend (`app/auth_schemas.py` : `UtilisateurOut`, `SessionOut`…).
 */

/** Codes de permission (cf. `app/permissions.py`). */
export type PermissionCode =
  | "analysis:create"
  | "analysis:read"
  | "analysis:read_all"
  | "analysis:delete"
  | "detection:review"
  | "analysis:reopen"
  | "report:generate"
  | "model:read"
  | "model:manage"
  | "user:manage"
  | "role:manage"
  | "cabinet:manage"
  | "assistant:use"
  | "document:manage";

/** Libellés des rôles système. */
export type SystemRoleName = "Administrateur" | "Praticien" | "Lecteur";

/** Profil d'écran, déduit des permissions. */
export type ScreenProfile = "admin" | "practitioner" | "viewer";

/** Modes de connexion qu'un administrateur peut autoriser. */
export type LoginMode = "mot_de_passe" | "google";

/** Origine de la photo affichée : importée, reprise de Google, ou aucune (initiales). */
export type PhotoSource = "importee" | "google";

/** Préférences du compte (`PREFERENCES_DEFAUT` côté serveur) : toujours complètes en lecture. */
export interface UserPreferences {
  theme: "clair" | "sombre" | "systeme";
  langue: "fr" | "en";
  seuil_confiance_defaut: number;
  courriel_analyse_echouee: boolean;
  courriel_analyse_rouverte: boolean;
  courriel_analyse_confiee: boolean;
  courriel_demande_acces: boolean;
}

/** `PATCH /moi/preferences` : mise à jour partielle. */
export type UserPreferencesPatch = Partial<UserPreferences>;

/** `RoleResume` : rôle résumé dans un DTO utilisateur. */
export interface RoleSummaryDto {
  id: string;
  libelle: string;
  systeme: boolean;
}

/** `UtilisateurOut` (`/moi`, `/utilisateurs`). Dates ISO avec fuseau. */
export interface UserDto {
  id: string;
  email: string;
  nom: string;
  prenom: string;
  actif: boolean;
  modes_connexion: LoginMode[];
  mot_de_passe_defini: boolean;
  google_rattache: boolean;
  doit_changer_mdp: boolean;
  titre: string | null;
  specialite: string | null;
  numero_ordre: string | null;
  telephone: string | null;
  preferences: UserPreferences;
  role: RoleSummaryDto;
  permissions: PermissionCode[];
  derniere_connexion: string | null;
  cree_le: string;
  photo_url: string | null;
  photo_miniature_url: string | null;
  photo_source: PhotoSource | null;
}

/** Utilisateur côté interface (compte connecté ou compte géré par l'administration). */
export interface CurrentUser {
  id: string;
  email: string;
  nom: string;
  prenom: string;
  /** « Prénom Nom », à défaut l'adresse e-mail. */
  fullName: string;
  isActive: boolean;
  /** Modes autorisés par l'administrateur. */
  loginModes: LoginMode[];
  hasPassword: boolean;
  googleLinked: boolean;
  mustChangePassword: boolean;
  titre: string | null;
  specialite: string | null;
  numeroOrdre: string | null;
  telephone: string | null;
  preferences: Partial<UserPreferences>;
  /** Libellé du rôle. */
  role: string;
  roleId: string | null;
  roleIsSystem: boolean;
  permissions: PermissionCode[];
  lastLoginAt: Date | null;
  createdAt: Date | null;
  photoUrl: string | null;
  photoThumbUrl: string | null;
  photoSource: PhotoSource | null;
}

/** `PATCH /moi` : champs absents inchangés, `null` ou "" effacent le champ. */
export interface ProfileUpdate {
  nom?: string | null;
  prenom?: string | null;
  titre?: string | null;
  specialite?: string | null;
  numero_ordre?: string | null;
  telephone?: string | null;
}

/** `SessionOut` : une session ouverte d'un compte. */
export interface SessionDto {
  id: string;
  agent: string | null;
  ip: string | null;
  cree_le: string;
  expire_le: string;
  courante: boolean;
}

/** Session ouverte du compte connecté. */
export interface AccountSession {
  id: string;
  agent: string;
  ip: string;
  createdAt: Date;
  expiresAt: Date;
  /** La session de ce navigateur. */
  current: boolean;
}

export type SessionStatusValue = "loading" | "authenticated" | "anonymous";

/** Pourquoi la session s'est terminée. */
export type SessionEndReasonValue = "expiree" | "deconnecte";
