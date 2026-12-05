import { Processing } from "./analysis";
import type { ActiveModel, Comparison, ComparisonCounts, ComparisonDto, ComparisonRow, ReplayCandidate } from "./types";

/** Ordre d'affichage : anomalies d'abord, la numérotation des dents en dernier. */
const ORDER = ["caries", "deep_caries", "periapical_lesion", "impacted_tooth", "tooth"];

/**
 * DTO `/analyses/{id}/comparaison` → modèle applicatif. `rows` est `null`
 * tant que le rejeu n'est pas terminé. Chaque ligne : propositions de
 * l'ancien modèle, du nouveau, communes (même classe, IoU ≥ 0,50), et ce que
 * chacun voit seul.
 */
export function normalizeComparison(dto: ComparisonDto): Comparison {
  const parClasse = dto.par_classe;
  const rows: ComparisonRow[] | null = parClasse
    ? Object.entries(parClasse)
        .map(([label, c]) => ({
          label,
          before: c.origine,
          after: c.rejeu,
          common: c.communes,
          onlyBefore: c.seulement_origine,
          onlyAfter: c.seulement_rejeu,
        }))
        .sort((a, b) => rank(a.label) - rank(b.label))
    : null;
  return {
    threshold: dto.seuil,
    origin: { id: dto.origine.id, ref: dto.origine.reference, modelVersion: dto.origine.model_version },
    replay: { id: dto.rejeu.id, ref: dto.rejeu.reference, status: dto.rejeu.statut, modelVersion: dto.rejeu.model_version },
    rows,
    totals: rows ? totals(rows) : null,
  };
}

function rank(label: string): number {
  const i = ORDER.indexOf(label);
  return i === -1 ? ORDER.length : i;
}

function totals(rows: ComparisonRow[]): ComparisonCounts {
  return rows.reduce<ComparisonCounts>(
    (t, r) => ({ before: t.before + r.before, after: t.after + r.after, common: t.common + r.common, onlyBefore: t.onlyBefore + r.onlyBefore, onlyAfter: t.onlyAfter + r.onlyAfter }),
    { before: 0, after: 0, common: 0, onlyBefore: 0, onlyAfter: 0 },
  );
}

/**
 * Rejouer est proposé si l'analyse est terminée, qu'un modèle est actif et que
 * ce n'est pas déjà celui qui l'a produite. Le serveur revérifie.
 */
export function canReplay(analysis: ReplayCandidate | null | undefined, active: ActiveModel | null | undefined): boolean {
  return Boolean(analysis && active && analysis.processing === Processing.DONE && analysis.modelVersion !== active.version);
}
