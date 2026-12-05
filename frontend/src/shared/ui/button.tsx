import { Slot } from "@radix-ui/react-slot";
import { type VariantProps, cva } from "class-variance-authority";
import Link from "next/link";
import { type ComponentPropsWithoutRef, type Ref, forwardRef } from "react";

import { cn } from "../lib/cn";

/**
 * Variantes du bouton (convention shadcn/ui : `cva`). Le rendu vient des classes
 * du design system (`styles/button.css`) : les écrans qui les ajustent dans leur
 * propre CSS gardent leur apparence.
 */
export const buttonVariants = cva("btn", {
  variants: {
    variant: {
      primary: "btn-primary",
      secondary: "btn-secondary",
      ghost: "btn-ghost",
      danger: "btn-danger",
      google: "btn-google",
    },
    size: { default: "", sm: "btn-sm" },
    lumiere: { true: "btn-lumiere", false: "" },
  },
  compoundVariants: [{ variant: "secondary", lumiere: true, className: "discret" }],
  defaultVariants: { variant: "primary", size: "default", lumiere: false },
});

type ButtonVariantProps = VariantProps<typeof buttonVariants>;

/** Variante visuelle du bouton. */
export type ButtonVariant = NonNullable<ButtonVariantProps["variant"]>;

export interface ButtonProps extends ComponentPropsWithoutRef<"button">, Omit<ButtonVariantProps, "lumiere"> {
  /** Rend un lien Next (navigation interne) avec l'apparence d'un bouton. */
  href?: string;
  /** Applique l'apparence à l'élément enfant (Radix `Slot`). */
  asChild?: boolean;
  /** `false` pour couper l'effet lumière sur un principal/secondaire. */
  lumiere?: boolean;
}

/** Variantes qui reçoivent l'effet « lumière » (pilule, libellé révélé). */
const LUMIERE_VARIANTS = new Set<ButtonVariantProps["variant"]>(["primary", "secondary"]);

/**
 * Bouton du design system (structure shadcn/ui).
 *
 * - `variant` : `primary` | `secondary` | `ghost` | `danger` | `google`
 * - `size` : `sm` pour la taille compacte (36 px, 44 px sur téléphone)
 * - `href` : rend un lien Next (navigation interne) avec l'apparence d'un bouton
 * - `asChild` : applique l'apparence à l'élément enfant (Radix `Slot`) ; sans
 *   effet lumière, l'enfant gardant son propre contenu
 * - `lumiere` : `false` pour couper l'effet sur un principal/secondaire
 *
 * L'effet lumière double le libellé : la copie « allumée » est masquée aux
 * technologies d'assistance, le libellé de base reste le nom accessible.
 */
export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = "primary", size, href, asChild = false, lumiere = true, className, children, type = "button", ...rest },
  ref,
) {
  const withLumiere = !asChild && lumiere && LUMIERE_VARIANTS.has(variant);
  const classes = cn(buttonVariants({ variant, size: size === "sm" ? "sm" : "default", lumiere: withLumiere }), className);
  const content = withLumiere ? (
    <>
      <span className="bl-base">{children}</span>
      <span className="bl-on" aria-hidden="true">
        {children}
      </span>
    </>
  ) : (
    children
  );

  if (asChild) {
    return (
      <Slot ref={ref} className={classes} {...rest}>
        {children}
      </Slot>
    );
  }
  if (href) {
    return (
      // Avec `href`, la référence désigne en fait le lien `<a>` rendu par Next.
      <Link ref={ref as Ref<HTMLAnchorElement>} href={href} className={classes} {...(rest as ComponentPropsWithoutRef<"a">)}>
        {content}
      </Link>
    );
  }
  return (
    <button ref={ref} type={type} className={classes} {...rest}>
      {content}
    </button>
  );
});
