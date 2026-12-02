import * as DialogPrimitive from "@radix-ui/react-dialog";
import { cva } from "class-variance-authority";
import { useRef, useState } from "react";
import { create } from "zustand";

import { cn } from "../lib/cn";
import { cx, initials } from "../lib/cx";
import { Icon } from "./icon";

/* Variantes (convention shadcn/ui : `cva`) ; le rendu vient des classes du design
   system (`styles/surface.css`), que les écrans peuvent ajuster. */
export const badgeVariants = cva("badge", {
  variants: {
    tone: { success: "badge-success", warning: "badge-warning", danger: "badge-danger", info: "badge-info", primary: "badge-primary" },
    dot: { true: "badge-dot", false: "" },
  },
  defaultVariants: { dot: false },
});

/** Pastille. `tone` : success | warning | danger | info | primary ; `dot` ajoute la puce. */
export function Badge({ tone, dot, className, children, ...rest }) {
  return (
    <span className={cn(badgeVariants({ tone, dot: Boolean(dot) }), horsVariante("badge", tone, badgeVariants), className)} {...rest}>
      {children}
    </span>
  );
}

export const alertVariants = cva("alert", {
  variants: {
    tone: { success: "alert-success", warning: "alert-warning", danger: "alert-danger", info: "alert-info" },
  },
  defaultVariants: { tone: "info" },
});

/** Ton absent des variantes : sa classe `<prefixe>-<ton>` est gardée, comme avant les variantes. */
function horsVariante(prefixe, tone, variantes) {
  return tone && !variantes({ tone }).includes(`${prefixe}-${tone}`) ? `${prefixe}-${tone}` : null;
}

const ALERT_ICON = { success: "check", warning: "alert", danger: "alert", info: "info" };

/** Alerte : icône + titre en gras + texte. `tone` : success | warning | danger | info. */
export function Alert({ tone = "info", icon, title, className, children, ...rest }) {
  return (
    <div className={cn(alertVariants({ tone }), horsVariante("alert", tone, alertVariants), className)} {...rest}>
      <Icon name={icon ?? ALERT_ICON[tone] ?? "info"} />
      <div>
        {title ? <strong>{title}</strong> : null}
        {children}
      </div>
    </div>
  );
}

/** Carte blanche à liseré fin ; `pad` ajoute la marge intérieure standard. */
export function Card({ as: Tag = "div", pad, className, children, ...rest }) {
  return (
    <Tag className={cx("card", pad && "card-pad", className)} {...rest}>
      {children}
    </Tag>
  );
}

/** Bloc de chargement animé (coupé si « mouvement réduit »). */
export function Skeleton({ className, style }) {
  return <span className={cx("skeleton", className)} style={style} aria-hidden="true" />;
}

/** Pastille ronde d'initiales. */
export function Avatar({ className, style, children, src, name }) {
  return (
    <span className={cx("avatar", className)} style={style} aria-hidden="true">
      {src || name !== undefined ? <UserPhoto src={src} name={name} /> : children}
    </span>
  );
}

/**
 * Contenu d'une pastille d'utilisateur : sa photo (importée ou Google), sinon
 * ses initiales. Si l'image ne se charge pas (photo Google retirée, réseau),
 * on retombe sur les initiales. À placer dans un conteneur rond existant
 * (`.avatar`, `.av`, `.avatar-btn`) : l'image en prend la forme.
 *
 * `referrerPolicy="no-referrer"` : les photos Google sont parfois refusées
 * quand le navigateur envoie l'adresse de la page.
 */
export function UserPhoto({ src, name }) {
  const [failed, setFailed] = useState(null);
  if (src && failed !== src) {
    return <img className="user-photo" src={src} alt="" referrerPolicy="no-referrer" loading="lazy" decoding="async" onError={() => setFailed(src)} />;
  }
  return initials(name);
}

/* ------------------------------------------------------------------------ */
/* Fenêtre modale (Radix Dialog, structure shadcn/ui)                        */
/* ------------------------------------------------------------------------ */

/**
 * Fenêtre modale, bâtie sur Radix Dialog : focus piégé dans la fenêtre, placé
 * sur le premier élément interactif à l'ouverture et rendu au déclencheur à la
 * fermeture ; fermeture sur Échap et sur clic à l'extérieur ; reste de la page
 * masqué aux technologies d'assistance et défilement bloqué.
 *
 * Sans portail : la fenêtre reste dans la vue, dont la feuille CSS peut l'ajuster
 * (styles confinés sous `.v-<vue>`). Le fond enveloppe la fenêtre (« overlay
 * défilant » de Radix), comme dans le design system (`styles/modal.css`).
 *
 * `labelledBy` : identifiant du titre (souvent un `<h2>` des enfants), qui donne
 * son nom accessible à la fenêtre ; `wide` : largeur maximale en pixels.
 */
export function Modal({ open, onClose, labelledBy, className, children, wide }) {
  // Les écrans passent souvent `onClose` comme une fonction recréée à chaque
  // rendu : la référence garde la dernière version.
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  return (
    <DialogPrimitive.Root open={Boolean(open)} onOpenChange={(ouvert) => (ouvert ? null : onCloseRef.current?.())}>
      <DialogPrimitive.Overlay className="modal-backdrop" data-open="true">
        <DialogPrimitive.Content
          className={cx("modal", className)}
          style={wide ? { width: `min(${wide}px, 100%)` } : undefined}
          aria-labelledby={labelledBy}
          aria-describedby={undefined}
        >
          {children}
        </DialogPrimitive.Content>
      </DialogPrimitive.Overlay>
    </DialogPrimitive.Root>
  );
}

/* ------------------------------------------------------------------------ */
/* Notifications éphémères (toasts)                                          */
/* ------------------------------------------------------------------------ */

/**
 * Messages éphémères de toute l'application (store Zustand). `show` est une
 * fonction stable : un écran peut la garder dans les dépendances d'un effet.
 */
export const useToastStore = create((set) => ({
  items: [],
  show: (text, { duration = 4500 } = {}) => {
    const id = Math.random().toString(36).slice(2);
    set((s) => ({ items: [...s.items, { id, text }] }));
    setTimeout(() => set((s) => ({ items: s.items.filter((item) => item.id !== id) })), duration);
  },
}));

/** Zone unique des notifications éphémères, rendue une fois par l'application. */
export function ToastProvider({ children }) {
  const items = useToastStore((s) => s.items);
  return (
    <>
      {children}
      <div className="pd-toast-zone" role="status" aria-live="polite">
        {items.map((item) => (
          <div key={item.id} className="pd-toast">
            {item.text}
          </div>
        ))}
      </div>
    </>
  );
}

/** `const toast = useToast(); toast("Texte")`. */
export function useToast() {
  return useToastStore((s) => s.show);
}
