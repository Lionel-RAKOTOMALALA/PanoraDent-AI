/**
 * Mémoire des versions du registre, partagée entre les écrans (voir `use-model-versions.js`).
 * Module à part : l'API l'invalide à l'activation d'une version sans dépendre du hook.
 */
let cache = null; // { lu, promesse }

export const readVersionsCache = () => cache;
export const writeVersionsCache = (valeur) => {
  cache = valeur;
};

export function invalidateModelVersions() {
  cache = null;
}
