/**
 * API publique transverse (notation `@x` de FSD) : la seule porte d'entrée
 * autorisée pour `entities/analysis`, qui compose des détections dans son
 * propre modèle. Les autres slices passent par `entities/detection`.
 */
export { DetectionLabel, normalizeDetection, toFractionBox } from "../model/detection";
export { PANO_H, PANO_TEETH, PANO_W, panoBoxFor } from "../lib/pano-geometry";
export type { Box, Detection, DetectionDto, ImageSize, PanoTooth } from "../model/types";
