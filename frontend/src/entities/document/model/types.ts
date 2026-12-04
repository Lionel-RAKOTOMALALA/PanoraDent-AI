/**
 * Base documentaire de l'assistant : formes du serveur (`routers/documents.py`,
 * `services/indexation.py`, `routers/assistant.py`) et modèle de l'interface.
 */

/** État d'indexation d'un document (`EtatDocument`). */
export type DocumentState = "en_attente" | "en_cours" | "indexe" | "echec";

export type DocumentFormat = "pdf" | "markdown";

export type DocumentTone = "info" | "success" | "danger";

export interface DocumentStateLook {
  label: string;
  tone: DocumentTone;
}

/** Un document de la base (`document_out`). */
export interface DocumentDto {
  id: string;
  titre: string;
  nom_fichier: string;
  format: DocumentFormat;
  taille?: number;
  etat: DocumentState;
  erreur?: string | null;
  nb_passages?: number;
  modele_vecteurs?: string | null;
  perime?: boolean;
  depose_le?: string | null;
  depose_par_nom?: string | null;
  indexe_le?: string | null;
}

/** État de l'index (`etat_index`). */
export interface DocumentIndexDto {
  modele?: string | null;
  documents?: number;
  par_etat?: Partial<Record<DocumentState, number>>;
  passages?: number;
  passages_perimes?: number;
  documents_perimes?: number;
}

/** Réglages de la recherche (`GET /documents` → `parametres`, `PUT /assistant/parametres`). */
export interface AssistantSettingsDto {
  passages?: number;
  seuil?: number;
  maj_le?: string | null;
  maj_par_nom?: string | null;
}

/** `GET /documents`. */
export interface DocumentLibraryDto {
  documents?: DocumentDto[];
  index?: DocumentIndexDto;
  parametres?: AssistantSettingsDto;
}

/** Document côté interface. */
export interface LibraryDocument {
  id: string;
  title: string;
  fileName: string;
  format: DocumentFormat;
  size: number;
  state: DocumentState;
  error: string | null;
  passages: number;
  model: string | null;
  stale: boolean;
  uploadedAt: string | null;
  uploadedBy: string | null;
  indexedAt: string | null;
  fileUrl: string;
}

export interface DocumentIndex {
  model: string | null;
  documents: number;
  passages: number;
  stalePassages: number;
  staleDocuments: number;
  failed: number;
}

export interface AssistantSettings {
  passages: number;
  threshold: number;
  updatedAt: string | null;
  updatedBy: string | null;
}

export interface DocumentLibrary {
  documents: LibraryDocument[];
  index: DocumentIndex;
  settings: AssistantSettings;
}

/** Corps de `PUT /assistant/parametres`. */
export interface AssistantSettingsPayload {
  passages: number;
  seuil: number;
}

/** Réglages saisis (texte des champs). */
export interface AssistantSettingsInput {
  passages: string | number;
  threshold: string | number;
}

/** Saisie contrôlée : le corps à envoyer, ou le message d'erreur. */
export type ParsedAssistantSettings =
  | { payload: AssistantSettingsPayload; error?: undefined }
  | { error: string; payload?: undefined };
