import { httpClient } from "@/shared/api";

import { normalizeAudit, normalizeAuditEntry, normalizeRetention } from "../model/audit";
import type {
  AuditCsvExport, AuditEntryDetail, AuditEntryDetailDto, AuditPage, AuditPageDto, AuditQueryParams, AuditRetention, PurgeDto,
  PurgeResult, RetentionDto,
} from "../model/types";

/** `GET /api/v1/journal` — journal d'audit groupé par session (`user:manage`). */
export async function fetchAudit(params: AuditQueryParams): Promise<AuditPage> {
  const { data } = await httpClient.get<AuditPageDto>("/journal", { params });
  return normalizeAudit(data);
}

/** `GET /api/v1/journal.csv` — export des entrées filtrées ; l'export est journalisé. */
export async function fetchAuditCsv(params: AuditQueryParams): Promise<AuditCsvExport> {
  const { data, headers } = await httpClient.get<Blob>("/journal.csv", { params, responseType: "blob" });
  const m = /filename="?([^";]+)"?/i.exec(headers?.["content-disposition"] ?? "");
  return { blob: data, fileName: m ? m[1] : "journal-audit.csv" };
}

/** `GET /api/v1/journal/entrees/{id}` — une entrée, avec son contexte complet. */
export async function fetchAuditEntry(id: string): Promise<AuditEntryDetail> {
  const { data } = await httpClient.get<AuditEntryDetailDto>(`/journal/entrees/${encodeURIComponent(id)}`);
  return normalizeAuditEntry(data);
}

/** `GET /api/v1/journal/retention` — ce que la purge effacerait. */
export async function fetchRetention(): Promise<AuditRetention> {
  const { data } = await httpClient.get<RetentionDto>("/journal/retention");
  return normalizeRetention(data);
}

/** `POST /api/v1/journal/purge` — définitif, borné par la rétention, journalisé. */
export async function purgeJournal(): Promise<PurgeResult> {
  const { data } = await httpClient.post<PurgeDto>("/journal/purge", { confirmer: true });
  return { removed: data.lignes, limitDate: data.date_limite };
}
