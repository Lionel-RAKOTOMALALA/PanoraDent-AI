/** `RoleOut` (`GET /roles`). */
export interface RoleDto {
  id: string;
  libelle: string;
  description: string;
  systeme: boolean;
  permissions: string[];
  nb_utilisateurs: number;
}

/** Rôle côté interface (administration des rôles). */
export interface Role {
  id: string;
  name: string;
  description: string;
  isSystem: boolean;
  /** Codes de permission accordés. */
  permissions: string[];
  userCount: number;
}

/** `PermissionOut` : entrée du catalogue des permissions. */
export interface PermissionDto {
  code: string;
  libelle: string;
}

export interface PermissionOption {
  code: string;
  label: string;
}

/** Création d'un rôle personnalisé. */
export interface NewRoleInput {
  name: string;
  description?: string;
  permissions: string[];
}

/** Modification d'un rôle : `permissions`, s'il est fourni, REMPLACE l'ensemble. */
export interface RoleUpdateInput {
  name?: string;
  description?: string;
  permissions?: string[];
}

/** Corps de `PATCH /roles/{id}` (`RoleModification`). */
export interface RoleUpdateDto {
  libelle?: string;
  description?: string;
  permissions?: string[];
}

/** Résumé en clair d'un rôle. */
export interface RoleSummary {
  can: string;
  cannot: string;
  admin: boolean;
}
