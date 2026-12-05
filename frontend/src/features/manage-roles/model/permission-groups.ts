import type { PermissionOption } from "@/entities/role";

/** Groupe de permissions affiché sous une même légende. */
export interface PermissionGroup {
  legend: string;
  codes: readonly string[];
}

/**
 * Présentation des permissions du catalogue backend (`GET /permissions`) :
 * regroupement, libellés courts de la matrice, permissions sensibles.
 */
export const PERMISSION_GROUPS: readonly PermissionGroup[] = [
  { legend: "Analyses", codes: ["analysis:create", "analysis:read", "analysis:delete"] },
  { legend: "Revue des détections", codes: ["detection:review", "analysis:reopen"] },
  { legend: "Comptes rendus", codes: ["report:generate"] },
  { legend: "Modèle", codes: ["model:read", "model:manage"] },
  { legend: "Assistant documentaire", codes: ["assistant:use", "document:manage"] },
  { legend: "Administration", codes: ["user:manage", "role:manage", "cabinet:manage"] },
];

const MATRIX_LABELS: Readonly<Record<string, string>> = {
  "analysis:create": "Analyses — créer",
  "analysis:read": "Analyses — consulter",
  "analysis:delete": "Analyses — supprimer",
  "detection:review": "Revue des détections (valider, corriger, ajouter, supprimer)",
  "analysis:reopen": "Réouverture d’une analyse clôturée (motif obligatoire)",
  "report:generate": "Génération du compte rendu",
  "model:read": "Consultation de la performance du modèle",
  "model:manage": "Activation d’une version de modèle (bascule)",
  "user:manage": "Gestion des utilisateurs",
  "role:manage": "Gestion des rôles",
  "cabinet:manage": "Paramètres du cabinet (en-tête des comptes rendus)",
  "assistant:use": "Questions à l’assistant documentaire",
  "document:manage": "Gestion de la base documentaire de l’assistant",
};

/** Réservées à l'administration : signalées « Sensible ». */
// La réouverture lève le verrou d'une analyse clôturée : réservée, elle aussi.
export const SENSITIVE_PERMISSIONS: ReadonlySet<string> = new Set<string>(["user:manage", "role:manage", "model:manage", "analysis:reopen", "cabinet:manage", "document:manage"]);

/** Ordre d'affichage : celui des groupes, puis les codes inconnus. */
export function orderedPermissions(catalog: readonly Pick<PermissionOption, "code">[]): string[] {
  const known = PERMISSION_GROUPS.flatMap((g) => g.codes);
  const codes = catalog.map((p) => p.code);
  return [...known.filter((c) => codes.includes(c)), ...codes.filter((c) => !known.includes(c))];
}

/** Libellé court (matrice) ; à défaut, le libellé du catalogue. */
export function permissionLabel(code: string, catalog: readonly PermissionOption[] = []): string {
  return MATRIX_LABELS[code] ?? catalog.find((p) => p.code === code)?.label ?? code;
}
