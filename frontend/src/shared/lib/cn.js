import { clsx } from "clsx";
import { twMerge } from "tailwind-merge";

/**
 * Assemble des classes CSS (convention de shadcn/ui) : conditions de `clsx`, puis
 * `tailwind-merge` retire les utilitaires Tailwind en conflit (le dernier l'emporte :
 * `cn("px-2", "px-4")` → `"px-4"`).
 */
export function cn(...inputs) {
  return twMerge(clsx(inputs));
}
