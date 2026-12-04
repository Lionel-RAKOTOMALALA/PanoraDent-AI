import type { LocaleMessages } from "@/shared/lib/i18n";

/**
 * Textes des composants beUI en français (espace de noms = composant). Chaque composant
 * garde ses textes anglais par défaut ; le `LocaleProvider` de l'application les remplace.
 */
export const BEUI_MESSAGES_FR: LocaleMessages = {
  commandPalette: {
    placeholder: "Rechercher une page ou une action…",
    empty: "Aucun résultat.",
    close: "Fermer la palette de commandes",
    dialog: "Palette de commandes",
    list: "Commandes",
    results: "Résultats",
    navigate: "Parcourir",
    select: "Choisir",
    dismiss: "Fermer",
    recent: "Récents",
    clearRecent: "Effacer les récents",
  },
  loader: {
    label: "Chargement",
    scramble: "CHARGEMENT",
  },
  drawer: {
    close: "Fermer le panneau",
  },
  centerMorphModal: {
    close: "Fermer la fenêtre",
    dismiss: "Fermer la fenêtre",
  },
  tabs: {
    scrollLeft: "Faire défiler les onglets vers la gauche",
    scrollRight: "Faire défiler les onglets vers la droite",
  },
  animatedSidebar: {
    label: "Barre latérale",
    toggle: "Réduire ou déployer la barre latérale (Ctrl B)",
    close: "Fermer le menu",
  },
};
