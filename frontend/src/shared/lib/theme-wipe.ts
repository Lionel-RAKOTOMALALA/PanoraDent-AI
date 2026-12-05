import { flushSync } from "react-dom";

type ViewTransitionDocument = Document & {
  startViewTransition?: (update: () => void) => { finished: Promise<void> };
};

/**
 * Changement de thème en « balayage » (effet theme-toggle de beUI) : le nouveau thème
 * s'étend en cercle depuis le bouton cliqué, grâce à l'API View Transitions. Sans
 * cette API, ou si le système demande de réduire les animations, le thème change
 * simplement.
 *
 * `next` est le thème visé ; `apply` met l'état à jour (rendu React forcé synchrone).
 * Le thème est aussi posé aussitôt sur <html>, pour que la capture « après » soit la
 * bonne. Avec l'API, la mise à jour a lieu à l'image suivante.
 */
export function switchThemeWithWipe(origin: Element | null | undefined, next: "light" | "dark", apply: () => void): void {
  const doc = document as ViewTransitionDocument;
  const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  const update = () => {
    flushSync(apply);
    if (next === "dark") document.documentElement.dataset.theme = "dark";
    else delete document.documentElement.dataset.theme;
  };
  if (!doc.startViewTransition || reduce) {
    update();
    return;
  }
  const rect = origin?.getBoundingClientRect();
  const x = rect ? rect.left + rect.width / 2 : window.innerWidth / 2;
  const y = rect ? rect.top + rect.height / 2 : 0;
  const root = document.documentElement;
  root.style.setProperty("--wipe-x", `${x}px`);
  root.style.setProperty("--wipe-y", `${y}px`);
  root.style.setProperty("--wipe-r", `${Math.hypot(Math.max(x, window.innerWidth - x), Math.max(y, window.innerHeight - y))}px`);
  doc.startViewTransition(update);
}
