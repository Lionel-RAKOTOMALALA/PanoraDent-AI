import { ChevronsUpDown, LogOut, UserRound } from "lucide-react";
import Head from "next/head";
import Link from "next/link";
import { useRouter } from "next/router";
import { useCallback, useEffect, useState } from "react";
import type { CSSProperties, ReactNode } from "react";

import { fetchModelVersions } from "@/entities/model-version";
import { SessionStatus, displayName, roleLabel, updateMyPreferences, useCurrentUser } from "@/entities/session";
import type { PermissionCode } from "@/entities/session";
import { cx, switchThemeWithWipe, useAppTheme } from "@/shared/lib";
import {
  AnimatedSidebar,
  AnimatedSidebarContent,
  AnimatedSidebarFooter,
  AnimatedSidebarGroup,
  AnimatedSidebarGroupLabel,
  AnimatedSidebarHeader,
  AnimatedSidebarMenu,
  AnimatedSidebarMenuButton,
  AnimatedSidebarMenuItem,
  AnimatedSidebarProvider,
  AnimatedSidebarRail,
  AnimatedSidebarTrigger,
  Avatar,
  Button,
  Card,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  Icon,
  Loader,
  Logo,
  useAnimatedSidebar,
} from "@/shared/ui";

import { type NavLinkItem, isNavGroup, visibleNavigation } from "../model/navigation";
import { CommandMenu } from "./CommandMenu";
import { NotificationBell } from "./NotificationBell";
import { ServiceAlerts } from "./ServiceAlerts";

/** Préférence « barre latérale dépliée » du poste, gardée d'une page à l'autre. */
const SIDEBAR_PREF = "panoradent:barre-laterale";

function readSidebarPref(): boolean {
  try {
    return window.localStorage.getItem(SIDEBAR_PREF) !== "repliee";
  } catch {
    return true;
  }
}

function writeSidebarPref(open: boolean) {
  try {
    window.localStorage.setItem(SIDEBAR_PREF, open ? "depliee" : "repliee");
  } catch {
    /* stockage indisponible : la préférence vaut pour la page */
  }
}

/** Largeurs de la barre latérale beUI, reprises des jetons du projet. */
const SIDEBAR_STYLE = {
  "--sidebar-width": "var(--sidebar-w)",
  "--sidebar-width-icon": "var(--sidebar-w-icon)",
} as CSSProperties;

interface NavSection {
  label: string | null;
  items: NavLinkItem[];
}

/** Entrées visibles, rangées par groupe (le premier groupe n'a pas de titre). */
function navSections(entries: ReturnType<typeof visibleNavigation>): NavSection[] {
  const sections: NavSection[] = [{ label: null, items: [] }];
  for (const entry of entries) {
    if (isNavGroup(entry)) sections.push({ label: entry.group, items: [] });
    else sections[sections.length - 1].items.push(entry);
  }
  return sections.filter((section) => section.items.length > 0);
}

interface SidebarProps {
  page?: string;
}

/**
 * Barre latérale (beUI Animated Sidebar) aux couleurs de la marque : repliable
 * en rail d'icônes (Ctrl B, bouton de la barre du haut, ou clic sur son bord),
 * surlignage qui glisse d'une entrée à l'autre au survol, panneau modal sur
 * téléphone.
 */
