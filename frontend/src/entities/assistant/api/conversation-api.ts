import { AppError, ErrorCode, errorFromResponse, fetchWithSession, httpClient } from "@/shared/api";

import { normalizeSources } from "../model/answer";
import { normalizeConversation, normalizeMessage, parseEventStream } from "../model/conversation";
import type {
  Conversation, ConversationDto, ConversationStreamEvent, StreamQuestionOptions, StreamedExchange,
} from "../model/types";

const base = (analysisId: string): string => `/analyses/${encodeURIComponent(analysisId)}/conversation`;

/** `GET /api/v1/analyses/{id}/conversation` — son fil, les suggestions, la lecture seule. */
export async function fetchConversation(analysisId: string): Promise<Conversation> {
  const { data } = await httpClient.get<ConversationDto>(base(analysisId));
  return normalizeConversation(data);
}

/** `DELETE /api/v1/analyses/{id}/conversation` — efface son fil (journalisé). */
export async function deleteConversation(analysisId: string): Promise<void> {
  await httpClient.delete(base(analysisId));
}

/**
 * `POST /api/v1/analyses/{id}/conversation/flux` — réponse au fil de l'eau.
 *
 * `onStart(passages)` reçoit les passages retrouvés dès la fin de la
 * recherche, avant la synthèse ; `onFragment(texte)` reçoit le BROUILLON à mesure ; la promesse se résout
 * sur la réponse vérifiée et enregistrée : `{ question, answer, warning }`.
 * `signal` (AbortController) arrête la réponse : la connexion est coupée, le
 * serveur cesse de rédiger ; la promesse est alors rejetée (`AbortError`).
 */
export async function streamQuestion(
  analysisId: string,
  question: string,
  { signal, onStart, onFragment }: StreamQuestionOptions = {},
): Promise<StreamedExchange> {
  const response = await fetchWithSession(`${base(analysisId)}/flux`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "text/event-stream" },
    body: JSON.stringify({ question }),
    signal,
  });
  if (!response.ok) throw await errorFromResponse(response);

  // Réponse 2xx d'un flux : le corps est toujours présent.
  const reader = response.body!.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let final: StreamedExchange | null = null;
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const { events, rest } = parseEventStream(buffer);
    buffer = rest;
    // Données du serveur, non contrôlées : les types inconnus sont ignorés plus bas.
    for (const event of events as ConversationStreamEvent[]) {
      if (event.type === "debut") onStart?.(normalizeSources(event.data.sources));
      else if (event.type === "fragment") onFragment?.(event.data.texte);
      else if (event.type === "fin") {
        const warning = event.data.avertissement ?? "";
        final = {
          question: normalizeMessage(event.data.question, warning),
          answer: normalizeMessage(event.data.reponse, warning),
          warning,
        };
      }
    }
  }
  if (!final) throw new AppError(ErrorCode.NETWORK, "La réponse s’est interrompue avant la fin. Réessayez.");
  return final;
}
