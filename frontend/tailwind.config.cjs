/**
 * Tailwind CSS v3 — base de shadcn/ui (refonte de l'interface).
 *
 * Fidélité : couleurs, polices, tailles de texte, rayons et ombres renvoient aux
 * JETONS existants (src/shared/ui/styles/tokens.css) ; les variables de shadcn
 * (shadcn-theme.css) en sont calculées. Changer un jeton change donc l'ancien
 * CSS ET les composants shadcn.
 *
 * Tant que l'ancien CSS coexiste (lots A à E), `preflight` est coupé : la remise à
 * zéro de Tailwind modifierait les pages existantes. Il sera activé au lot F.
 */
const animate = require("tailwindcss-animate");

/** Couleur shadcn (canaux HSL) : accepte les modificateurs d'opacité (`bg-primary/90`). */
const v = (nom) => `hsl(var(--${nom}) / <alpha-value>)`;

/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ["./src/**/*.{js,jsx}", "./pages/**/*.{js,jsx}"],
  darkMode: ["selector", '[data-theme="dark"]'],
  corePlugins: { preflight: false, container: false },
  // Classes de l'ancien CSS qui portent le nom d'un utilitaire Tailwind et dont l'effet
  // diffère : `.outline` (bouton de la visionneuse). `container` est coupé ci-dessus (marges
  // des pages). Les autres collisions (`grid`, `table`, `sr-only`…) ont le même effet que
  // l'ancien CSS ou cèdent à une règle plus précise. À revoir au lot F.
  blocklist: ["outline"],
  theme: {
    container: { center: true, padding: "1rem", screens: { "2xl": "1200px" } },
    extend: {
      colors: {
        border: v("border"),
        input: v("input"),
        ring: v("ring"),
        background: v("background"),
        foreground: v("foreground"),
        primary: { DEFAULT: v("primary"), foreground: v("primary-foreground") },
        secondary: { DEFAULT: v("secondary"), foreground: v("secondary-foreground") },
        destructive: { DEFAULT: v("destructive"), foreground: v("destructive-foreground") },
        muted: { DEFAULT: v("muted"), foreground: v("muted-foreground") },
        accent: { DEFAULT: v("accent"), foreground: v("accent-foreground") },
        popover: { DEFAULT: v("popover"), foreground: v("popover-foreground") },
        card: { DEFAULT: v("card"), foreground: v("card-foreground") },
        // Jetons propres au projet (sans modificateur d'opacité : les teintes douces sont des jetons).
        ink: "var(--color-ink)",
        surface: "var(--color-surface)",
        subtle: "var(--color-subtle)",
        "border-strong": "var(--color-border-strong)",
        "primary-hover": "var(--color-primary-hover)",
        "primary-soft": "var(--color-primary-soft)",
        success: { DEFAULT: "var(--color-success)", soft: "var(--color-success-soft)" },
        warning: { DEFAULT: "var(--color-warning)", soft: "var(--color-warning-soft)" },
        danger: { DEFAULT: "var(--color-danger)", soft: "var(--color-danger-soft)" },
        info: { DEFAULT: "var(--color-info)", soft: "var(--color-info-soft)" },
        viewer: {
          bg: "var(--color-viewer-bg)",
          panel: "var(--color-viewer-panel)",
          raised: "var(--color-viewer-raised)",
          border: "var(--color-viewer-border)",
          text: "var(--color-viewer-text)",
          muted: "var(--color-viewer-muted)",
          accent: "var(--color-viewer-accent)",
        },
        det: {
          tooth: "var(--color-det-tooth)",
          caries: "var(--color-det-caries)",
          deep: "var(--color-det-deep)",
          periapical: "var(--color-det-periapical)",
          impacted: "var(--color-det-impacted)",
        },
      },
      fontFamily: {
        sans: "var(--font-sans)",
        mono: "var(--font-mono)",
        display: "var(--font-display)",
      },
      // Échelle du projet (la taille « xs » vaut 13 px, et non 12 px comme Tailwind par défaut).
      fontSize: {
        xs: "var(--text-xs)",
        sm: "var(--text-sm)",
        base: "var(--text-base)",
        lg: "var(--text-lg)",
        xl: "var(--text-xl)",
        "2xl": "var(--text-2xl)",
        "3xl": "var(--text-3xl)",
        display: "var(--text-display)",
      },
      borderRadius: {
        sm: "var(--radius-sm)",
        md: "var(--radius-md)",
        lg: "var(--radius-lg)",
        xl: "var(--radius-xl)",
        ai: "var(--radius-ai)",
      },
      boxShadow: {
        sm: "var(--shadow-sm)",
        md: "var(--shadow-md)",
        lg: "var(--shadow-lg)",
        card: "var(--card-shadow)",
        focus: "var(--focus-ring)",
      },
      transitionTimingFunction: { out: "var(--ease-out)" },
      transitionDuration: { fast: "var(--duration-fast)", base: "var(--duration-base)", slow: "var(--duration-slow)" },
      zIndex: { sticky: "50", drawer: "60", floating: "80", toast: "90", modal: "100" },
      width: { sidebar: "var(--sidebar-w)" },
      maxWidth: { container: "var(--container)" },
      keyframes: {
        "accordion-down": { from: { height: "0" }, to: { height: "var(--radix-accordion-content-height)" } },
        "accordion-up": { from: { height: "var(--radix-accordion-content-height)" }, to: { height: "0" } },
      },
      animation: {
        "accordion-down": "accordion-down 0.2s ease-out",
        "accordion-up": "accordion-up 0.2s ease-out",
      },
    },
  },
  plugins: [animate],
};
