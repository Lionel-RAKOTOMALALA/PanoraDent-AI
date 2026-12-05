/**
 * Paramètres du cabinet : forme du serveur (`routers/cabinet.py`, `cabinet_out`)
 * et modèle de l'interface. Dates ISO UTC sans fuseau.
 */

/** `GET /cabinet`, `PUT /cabinet`, `PUT /cabinet/logo`, `PUT /cabinet/retention`. */
export interface CabinetDto {
  nom: string;
  adresse: string;
  mentions: string;
  logo: boolean;
  /** Change à chaque import de logo ; null sans logo. */
  logo_version: string | null;
  maj_le: string | null;
  maj_par_nom: string | null;
  retention_jours: number;
}

/** Paramètres du cabinet côté interface. */
export interface Cabinet {
  name: string;
  address: string;
  notes: string;
  hasLogo: boolean;
  /** URL versionnée du logo, ou null. */
  logoUrl: string | null;
  updatedAt: string | null;
  updatedBy: string | null;
  retentionDays: number;
}

/** Champs modifiables de l'en-tête des comptes rendus. */
export interface CabinetFormValues {
  name: string;
  address?: string | null;
  notes?: string | null;
}

/** Corps de `PUT /cabinet`. */
export interface CabinetPayload {
  nom: string;
  adresse: string;
  mentions: string;
}

/** Saisie de la durée de conservation : nombre de jours, ou message d'erreur. */
export type ParsedRetention = { days: number; error?: undefined } | { error: string; days?: undefined };
