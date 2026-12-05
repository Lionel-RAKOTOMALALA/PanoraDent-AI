/**
 * Assistant documentaire : formes du serveur (`services/assistant.py`,
 * `services/conversations.py`, `routers/conversations.py`) et modèle de
 * l'interface.
 */

/** Issue d'une réponse côté interface. */
export type AnswerStatusValue = "answer" | "refusal" | "failure" | "interrupted";

/** Statut d'une réponse côté serveur. */
export type AnswerStatutDto = "reponse" | "refus" | "echec" | "interrompue";

/** Source citée par une réponse. */
export interface SourceDto {
  numero: number;
  document_id: string;
  titre: string;
  format?: "pdf" | "markdown";
  section?: string | null;
  page?: number | null;
  extrait?: string;
  passage_id?: string;
  similarite?: number;
}

/** Réponse de l'assistant ; `statut` inconnu → échec. */
export interface AnswerDto {
  statut?: string | null;
  texte?: string | null;
  avertissement?: string;
  sources?: SourceDto[];
}

export interface AnswerSource {
  number: number;
  documentId: string;
  title: string;
  section: string | null;
  page: number | null;
  excerpt: string;
  /** Fichier du document, à la page citée pour un PDF. */
  url: string;
}

export interface Answer {
  status: AnswerStatusValue;
  text: string;
  warning: string;
  sources: AnswerSource[];
}

/** Fragment de texte, ou numéro de la source citée. */
export type CitationPart = string | number;

/** `message_out` : une question ou une réponse du fil. */
export interface MessageDto {
  id: string;
  role: "question" | "reponse";
  statut?: string | null;
  texte: string;
  sources?: SourceDto[];
  cree_le?: string;
}

/** `GET /analyses/{id}/conversation`. */
export interface ConversationDto {
  messages?: MessageDto[];
  suggestions?: string[];
  lecture_seule?: boolean;
  avertissement?: string;
}

/** Question du praticien. */
export interface UserMessage {
  id: string;
  who: "user";
  text: string;
  answer?: undefined;
}

/** Réponse de l'assistant. */
export interface BotMessage {
  id: string;
  who: "bot";
  answer: Answer;
}

export type ConversationMessage = UserMessage | BotMessage;

export interface Conversation {
  messages: ConversationMessage[];
  suggestions: string[];
  readOnly: boolean;
  warning: string;
}

/** Événement d'un flux `text/event-stream`, données JSON non contrôlées. */
export interface ServerSentEvent {
  type: string;
  data: unknown;
}

/** Événements du flux de `POST /analyses/{id}/conversation/flux`. */
export type ConversationStreamEvent =
  | { type: "debut"; data: { passages: number; sources?: SourceDto[] } }
  | { type: "fragment"; data: { texte: string } }
  | { type: "fin"; data: { question: MessageDto; reponse: MessageDto; avertissement?: string } };

/** Options de `streamQuestion`. */
export interface StreamQuestionOptions {
  signal?: AbortSignal;
  /** Passages retrouvés dans la documentation, avant la synthèse : à lire sans l'attendre. */
  onStart?: (sources: AnswerSource[]) => void;
  /** Brouillon reçu à mesure. */
  onFragment?: (texte: string) => void;
}

/** Échange vérifié et enregistré, à la fin du flux. */
export interface StreamedExchange {
  question: ConversationMessage;
  answer: ConversationMessage;
  warning: string;
}
