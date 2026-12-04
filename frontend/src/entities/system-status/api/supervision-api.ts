import { httpClient } from "@/shared/api";

import { normalizeStorage, normalizeSupervision } from "../model/system-status";
import type { StorageDto, StorageUsage, Supervision, SupervisionDto } from "../model/types";

/** `GET /api/v1/supervision` — sondes détaillées et indicateurs (`user:manage`). */
export async function fetchSupervision(): Promise<Supervision> {
  const { data } = await httpClient.get<SupervisionDto>("/supervision");
  return normalizeSupervision(data);
}

/** `GET /api/v1/stockage` — volume occupé dans le stockage objet (`user:manage`). */
export async function fetchStorage(): Promise<StorageUsage> {
  const { data } = await httpClient.get<StorageDto>("/stockage");
  return normalizeStorage(data);
}
