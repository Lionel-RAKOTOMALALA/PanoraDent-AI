import { forwardRef, useEffect, useRef, useState } from "react";
import { useShallow } from "zustand/react/shallow";

import { STATUS_LABEL, aboveThreshold, isDashed, isProposed, pct, sortDetections, thresholdFor, useAnalysisWorkspace } from "@/entities/analysis";
import type { AnalysisViewModel, DetectionSort, ViewDetection, ViewTooth } from "@/entities/analysis";
import { ANOMALY_LABELS, DETECTION_TYPES, anomalyTypology, detectionType, typeTooltip, useAnomalyLabels } from "@/entities/detection";
import type { ReviewActions } from "@/features/review-detection";
import { Accordion, AccordionItem, Icon } from "@/shared/ui";

import { QUADRANTS, anomalySummary, filtersText, matchesFilters } from "../model/summary";
import { AnomalySummary } from "./AnomalySummary";

const ACTION_LABEL: Record<string, string> = { valider: "Validée", corriger: "Corrigée", rejeter: "Rejetée", ajouter: "Ajoutée" };

/** Date et heure courtes (« 21/11/2026 10:42 »), depuis une date ISO UTC du serveur. */
const when = (iso: string | null | undefined): string => (iso ? new Date(`${String(iso).replace(/Z?$/, "Z")}`).toLocaleString("fr-FR", { dateStyle: "short", timeStyle: "short" }) : "");

interface RowProps {
  d: ViewDetection;
  selected: boolean;
  hovered: boolean;
  hiddenLayer: boolean;
  dim?: boolean;
  optional: boolean;
  onSelect: (detId: string) => void;
  onHover: (detId: string | null) => void;
  reviewerName?: string;
}

function Row({ d, selected, hovered, hiddenLayer, dim, optional, onSelect, onHover, reviewerName }: RowProps) {
  const t = detectionType(d.label);
  return (
    <button
      type="button"
      className={`row${hovered ? " hover" : ""}${dim ? " dim" : ""}${d.status === "rejected" ? " rejected" : ""}`}
      role="listitem"
      aria-pressed={selected}
      onClick={() => onSelect(d.id)}
      onMouseEnter={() => onHover(d.id)}
    >
      <span className={`sw${isDashed(d) ? " dash" : ""}`} style={{ borderColor: t.color, background: `${t.color}33` }} />
      <span className="t" title={typeTooltip(d.label)}>
        {t.label}
      </span>
      <span className="c">{d.confidence == null ? "—" : pct(d.confidence)}</span>
      <span className="meta">
        <span className={`st ${d.status}${optional ? " optional" : ""}`} title={optional ? "Sous le seuil de sa classe : verdict non exigé" : undefined}>
          {optional ? "Facultative" : STATUS_LABEL[d.status]}
        </span>
        {hiddenLayer ? (
          <span title="Calque masqué sur l'image">
            <Icon name="eyeoff" />
          </span>
        ) : null}
        <span>{d.source === "user" ? `par ${d.reviewedBy ?? reviewerName}` : "IA"}</span>
      </span>
    </button>
  );
}

/**
 * Verdict sous la carte sélectionnée : les boutons de la fiche de détail sont
 * sous la liste, souvent hors de vue. « Corriger » remplace ces boutons par
 * le formulaire de correction, au même endroit.
 */
interface QuickVerdictProps {
  d: Pick<ViewDetection, "status">;
  busy: boolean;
  onValidate: () => void;
  onCorrect: () => void;
  onReject: () => void;
}

