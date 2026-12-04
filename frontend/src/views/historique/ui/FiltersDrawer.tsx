import type { FormEvent } from "react";

import { FDI_QUADRANTS } from "@/entities/analysis";
import type { HistoryFilters, HistoryView, PersonRef, SortKey } from "@/entities/analysis";
import { DETECTION_TYPES } from "@/entities/detection";
import { Button, Drawer, Icon, IconAction } from "@/shared/ui";

import { SORT_OPTIONS, sortKey, sortValue } from "./history-sort";

export interface FiltersDrawerProps {
  open: boolean;
  onClose: () => void;
  filters: HistoryFilters;
  set: (patch: Partial<HistoryFilters>) => void;
  /** Lecteurs proposés au filtre « Confiées à » (pour qui voit tout le cabinet). */
  readers: readonly PersonRef[] | null;
  typeLabels: readonly string[];
  sortKeys: readonly SortKey[];
  setSort: (primary: SortKey | null | undefined, secondary: SortKey | null | undefined) => void;
  /** Analyses de la sélection, pour le bouton de fermeture. */
  total: number | null;
  onReset: () => void;
  views: readonly HistoryView[];
  onApplyView: (view: HistoryView) => void;
  onRemoveView: (view: HistoryView) => void;
  viewName: string;
  setViewName: (name: string) => void;
  onSaveView: (event: FormEvent<HTMLFormElement>) => void;
  savingView: boolean;
  onCopyLink: () => void;
}

/**
 * Tiroir « Filtres » de l'historique (beUI Drawer) : dent, compte rendu,
 * lecteur, tri sur deux colonnes, types d'anomalie, puis les vues enregistrées.
 * Chaque changement s'applique tout de suite à la liste, derrière le tiroir.
 */
