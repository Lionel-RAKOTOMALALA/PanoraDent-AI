import { useEffect, useState } from "react";

import { toAppError } from "@/shared/api";
import type { AppError } from "@/shared/api";

import { fetchAnalyses, fetchAnalysis, fetchAnalysisImageUrl } from "../api/analysis-api";

import type { AnalysisViewModel } from "./types";
import { demoViewModel, realViewModel } from "./view-model";

interface ViewModelState {
  vm: AnalysisViewModel | null;
  loading: boolean;
  error: AppError | null;
}

/** Charge l'analyse réelle (`?id=`) ou construit la démonstration. */
export function useAnalysisViewModel(id: string | null | undefined, ready: boolean) {
  const [state, setState] = useState<ViewModelState>({ vm: null, loading: true, error: null });
  const [version, setVersion] = useState(0);
  useEffect(() => {
    if (!ready) return undefined;
    if (!id) {
      setState({ vm: demoViewModel(), loading: false, error: null });
      return undefined;
    }
    let cancelled = false;
    setState((s) => ({ ...s, loading: true, error: null }));
    Promise.all([fetchAnalysis(id), fetchAnalysisImageUrl(id).catch(() => null), fetchAnalyses().catch(() => [])])
      .then(([analysis, imageUrl, list]) => {
        if (cancelled) return;
        const number = list.find((a) => a.id === id)?.number;
        setState({ vm: realViewModel(analysis, { imageUrl, number }), loading: false, error: null });
      })
      .catch((cause) => {
        if (!cancelled) setState({ vm: null, loading: false, error: toAppError(cause) });
      });
    return () => {
      cancelled = true;
    };
  }, [id, ready, version]);
  return { ...state, reload: () => setVersion((v) => v + 1) };
}

