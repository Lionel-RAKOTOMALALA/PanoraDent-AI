import { httpClient } from "@/shared/api";

import { normalizeAccessRequest } from "../model/access-request";
import type {
  AcceptAccessRequestInput, AccessRequest, AccessRequestDto, AccessRequestForm, AccessRequestList, AccessRequestListDto,
  AccessRequestStatusValue,
} from "../model/types";

/** `POST /demandes-acces` — publique ; même réponse quoi qu'il arrive. */
export async function submitAccessRequest(form: AccessRequestForm): Promise<string> {
  const { data } = await httpClient.post<{ message: string }>(
    "/demandes-acces",
    { nom: form.name, email: form.email, profil: form.profile, etablissement: form.office, ville: form.city, message: form.message },
    { skipRefresh: true },
  );
  return data.message;
}

/** `GET /administration/demandes-acces` — `user:manage`. */
export async function fetchAccessRequests(status?: AccessRequestStatusValue | null): Promise<AccessRequestList> {
  const { data } = await httpClient.get<AccessRequestListDto>("/administration/demandes-acces", { params: status ? { statut: status } : {} });
  return { pending: data.en_attente ?? 0, items: (data.demandes ?? []).map(normalizeAccessRequest) };
}

export async function acceptAccessRequest(
  id: string,
  { roleId, modes, lastName, firstName }: AcceptAccessRequestInput,
): Promise<AccessRequest> {
  const { data } = await httpClient.post<{ demande: AccessRequestDto }>(`/administration/demandes-acces/${encodeURIComponent(id)}/accepter`, {
    role_id: roleId,
    modes_connexion: modes,
    nom: lastName,
    prenom: firstName,
  });
  return normalizeAccessRequest(data.demande);
}

export async function refuseAccessRequest(id: string, reason?: string | null): Promise<AccessRequest> {
  const { data } = await httpClient.post<{ demande: AccessRequestDto }>(`/administration/demandes-acces/${encodeURIComponent(id)}/refuser`, { motif: reason ?? "" });
  return normalizeAccessRequest(data.demande);
}
