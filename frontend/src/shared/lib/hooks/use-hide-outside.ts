import { hideOthers } from "aria-hidden";
import { type RefObject, useEffect } from "react";

/**
 * Tant que `active` est vrai, masque aux technologies d'assistance tout ce qui
 * n'est pas `target` (ni ses ancêtres) : `aria-hidden` sur le reste de la page,
 * comme le faisait Radix Dialog. Les panneaux modaux de beUI piègent le focus,
 * mais laissent le reste de la page lisible par un lecteur d'écran.
 */
export function useHideOutside(active: boolean, target: RefObject<HTMLElement | null>) {
  useEffect(() => {
    if (!active || !target.current) return undefined;
    return hideOthers(target.current);
  }, [active, target]);
}