function QuickVerdict({ d, busy, onValidate, onCorrect, onReject }: QuickVerdictProps) {
  const validated = d.status === "validated" || d.status === "added";
  const rejected = d.status === "rejected";
  return (
    <div className="row-verdict" role="group" aria-label="Verdict sur la détection sélectionnée" data-testid="verdict-rapide">
      <button type="button" className={`vbtn${d.status === "pending" ? " accent" : ""}`} aria-pressed={validated} disabled={busy} title="Valider (V)" onClick={onValidate}>
        <Icon name="check" />
        {validated ? "Validée" : "Valider"}
      </button>
      <button type="button" className="vbtn" disabled={busy} title="Corriger le type, la dent ou le cadre (C)" onClick={onCorrect}>
        <Icon name="edit" />
        Corriger
      </button>
      <button type="button" className="vbtn danger" aria-pressed={rejected} disabled={busy} title="Rejeter : fausse alerte, exclue du compte rendu (R)" onClick={onReject}>
        <Icon name="x" />
        {rejected ? "Rejetée" : "Rejeter"}
      </button>
    </div>
  );
}

/**
 * Formulaire de la correction en cours : le cadre se règle sur l'image, le
 * type et la dent ici ; chaque changement s'affiche aussitôt sur l'image.
 * Placé sous la carte sélectionnée, là où étaient les boutons de verdict.
 */
interface CorrectionFormProps {
  prefix: string;
  d: Pick<ViewDetection, "label" | "fdi">;
  teeth: readonly Pick<ViewTooth, "fdi">[];
  busy: boolean;
  onChange: (patch: Partial<TypeTooth>) => void;
  onCancel: () => void;
  onSave: () => void;
}

const CorrectionForm = forwardRef<HTMLDivElement, CorrectionFormProps>(function CorrectionForm({ prefix, d, teeth, busy, onChange, onCancel, onSave }, ref) {
  return (
    <div ref={ref} className="row-correct" role="group" aria-label="Correction de la détection" data-testid={`correction-${prefix}`}>
      <p className="row-correct-hint">
        <Icon name="move" />
        <span>Glissez le cadre sur l&apos;image ou tirez une poignée. Changez le type ou la dent si besoin.</span>
      </p>
      <TypeToothFields prefix={prefix} label={d.label} fdi={d.fdi} teeth={teeth} onChange={onChange} />
      <div className="two">
        <button type="button" className="vbtn outline" aria-label="Annuler la correction" title="Annuler (Échap)" onClick={onCancel}>
          Annuler <kbd>Échap</kbd>
        </button>
        <button type="button" className="vbtn accent" aria-label="Enregistrer la correction" title="Enregistrer la correction (Entrée)" disabled={busy} onClick={onSave}>
          <Icon name="check" />
          Enregistrer <kbd>Entrée</kbd>
        </button>
      </div>
    </div>
  );
});

/**
 * Amène un élément en vue dans le panneau qui défile, sans faire défiler la
 * page : l'image reste en place pendant que l'on règle le cadre.
 */
function revealInPanel(el: HTMLElement | null): void {
  let box = el?.parentElement ?? null;
  while (box && !(box.scrollHeight > box.clientHeight && /auto|scroll/.test(getComputedStyle(box).overflowY))) box = box.parentElement;
  if (!el || !box || box === document.body || box === document.documentElement) return;
  const r = el.getBoundingClientRect();
  const b = box.getBoundingClientRect();
  if (r.bottom > b.bottom) box.scrollBy({ top: r.bottom - b.bottom + 8, behavior: "smooth" });
  else if (r.top < b.top) box.scrollBy({ top: r.top - b.top - 8, behavior: "smooth" });
}

const fdiOptions = (teeth: readonly Pick<ViewTooth, "fdi">[]): number[] =>
  [...new Set([...teeth.map((t) => t.fdi), ...[11, 12, 13, 14, 15, 16, 17, 18, 21, 22, 23, 24, 25, 26, 27, 28, 31, 32, 33, 34, 35, 36, 37, 38, 41, 42, 43, 44, 45, 46, 47, 48]])].sort((a, b) => a - b);

/** Formulaire type + dent (ajout ou correction). */
/** Type et dent choisis dans le formulaire. */
interface TypeTooth {
  label: string;
  fdi: number | null;
}

interface TypeToothFieldsProps extends TypeTooth {
  /** Préfixe des identifiants des champs. */
  prefix: string;
  teeth: readonly Pick<ViewTooth, "fdi">[];
  onChange: (patch: Partial<TypeTooth>) => void;
}

