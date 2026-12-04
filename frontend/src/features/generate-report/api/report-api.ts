import { httpClient } from "@/shared/api";

/**
 * Compte rendu PDF (sprint 8) : `GET /api/v1/analyses/{id}/compte-rendu`.
 * Reconstruit par le serveur à chaque demande (rien n'est stocké), identique
 * d'une fois à l'autre ; chaque aperçu et chaque téléchargement est journalisé.
 *
 * Options : `image`, `comments`, `rejected` ; `draft` pour l'aperçu d'une
 * analyse non clôturée (filigrane « BROUILLON », non téléchargeable).
 */
/** Options de l'écran : image, commentaires, détections rejetées. */
export interface ReportOptions {
  image?: boolean;
  comments?: boolean;
  rejected?: boolean;
}

/** Brouillon (aperçu d'une analyse non clôturée) ou téléchargement. */
export interface ReportMode {
  draft?: boolean;
  download?: boolean;
}

/** Paramètres de la requête, au format du serveur. */
export interface ReportParams {
  image: boolean;
  commentaires: boolean;
  rejetees: boolean;
  brouillon: boolean;
  telecharger: boolean;
}

/** PDF reçu et nom de fichier annoncé par le serveur. */
export interface ReportFile {
  blob: Blob;
  fileName: string;
}

/** Ce qu'on relit d'une erreur HTTP (forme d'une erreur axios). */
interface ErrorWithBody {
  response?: { data?: unknown };
}

export const DEFAULT_REPORT_OPTIONS: Required<ReportOptions> = { image: true, comments: true, rejected: false };

/** Options de l'écran → paramètres de la requête. */
export function toReportParams({ image = true, comments = true, rejected = false }: ReportOptions = {}, { draft = false, download = false }: ReportMode = {}): ReportParams {
  return { image, commentaires: comments, rejetees: rejected, brouillon: draft, telecharger: download };
}

/** Nom du fichier annoncé par le serveur (`Content-Disposition`), sinon un nom par défaut. */
export function fileNameFrom(disposition: string | null | undefined, fallback = "compte-rendu.pdf"): string {
  const m = /filename="?([^";]+)"?/i.exec(disposition ?? "");
  return m ? m[1] : fallback;
}

/**
 * Réponse demandée en binaire : une erreur du serveur arrive alors comme un
 * Blob. On la relit en JSON pour que son message (« Clôturez la relecture… »)
 * remonte tel quel, et non un simple « erreur 409 ».
 */
export async function withJsonErrorBody<E>(error: E): Promise<E> {
  const response = (error as ErrorWithBody | null | undefined)?.response;
  const data = response?.data;
  if (response && data && typeof (data as { text?: unknown }).text === "function") {
    try {
      response.data = JSON.parse(await (data as Blob).text());
    } catch {
      /* corps illisible : le message générique selon le statut s'appliquera */
    }
  }
  return error;
}

async function requestPdf(analysisId: string, options: ReportOptions | undefined, mode: ReportMode): Promise<ReportFile> {
  try {
    const { data, headers } = await httpClient.get<Blob>(`/analyses/${analysisId}/compte-rendu`, {
      params: toReportParams(options, mode),
      responseType: "blob",
    });
    return { blob: data, fileName: fileNameFrom(headers?.["content-disposition"] as string | undefined) };
  } catch (error) {
    throw await withJsonErrorBody(error);
  }
}

/** Aperçu (affiché, journalisé comme « généré »). */
export function fetchReportPreview(analysisId: string, options: ReportOptions | undefined, { draft = false }: Pick<ReportMode, "draft"> = {}): Promise<ReportFile> {
  return requestPdf(analysisId, options, { draft });
}

/** Téléchargement du compte rendu définitif (journalisé comme « téléchargé »). */
export function fetchReportDownload(analysisId: string, options: ReportOptions | undefined): Promise<ReportFile> {
  return requestPdf(analysisId, options, { download: true });
}
