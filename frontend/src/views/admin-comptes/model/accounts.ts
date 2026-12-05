/** Filtrage, tri, pagination et indicateurs de la liste des comptes (sans interface). */

import type { ManagedUser } from "@/entities/user";

export const PAGE_SIZE = 10;

/** Filtres de la liste : texte libre, identifiant de rôle, statut (`actif`, `desactive`, `jamais`). */
export interface AccountFilters {
  q?: string;
  role?: string;
  status?: string;
}

export type AccountSortKey = "name" | "role" | "status" | "lastLogin";
export type SortDir = "asc" | "desc";

export interface AccountSort {
  key?: AccountSortKey;
  dir?: SortDir;
}

/** Champs d'un compte lus par le filtrage, le tri et les indicateurs. */
export type AccountRow = Pick<ManagedUser, "fullName" | "email" | "role" | "roleId" | "isActive" | "lastLoginAt">;
/** Champs lus pour décider du renvoi du lien de première connexion. */
export type RelaunchCandidate = Pick<ManagedUser, "isActive" | "lastLoginAt" | "hasPassword"> & Partial<Pick<ManagedUser, "loginModes">>;

export function filterAccounts<U extends AccountRow>(users: U[], { q = "", role = "", status = "" }: AccountFilters = {}): U[] {
  const needle = q.trim().toLowerCase();
  return users.filter(
    (u) =>
      (!needle || `${u.fullName} ${u.email}`.toLowerCase().includes(needle)) &&
      (!role || String(u.roleId) === role) &&
      (!status || (status === "actif" ? u.isActive : status === "jamais" ? u.isActive && !u.lastLoginAt : !u.isActive)),
  );
}

type SortRow = Pick<AccountRow, "fullName" | "email" | "role" | "isActive" | "lastLoginAt">;

const KEYS = {
  name: (u: SortRow) => (u.fullName || u.email).toLocaleLowerCase("fr"),
  role: (u: SortRow) => (u.role || "").toLocaleLowerCase("fr"),
  status: (u: SortRow) => (u.isActive ? 0 : 1),
  // Jamais connecté : en dernier dans l'ordre décroissant, en premier dans l'ordre croissant.
  lastLogin: (u: SortRow) => (u.lastLoginAt ? u.lastLoginAt.getTime() : -Infinity),
};

/** Tri stable ; `dir` vaut `asc` ou `desc`. Égalités départagées par le nom. */
export function sortAccounts<U extends SortRow>(users: U[], { key = "name", dir = "asc" }: AccountSort = {}): U[] {
  const get = KEYS[key] ?? KEYS.name;
  const sign = dir === "desc" ? -1 : 1;
  return [...users].sort((a, b) => {
    const va = get(a);
    const vb = get(b);
    if (va < vb) return -sign;
    if (va > vb) return sign;
    return KEYS.name(a).localeCompare(KEYS.name(b), "fr");
  });
}

/** Indicateurs d'administration : comptes par rôle, jamais connectés, désactivés. */
export interface AccountStats {
  total: number;
  byRole: [string, number][];
  neverLoggedIn: number;
  disabled: number;
}

export function accountStats(users: Pick<AccountRow, "role" | "isActive" | "lastLoginAt">[]): AccountStats {
  const byRole = new Map<string, number>();
  for (const u of users) byRole.set(u.role || "—", (byRole.get(u.role || "—") ?? 0) + 1);
  return {
    total: users.length,
    byRole: [...byRole.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], "fr")),
    neverLoggedIn: users.filter((u) => u.isActive && !u.lastLoginAt).length,
    disabled: users.filter((u) => !u.isActive).length,
  };
}

/**
 * Comptes à qui renvoyer le lien de première connexion (même règle que le
 * serveur) : actifs, jamais connectés, sans mot de passe encore choisi.
 */
export function accountsToRelaunch<U extends RelaunchCandidate>(users: U[] = []): U[] {
  return users.filter((u) => u.isActive && !u.lastLoginAt && !(u.loginModes?.includes("mot_de_passe") && u.hasPassword));
}
