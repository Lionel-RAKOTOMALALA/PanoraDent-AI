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

/** Réponse « enveloppe » du serveur : le PDF encodé en base64 dans du JSON. */
interface ReportEnvelope {
  nom: string;
  type: string;
  contenu: string;
}

export const DEFAULT_REPORT_OPTIONS: Required<ReportOptions> = { image: true, comments: true, rejected: false };

/** Options de l'écran → paramètres de la requête. */
export function toReportParams({ image = true, comments = true, rejected = false }: ReportOptions = {}, { draft = false, download = false }: ReportMode = {}): ReportParams {
  return { image, commentaires: comments, rejetees: rejected, brouillon: draft, telecharger: download };
}

/** Octets d'un contenu base64. */
function fromBase64(text: string): Uint8Array<ArrayBuffer> {
  const binary = atob(text);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

/**
 * Le PDF est demandé dans une enveloppe JSON (`enveloppe=true`), pas en
 * binaire : les gestionnaires de téléchargement installés dans le navigateur
 * (IDM, NDM…) repèrent une réponse PDF, coupent la requête de la page pour
 * récupérer le fichier eux-mêmes, et la page reçoit un corps vide — aperçu
 * blanc, fichier de 0 octet. Une réponse JSON leur échappe. Les erreurs
 * arrivent en JSON, leur message remonte tel quel.
 */
async function requestPdf(analysisId: string, options: ReportOptions | undefined, mode: ReportMode): Promise<ReportFile> {
  const { data } = await httpClient.get<ReportEnvelope>(`/analyses/${analysisId}/compte-rendu`, {
    params: { ...toReportParams(options, mode), enveloppe: true },
  });
  const bytes = fromBase64(data.contenu);
  return { blob: new Blob([bytes], { type: data.type || "application/pdf" }), fileName: data.nom || "compte-rendu.pdf" };
}

/** Aperçu (affiché, journalisé comme « généré »). */
export function fetchReportPreview(analysisId: string, options: ReportOptions | undefined, { draft = false }: Pick<ReportMode, "draft"> = {}): Promise<ReportFile> {
  return requestPdf(analysisId, options, { draft });
}

/** Téléchargement du compte rendu définitif (journalisé comme « téléchargé »). */
export function fetchReportDownload(analysisId: string, options: ReportOptions | undefined): Promise<ReportFile> {
  return requestPdf(analysisId, options, { download: true });
}
