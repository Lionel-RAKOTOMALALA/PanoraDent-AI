import { type VariantProps, cva } from "class-variance-authority";
import { type ComponentPropsWithoutRef, type CSSProperties, type ElementType, type ReactNode, useRef, useState } from "react";
import { create } from "zustand";

import { cn } from "../lib/cn";
import { cx, initials } from "../lib/cx";
import { Icon } from "./icon";
import type { IconName } from "./icons";
import { CenterMorphModal, CenterMorphModalContent } from "./motion/center-morph-modal";

/* Variantes (convention shadcn/ui : `cva`) ; le rendu vient des classes du design
   system (`styles/surface.css`), que les écrans peuvent ajuster. */
export const badgeVariants = cva("badge", {
  variants: {
    tone: { success: "badge-success", warning: "badge-warning", danger: "badge-danger", info: "badge-info", primary: "badge-primary" },
    dot: { true: "badge-dot", false: "" },
  },
  defaultVariants: { dot: false },
});

/** Ton prévu par les variantes de la pastille. */
export type BadgeTone = NonNullable<VariantProps<typeof badgeVariants>["tone"]>;

export interface BadgeProps extends ComponentPropsWithoutRef<"span"> {
  /** Ton ; un ton absent des variantes garde sa classe `badge-<ton>`. */
  tone?: BadgeTone | (string & {}) | null;
  dot?: boolean;
}

