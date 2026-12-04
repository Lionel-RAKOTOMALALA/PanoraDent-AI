import { useCallback, useEffect, useRef, useState } from "react";

import { type AppError, toAppError } from "@/shared/api";

export const AsyncStatus = {
  IDLE: "idle",
  PENDING: "pending",
  SUCCESS: "success",
  ERROR: "error",
} as const;

/** Un des états de `AsyncStatus`. */
export type AsyncStatusValue = (typeof AsyncStatus)[keyof typeof AsyncStatus];

/** Valeur renvoyée par `useAsyncAction`. */
export interface AsyncAction<TArgs extends unknown[], TResult> {
  /** Lance l'action ; ne rejette jamais (`undefined` en cas d'échec). */
  run: (...args: TArgs) => Promise<TResult | undefined>;
  reset: () => void;
  status: AsyncStatusValue;
  error: AppError | null;
  isPending: boolean;
}

/**
 * Enveloppe une action asynchrone (upload, génération de rapport…) dans une
 * machine à états `idle → pending → success | error`.
 *
 * `run` ne rejette jamais : il renvoie la valeur produite, ou `undefined` si
 * l'action a échoué — l'erreur normalisée est alors disponible dans `error`.
 * Les mises à jour d'état sont ignorées après démontage.
 */
export function useAsyncAction<TArgs extends unknown[], TResult>(
  action: (...args: TArgs) => Promise<TResult> | TResult,
): AsyncAction<TArgs, TResult> {
  const [status, setStatus] = useState<AsyncStatusValue>(AsyncStatus.IDLE);
  const [error, setError] = useState<AppError | null>(null);
  const isMounted = useRef(true);

  useEffect(() => {
    isMounted.current = true;
    return () => {
      isMounted.current = false;
    };
  }, []);

  const run = useCallback(
    async (...args: TArgs): Promise<TResult | undefined> => {
      setStatus(AsyncStatus.PENDING);
      setError(null);
      try {
        const result = await action(...args);
        if (isMounted.current) setStatus(AsyncStatus.SUCCESS);
        return result;
      } catch (cause) {
        if (isMounted.current) {
          setError(toAppError(cause));
          setStatus(AsyncStatus.ERROR);
        }
        return undefined;
      }
    },
    [action],
  );

  const reset = useCallback(() => {
    setStatus(AsyncStatus.IDLE);
    setError(null);
  }, []);

  return {
    run,
    reset,
    status,
    error,
    isPending: status === AsyncStatus.PENDING,
  };
}
