/**
 * Demandes d'accès (sprint 13) : il n'y a pas d'inscription libre ; le
 * visiteur demande, l'administrateur accepte (et choisit le rôle) ou refuse.
 */
import type {
  AccessProfile, AccessRequest, AccessRequestDto, AccessRequestForm, AccessRequestStatusLook, AccessRequestStatusValue,
} from "./types";

export const AccessRequestStatus = Object.freeze({
  PENDING: "en_attente",
  ACCEPTED: "acceptee",
  REFUSED: "refusee",
} as const satisfies Record<string, AccessRequestStatusValue>);

export const STATUS_LABELS: Record<AccessRequestStatusValue, AccessRequestStatusLook> = {
  [AccessRequestStatus.PENDING]: { label: "En attente", tone: "warning" },
  [AccessRequestStatus.ACCEPTED]: { label: "Acceptée", tone: "success" },
  [AccessRequestStatus.REFUSED]: { label: "Refusée", tone: "danger" },
};

export const PROFILES: readonly AccessProfile[] = ["Chirurgien-dentiste", "Patient"];

/** Libellé du formulaire : le profil et le rôle qu'il donnera (l'administrateur décide). */
export const PROFILE_LABELS: Record<AccessProfile, string> = {
  "Chirurgien-dentiste": "Chirurgien-dentiste (praticien)",
  Patient: "Patient (lecteur)",
};

/** Rôle proposé à l'acceptation selon le profil déclaré (l'administrateur peut le changer). */
export function suggestedRoleName(profile: string): "Praticien" | "Lecteur" {
  return profile === "Chirurgien-dentiste" ? "Praticien" : "Lecteur";
}

export function normalizeAccessRequest(dto: AccessRequestDto): AccessRequest {
  return {
    id: dto.id,
    name: dto.nom,
    email: dto.email,
    profile: dto.profil,
    office: dto.etablissement ?? "",
    city: dto.ville ?? "",
    message: dto.message ?? "",
    status: dto.statut,
    createdAt: dto.cree_le,
    decidedAt: dto.traitee_le ?? null,
    refusalReason: dto.motif_refus ?? "",
    accountId: dto.utilisateur_id ?? null,
  };
}

/** Contrôle avant envoi, mêmes bornes que le serveur ; null si tout va bien. */
export function validateAccessRequest(form: AccessRequestForm): string | null {
  if (!form.name.trim() || form.name.trim().length < 2) return "Indiquez votre nom et votre prénom.";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) return "Indiquez une adresse e-mail valide.";
  if (!(PROFILES as readonly string[]).includes(form.profile)) return "Choisissez votre profil.";
  if (form.message.length > 1000) return "Le message ne doit pas dépasser 1 000 caractères.";
  return null;
}
