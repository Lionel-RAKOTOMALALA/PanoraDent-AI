import type { LoginMode } from "@/entities/session/@x/access-request";

/**
 * Demandes d'accès : forme du serveur (`routers/demandes_acces.py`,
 * `services/demandes_acces.py`) et modèle de l'interface.
 */

export type AccessRequestStatusValue = "en_attente" | "acceptee" | "refusee";

/** Profils proposés au formulaire public. */
export type AccessProfile = "Chirurgien-dentiste" | "Patient";

export type AccessRequestTone = "warning" | "success" | "danger";

export interface AccessRequestStatusLook {
  label: string;
  tone: AccessRequestTone;
}

/** `en_dict` : une demande (dates ISO UTC). */
export interface AccessRequestDto {
  id: string;
  nom: string;
  email: string;
  profil: string;
  etablissement?: string;
  ville?: string;
  message?: string;
  statut: AccessRequestStatusValue;
  cree_le: string;
  traitee_le?: string | null;
  motif_refus?: string | null;
  utilisateur_id?: string | null;
}

/** `GET /administration/demandes-acces`. */
export interface AccessRequestListDto {
  en_attente?: number;
  demandes?: AccessRequestDto[];
}

/** Demande côté interface. */
export interface AccessRequest {
  id: string;
  name: string;
  email: string;
  profile: string;
  office: string;
  city: string;
  message: string;
  status: AccessRequestStatusValue;
  createdAt: string;
  decidedAt: string | null;
  refusalReason: string;
  accountId: string | null;
}

export interface AccessRequestList {
  pending: number;
  items: AccessRequest[];
}

/** Formulaire public de demande. */
export interface AccessRequestForm {
  name: string;
  email: string;
  /** Profil choisi ; contrôlé avant envoi. */
  profile: string;
  office: string;
  city: string;
  message: string;
}

/** Acceptation : rôle et modes de connexion du compte créé. */
export interface AcceptAccessRequestInput {
  roleId: string;
  modes: LoginMode[];
  lastName?: string | null;
  firstName?: string | null;
}
