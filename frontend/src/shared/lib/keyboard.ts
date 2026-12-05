/** Raccourcis clavier de la visionneuse. */

const NOT_TEXT = new Set(["range", "checkbox", "radio", "button", "submit", "reset"]);
const ARROWS = new Set(["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"]);

/**
 * La touche appartient au champ ciblé : saisie de texte, liste déroulante, ou
 * flèches sur un curseur (seuil de confiance). Les raccourcis s'effacent alors.
 */
export function keyBelongsToField(target: EventTarget | null | undefined, key: string): boolean {
  // Une cible d'événement n'est pas forcément un élément : on ne lit que `closest`.
  const el = target as Partial<Pick<Element, "closest">> | null | undefined;
  if (!el?.closest) return false;
  if (el.closest("textarea, select, [contenteditable='true']")) return true;
  const input = el.closest("input");
  if (!input) return false;
  if (!NOT_TEXT.has(input.type)) return true;
  return input.type === "range" && ARROWS.has(key);
}

/** La cible est une zone de saisie de texte (Entrée et Échap lui reviennent). Une liste déroulante n'en est pas une. */
export function keyBelongsToTextEntry(target: EventTarget | null | undefined): boolean {
  const el = target as Partial<Pick<Element, "closest">> | null | undefined;
  if (!el?.closest) return false;
  if (el.closest("textarea, [contenteditable='true']")) return true;
  const input = el.closest("input");
  return Boolean(input) && !NOT_TEXT.has((input as HTMLInputElement).type);
}
