import type { CSSProperties } from "react";

import { markPath } from "../lib/marks";
import { detectionType, typeTooltip } from "../model/detection";

export interface DetSwatchProps {
  label: string;
  /** Rempli de la couleur de la classe (sinon, pastille de la feuille de style). */
  filled?: boolean;
  style?: CSSProperties;
}

/** Carré de couleur d'une classe (toujours accompagné de son nom ailleurs). */
export function DetSwatch({ label, filled, style }: DetSwatchProps) {
  const type = detectionType(label);
  return <span className={`det-swatch ${type.cls}`} style={filled ? { background: "currentColor", ...style } : style} aria-hidden="true" />;
}

export interface TypeMarkProps {
  label: string;
  /** Côté du carré SVG, en pixels. */
  size?: number;
}

/** Marque d'un type d'anomalie (forme + couleur), décorative : le nom l'accompagne. */
export function TypeMark({ label, size = 12 }: TypeMarkProps) {
  const r = size / 2 - 1.5;
  return (
    <svg className="type-mark" width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true" focusable="false">
      <path d={markPath(label, size / 2, size / 2, r)} fill={detectionType(label).color} stroke="#0B1220" strokeWidth="1" />
    </svg>
  );
}

export interface TypeChipProps {
  label: string;
}

/** Abréviation de type + pastille, nom complet pour les lecteurs d'écran. */
export function TypeChip({ label }: TypeChipProps) {
  const type = detectionType(label);
  return (
    <span className="type-chip" title={typeTooltip(label)}>
      <span className={`det-swatch ${type.cls}`} aria-hidden="true" />
      <span aria-hidden="true">{type.abbr}</span>
      <span className="sr-only">{type.label}</span>
    </span>
  );
}
