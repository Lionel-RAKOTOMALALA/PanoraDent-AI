import { useEffect } from "react";

import { fetchModelVersions } from "../api/model-version-api";
import type { ModelVersion } from "./types";
import { invalidateModelVersions, useModelVersionsStore } from "./versions-cache";

/**
 * Versions du registre, partagées entre les écrans (une seule lecture à la fois, gardée
 * 60 s) : libellés, filtres et couches s'adaptent aux classes de la version. Elle est
 * relue dès qu'une version est activée. Sans accès au registre : liste vide (l'écran
 * garde alors toutes les classes).
 */
const DUREE_MS = 60_000;

export { invalidateModelVersions, useModelVersionsStore };

/** Lit les versions si elles sont absentes ou trop anciennes ; une seule lecture à la fois. */
export function chargerModelVersions(): Promise<void> {
  const { lu, enCours } = useModelVersionsStore.getState();
  if (enCours || (lu && Date.now() - lu <= DUREE_MS)) return enCours ?? Promise.resolve();
  const lecture = fetchModelVersions()
    .catch(() => [])
    .then((versions) => useModelVersionsStore.setState({ versions, lu: Date.now(), enCours: null }));
  useModelVersionsStore.setState({ enCours: lecture });
  return lecture;
}

export function useModelVersions(): ModelVersion[] | null {
  useEffect(() => {
    chargerModelVersions();
  }, []);
  return useModelVersionsStore((s) => s.versions);
}

/** Classes d'anomalies d'une version (par son nom), ou null si elle est inconnue ou la liste absente. */
export function classesOfVersion(
  versions: readonly Pick<ModelVersion, "version" | "anomalyClasses">[] | null | undefined,
  name: string | null | undefined,
): string[] | null {
  const v = (versions ?? []).find((x) => x.version === name);
  return v?.anomalyClasses ?? null;
}
