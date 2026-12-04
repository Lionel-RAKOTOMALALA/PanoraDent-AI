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
  fileUpload: {
    title: "Déposez un fichier ici",
    description: "Ou cliquez pour le choisir",
    browse: "Parcourir",
    input: "Choisir un fichier",
    limitTitle: "Limite atteinte",
    limitDescription: "{count} fichier(s) sur {max}",
    queued: "En attente",
    uploading: "Envoi en cours",
    success: "Envoyé",
    error: "Échec",
    retry: "Réessayer l’envoi de {name}",
    remove: "Retirer {name} de la liste",
    progress: "Progression de l’envoi de {name}",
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
