import { useCallback, useEffect, useRef, useState } from "react";

import { toAppError } from "@/shared/api";
import type { AppError } from "@/shared/api";

import { fetchAnalysisStatus, launchAnalysis } from "../api/analysis-api";
import { Processing } from "./analysis";
import type { AnalysisProcessing, ProcessingValue } from "./types";

export const POLL_MS = 2000;

const isActive = (p: ProcessingValue): boolean => p === Processing.QUEUED || p === Processing.RUNNING;

/**
 * Suivi d'une analyse dans la file : le statut est relu toutes les deux
 * secondes tant qu'elle est en file ou en cours (plus simple qu'une connexion
 * maintenue, et largement suffisant pour une inférence de quelques secondes),
 * puis le suivi s'arrête. `relaunch()` la remet en file après un échec.
 *
 * `initial` : statut déjà connu (réponse de la confirmation), pour ne pas
 * attendre la première lecture.
 */
/** Suivi connu : au départ, seuls le statut, le motif et la position sont garantis. */
export type AnalysisProgressState = Pick<AnalysisProcessing, "processing" | "error" | "position"> & Partial<AnalysisProcessing>;

export function useAnalysisProgress(
  id: string | null | undefined,
  { initial = null, enabled = true }: { initial?: AnalysisProgressState | null; enabled?: boolean } = {},
) {
  const [progress, setProgress] = useState<AnalysisProgressState | null>(initial);
  const [error, setError] = useState<AppError | null>(null);
  const [tick, setTick] = useState(0);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  useEffect(() => {
    setProgress(initial);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  useEffect(() => {
    if (!id || !enabled) return undefined;
    if (progress && !isActive(progress.processing)) return undefined;
    let cancelled = false;
    const read = async () => {
      try {
        const next = await fetchAnalysisStatus(id);
        if (cancelled) return;
        setError(null);
        setProgress(next);
      } catch (cause) {
        if (!cancelled) setError(toAppError(cause));
      }
      if (!cancelled) setTick((t) => t + 1);
    };
    timer.current = setTimeout(read, progress ? POLL_MS : 0);
    return () => {
      cancelled = true;
      clearTimeout(timer.current);
    };
  }, [id, enabled, progress, tick]);

  const relaunch = useCallback(async () => {
    // Relance proposée seulement pour une analyse existante (échec affiché).
    const next = await launchAnalysis(id!);
    setProgress(next);
    return next;
  }, [id]);

  return { progress, error, relaunch, active: progress ? isActive(progress.processing) : Boolean(id) };
}
