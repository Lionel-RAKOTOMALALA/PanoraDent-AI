/**
 * Journal d'audit : formes du serveur (`services/journal_audit.py`,
 * `services/retention.py`) et modèle de l'interface. Les dates du journal
 * sont en ISO UTC SANS fuseau.
 */

/** Filtres de l'écran (valeurs des champs). */
export interface AuditFilters {
  /** Nombre de jours, en texte. */
  period: string;
  author: string;
  category: string;
  /** "" (tous), "ok" ou "ko". */
  result: string;
  action: string;
  target: string;
}

/** Paramètres de `GET /journal` (et de l'export CSV). */
export interface AuditQueryParams {
  jours: number;
  auteur?: string;
  categorie?: string;
  resultat?: "succes" | "echec";
  action?: string;
  cible?: string;
  /** Curseur (date, identifiant) de la dernière entrée affichée. */
  avant?: string;
}

/** État d'une session du journal. */
export type AuditSessionState = "active" | "closed" | "expired" | "none";

/** Méthode de connexion d'une session. */
export type AuditLoginMethod = "google" | "mot_de_passe";

export interface AuditEntryDto {
  id: string;
  date: string;
  action: string;
  libelle: string;
  categorie: string;
  resultat?: string;
  ok: boolean;
  cible?: string | null;
  precision?: string | null;
  ip?: string | null;
}

export interface AuditGroupDto {
  /** `session:<id>`, `plateforme`, `tentatives:<id>`, `hors-session:<id>`… */
  id: string;
  utilisateur?: { id: string | null; nom: string | null };
  titre?: string | null;
  poste?: string | null;
  ip?: string | null;
  methode?: AuditLoginMethod | null;
  etat: string;
  ouverte_le?: string | null;
  fermee_le?: string | null;
  derniere: string;
  entrees?: AuditEntryDto[];
}

/** `GET /journal`. */
export interface AuditPageDto {
  jours: number;
  total?: number;
  tronque?: boolean;
  suivant?: string | null;
  categories?: string[];
  actions?: { code: string; libelle: string; categorie: string }[];
  auteurs?: { id: string; nom: string | null }[];
  sessions?: AuditGroupDto[];
}

export interface AuditEntry {
  id: string;
  at: string;
  action: string;
  label: string;
  category: string;
  ok: boolean;
  target: string | null;
  detail: string | null;
}

export interface AuditGroup {
  id: string;
  user: { id: string | null; name: string };
  title: string | null;
  device: string | null;
  ip: string | null;
  method: AuditLoginMethod | null;
  state: AuditSessionState;
  openedAt: string | null;
  closedAt: string | null;
  lastAt: string;
  entries: AuditEntry[];
}

export interface AuditActionOption {
  code: string;
  label: string;
  category: string;
}

export interface AuditAuthor {
  id: string;
  name: string;
}

/** Page du journal côté interface. */
export interface AuditPage {
  days: number;
  total: number;
  truncated: boolean;
  next: string | null;
  categories: string[];
  actions: AuditActionOption[];
  authors: AuditAuthor[];
  groups: AuditGroup[];
}

/** `GET /journal/entrees/{id}`. */
export interface AuditEntryDetailDto {
  id: string;
  source: "journal" | "verdict";
  date: string;
  action: string;
  libelle: string;
  categorie: string;
  resultat?: string;
  ok: boolean;
  auteur?: { id: string; nom: string | null; email: string } | null;
  cible?: string | null;
  cible_brute?: string | null;
  precision?: string | null;
  details?: Record<string, unknown> | null;
  ip?: string | null;
  session?: { id: string; poste: string | null; ip: string | null; ouverte_le: string | null; fermee_le: string | null } | null;
}

/** Détail d'une entrée, avec son contexte. */
export interface AuditEntryDetail {
  id: string;
  source: "journal" | "verdict";
  at: string;
  action: string;
  label: string;
  category: string;
  ok: boolean;
  author: { name: string; email: string } | null;
  target: string | null;
  rawTarget: string | null;
  detail: string | null;
  ip: string | null;
  session: { id: string; device: string | null; ip: string | null; openedAt: string | null; closedAt: string | null } | null;
  /** Paires (clé lisible, valeur lisible). */
  context: [string, string][];
}

/** `GET /journal/retention`. */
export interface RetentionDto {
  retention_jours: number;
  minimum?: number;
  maximum?: number;
  defaut?: number;
  date_limite: string;
  lignes?: number;
  plus_ancienne?: string | null;
  abaissee_le?: string | null;
  purge_bloquee?: boolean;
}

/** Ce que la purge effacerait. */
export interface AuditRetention {
  days: number;
  limitDate: string;
  purgeable: number;
  oldest: string | null;
  loweredAt: string | null;
  blocked: boolean;
}

/** `POST /journal/purge`. */
export interface PurgeDto {
  lignes: number;
  date_limite: string;
}

export interface PurgeResult {
  removed: number;
  limitDate: string;
}

/** Export CSV prêt à télécharger. */
export interface AuditCsvExport {
  blob: Blob;
  fileName: string;
}
