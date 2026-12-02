import { Slot } from "@radix-ui/react-slot";
import { cva } from "class-variance-authority";
import Link from "next/link";
import { forwardRef } from "react";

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

/** Variantes qui reçoivent l'effet « lumière » (pilule, libellé révélé). */
const LUMIERE_VARIANTS = new Set(["primary", "secondary"]);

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
export const Button = forwardRef(function Button(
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
      <Link ref={ref} href={href} className={classes} {...rest}>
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
