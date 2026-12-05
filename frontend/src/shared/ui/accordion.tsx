import { ChevronDown } from "lucide-react";
import { useId } from "react";
import type { HTMLAttributes, ReactNode } from "react";

import { cn } from "@/shared/lib";

/**
 * Accordéon : des sections empilées, chacune repliable, plusieurs ouvertes à
 * la fois. Chaque en-tête est un bouton (`aria-expanded`, `aria-controls`) ;
 * le contenu est une région nommée par son en-tête. Fermé, le contenu reste
 * monté (une saisie en cours n'est pas perdue) mais caché (`hidden`) : il
 * sort de l'ordre de tabulation et de l'arbre d'accessibilité.
 *
 * Sans style propre : l'écran qui l'utilise le met à ses couleurs
 * (`.acc`, `.acc-item`, `.acc-trigger`, `.acc-title`, `.acc-meta`,
 * `.acc-chevron`, `.acc-content`).
 */
export function Accordion({ className, ...rest }: HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("acc", className)} {...rest} />;
}

export interface AccordionItemProps {
  /** Ouvert ou fermé (contrôlé par l'écran). */
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Titre de l'en-tête. */
  title: ReactNode;
  /** Résumé à droite de l'en-tête, visible même fermé (valeur, compte). */
  meta?: ReactNode;
  /** Icône avant le titre. */
  icon?: ReactNode;
  className?: string;
  /** Classes du contenu (ex. `detail` pour un contenu déjà stylé). */
  contentClassName?: string;
  children: ReactNode;
}

export function AccordionItem({ open, onOpenChange, title, meta, icon, className, contentClassName, children }: AccordionItemProps) {
  const id = useId();
  const triggerId = `${id}-trigger`;
  const contentId = `${id}-content`;
  return (
    <section className={cn("acc-item", className)} data-state={open ? "open" : "closed"}>
      <h3 className="acc-heading">
        <button type="button" id={triggerId} className="acc-trigger" aria-expanded={open} aria-controls={contentId} onClick={() => onOpenChange(!open)}>
          {icon ? (
            <span className="acc-icon" aria-hidden="true">
              {icon}
            </span>
          ) : null}
          <span className="acc-title">{title}</span>
          {meta != null && meta !== false ? <span className="acc-meta">{meta}</span> : null}
          <ChevronDown className="acc-chevron" aria-hidden="true" />
        </button>
      </h3>
      <div id={contentId} role="region" aria-labelledby={triggerId} className={cn("acc-content", contentClassName)} hidden={!open}>
        {children}
      </div>
    </section>
  );
}