function TypeToothFields({ prefix, label, fdi, teeth, onChange }: TypeToothFieldsProps) {
  const labels = useAnomalyLabels();
  return (
    <div className="two">
      <label className="vfield">
        Type d&apos;anomalie
        <select className="vinput" id={`${prefix}Type`} value={label} onChange={(e) => onChange({ label: e.target.value })}>
          {labels.map((k) => (
            <option key={k} value={k}>
              {DETECTION_TYPES[k].label}
            </option>
          ))}
        </select>
      </label>
      <label className="vfield">
        Dent (FDI)
        <select className="vinput" id={`${prefix}Fdi`} value={fdi ?? ""} onChange={(e) => onChange({ fdi: Number(e.target.value) })}>
          {fdiOptions(teeth).map((n) => (
            <option key={n} value={n}>
              {n}
            </option>
          ))}
        </select>
      </label>
    </div>
  );
}

interface NewDetectionForm extends TypeTooth {
  note: string;
}

interface NewDetectionProps {
  /** Dent la plus proche du cadre tracé. */
  near: number;
  teeth: readonly Pick<ViewTooth, "fdi">[];
  onCancel: () => void;
  onSave: (form: NewDetectionForm) => void;
  busy: boolean;
}

function NewDetection({ near, teeth, onCancel, onSave, busy }: NewDetectionProps) {
  const [form, setForm] = useState<NewDetectionForm>({ label: "caries", fdi: near, note: "" });
  useEffect(() => setForm((f) => ({ ...f, fdi: near })), [near]);
  return (
    <>
      <h3>
        <Icon name="plus" /> Nouvelle détection
      </h3>
      <p className="note-ro">
        <Icon name="info" />
        <span>Cadre tracé. Choisissez le type et vérifiez le numéro de la dent (proposé d&apos;après la position).</span>
      </p>
      <TypeToothFields prefix="n" label={form.label} fdi={form.fdi} teeth={teeth} onChange={(patch) => setForm((f) => ({ ...f, ...patch }))} />
      <label className="vfield">
        Commentaire (facultatif)
        <textarea className="vinput" placeholder="Ex. : image radio-claire distale" value={form.note} onChange={(e) => setForm((f) => ({ ...f, note: e.target.value }))} />
      </label>
      <div className="two">
        <button type="button" className="vbtn outline" onClick={onCancel}>
          Annuler
        </button>
        <button type="button" className="vbtn accent" disabled={busy} onClick={() => onSave(form)}>
          Enregistrer la détection
        </button>
      </div>
    </>
  );
}

/**
 * Onglet « Détections » : seuil, tri, liste (au-dessus / sous le seuil),
 * détail de la détection sélectionnée et actions de revue. L'état vient de
 * l'espace de lecture (store) ; `actions` : gestes de relecture.
 */
export interface DetectionsPaneProps {
  vm: AnalysisViewModel;
  /** Gestes de relecture (session de relecture de la page). */
  actions: ReviewActions;
  canReview: boolean;
  reviewerName?: string;
}

