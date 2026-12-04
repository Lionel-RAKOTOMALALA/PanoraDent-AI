import {
  Activity,
  BookOpen,
  Building2,
  ChartColumn,
  Cpu,
  History,
  House,
  KeyRound,
  LogOut,
  Mail,
  Moon,
  ScrollText,
  Search,
  Sun,
  Upload,
  UserRound,
  Users,
  type LucideIcon,
} from "lucide-react";
import { useRouter } from "next/router";
import { useMemo, useState } from "react";

import { useCurrentUser } from "@/entities/session";
import { CommandPalette, type CommandItem, type IconName } from "@/shared/ui";

import { isNavGroup, visibleNavigation } from "../model/navigation";

/** Icônes Lucide (attendues par la palette beUI) des entrées de navigation. */
const NAV_ICONS: Partial<Record<IconName, LucideIcon>> = {
  home: House,
  upload: Upload,
  history: History,
  chart: ChartColumn,
  users: Users,
  mail: Mail,
  key: KeyRound,
  list: ScrollText,
  cpu: Cpu,
  file: Building2,
  book: BookOpen,
  activity: Activity,
};

/** Mots-clés de recherche, pour trouver une page sans connaître son libellé exact. */
const KEYWORDS: Partial<Record<string, string[]>> = {
  "/nouvelle-analyse": ["importer", "radiographie", "panoramique", "envoyer"],
  "/historique": ["analyses", "patients", "rechercher"],
  "/performance": ["modèle", "métriques", "précision"],
  "/admin/audit": ["journal", "traces", "sécurité"],
  "/admin/supervision": ["santé", "services", "état"],
};

export interface CommandMenuProps {
  dark: boolean;
  onToggleTheme: (origin?: Element | null) => void;
}

/**
 * Palette de commandes (Ctrl K ou ⌘ K, beUI) : aller à n'importe quelle page autorisée
 * ou lancer une action sans quitter le clavier. Les pages proposées sont celles de la
 * barre latérale, filtrées par les mêmes permissions.
 */
export function CommandMenu({ dark, onToggleTheme }: CommandMenuProps) {
  const router = useRouter();
  const { can, canAny, logout } = useCurrentUser();
  const [open, setOpen] = useState(false);

  const items = useMemo<CommandItem[]>(() => {
    let group = "Navigation";
    const pages: CommandItem[] = [];
    for (const item of visibleNavigation(can, canAny)) {
      if (isNavGroup(item)) {
        group = item.group;
        continue;
      }
      pages.push({
        id: item.href,
        label: item.label,
        group,
        icon: NAV_ICONS[item.icon],
        keywords: KEYWORDS[item.href],
        // Chemin de la page, en rappel discret (hors du nom accessible).
        badge: (
          <span className="cmdk-path" aria-hidden="true">
            {item.href}
          </span>
        ),
        onSelect: () => void router.push(item.href),
      });
    }
    return [
      ...pages,
      {
        id: "profil",
        label: "Mon profil",
        group: "Compte",
        icon: UserRound,
        keywords: ["préférences", "mot de passe"],
        badge: (
          <span className="cmdk-path" aria-hidden="true">
            /profil
          </span>
        ),
        onSelect: () => void router.push("/profil"),
      },
      { id: "theme", label: dark ? "Passer en mode clair" : "Passer en mode sombre", group: "Compte", icon: dark ? Sun : Moon, keywords: ["thème", "sombre", "clair"], onSelect: () => onToggleTheme(document.querySelector(".theme-toggle")) },
      {
        id: "deconnexion",
        label: "Se déconnecter",
        group: "Compte",
        icon: LogOut,
        onSelect: () => {
          void logout().then(() => router.replace({ pathname: "/connexion", query: { etat: "deconnecte" } }));
        },
      },
    ];
  }, [can, canAny, dark, logout, onToggleTheme, router]);

  return (
    <>
      <button type="button" className="btn btn-ghost btn-sm cmdk-trigger" aria-label="Rechercher (Ctrl K)" title="Rechercher une page ou une action" onClick={() => setOpen(true)}>
        <Search aria-hidden="true" size={18} strokeWidth={1.8} />
        <span className="cmdk-trigger-text">Rechercher</span>
        <kbd className="cmdk-kbd">Ctrl K</kbd>
      </button>
      <CommandPalette open={open} onOpenChange={setOpen} items={items} recent="panoradent:commandes-recentes" />
    </>
  );
}
