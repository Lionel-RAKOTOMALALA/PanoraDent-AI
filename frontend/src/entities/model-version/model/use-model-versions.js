import { useEffect, useState } from "react";

import { fetchModelVersions } from "../api/model-version-api";
import { invalidateModelVersions, readVersionsCache, writeVersionsCache } from "./versions-cache";

/**
 * Versions du registre, partagées entre les écrans (une seule lecture à la fois, gardée
 * 60 s) : libellés, filtres et couches s'adaptent aux classes de la version. Elle est
 * relue dès qu'une version est activée. Sans accès au registre : liste vide (l'écran
 * garde alors toutes les classes).
 */
const DUREE_MS = 60_000;

export { invalidateModelVersions };

function lire() {
  const cache = readVersionsCache();
  if (!cache || Date.now() - cache.lu > DUREE_MS) {
    writeVersionsCache({ lu: Date.now(), promesse: fetchModelVersions().catch(() => []) });
  }
  return readVersionsCache().promesse;
}

export function useModelVersions() {
  const [versions, setVersions] = useState(null);
  useEffect(() => {
    let cancelled = false;
    lire().then((v) => !cancelled && setVersions(v));
    return () => {
      cancelled = true;
    };
  }, []);
  return versions;
}

/** Classes d'anomalies d'une version (par son nom), ou null si elle est inconnue ou la liste absente. */
export function classesOfVersion(versions, name) {
  const v = (versions ?? []).find((x) => x.version === name);
  return v?.anomalyClasses ?? null;
}
