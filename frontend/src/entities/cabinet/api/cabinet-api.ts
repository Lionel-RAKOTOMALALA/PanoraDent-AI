import { httpClient } from "@/shared/api";

import { normalizeCabinet, toCabinetPayload } from "../model/cabinet";
import type { Cabinet, CabinetDto, CabinetFormValues } from "../model/types";

/** `GET /api/v1/cabinet` — toute session ouverte. */
export async function fetchCabinet(): Promise<Cabinet> {
  const { data } = await httpClient.get<CabinetDto>("/cabinet");
  return normalizeCabinet(data);
}

/** `PUT /api/v1/cabinet` — permission `cabinet:manage`, journalisé. */
export async function saveCabinet(values: CabinetFormValues): Promise<Cabinet> {
  const { data } = await httpClient.put<CabinetDto>("/cabinet", toCabinetPayload(values));
  return normalizeCabinet(data);
}

/** `PUT /api/v1/cabinet/logo` — PNG, JPEG ou WebP, 1 Mo ; ré-encodé en PNG par le serveur. */
export async function uploadCabinetLogo(file: Blob): Promise<Cabinet> {
  const body = new FormData();
  body.append("fichier", file);
  const { data } = await httpClient.put<CabinetDto>("/cabinet/logo", body);
  return normalizeCabinet(data);
}

/** `DELETE /api/v1/cabinet/logo` (204). */
export async function removeCabinetLogo(): Promise<Cabinet> {
  await httpClient.delete("/cabinet/logo");
  return fetchCabinet();
}

/** `PUT /api/v1/cabinet/retention` — durée de conservation du journal, journalisée. */
export async function saveRetention(days: number): Promise<Cabinet> {
  const { data } = await httpClient.put<CabinetDto>("/cabinet/retention", { jours: days });
  return normalizeCabinet(data);
}
