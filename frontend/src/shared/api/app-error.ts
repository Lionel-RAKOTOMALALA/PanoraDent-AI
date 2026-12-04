/** Catégories d'erreur exposées à l'UI, indépendantes du client HTTP. */
export const ErrorCode = {
  NETWORK: "network",
  TIMEOUT: "timeout",
  VALIDATION: "validation",
  NOT_FOUND: "not_found",
  UNAUTHORIZED: "unauthorized",
  FORBIDDEN: "forbidden",
  CONFLICT: "conflict",
  SERVER: "server",
  UNKNOWN: "unknown",
} as const;

/** Une des catégories de `ErrorCode` (`"network"`, `"timeout"`…). */
export type ErrorCodeValue = (typeof ErrorCode)[keyof typeof ErrorCode];

/** Options du constructeur d'`AppError`. */
export interface AppErrorOptions {
  cause?: unknown;
  serverCode?: string | null;
  status?: number | null;
  details?: unknown;
}

/**
 * Corps d'erreur du backend : `{ "code": "…", "message": "…", "details"?: … }`.
 * Tous les champs sont optionnels : un proxy peut renvoyer autre chose.
 */
export interface ApiErrorBody {
  code?: unknown;
  message?: unknown;
  details?: unknown;
}

const DEFAULT_MESSAGES: Record<ErrorCodeValue, string> = {
  [ErrorCode.NETWORK]: "Backend injoignable. Vérifiez que la stack est démarrée.",
  [ErrorCode.TIMEOUT]: "Le serveur met trop de temps à répondre. Réessayez.",
  [ErrorCode.VALIDATION]: "Données invalides.",
  [ErrorCode.NOT_FOUND]: "Ressource introuvable.",
  [ErrorCode.UNAUTHORIZED]: "Votre session a expiré. Reconnectez-vous.",
  [ErrorCode.FORBIDDEN]: "Votre rôle ne permet pas cette action.",
  [ErrorCode.CONFLICT]: "Cet élément existe déjà.",
  [ErrorCode.SERVER]: "Erreur du serveur pendant le traitement.",
  [ErrorCode.UNKNOWN]: "Une erreur inattendue est survenue.",
};

/**
 * Erreur normalisée : l'UI n'a jamais à connaître la forme d'une erreur axios.
 *
 * - `code` : catégorie (`ErrorCode`), déduite du statut HTTP ;
 * - `serverCode` : code métier renvoyé par le backend (`adresse_deja_prise`,
 *   `dernier_administrateur`, `non_authentifie`…), `null` sans corps JSON ;
 * - `details` : précisions éventuelles du backend (champs invalides…).
 */
export class AppError extends Error {
  code: ErrorCodeValue;
  serverCode: string | null;
  status: number | null;
  details: unknown;

  constructor(
    code: ErrorCodeValue,
    message?: string,
    { cause, serverCode = null, status = null, details }: AppErrorOptions = {},
  ) {
    super(message ?? DEFAULT_MESSAGES[code] ?? DEFAULT_MESSAGES[ErrorCode.UNKNOWN]);
    this.name = "AppError";
    this.code = code;
    this.serverCode = serverCode;
    this.status = status;
    this.details = details;
    this.cause = cause;
  }
}

function codeFromStatus(status: number): ErrorCodeValue {
  if (status === 400 || status === 422) return ErrorCode.VALIDATION;
  if (status === 401) return ErrorCode.UNAUTHORIZED;
  if (status === 403) return ErrorCode.FORBIDDEN;
  if (status === 404) return ErrorCode.NOT_FOUND;
  if (status === 409) return ErrorCode.CONFLICT;
  if (status >= 500) return ErrorCode.SERVER;
  return ErrorCode.UNKNOWN;
}

/** Forme minimale d'une erreur axios (ou assimilée) lue par `toAppError`. */
interface HttpLikeError {
  code?: unknown;
  response?: { status: number; data?: unknown } | null;
}

/**
 * Convertit n'importe quelle exception en `AppError`.
 *
 * Le backend renvoie toute erreur sous la forme
 * `{ "code": "…", "message": "…", "details"?: … }` : `message` est en français
 * et s'affiche tel quel ; à défaut, on retombe sur le message générique de la
 * catégorie (erreur réseau, proxy, page HTML d'erreur…).
 */
export function toAppError(error: unknown): AppError {
  if (error instanceof AppError) return error;

  const candidate = error as HttpLikeError | null | undefined;
  if (candidate?.code === "ECONNABORTED" || candidate?.code === "ETIMEDOUT") {
    return new AppError(ErrorCode.TIMEOUT, undefined, { cause: error });
  }

  const response = candidate?.response;
  if (!response) {
    return new AppError(ErrorCode.NETWORK, undefined, { cause: error });
  }

  const body: ApiErrorBody = response.data && typeof response.data === "object" ? (response.data as ApiErrorBody) : {};
  const message = typeof body.message === "string" && body.message.trim() ? body.message : undefined;
  return new AppError(codeFromStatus(response.status), message, {
    cause: error,
    serverCode: typeof body.code === "string" ? body.code : null,
    status: response.status,
    details: body.details,
  });
}

/** Réponse `fetch` en erreur → `AppError`, avec le message du backend s'il y en a un. */
export async function errorFromResponse(response: Response): Promise<AppError> {
  let body: ApiErrorBody | null = {};
  try {
    body = (await response.json()) as ApiErrorBody | null;
  } catch {
    body = {};
  }
  const message = typeof body?.message === "string" && body.message.trim() ? body.message : undefined;
  return new AppError(codeFromStatus(response.status), message, {
    serverCode: typeof body?.code === "string" ? body.code : null,
    status: response.status,
    details: body?.details,
  });
}
