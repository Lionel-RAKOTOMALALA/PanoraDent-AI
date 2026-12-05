import { useCallback, useEffect, useState } from "react";

import { type AppError, toAppError } from "@/shared/api";

/** État d'une ressource chargée par `useAsyncResource`. */
export interface AsyncResourceState<T> {
  data: T | null;
  error: AppError | null;
  isLoading: boolean;
}

/** Valeur renvoyée par `useAsyncResource`. */
export interface AsyncResource<T> extends AsyncResourceState<T> {
  reload: () => void;
  setData: (data: T) => void;
}

/**
 * Charge une ressource asynchrone au montage et la recharge sur demande.
 * `fetcher` doit être une référence STABLE (fonction de module) : elle sert de
 * dépendance à l'effet.
 *
 * Renvoie `{ data, error, isLoading, reload, setData }`. `error` est une
 * `AppError` ; `setData` remplace la donnée par celle qu'une écriture vient
 * de renvoyer, sans nouvelle requête.
 */
export function useAsyncResource<T>(fetcher: () => Promise<T>): AsyncResource<T> {
  const [state, setState] = useState<AsyncResourceState<T>>({ data: null, error: null, isLoading: true });
  const [version, setVersion] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setState((previous) => ({ ...previous, error: null, isLoading: true }));
    fetcher()
      .then((data) => {
        if (!cancelled) setState({ data, error: null, isLoading: false });
      })
      .catch((cause: unknown) => {
        if (!cancelled) setState({ data: null, error: toAppError(cause), isLoading: false });
      });
    return () => {
      cancelled = true;
    };
  }, [fetcher, version]);

  const reload = useCallback(() => setVersion((v) => v + 1), []);
  const setData = useCallback((data: T) => setState({ data, error: null, isLoading: false }), []);
  return { ...state, reload, setData };
}
