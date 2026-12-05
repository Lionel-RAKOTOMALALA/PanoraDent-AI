import { httpClient } from "@/shared/api";

import { normalizeSystemStatus } from "../model/system-status";
import type { HealthDto, SystemStatus } from "../model/types";

/** `GET /api/health` — état du backend et joignabilité de l'inférence. */
export async function fetchSystemStatus(): Promise<SystemStatus> {
  const { data } = await httpClient.get<HealthDto>("/health");
  return normalizeSystemStatus(data);
}
