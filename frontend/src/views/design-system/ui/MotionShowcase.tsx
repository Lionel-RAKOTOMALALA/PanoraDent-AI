import { FileUp, History, House, Moon } from "lucide-react";
import { useState } from "react";

import { AnimatedNumber, Button, Card, CommandPalette, type CommandItem, Drawer, Loader, type LoaderVariant, Modal, Tooltip } from "@/shared/ui";

/** Jetons de mouvement : mêmes courbes côté CSS (tokens.css, tailwind.css) et côté Motion (shared/lib/ease). */
const MOTION_TOKENS: readonly [string, string, string][] = [
  ["--ease-out", "cubic-bezier(.22, 1, .36, 1)", "Entrées, survols, retours d’appui"],
  ["--ease-in-out", "cubic-bezier(.77, 0, .175, 1)", "Allers-retours d’un même élément"],
  ["--ease-drawer", "cubic-bezier(.32, .72, 0, 1)", "Panneaux et tiroirs"],
  ["--duration-fast", "120 ms", "Retour d’appui, couleurs"],
  ["--duration-base", "200 ms", "Apparition d’un élément"],
  ["--duration-slow", "480 ms", "Changement de vue"],
];

const LOADERS: readonly [LoaderVariant, string][] = [
  ["dot-matrix", "Chargement de la session"],
  ["helix", "Analyse par le modèle"],
  ["comet", "Visionneuse"],
  ["dots", "Action en cours"],
  ["spinner", "Bouton occupé"],
  ["bars", "Données"],
];

const DEMO_COMMANDS: CommandItem[] = [
  { id: "accueil", label: "Tableau de bord", group: "Navigation", icon: House, onSelect: () => {} },
  { id: "import", label: "Nouvelle analyse", group: "Navigation", icon: FileUp, keywords: ["importer", "radiographie"], onSelect: () => {} },
  { id: "historique", label: "Historique", group: "Navigation", icon: History, onSelect: () => {} },
  { id: "theme", label: "Passer en mode sombre", group: "Compte", icon: Moon, onSelect: () => {} },
];

/**
 * Section « Mouvement » du design system : jetons d'animation et composants animés
 * (beUI) intégrés à l'application. Toutes les animations suivent le réglage système
 * « réduire les animations ».
 */
