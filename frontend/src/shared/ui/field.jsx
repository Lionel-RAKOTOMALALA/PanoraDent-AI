import * as LabelPrimitive from "@radix-ui/react-label";
import { forwardRef } from "react";

import { cn } from "../lib/cn";

/**
 * Champs du design system (structure shadcn/ui). Le rendu vient des classes de
 * `styles/field.css` (`label`, `input`, `select`, `textarea`), que les écrans
 * peuvent ajuster. Les listes restent des `<select>` natifs : accessibles au
 * clavier et sur mobile.
 */

/** Libellé (Radix Label) : un clic sur le libellé active le contrôle associé. */
export const Label = forwardRef(function Label({ className, ...rest }, ref) {
  return <LabelPrimitive.Root ref={ref} className={cn("label", className)} {...rest} />;
});

/** Champ : libellé, contrôle, aide et message d'erreur. */
export function Field({ label, htmlFor, hint, error, errorId, className, children, ...rest }) {
  return (
    <div className={cn("field", className)} {...rest}>
      {label ? <Label htmlFor={htmlFor}>{label}</Label> : null}
      {children}
      {hint ? <p className="hint">{hint}</p> : null}
      {error ? (
        <p className="error-text" id={errorId} role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}

export const Input = forwardRef(function Input({ className, invalid, ...rest }, ref) {
  return <input ref={ref} className={cn("input", className)} aria-invalid={invalid ? "true" : undefined} {...rest} />;
});

export const Select = forwardRef(function Select({ className, children, ...rest }, ref) {
  return (
    <select ref={ref} className={cn("select", className)} {...rest}>
      {children}
    </select>
  );
});

export const Textarea = forwardRef(function Textarea({ className, ...rest }, ref) {
  return <textarea ref={ref} className={cn("textarea", className)} {...rest} />;
});
