import { describe, expect, it } from "vitest";

import { buttonVariants } from "./button";
import { alertVariants, badgeVariants } from "./feedback";

const classes = (s: string) => s.split(/\s+/).filter(Boolean).sort();

describe("variantes shadcn : mêmes classes que le design system d'avant", () => {
  it("bouton : variante, taille, effet lumière (et « discret » sur le secondaire)", () => {
    expect(classes(buttonVariants({ variant: "primary", lumiere: true }))).toEqual(["btn", "btn-lumiere", "btn-primary"]);
    expect(classes(buttonVariants({ variant: "secondary", size: "sm", lumiere: true }))).toEqual(
      ["btn", "btn-lumiere", "btn-secondary", "btn-sm", "discret"].sort(),
    );
    expect(classes(buttonVariants({ variant: "danger" }))).toEqual(["btn", "btn-danger"]);
    expect(classes(buttonVariants({ variant: "google" }))).toEqual(["btn", "btn-google"]);
  });

  it("pastille et alerte : ton et puce", () => {
    expect(classes(badgeVariants({ tone: "success", dot: true }))).toEqual(["badge", "badge-dot", "badge-success"]);
    expect(classes(badgeVariants({}))).toEqual(["badge"]);
    expect(classes(alertVariants({ tone: "danger" }))).toEqual(["alert", "alert-danger"]);
    expect(classes(alertVariants({}))).toEqual(["alert", "alert-info"]);
  });
});
