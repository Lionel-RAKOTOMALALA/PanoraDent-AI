import * as LabelPrimitive from "@radix-ui/react-label";
import { type ComponentPropsWithoutRef, type ElementRef, type ReactNode, forwardRef } from "react";

import { cn } from "../lib/cn";

/**
 * Champs du design system (structure shadcn/ui). Le rendu vient des classes de
 * `styles/field.css` (`label`, `input`, `select`, `textarea`), que les écrans
 * peuvent ajuster. Les listes restent des `<select>` natifs : accessibles au
 * clavier et sur mobile.
 */

/** Libellé (Radix Label) : un clic sur le libellé active le contrôle associé. */
export type LabelProps = ComponentPropsWithoutRef<typeof LabelPrimitive.Root>;

export const Label = forwardRef<ElementRef<typeof LabelPrimitive.Root>, LabelProps>(function Label({ className, ...rest }, ref) {
  return <LabelPrimitive.Root ref={ref} className={cn("label", className)} {...rest} />;
});

export interface FieldProps extends Omit<ComponentPropsWithoutRef<"div">, "children"> {
  label?: ReactNode;
  /** Identifiant du contrôle que le libellé désigne. */
  htmlFor?: string;
  hint?: ReactNode;
  error?: ReactNode;
  /** Identifiant du message d'erreur (pour `aria-describedby`). */
  errorId?: string;
  children?: ReactNode;
}

/** Champ : libellé, contrôle, aide et message d'erreur. */
export function Field({ label, htmlFor, hint, error, errorId, className, children, ...rest }: FieldProps) {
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

export interface InputProps extends ComponentPropsWithoutRef<"input"> {
  /** Marque le champ invalide (`aria-invalid`). */
  invalid?: boolean;
}

export const Input = forwardRef<HTMLInputElement, InputProps>(function Input({ className, invalid, ...rest }, ref) {
  return <input ref={ref} className={cn("input", className)} aria-invalid={invalid ? "true" : undefined} {...rest} />;
});

export type SelectProps = ComponentPropsWithoutRef<"select">;

export const Select = forwardRef<HTMLSelectElement, SelectProps>(function Select({ className, children, ...rest }, ref) {
  return (
    <select ref={ref} className={cn("select", className)} {...rest}>
      {children}
    </select>
  );
});

export type TextareaProps = ComponentPropsWithoutRef<"textarea">;

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaProps>(function Textarea({ className, ...rest }, ref) {
  return <textarea ref={ref} className={cn("textarea", className)} {...rest} />;
});
