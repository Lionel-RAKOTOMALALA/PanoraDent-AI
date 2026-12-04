import { httpClient } from "@/shared/api";

import { normalizeDocument, normalizeLibrary, normalizeSettings } from "../model/document";
import type {
  AssistantSettings, AssistantSettingsDto, AssistantSettingsPayload, DocumentDto, DocumentLibrary, DocumentLibraryDto,
  LibraryDocument,
} from "../model/types";

/** `GET /api/v1/documents` — documents, état de l'index, réglages (`document:manage`). */
export async function fetchLibrary(): Promise<DocumentLibrary> {
  const { data } = await httpClient.get<DocumentLibraryDto>("/documents");
  return normalizeLibrary(data);
}

function form(file: Blob, title?: string): FormData {
  const body = new FormData();
  body.append("fichier", file);
  if (title && title.trim()) body.append("titre", title.trim());
  return body;
}

/** `POST /api/v1/documents` — PDF ou Markdown, 20 Mo ; indexé ensuite par le worker. */
export async function uploadDocument(file: Blob, title?: string): Promise<LibraryDocument> {
  const { data } = await httpClient.post<DocumentDto>("/documents", form(file, title));
  return normalizeDocument(data);
}

/** `PUT /api/v1/documents/{id}/fichier` — nouvelle version du fichier, réindexée. */
export async function replaceDocument(id: string, file: Blob): Promise<LibraryDocument> {
  const { data } = await httpClient.put<DocumentDto>(`/documents/${encodeURIComponent(id)}/fichier`, form(file));
  return normalizeDocument(data);
}

/** `POST /api/v1/documents/{id}/reindexation`. */
export async function reindexDocument(id: string): Promise<LibraryDocument> {
  const { data } = await httpClient.post<DocumentDto>(`/documents/${encodeURIComponent(id)}/reindexation`);
  return normalizeDocument(data);
}

/** `POST /api/v1/documents/reindexation` — documents périmés et en échec ; renvoie leur nombre. */
export async function reindexStaleDocuments(): Promise<number> {
  const { data } = await httpClient.post<{ documents?: number }>("/documents/reindexation");
  return data.documents ?? 0;
}

/** `DELETE /api/v1/documents/{id}` (204) — le document et ses passages. */
export async function deleteDocument(id: string): Promise<void> {
  await httpClient.delete(`/documents/${encodeURIComponent(id)}`);
}

/** `PUT /api/v1/assistant/parametres` — journalisé. */
export async function saveAssistantSettings(payload: AssistantSettingsPayload): Promise<AssistantSettings> {
  const { data } = await httpClient.put<AssistantSettingsDto>("/assistant/parametres", payload);
  return normalizeSettings(data);
}