function Sidebar({ page }: SidebarProps) {
  const { user, can, canAny, logout } = useCurrentUser();
  const { open, isMobile } = useAnimatedSidebar();
  const router = useRouter();
  const [modelVersion, setModelVersion] = useState<string | null>(null);
  const name = displayName(user);
  const collapsed = !open && !isMobile;

  useEffect(() => {
    if (!can("model:read")) return undefined;
    let cancelled = false;
    fetchModelVersions()
      .then((versions) => {
        if (!cancelled) setModelVersion(versions[0]?.version ?? null);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const signOut = async () => {
    await logout();
    router.replace({ pathname: "/connexion", query: { etat: "deconnecte" } });
  };

  return (
    <AnimatedSidebar
      id="sidebar"
      ariaLabel="Barre latérale"
      collapsible="icon"
      className="sidebar"
      panelClassName="sidebar-panel"
    >
      <AnimatedSidebarHeader className="brand">
        <Logo href="/" variant={collapsed ? "icon" : "dark"} />
      </AnimatedSidebarHeader>
      <AnimatedSidebarContent className="scrollbar-hide">
        <nav aria-label="Navigation principale">
          {navSections(visibleNavigation(can, canAny)).map((section) => (
            <AnimatedSidebarGroup key={section.label ?? "principal"}>
              {section.label ? <AnimatedSidebarGroupLabel className="sb-label">{section.label}</AnimatedSidebarGroupLabel> : null}
              <AnimatedSidebarMenu>
                {section.items.map((item) => (
                  <AnimatedSidebarMenuItem key={item.href}>
                    <AnimatedSidebarMenuButton href={item.href} isActive={page === item.page} icon={<Icon name={item.icon} />} className="nav-link">
                      {item.label}
                    </AnimatedSidebarMenuButton>
                  </AnimatedSidebarMenuItem>
                ))}
              </AnimatedSidebarMenu>
            </AnimatedSidebarGroup>
          ))}
        </nav>
      </AnimatedSidebarContent>
      <AnimatedSidebarFooter className="sb-foot">
        {/* Menu du compte : profil et déconnexion, ouvert vers le haut depuis la pastille. */}
        <DropdownMenu>
          <DropdownMenuTrigger>
            <button type="button" className="user-chip user-menu-trigger" title={collapsed ? `${name} — menu du compte` : undefined}>
              <Avatar src={user?.photoUrl} name={name} />
              <span className="user-chip-text">
                <span className="user-chip-name">{name}</span>
                <span className="muted">{roleLabel(user?.role)}</span>
              </span>
              <ChevronsUpDown aria-hidden="true" className="user-chip-caret" />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent side="top" align="start" sideOffset={8} className="user-menu">
            <DropdownMenuLabel className="user-menu-head">
              <span className="user-chip-name">{name}</span>
              {user?.email && user.email !== name ? <span className="user-menu-email">{user.email}</span> : null}
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem onSelect={() => void router.push("/profil")}>
              <UserRound aria-hidden="true" />
              Mon profil
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem tone="destructive" onSelect={() => void signOut()}>
              <LogOut aria-hidden="true" />
              Se déconnecter
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
        {modelVersion ? (
          <p className="sb-model muted">
            Modèle <span className="mono">{modelVersion}</span>
          </p>
        ) : null}
      </AnimatedSidebarFooter>
      <AnimatedSidebarRail />
    </AnimatedSidebar>
  );
}

/** Bouton de la barre du haut : replie ou déplie la barre latérale ; ouvre le menu sur téléphone. */
function SidebarToggle() {
  const { open, openMobile, isMobile } = useAnimatedSidebar();
  const label = isMobile ? (openMobile ? "Fermer le menu" : "Ouvrir le menu") : open ? "Réduire la barre latérale" : "Déployer la barre latérale";
  return (
    <AnimatedSidebarTrigger className="btn btn-ghost btn-sm menu-btn" aria-label={label} title={isMobile ? label : `${label} (Ctrl B)`}>
      <Icon name="menu" />
    </AnimatedSidebarTrigger>
  );
}

interface TopbarProps {
  title?: ReactNode;
  crumbs?: ReactNode;
  headerContent?: ReactNode;
  headerActions?: ReactNode;
}

function Topbar({ title, crumbs, headerContent, headerActions }: TopbarProps) {
  const { user, setUser } = useCurrentUser();
  // Préférence du compte, lue avec `/moi` au chargement de l'application.
  const { theme, toggle } = useAppTheme(user?.preferences?.theme);
  const dark = theme === "dark";
  const switchTheme = async (origin?: Element | null) => {
    const next = dark ? "light" : "dark";
    switchThemeWithWipe(origin, next, toggle);
    try {
      // Mémorisé sur le compte : le même thème sur tous les postes.
      const preferences = await updateMyPreferences({ theme: next === "dark" ? "sombre" : "clair" });
      if (user) setUser({ ...user, preferences });
    } catch {
      /* le basculement local suffit pour cette session */
    }
  };
  const themeLabel = dark ? "Passer en mode clair" : "Passer en mode sombre";
  return (
    <header className="topbar">
      <SidebarToggle />
      {headerContent ?? (
        <div>
          <p className="crumbs">{crumbs}</p>
          <h1>{title}</h1>
        </div>
      )}
      <div className="spacer" />
      {headerActions}
      <div className="top-tools">
        <CommandMenu dark={dark} onToggleTheme={switchTheme} />
        <NotificationBell />
        <button type="button" className="btn btn-ghost btn-sm theme-toggle" aria-label={themeLabel} title={themeLabel} onClick={(event) => switchTheme(event.currentTarget)}>
          <Icon name={dark ? "sun" : "contrast"} />
        </button>
      </div>
    </header>
  );
}

/** Écran « Accès refusé (403) », dans la page. */
export function Forbidden() {
  const { user } = useCurrentUser();
  return (
    <Card pad style={{ maxWidth: 560, margin: "var(--space-12) auto", textAlign: "center", display: "grid", gap: "var(--space-4)", justifyItems: "center" }}>
      <span className="avatar" style={{ width: 52, height: 52, background: "var(--color-danger-soft)", color: "var(--color-danger)" }}>
        <Icon name="lock" />
      </span>
      <p className="mono muted" style={{ fontSize: "var(--text-sm)" }}>
        Erreur 403
      </p>
      <h2 style={{ fontSize: "var(--text-2xl)" }}>Accès refusé</h2>
      <p className="muted">
        Votre rôle ({roleLabel(user?.role)}) ne donne pas accès à cette fonction. Si vous pensez qu&apos;il s&apos;agit d&apos;une erreur, contactez
        l&apos;administrateur de votre cabinet.
      </p>
      <Button href="/tableau-de-bord">Retour au tableau de bord</Button>
    </Card>
  );
}

export interface AppShellProps {
  page?: string;
  title?: string;
  crumbs?: ReactNode;
  docTitle?: string;
  permission?: PermissionCode;
  anyOf?: readonly PermissionCode[];
  className?: string;
  overlay?: ReactNode;
  rail?: boolean;
  bare?: boolean;
  headerContent?: ReactNode;
  headerActions?: ReactNode;
  children?: ReactNode;
}

/**
 * Structure de l'application connectée, garde de session comprise.
 *
 * L'export statique (`output: "export"`) interdit le middleware Next : la garde
 * est donc côté client, ici. Seules les pages qui passent par `AppShell` sont
 * protégées ; `/connexion`, `/mentions`, `/decouvrir` et les fichiers statiques
 * ne l'utilisent pas.
 *
 * - Sans session : renvoie vers `/connexion` (avec `etat=expiree` si la
 *   session vient d'expirer, `etat=deconnecte` après une déconnexion). Le
 *   retour de Google ramène sur `/`, qui oriente selon le rôle.
 * - Compte qui doit choisir un nouveau mot de passe (`doit_changer_mdp`) :
 *   toute navigation est renvoyée vers `/premiere-connexion`.
 * - Sans la permission demandée (`permission` ou `anyOf`) : écran 403 dans la
 *   page — le backend refuse de toute façon, la garde ne sert qu'à l'ergonomie.
 *
 * `className` : classe racine de la vue (`v-<nom>`), qui confine ses styles.
 * `rail` : barre latérale repliée en rail d'icônes à l'ouverture (écran de
 *   lecture) ; ailleurs, elle suit la préférence du poste.
 * `bare` : le contenu remplit `.main` sans le gabarit `.page`.
 * `headerContent` / `headerActions` : en-tête personnalisé de la barre du haut.
 * `overlay` : modales de la vue, rendues hors de la zone principale.
 */
export function AppShell({ page, title, crumbs = "Application", docTitle, permission, anyOf, className, overlay, rail, bare, headerContent, headerActions, children }: AppShellProps) {
  const { status, endReason, canAny, user } = useCurrentUser();
  const router = useRouter();
  // Écran de lecture : repliée d'office ; ailleurs, la préférence du poste.
  const [sidebarOpen, setSidebarOpen] = useState(() => (rail ? false : readSidebarPref()));
  const changeSidebar = useCallback(
    (next: boolean) => {
      setSidebarOpen(next);
      if (!rail) writeSidebarPref(next);
    },
    [rail],
  );
  const mustChangePassword = status === SessionStatus.AUTHENTICATED && Boolean(user?.mustChangePassword);

  useEffect(() => {
    if (status === SessionStatus.ANONYMOUS) {
      router.replace({ pathname: "/connexion", query: endReason ? { etat: endReason } : {} });
    } else if (mustChangePassword) {
      router.replace("/premiere-connexion");
    }
  }, [status, endReason, mustChangePassword, router]);

  const head = (
    <Head>
      <title>{`${docTitle ?? title} · PanoraDent AI`}</title>
    </Head>
  );

  if (status !== SessionStatus.AUTHENTICATED || mustChangePassword) {
    return (
      <>
        {head}
        <div className="shell-loading" role="status">
          <span className="sr-only">Chargement de la session…</span>
          <span className="shell-loader" aria-hidden="true">
            <Loader variant="dot-matrix" size={44} />
          </span>
        </div>
      </>
    );
  }

  const required: readonly PermissionCode[] = anyOf ?? (permission ? [permission] : []);
  const allowed = required.length === 0 || canAny(required);

  return (
    <div className={cx("app-root", className)}>
      {head}
      <AnimatedSidebarProvider className="app" open={sidebarOpen} onOpenChange={changeSidebar} style={SIDEBAR_STYLE}>
        <Sidebar page={page} />
        <div className="main">
          <Topbar
            title={title}
            crumbs={crumbs}
            headerContent={allowed ? headerContent : undefined}
            headerActions={allowed ? headerActions : undefined}
          />
          <ServiceAlerts />
          {allowed && bare ? children : <main className="page">{allowed ? children : <Forbidden />}</main>}
          <footer className="app-foot">
            <Icon name="info" />
            <span>Prototype d’aide à la décision — non certifié. Le praticien garde la décision.</span>
          </footer>
        </div>
      </AnimatedSidebarProvider>
      {allowed ? overlay : null}
    </div>
  );
}