export function FiltersDrawer(props: FiltersDrawerProps) {
  const { open, onClose, filters: f, set, readers, typeLabels, sortKeys, setSort, total, onReset, views } = props;
  return (
    <Drawer
      open={open}
      onOpenChange={(o) => {
        if (!o) onClose();
      }}
      side="right"
      ariaLabelledBy="filtres-t"
      className="hist-drawer w-[min(440px,100vw)] max-w-full overflow-y-auto overscroll-contain bg-[var(--color-surface)]"
      backdropClassName="bg-[var(--modal-scrim)]"
    >
      <div className="hist-drawer-body">
        <header className="hist-drawer-head">
          <h2 id="filtres-t">Filtres et tri</h2>
          <p className="muted">Chaque choix s’applique aussitôt à la liste.</p>
        </header>

        <section className="hist-drawer-sec" aria-labelledby="f-sel">
          <h3 id="f-sel">Sélection</h3>
          <div className="hist-drawer-grid">
            <div className="field">
              <label className="label" htmlFor="dent">
                Dent
              </label>
              <select className="select" id="dent" value={f.tooth} onChange={(e) => set({ tooth: e.target.value })}>
                <option value="">Toutes les dents</option>
                {FDI_QUADRANTS.map(({ quadrant, teeth }) => (
                  <optgroup key={quadrant} label={`Quadrant ${quadrant}`}>
                    {teeth.map((n) => (
                      <option key={n} value={String(n)}>
                        {n}
                      </option>
                    ))}
                  </optgroup>
                ))}
              </select>
            </div>
            <div className="field">
              <label className="label" htmlFor="cr">
                Compte rendu
              </label>
              <select className="select" id="cr" value={f.report} onChange={(e) => set({ report: e.target.value })}>
                <option value="">Avec ou sans</option>
                <option value="telecharge">Téléchargé</option>
                <option value="non_telecharge">Pas encore téléchargé</option>
              </select>
            </div>
            {readers && (readers.length || f.reader) ? (
              <div className="field hist-span">
                <label className="label" htmlFor="lecteur">
                  Confiées à
                </label>
                <select className="select" id="lecteur" value={f.reader} onChange={(e) => set({ reader: e.target.value })}>
                  <option value="">Tous, confiées ou non</option>
                  {readers.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name}
                    </option>
                  ))}
                </select>
              </div>
            ) : null}
          </div>
          <fieldset className="types">
            <legend>Type d’anomalie</legend>
            {typeLabels.map((k) => (
              <label key={k} className="check">
                <input
                  type="checkbox"
                  value={k}
                  checked={f.types.includes(k)}
                  onChange={(e) => set({ types: e.target.checked ? [...f.types, k] : f.types.filter((t) => t !== k) })}
                />
                <span className={`det-swatch ${DETECTION_TYPES[k]?.cls ?? ""}`} aria-hidden="true" />
                {DETECTION_TYPES[k]?.label ?? k}
              </label>
            ))}
          </fieldset>
        </section>

        <section className="hist-drawer-sec" aria-labelledby="f-tri">
          <h3 id="f-tri">Tri</h3>
          <div className="hist-drawer-grid">
            <div className="field">
              <label className="label" htmlFor="sort">
                Trier par
              </label>
              <select className="select" id="sort" value={sortValue(sortKeys[0])} onChange={(e) => setSort(sortKey(e.target.value), sortKeys[1])}>
                {SORT_OPTIONS.map(([field, desc, label]) => (
                  <option key={`${field}:${desc}`} value={sortValue({ field, desc })}>
                    {label}
                  </option>
                ))}
              </select>
            </div>
            <div className="field">
              <label className="label" htmlFor="sort2">
                Puis par
              </label>
              <select className="select" id="sort2" value={sortValue(sortKeys[1])} onChange={(e) => setSort(sortKeys[0], e.target.value ? sortKey(e.target.value) : null)}>
                <option value="">—</option>
                {SORT_OPTIONS.filter(([field]) => field !== sortKeys[0]?.field).map(([field, desc, label]) => (
                  <option key={`${field}:${desc}`} value={sortValue({ field, desc })}>
                    {label}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </section>

        <section className="hist-drawer-sec" aria-labelledby="f-vues">
          <h3 id="f-vues">Vues enregistrées</h3>
          {views.length ? (
            <ul className="views-list" aria-label="Vos vues">
              {views.map((v) => (
                <li key={v.id}>
                  <button type="button" className="link-btn" onClick={() => props.onApplyView(v)}>
                    {v.name}
                  </button>
                  <IconAction icon="trash" danger label={`Supprimer la vue ${v.name}`} title="Supprimer la vue" onClick={() => props.onRemoveView(v)} />
                </li>
              ))}
            </ul>
          ) : (
            <p className="muted">Aucune vue : enregistrez la sélection en cours pour la retrouver d’un clic.</p>
          )}
          <form className="views-save" onSubmit={props.onSaveView}>
            <div className="field">
              <label className="label" htmlFor="vue-nom">
                Enregistrer la sélection sous le nom
              </label>
              <input
                className="input"
                id="vue-nom"
                maxLength={80}
                placeholder="Par exemple : mes caries à relire"
                value={props.viewName}
                onChange={(e) => props.setViewName(e.target.value)}
              />
            </div>
            <Button type="submit" variant="secondary" disabled={!props.viewName.trim() || props.savingView}>
              <Icon name="plus" />
              Enregistrer la vue
            </Button>
          </form>
          <Button variant="ghost" size="sm" onClick={props.onCopyLink}>
            <Icon name="copy" />
            Copier le lien de la sélection
          </Button>
        </section>

        <footer className="hist-drawer-foot">
          <Button variant="ghost" onClick={onReset}>
            Réinitialiser
          </Button>
          <Button onClick={onClose}>{total == null ? "Voir la liste" : `Voir ${total} analyse${total > 1 ? "s" : ""}`}</Button>
        </footer>
      </div>
    </Drawer>
  );
}
