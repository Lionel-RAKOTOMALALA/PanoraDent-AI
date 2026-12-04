import { useCallback, useEffect, useRef, useState } from "react";

import { toAppError } from "@/shared/api";
import type { AppError } from "@/shared/api";

import { fetchReportDownload, fetchReportPreview } from "../api/report-api";
import type { ReportOptions } from "../api/report-api";

/** Aperçu du PDF : URL locale (blob:), chargement, erreur. */
export interface ReportPreviewState {
  url: string | null;
  isPending: boolean;
  error: AppError | null;
}

export interface ReportPreviewSettings {
  draft?: boolean;
  enabled?: boolean;
}

export interface ReportDownload {
  /** Télécharge le PDF ; renvoie son nom, ou `null` en cas d'échec. */
  download: (options: ReportOptions | undefined) => Promise<string | null>;
  isPending: boolean;
  error: AppError | null;
}

const DELAI_APERCU_MS = 350; // regroupe les clics successifs sur les options

/**
 * Aperçu du compte rendu, demandé au serveur, régénéré quand les options
 * changent. `url` est une URL locale (blob:) du PDF, libérée au remplacement
 * et au démontage. `enabled` : ne rien demander (lecteur, analyse non terminée).
 */
export function useReportPreview(
  analysisId: string | null | undefined,
  options: ReportOptions | undefined,
  { draft = false, enabled = true }: ReportPreviewSettings = {},
): ReportPreviewState {
  const [state, setState] = useState<ReportPreviewState>({ url: null, isPending: false, error: null });
  const urlRef = useRef<string | null>(null);
  const key = JSON.stringify(options);

  const release = () => {
    if (urlRef.current) URL.revokeObjectURL(urlRef.current);
    urlRef.current = null;
  };

  useEffect(() => {
    if (!analysisId || !enabled) return undefined;
    let cancelled = false;
    setState((s) => ({ ...s, isPending: true, error: null }));
    const timer = setTimeout(async () => {
      try {
        const { blob } = await fetchReportPreview(analysisId, JSON.parse(key) as ReportOptions | undefined, { draft });
        if (cancelled) return;
        release();
        urlRef.current = URL.createObjectURL(blob);
        setState({ url: urlRef.current, isPending: false, error: null });
      } catch (cause) {
        if (!cancelled) setState({ url: null, isPending: false, error: toAppError(cause) });
      }
    }, DELAI_APERCU_MS);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [analysisId, key, draft, enabled]);

  useEffect(() => release, []);
  return state;
}

/** Téléchargement du compte rendu définitif : le fichier, sous le nom donné par le serveur. */
export function useReportDownload(analysisId: string | null | undefined): ReportDownload {
  const [state, setState] = useState<Pick<ReportDownload, "isPending" | "error">>({ isPending: false, error: null });
  const download = useCallback(
    async (options: ReportOptions | undefined) => {
      setState({ isPending: true, error: null });
      try {
        const { blob, fileName } = await fetchReportDownload(analysisId as string, options); // proposé seulement pour une vraie analyse
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = fileName;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
        setState({ isPending: false, error: null });
        return fileName;
      } catch (cause) {
        setState({ isPending: false, error: toAppError(cause) });
        return null;
      }
    },
    [analysisId],
  );
  return { download, ...state };
}
