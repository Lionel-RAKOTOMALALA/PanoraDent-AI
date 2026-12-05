import { httpClient } from "@/shared/api";

import { normalizeIndicators } from "../model/indicators";
import type { AdminIndicators, AdminIndicatorsDto } from "../model/types";

/** `GET /api/v1/administration/indicateurs` — `user:manage`. */
export async function fetchAdminIndicators(): Promise<AdminIndicators> {
  const { data } = await httpClient.get<AdminIndicatorsDto>("/administration/indicateurs");
  return normalizeIndicators(data);
}
