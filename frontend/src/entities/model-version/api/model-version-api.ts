import { invalidateModelVersions } from "../model/versions-cache";
import type { ModelSwitch, ModelSwitchDto, ModelVersion, ModelVersionDto } from "../model/types";
import { httpClient } from "@/shared/api";

/**
 * DTO `/model/versions` → modèle applicatif. Une version est une PAIRE de
 * modèles (dents + anomalies) ; une seule est active.
 */
export function normalizeModelVersion(dto: ModelVersionDto): ModelVersion {
  return {
    id: dto.id ?? dto.version,
    version: dto.version,
    dataset: dto.dataset ?? "",
    metrics: dto.metrics ?? {},
    notes: dto.notes ?? "",
    createdAt: dto.created_at,
    active: Boolean(dto.actif),
    activatedAt: dto.active_le ?? null,
    servable: Boolean(dto.servable),
    splitHash: dto.empreinte_decoupage ?? null,
    sha256: { teeth: dto.sha256?.dents ?? null, anomalies: dto.sha256?.anomalies ?? null },
    // Classes d'anomalies que sait produire cette version (le contrat complet pour les plus anciennes).
    anomalyClasses: Array.isArray(dto.classes_anomalies) ? dto.classes_anomalies : null,
  };
}

export function normalizeModelSwitch(dto: ModelSwitchDto): ModelSwitch {
  return {
    at: dto.horodatage,
    from: dto.version_precedente ?? null,
    to: dto.version,
    reason: dto.motif ?? "",
    author: dto.auteur_nom ?? null,
  };
}

/** `GET /model/versions` (`model:read`) — la plus récente d'abord. */
export async function fetchModelVersions(): Promise<ModelVersion[]> {
  const { data } = await httpClient.get<ModelVersionDto[]>("/model/versions");
  return data.map(normalizeModelVersion);
}

/**
 * `POST /model/versions/{version}/activer` (`model:manage`) — motif
 * obligatoire. Le service d'inférence charge et vérifie la version avant
 * qu'elle ne devienne active ; un refus garde l'ancienne.
 */
export async function activateModelVersion(version: string, motif: string): Promise<ModelVersion> {
  const { data } = await httpClient.post<ModelVersionDto>(`/model/versions/${encodeURIComponent(version)}/activer`, { motif });
  invalidateModelVersions();
  return normalizeModelVersion(data);
}

/** `GET /model/bascules` (`model:read`) — journal des bascules, le plus récent d'abord. */
export async function fetchModelSwitches(): Promise<ModelSwitch[]> {
  const { data } = await httpClient.get<ModelSwitchDto[]>("/model/bascules");
  return data.map(normalizeModelSwitch);
}