export function MotionShowcase() {
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [count, setCount] = useState(128);
  const [modalOpen, setModalOpen] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);

  return (
    <div style={{ display: "grid", gap: "var(--space-6)" }}>
      <Card pad>
        <h3 style={{ marginBottom: "var(--space-3)" }}>Jetons de mouvement</h3>
        <table className="table">
          <thead>
            <tr>
              <th scope="col">Jeton</th>
              <th scope="col">Valeur</th>
              <th scope="col">Usage</th>
            </tr>
          </thead>
          <tbody>
            {MOTION_TOKENS.map(([token, value, use]) => (
              <tr key={token}>
                <td>
                  <code>{token}</code>
                </td>
                <td className="mono">{value}</td>
                <td>{use}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>

      <div className="grid-2">
        <Card pad>
          <h3>Indicateurs de chargement</h3>
          <p className="muted" style={{ marginBottom: "var(--space-4)" }}>
            Décoratifs (masqués aux lecteurs d’écran) : le texte d’état reste toujours affiché à côté.
          </p>
          <div className="motion-loaders">
            {LOADERS.map(([variant, use]) => (
              <figure key={variant}>
                <span aria-hidden="true">
                  <Loader variant={variant} size={32} />
                </span>
                <figcaption>
                  <code>{variant}</code>
                  <span className="muted">{use}</span>
                </figcaption>
              </figure>
            ))}
          </div>
        </Card>

        <Card pad>
          <h3>Valeurs animées</h3>
          <p className="muted" style={{ marginBottom: "var(--space-4)" }}>
            Les indicateurs comptent jusqu’à leur valeur à l’apparition ; le texte final est identique à la valeur formatée.
          </p>
          <p className="motion-figure">
            <AnimatedNumber value={count} format={(n) => Math.round(n).toLocaleString("fr-FR")} />
            <span className="muted"> analyses</span>
          </p>
          <div className="row-wrap">
            <Button variant="secondary" size="sm" onClick={() => setCount((c) => c + 37)}>
              Ajouter 37
            </Button>
            <Button variant="ghost" size="sm" onClick={() => setCount(0)}>
              Remettre à zéro
            </Button>
          </div>
        </Card>
      </div>

      <div className="grid-2">
        <Card pad>
          <h3>Info-bulles</h3>
          <p className="muted" style={{ marginBottom: "var(--space-4)" }}>
            Au survol ou au clavier (Tab), fermées par Échap. Elles décrivent l’action, sans remplacer son libellé.
          </p>
          <div className="row-wrap">
            <Tooltip content="Valider la détection (V)" arrow>
              <Button variant="secondary" size="sm">
                Valider
              </Button>
            </Tooltip>
            <Tooltip content="Corriger le cadre ou le type (C)" side="bottom" arrow>
              <Button variant="secondary" size="sm">
                Corriger
              </Button>
            </Tooltip>
          </div>
        </Card>

        <Card pad>
          <h3>Palette de commandes</h3>
          <p className="muted" style={{ marginBottom: "var(--space-4)" }}>
            Dans l’application : <kbd className="cmdk-kbd">Ctrl K</kbd> ouvre la palette sur toutes les pages autorisées, le profil, le thème et la
            déconnexion.
          </p>
          <Button variant="secondary" size="sm" onClick={() => setPaletteOpen(true)}>
            Ouvrir la démonstration
          </Button>
          <CommandPalette open={paletteOpen} onOpenChange={setPaletteOpen} items={DEMO_COMMANDS} shortcut="j" />
        </Card>
      </div>

      <div className="grid-2">
        <Card pad>
          <h3>Fenêtre modale</h3>
          <p className="muted" style={{ marginBottom: "var(--space-4)" }}>
            Toutes les fenêtres de l’application (<code>Modal</code>, <code>ConfirmDialog</code>) se déplient depuis leur centre et s’y replient. Focus
            piégé, Échap et clic sur le voile ferment.
          </p>
          <Button variant="secondary" size="sm" onClick={() => setModalOpen(true)}>
            Ouvrir une fenêtre
          </Button>
          <Modal open={modalOpen} onClose={() => setModalOpen(false)} labelledBy="ds-modal-t">
            <h2 id="ds-modal-t">Valider la détection ?</h2>
            <p className="muted">La surface se déplie depuis le centre (0,43 s) et se replie plus vite (0,3 s) : on en a fini avec elle.</p>
            <div className="modal-actions">
              <Button variant="secondary" onClick={() => setModalOpen(false)}>
                Annuler
              </Button>
              <Button onClick={() => setModalOpen(false)}>Valider</Button>
            </div>
          </Modal>
        </Card>

        <Card pad>
          <h3>Tiroir et barre latérale</h3>
          <p className="muted" style={{ marginBottom: "var(--space-4)" }}>
            La fiche d’un compte glisse depuis la droite ; au doigt, un glissement vers le bord la ferme. La barre latérale se replie en rail
            d’icônes (<kbd className="cmdk-kbd">Ctrl B</kbd>) et devient un panneau sur téléphone.
          </p>
          <Button variant="secondary" size="sm" onClick={() => setDrawerOpen(true)}>
            Ouvrir le tiroir
          </Button>
          <Drawer
            open={drawerOpen}
            onOpenChange={setDrawerOpen}
            side="right"
            ariaLabelledBy="ds-drawer-t"
            className="w-[min(420px,100vw)] max-w-full overflow-y-auto bg-[var(--color-surface)] p-6"
            backdropClassName="bg-[var(--modal-scrim)]"
          >
            <div style={{ display: "grid", gap: "var(--space-4)" }}>
              <h2 id="ds-drawer-t" style={{ fontSize: "var(--text-xl)" }}>
                Fiche d’exemple
              </h2>
              <p className="muted">Courbe d’entrée <code>--ease-drawer</code>, sortie plus courte que l’entrée.</p>
              <Button variant="secondary" onClick={() => setDrawerOpen(false)}>
                Fermer
              </Button>
            </div>
          </Drawer>
        </Card>
      </div>
    </div>
  );
}