export function DetectionsPane({ vm, actions, canReview, reviewerName }: DetectionsPaneProps) {
  const state = useAnalysisWorkspace(useShallow((s) => ({ ...s.ui, dets: s.dets })));
  const { dets, sel, hover, threshold, thresholds, sort, onlyPending, tooth, quadrant, type, show, mode, closed, autoNext, draft, busy } = state;
  const filters = { tooth, quadrant, type };
  const seuil = { threshold, thresholds };
  // Seuils du modèle suivis (curseur non réglé) : affichage par classe.
  const parClasse = threshold == null && Boolean(thresholds);
  const summary = anomalySummary(dets, { ...seuil, labels: useAnomalyLabels() });
  const activeFilters = filtersText(filters, (l) => detectionType(l).label);
  const current = dets.find((d) => d.id === sel);
  const locked = closed || !canReview;
  const [note, setNote] = useState(current?.note ?? "");
  const noteChanged = Boolean(current) && note.trim() !== (current?.note ?? "").trim();
  useEffect(() => setNote(current?.note ?? ""), [current?.id, current?.note]);
  const correcting = mode === "correct" && Boolean(current) && !locked;
  const [open, setOpen] = useState({ filters: false, list: true, detail: true });
  const toggle = (key: keyof typeof open) => (value: boolean) => setOpen((o) => ({ ...o, [key]: value }));
  // Une détection choisie (liste, image, clavier) rouvre sa section si on l'avait repliée.
  useEffect(() => {
    if (sel != null || (mode === "drawn" && draft)) setOpen((o) => (o.detail ? o : { ...o, detail: true }));
  }, [sel, mode, draft]);

  const pool = dets.filter((d) => (!onlyPending || d.status === "pending") && matchesFilters(d, filters));
  const above = sortDetections(pool.filter((d) => aboveThreshold(d, seuil)), sort);
  const below = sortDetections(pool.filter((d) => !aboveThreshold(d, seuil)), sort);
  const shown = dets.filter((d) => aboveThreshold(d, seuil)).length;

  const rowProps = (d: ViewDetection): RowProps => ({
    d,
    selected: d.id === sel,
    hovered: d.id === hover,
    hiddenLayer: !show[d.label],
    optional: d.status === "pending" && !isProposed(d, thresholds),
    onSelect: actions.select,
    onHover: actions.hover,
    reviewerName,
  });

  // Formulaire de correction : sous la carte si elle est dans la liste, sinon dans la fiche.
  const correctionInline = correcting && above.some((d) => d.id === sel);
  const correctionRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (correcting) requestAnimationFrame(() => revealInPanel(correctionRef.current));
  }, [correcting, sel]);
  const correctionForm = (prefix: string) =>
    current ? (
      <CorrectionForm
        key={`c${prefix}`}
        ref={correctionRef}
        prefix={prefix}
        d={current}
        teeth={vm.teeth}
        busy={busy}
        onChange={actions.editCorrection}
        onCancel={actions.cancelCorrect}
        onSave={() => actions.saveCorrect(note)}
      />
    ) : null;
  const quick = (d: ViewDetection) => {
    if (d.id !== sel || locked || (mode === "drawn" && draft)) return null;
    if (correctionInline) return correctionForm("q");
    return <QuickVerdict key={`v${d.id}`} d={d} busy={busy} onValidate={() => actions.validate(note)} onReject={() => actions.reject(note)} onCorrect={actions.startCorrect} />;
  };

  let lastFdi: number | null = null;
  const rows = above.map((d) => {
    const header =
      sort === "tooth" && d.fdi !== lastFdi ? (
        <div key={`g${d.fdi}`} className="grp">
          <span>
            Dent <b>{d.fdi}</b>
          </span>
          <span>{(d.fdi as number) >= 30 ? "mandibule" : "maxillaire"}</span>
        </div>
      ) : null;
    lastFdi = d.fdi;
    return [header, <Row key={d.id} {...rowProps(d)} />, quick(d)];
  });

  let detail: JSX.Element;
  if (mode === "drawn" && draft) {
    // `nearTooth` est posé avec le mode « drawn » (fin du tracé).
    detail = <NewDetection near={state.nearTooth as number} teeth={vm.teeth} onCancel={actions.cancelDraw} onSave={actions.saveNew} busy={busy} />;
  } else if (!current) {
    detail = (
      <p className="empty-sel">
        <Icon name="info" />
        <span>Sélectionnez une détection dans la liste, sur l&apos;image ou sur le schéma dentaire.</span>
      </p>
    );
  } else {
    const t = detectionType(current.label);
    const typology = anomalyTypology(current.label);
    const origin =
      current.source === "user"
        ? `Ajoutée par ${current.reviewedBy ?? reviewerName}`
        : current.status === "corrected"
          ? "Proposée par l'IA, corrigée par le praticien"
          : `Détection de l'IA · modèle ${vm.modelShort ?? vm.modelVersion}`;
    detail = (
      <>
        <div className="detail-head">
          <h3>
            <span className="detail-sw" style={{ border: `2px ${isDashed(current) ? "dashed" : "solid"} ${t.color}` }} />
            Dent {current.fdi} · {t.label}
          </h3>
          <span className={`st ${current.status}`}>{STATUS_LABEL[current.status]}</span>
        </div>
        <p className="detail-meta">
          <span className="mono">{current.confidence == null ? "ajout manuel" : `confiance ${pct(current.confidence)}`}</span>
          {current.reviewedBy && current.status !== "pending" ? (
            <span>
              {" · "}
              {STATUS_LABEL[current.status].toLowerCase()} par {current.reviewedBy}
              {current.reviewedAt ? `, le ${when(current.reviewedAt)}` : ""}
            </span>
          ) : null}
        </p>
        {current.status === "pending" && !isProposed(current, thresholds) ? (
          <p className="detail-note" data-testid="verdict-facultatif">
            Sous le seuil de sa classe ({thresholdFor(current.label, { thresholds })} %) : verdict facultatif, exclue du compte rendu sans verdict.
          </p>
        ) : null}
        {correcting ? (
          correctionInline ? (
            <p className="note-ro">
              <Icon name="edit" />
              <span>Correction en cours : enregistrez sous la détection, dans la liste, ou avec la touche Entrée.</span>
            </p>
          ) : (
            correctionForm("c")
          )
        ) : !locked ? (
          <>
            <div className="actions" role="group" aria-label="Verdict">
              <button
                type="button"
                className={`vbtn${current.status === "pending" ? " accent" : ""}`}
                aria-pressed={current.status === "validated" || current.status === "added"}
                disabled={busy}
                title="Valider (V)"
                onClick={() => actions.validate(note)}
              >
                <Icon name="check" />
                {current.status === "validated" || current.status === "added" ? "Validée" : "Valider"}
              </button>
              <button type="button" className="vbtn" disabled={busy} title="Corriger le type, la dent ou le cadre (C)" onClick={actions.startCorrect}>
                <Icon name="edit" />
                Corriger
              </button>
              <button
                type="button"
                className="vbtn danger"
                aria-pressed={current.status === "rejected"}
                disabled={busy}
                title="Rejeter : fausse alerte, exclue du compte rendu (R)"
                onClick={() => actions.reject(note)}
              >
                <Icon name="x" />
                {current.status === "rejected" ? "Rejetée" : "Rejeter"}
              </button>
            </div>
            {current.status !== "pending" ? (
              <button type="button" className="vbtn ghost detail-undo" disabled={busy} title="Annuler le dernier verdict (U)" onClick={actions.undo}>
                <Icon name="refresh" />
                {current.source === "user" && (current.history?.filter((h) => !h.cancelledAt).length as number) <= 1 ? "Retirer cette détection" : "Annuler le dernier verdict"}
              </button>
            ) : null}
          </>
        ) : (
          <p className="note-ro">
            <Icon name="lock" />
            <span>{closed ? "Analyse clôturée : résultats verrouillés." : "Lecture seule : votre rôle ne permet pas de modifier les détections."}</span>
          </p>
        )}
        <label className="vfield">
          {current.status === "pending" && !locked ? "Commentaire (joint au verdict, facultatif)" : "Commentaire du praticien"}
          <textarea
            className="vinput"
            readOnly={locked}
            maxLength={1000}
            rows={2}
            placeholder={locked ? "Aucun commentaire" : "Observation reprise dans le compte rendu"}
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
        </label>
        {!locked && current.status !== "pending" && noteChanged ? (
          <button type="button" className="vbtn outline" style={{ justifySelf: "start" }} disabled={busy} onClick={() => actions.saveNote(note)}>
            Enregistrer le commentaire
          </button>
        ) : null}
        <details className="more">
          <summary>En savoir plus</summary>
          <dl className="kv">
            {typology ? (
              <>
                <dt>Définition</dt>
                <dd className="def">{typology.definition}</dd>
                <dt>Urgence</dt>
                <dd>
                  <span className={`urg urg-${typology.urgency}`}>{typology.urgencyText}</span>
                  <span className="muted-sm"> · indicative, l&apos;examen clinique décide</span>
                </dd>
              </>
            ) : null}
            <dt>Origine</dt>
            <dd>{origin}</dd>
            {current.status === "corrected" && current.proposal ? (
              <>
                <dt>Proposition</dt>
                <dd data-testid="proposition">
                  {detectionType(current.proposal.label).label} · dent {current.proposal.fdi ?? "?"} (proposition d&apos;origine du modèle, conservée)
                </dd>
              </>
            ) : current.was ? (
              <>
                <dt>Avant</dt>
                <dd>{detectionType(current.was).label} (proposition de l&apos;IA)</dd>
              </>
            ) : null}
          </dl>
          {current.history?.length ? (
            <div className="history">
              <p className="history-t">Historique des verdicts ({current.history.length})</p>
              <ol>
                {current.history.map((h, i) => (
                  <li key={i} className={h.cancelledAt ? "cancelled" : undefined}>
                    <strong>{ACTION_LABEL[h.action] ?? h.action}</strong> par {h.author ?? "—"} · {when(h.at)}
                    {h.comment ? <span className="h-comment"> — « {h.comment} »</span> : null}
                    {h.cancelledAt ? <span> (annulé le {when(h.cancelledAt)})</span> : null}
                  </li>
                ))}
              </ol>
            </div>
          ) : null}
          {!locked ? (
            <label className="note-ro detail-auto">
              <input type="checkbox" checked={autoNext} onChange={(e) => actions.setAutoNext(e.target.checked)} /> Passer ensuite à la prochaine détection à revoir
            </label>
          ) : null}
        </details>
        <button type="button" className="linkish detail-ask" onClick={() => actions.askAbout(current)}>
          <Icon name="message" />
          Demander à l&apos;assistant
        </button>
      </>
    );
  }

  const tweaks = (onlyPending ? 1 : 0) + (sort !== "tooth" ? 1 : 0);
  const thresholdText = parClasse ? "par classe" : pct(threshold);
  return (
    <>
      {tooth || quadrant || type ? (
        <div className="filter-chips" role="group" aria-label="Filtres actifs">
          {type ? (
            <button type="button" className="vbtn fchip" aria-label={`Retirer le filtre du type ${detectionType(type).label}`} onClick={() => actions.setFilters({ type: null, quadrant })}>
              {detectionType(type).label} <Icon name="x" />
            </button>
          ) : null}
          {tooth ? (
            <button type="button" className="vbtn fchip" aria-label={`Retirer le filtre de la dent ${tooth}`} onClick={() => actions.setTooth(null)}>
              Dent {tooth} <Icon name="x" />
            </button>
          ) : quadrant ? (
            <button type="button" className="vbtn fchip" aria-label={`Retirer le filtre du quadrant ${quadrant}`} onClick={() => actions.setFilters({ type, quadrant: null })}>
              Quadrant {quadrant} <Icon name="x" />
            </button>
          ) : null}
        </div>
      ) : null}

      <Accordion className="rv-acc">
        <AccordionItem
          open={open.filters}
          onOpenChange={toggle("filters")}
          icon={<Icon name="filter" />}
          title="Seuil et filtres"
          meta={
            <>
              <span className="mono">{thresholdText}</span>
              {tweaks ? <span className="count">{tweaks}</span> : null}
            </>
          }
        >
          <div className="thr">
            <div className="thr-top">
              <label htmlFor="thr">Seuil</label>
              <input
                type="range"
                id="thr"
                min="0"
                max="100"
                step="1"
                value={threshold ?? Math.min(...Object.values(thresholds ?? { x: 0.5 }).map((v) => Math.round(v * 100)))}
                aria-describedby="thrHelp"
                aria-valuetext={parClasse ? "seuils du modèle, par classe" : undefined}
                onChange={(e) => actions.setThreshold(Number(e.target.value))}
              />
              <output htmlFor="thr">{thresholdText}</output>
            </div>
            <small id="thrHelp">
              {shown} affichée{shown > 1 ? "s" : ""} · {dets.length - shown} sous le seuil
              {thresholds && !parClasse ? (
                <>
                  {" · "}
                  <button type="button" className="linkish" onClick={() => actions.setThreshold(null)}>
                    Revenir aux seuils du modèle
                  </button>
                </>
              ) : null}
            </small>
            {thresholds ? (
              <p className="thr-model" data-testid="seuils-modele">
                {parClasse ? "Seuils du modèle, choisis sur la validation : " : "Seuils du modèle : "}
                {ANOMALY_LABELS.filter((k) => thresholds[k] != null).map((k, i) => (
                  <span key={k}>
                    {i ? " · " : ""}
                    {DETECTION_TYPES[k].short} {thresholdFor(k, { thresholds })} %
                  </span>
                ))}
              </p>
            ) : null}
          </div>
          <div className="list-tools">
            <label className="lt-field">
              <span>Trier</span>
              <select id="sort" value={sort} onChange={(e) => actions.setSort(e.target.value as DetectionSort)}>
                <option value="tooth">par dent</option>
                <option value="conf">par confiance</option>
                <option value="status">par statut</option>
              </select>
            </label>
            <label className="lt-field">
              <span>Quadrant</span>
              <select id="quadrant" value={quadrant ?? ""} onChange={(e) => actions.setFilters({ type, quadrant: e.target.value ? Number(e.target.value) : null })}>
                <option value="">tous</option>
                {QUADRANTS.map(({ q, label }) => (
                  <option key={q} value={q}>
                    {q} · {label}
                  </option>
                ))}
              </select>
            </label>
            <label className="lt-check">
              <input type="checkbox" checked={onlyPending} onChange={(e) => actions.setOnlyPending(e.target.checked)} /> À revoir seulement
            </label>
          </div>
          {summary.total ? <AnomalySummary summary={summary} filters={filters} onFilter={actions.setFilters} /> : null}
          <p className="dp-help">
            Un seuil bas montre plus de propositions, et plus de fausses alertes.
            {thresholds ? " Sous le seuil de sa classe, une détection n'exige pas de verdict." : ""}
          </p>
        </AccordionItem>

        <AccordionItem open={open.list} onOpenChange={toggle("list")} icon={<Icon name="list" />} title="Détections" meta={<span className="mono">{above.length}</span>} contentClassName="acc-list">
          <div className="list" role="list" onMouseLeave={() => actions.hover(null)}>
            {above.length ? (
              rows
            ) : (
              <p className="empty-sel">
                <Icon name="info" />
                <span>
                  {activeFilters ? `Aucune anomalie proposée (${activeFilters}) ` : "Aucune détection "}au-dessus du seuil{onlyPending ? " parmi celles à revoir" : ""}.
                </span>
              </p>
            )}
            {below.length ? (
              <details className="below">
                <summary>
                  Sous le seuil{parClasse ? " de leur classe" : ` de ${pct(threshold)}`} ({below.length}) — masquées sur l&apos;image
                </summary>
                {below.map((d) => [<Row key={d.id} {...rowProps(d)} dim />, quick(d)])}
              </details>
            ) : null}
          </div>
        </AccordionItem>

        <AccordionItem
          open={open.detail}
          onOpenChange={toggle("detail")}
          icon={<Icon name="detect" />}
          title={mode === "drawn" && draft ? "Nouvelle détection" : "Détection choisie"}
          meta={current && !(mode === "drawn" && draft) ? <span className="mono">Dent {current.fdi}</span> : null}
          contentClassName="detail"
        >
          <div className="detail-body" aria-live="polite">
            {detail}
          </div>
        </AccordionItem>
      </Accordion>

      {canReview ? (
        <div className="add-bar">
          <button type="button" className="vbtn ghost" disabled={closed || busy} onClick={actions.startDraw}>
            <Icon name="plus" />
            Ajouter une détection
          </button>
        </div>
      ) : null}
    </>
  );
}
