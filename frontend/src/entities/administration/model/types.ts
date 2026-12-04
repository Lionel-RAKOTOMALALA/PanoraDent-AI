/**
 * Types des indicateurs du tableau de bord d'administration :
 * `GET /administration/indicateurs` (`backend/app/services/indicateurs.py`).
 * Des comptes, jamais des personnes.
 */

/** Comptes d'un rôle. */
export interface RoleCountDto {
  role: string;
  total: number;
  actifs: number;
}

export interface AccountsDto {
  total: number;
  actifs: number;
  desactives: number;
  jamais_connectes: number;
  par_role: RoleCountDto[];
}

export interface AnalysesCountDto {
  ce_mois: number;
  mois_precedent: number;
  en_attente: number;
}

export interface LoginsCountDto {
  semaine: number;
  semaine_precedente: number;
  echecs_semaine: number;
  echecs_semaine_precedente: number;
}

/** Nouveaux comptes d'un mois (`AAAA-MM`). */
export interface NewAccountsDto {
  mois: string;
  comptes: number;
}

/**
 * Réponse de `GET /administration/indicateurs`. Le serveur envoie toujours
 * chaque groupe ; le normaliseur tolère leur absence (zéros, listes vides).
 */
export interface AdminIndicatorsDto {
  comptes?: AccountsDto;
  analyses?: AnalysesCountDto;
  connexions?: LoginsCountDto;
  nouveaux_comptes_par_mois?: NewAccountsDto[];
}

export interface RoleCount {
  role: string;
  total: number;
  active: number;
}

/** Indicateurs normalisés (`normalizeIndicators`). */
export interface AdminIndicators {
  accounts: {
    total: number;
    active: number;
    disabled: number;
    neverLoggedIn: number;
    byRole: RoleCount[];
  };
  analyses: { thisMonth: number; lastMonth: number; pending: number };
  logins: { week: number; lastWeek: number; failures: number; lastWeekFailures: number };
  newAccounts: { month: string; count: number }[];
}