/** Pastille. `tone` : success | warning | danger | info | primary ; `dot` ajoute la puce. */
export function Badge({ tone, dot, className, children, ...rest }: BadgeProps) {
  return (
    <span className={cn(badgeVariants({ tone: tone as BadgeTone | null | undefined, dot: Boolean(dot) }), horsVariante<BadgeTone>("badge", tone, badgeVariants), className)} {...rest}>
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

/** Ton prévu par les variantes de l'alerte. */
export type AlertTone = NonNullable<VariantProps<typeof alertVariants>["tone"]>;

/** Ton absent des variantes : sa classe `<prefixe>-<ton>` est gardée, comme avant les variantes. */
function horsVariante<T extends string>(
  prefixe: string,
  tone: string | null | undefined,
  variantes: (props: { tone: T }) => string,
): string | null | undefined {
  return tone && !variantes({ tone: tone as T }).includes(`${prefixe}-${tone}`) ? `${prefixe}-${tone}` : null;
}

const ALERT_ICON: Record<string, IconName | undefined> = { success: "check", warning: "alert", danger: "alert", info: "info" };

export interface AlertProps extends Omit<ComponentPropsWithoutRef<"div">, "title"> {
  /** Ton ; un ton absent des variantes garde sa classe `alert-<ton>`. */
  tone?: AlertTone | (string & {});
  /** Icône ; par défaut, celle du ton. */
  icon?: IconName | (string & {});
  title?: ReactNode;
}

/** Alerte : icône + titre en gras + texte. `tone` : success | warning | danger | info. */
export function Alert({ tone = "info", icon, title, className, children, ...rest }: AlertProps) {
  return (
    <div className={cn(alertVariants({ tone: tone as AlertTone }), horsVariante<AlertTone>("alert", tone, alertVariants), className)} {...rest}>
      <Icon name={icon ?? ALERT_ICON[tone] ?? "info"} />
      <div>
        {title ? <strong>{title}</strong> : null}
        {children}
      </div>
    </div>
  );
}

/** Carte blanche à liseré fin ; `pad` ajoute la marge intérieure standard. */
export interface CardProps extends ComponentPropsWithoutRef<"div"> {
  /** Élément rendu (`div` par défaut : `section`, `article`, `a`…). */
  as?: ElementType;
  pad?: boolean;
}

export function Card({ as: Tag = "div", pad, className, children, ...rest }: CardProps) {
  return (
    <Tag className={cx("card", pad && "card-pad", className)} {...rest}>
      {children}
    </Tag>
  );
}

/** Bloc de chargement animé (coupé si « mouvement réduit »). */
export interface SkeletonProps {
  className?: string;
  style?: CSSProperties;
}

export function Skeleton({ className, style }: SkeletonProps) {
  return <span className={cx("skeleton", className)} style={style} aria-hidden="true" />;
}

export interface AvatarProps {
  className?: string;
  style?: CSSProperties;
  children?: ReactNode;
  /** Photo de l'utilisateur. */
  src?: string | null;
  /** Nom (ou e-mail) dont on tire les initiales. */
  name?: string | null;
}

/** Pastille ronde d'initiales. */
export function Avatar({ className, style, children, src, name }: AvatarProps) {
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
export interface UserPhotoProps {
  src?: string | null;
  name?: string | null;
}

export function UserPhoto({ src, name }: UserPhotoProps) {
  const [failed, setFailed] = useState<string | null>(null);
  if (src && failed !== src) {
    return <img className="user-photo" src={src} alt="" referrerPolicy="no-referrer" loading="lazy" decoding="async" onError={() => setFailed(src)} />;
  }
  return initials(name);
}

/* ------------------------------------------------------------------------ */
/* Fenêtre modale (beUI Center Morph Modal)                                  */
/* ------------------------------------------------------------------------ */

/**
 * Fenêtre modale, bâtie sur la Center Morph Modal de beUI : la surface se
 * déplie depuis son centre et s'y replie à la fermeture (fondu simple si
 * « réduire les animations »). Focus piégé dans la fenêtre, placé sur le
 * premier élément interactif à l'ouverture et rendu au déclencheur à la
 * fermeture ; fermeture sur Échap et sur clic à l'extérieur ; reste de la page
 * masqué aux technologies d'assistance et défilement bloqué.
 *
 * Sans portail : la fenêtre reste dans la vue, dont la feuille CSS peut l'ajuster
 * (styles confinés sous `.v-<vue>`). Son habillage vient du design system
 * (`styles/modal.css`, classe `.modal`), pas de beUI.
 *
 * `labelledBy` : identifiant du titre (souvent un `<h2>` des enfants), qui donne
 * son nom accessible à la fenêtre ; `wide` : largeur maximale en pixels.
 */
export interface ModalProps {
  open?: boolean;
  onClose?: () => void;
  /** Identifiant du titre, qui donne son nom accessible à la fenêtre. */
  labelledBy?: string;
  className?: string;
  children?: ReactNode;
  /** Largeur maximale, en pixels. */
  wide?: number;
}

export function Modal({ open, onClose, labelledBy, className, children, wide }: ModalProps) {
  // Les écrans passent souvent `onClose` comme une fonction recréée à chaque
  // rendu : la référence garde la dernière version.
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  return (
    <CenterMorphModal
      open={Boolean(open)}
      onOpenChange={(ouvert) => {
        if (!ouvert) onCloseRef.current?.();
      }}
    >
      <CenterMorphModalContent
        ariaLabelledBy={labelledBy}
        ariaLabel={labelledBy ? undefined : "Fenêtre"}
        portal={false}
        unstyled
        showCloseButton={false}
        className={cx("modal", className)}
        backdropClassName="bg-[var(--modal-scrim)]"
        style={wide ? { width: `min(${wide}px, 100%)` } : undefined}
      >
        {children}
      </CenterMorphModalContent>
    </CenterMorphModal>
  );
}

/* ------------------------------------------------------------------------ */
/* Notifications éphémères (toasts)                                          */
/* ------------------------------------------------------------------------ */

/**
 * Messages éphémères de toute l'application (store Zustand). `show` est une
 * fonction stable : un écran peut la garder dans les dépendances d'un effet.
 */
export interface ToastItem {
  id: string;
  text: ReactNode;
}

export interface ToastOptions {
  /** Durée d'affichage, en millisecondes. */
  duration?: number;
}

export interface ToastState {
  items: ToastItem[];
  show: (text: ReactNode, options?: ToastOptions) => void;
}

export const useToastStore = create<ToastState>()((set) => ({
  items: [],
  show: (text, { duration = 4500 } = {}) => {
    const id = Math.random().toString(36).slice(2);
    set((s) => ({ items: [...s.items, { id, text }] }));
    setTimeout(() => set((s) => ({ items: s.items.filter((item) => item.id !== id) })), duration);
  },
}));

/** Zone unique des notifications éphémères, rendue une fois par l'application. */
export interface ToastProviderProps {
  children?: ReactNode;
}

export function ToastProvider({ children }: ToastProviderProps) {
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
