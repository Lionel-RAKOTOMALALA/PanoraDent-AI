import { Bookmark, BookmarkPlus, ChevronDown, Link2 } from "lucide-react";
import { useRouter } from "next/router";
import { useEffect, useRef, useState } from "react";
import type { FormEvent, ReactNode } from "react";

import {
  ANALYSIS_STATUS,
  AnalysisStatus,
  EMPTY_HISTORY_FILTERS,
  POLL_MS,
  deleteAnalysis,
  deleteHistoryView,
  displayStatus,
  fetchHistory,
  fetchHistoryCsv,
  fetchHistoryViews,
  filtersToQuery,
  formatAnalysisNumber,
  formatSort,
  historyParams,
  launchAnalysis,
  parseSort,
  queryToFilters,
  saveHistorySelection,
  saveHistoryView,
} from "@/entities/analysis";
import type { AnalysisSummary, HistoryFilters, HistoryItem, HistoryPage, HistoryView, SortKey } from "@/entities/analysis";
import { ANOMALY_LABELS, DETECTION_TYPES, TypeChip, anomalyLabelsFor } from "@/entities/detection";
import { activeVersion, useModelVersions } from "@/entities/model-version";
import { Permission, useCurrentUser } from "@/entities/session";
import { analysisPath, reportPath } from "@/shared/config";
import { toAppError } from "@/shared/api";
import type { AppError } from "@/shared/api";
import { formatDate } from "@/shared/lib";
import {
  Alert,
  Badge,
  Button,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  Icon,
  IconAction,
  IdChip,
  Modal,
  NumChip,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
  WhoChip,
  useToast,
} from "@/shared/ui";
import { AppShell } from "@/widgets/app-shell";

import { AnalysisTimeline } from "./AnalysisTimeline";
import { FiltersDrawer } from "./FiltersDrawer";
import { HistoryPreview } from "./HistoryPreview";
import { useStatusCounts } from "./use-status-counts";
import type { CountedStatus } from "./use-status-counts";

const PAGE_SIZE = 10;
const PERIOD: Readonly<Record<string, string>> = { today: "Aujourd’hui", 7: "7 jours", 30: "30 jours", custom: "Personnalisée" };
const REPORT_FILTER: Readonly<Record<string, string>> = {
  telecharge: "Compte rendu téléchargé",
  non_telecharge: "Compte rendu pas encore téléchargé",
};
// Onglets du statut de revue (beUI Tabs) : ils remplacent la liste déroulante « Statut de revue ».
const STATUS_TABS: readonly (readonly [value: string, label: string])[] = [
  ["all", "Toutes"],
  ["pending", "À relire"],
  ["inprogress", "En relecture"],
  ["closed", "Clôturées"],
  ["queued", "En file"],
  ["running", "En analyse"],
  ["failed", "Échecs"],
];
const isProcessing = (r: Pick<AnalysisSummary, "status">): boolean => r.status === AnalysisStatus.QUEUED || r.status === AnalysisStatus.RUNNING;
const EMPTY_PAGE: HistoryPage = { items: [], total: 0, next: null, depositors: [], readers: [], typesPresent: [] };

function saveBlob(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/**
 * Analyses du cabinet (sprint 8) : recherche par référence ou n°, filtres
 * (état, déposant, période, type d'anomalie retenue), tri et pagination —
 * tout est fait par le SERVEUR (pagination par clé : rapide quel que soit le
 * nombre d'analyses). Export CSV des analyses filtrées, fiche d'historique
 * de chaque analyse. « Mes analyses » d'emblée pour qui en dépose.
 * Suppression confirmée, réservée au déposant et à l'administrateur (le
 * serveur le revérifie).
 */
export function HistoriquePage() {
  const router = useRouter();
  const toast = useToast();
  const { can, user: me } = useCurrentUser();
  const canCreate = can(Permission.ANALYSIS_CREATE);
  const isAdmin = can(Permission.USER_MANAGE) && can(Permission.ROLE_MANAGE);
  const canDeleteRow = (r: HistoryItem) => can(Permission.ANALYSIS_DELETE) && (isAdmin || (r.depositorId && r.depositorId === me?.id));
  const readOnly = !can(Permission.DETECTION_REVIEW);
  // Lecteur : il ne voit que les analyses qui lui sont confiées ; les autres voient à qui elles le sont.
  const seesAll = can(Permission.ANALYSIS_READ_ALL);
  const versions = useModelVersions();
  const [f, setF] = useState<HistoryFilters>(EMPTY_HISTORY_FILTERS);
  // Tiroirs : filtres et tri ; aperçu d'une analyse (gardée pendant la fermeture).
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [preview, setPreview] = useState<HistoryItem | null>(null);
  const [previewOpen, setPreviewOpen] = useState(false);
  // Filtres envoyés au serveur : la saisie de la recherche est regroupée (300 ms).
  const [query, setQuery] = useState<HistoryFilters>(EMPTY_HISTORY_FILTERS);
  // Début de chaque page vue (pagination par clé) : on revient en arrière en dépilant.
  const [cursors, setCursors] = useState<string[]>([""]);
  const [page, setPageData] = useState<HistoryPage>(EMPTY_PAGE);
  const [isLoading, setLoading] = useState(true);
  const [error, setError] = useState<AppError | null>(null);
  const [version, setVersion] = useState(0);
  const [everHadRows, setEverHadRows] = useState(false);
  const [pendingDelete, setPendingDelete] = useState<HistoryItem | null>(null);
  const [timeline, setTimeline] = useState<HistoryItem | null>(null);
  const [exporting, setExporting] = useState(false);
  const [views, setViews] = useState<HistoryView[]>([]);
  const [viewName, setViewName] = useState("");
  const [savingView, setSavingView] = useState(false);
  // Filtres portés par l'adresse (sprint 12) : un lien partagé rouvre la même
  // sélection, si le destinataire en a le droit — le serveur revérifie tout.
  // Sans filtre dans l'adresse : « Mes analyses » d'emblée pour qui en dépose.
  const initialised = useRef(false);
  useEffect(() => {
    if (initialised.current || !router.isReady || !me) return;
    initialised.current = true;
    const fromUrl = queryToFilters(router.query, me.id, ANOMALY_LABELS);
    const empty = !Object.keys(filtersToQuery(fromUrl, me.id)).length;
    setF(empty && canCreate ? { ...fromUrl, owner: "mine" } : fromUrl);
  }, [router.isReady, router.query, me, canCreate]);
  useEffect(() => {
    fetchHistoryViews()
      .then(setViews)
      .catch(() => setViews([]));
  }, []);
  useEffect(() => {
    const timer = setTimeout(
      () => {
        setQuery(f);
        setCursors([""]);
      },
      f.q === query.q ? 0 : 300,
    );
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [f]);
  // L'adresse suit les filtres appliqués, sans recharger la page.
  useEffect(() => {
    // Pas avant que la liste ait reçu les filtres lus dans l'adresse : arrivé par un lien interne, le
    // routeur est prêt dès le premier rendu et l'adresse serait sinon vidée avant d'être relue.
    if (!initialised.current || query === EMPTY_HISTORY_FILTERS) return;
    router.replace({ pathname: router.pathname, query: filtersToQuery(query, me?.id) }, undefined, { shallow: true, scroll: false });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query]);

  const cursor = cursors[cursors.length - 1];
  useEffect(() => {
    let cancelled = false;
    setError(null);
    fetchHistory(historyParams(query, { cursor, limit: PAGE_SIZE }))
      .then((data) => {
        if (cancelled) return;
        setPageData(data);
        if (data.items.length) setEverHadRows(true);
      })
      .catch((cause) => !cancelled && setError(toAppError(cause)))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [query, cursor, version]);
  const reload = () => setVersion((v) => v + 1);
  const counts = useStatusCounts(query, version);

  const rows = page.items;
  // La sélection affichée (filtres + ordre) sert à l'écran d'analyse : précédente / suivante, retour aux mêmes filtres.
  useEffect(() => {
    if (!initialised.current || isLoading) return;
    const search = new URLSearchParams(
      Object.entries(filtersToQuery(query, me?.id)).flatMap(([k, v]) => (Array.isArray(v) ? v.map((x) => [k, x]) : v == null ? [] : [[k, v]])),
    ).toString();
    saveHistorySelection({ search: search ? `?${search}` : "", ids: rows.map((r) => r.id) });
    // Écrite quand la liste arrive : les filtres sont alors ceux de la liste affichée.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rows, isLoading]);
  // Tant qu'une analyse de la page est en file ou en cours, la page est relue en silence.
  const processingCount = rows.filter(isProcessing).length;
  useEffect(() => {
    if (!processingCount) return undefined;
    const timer = setTimeout(reload, POLL_MS * 2);
    return () => clearTimeout(timer);
  }, [page, processingCount]);

  const hasFilters = Boolean(
    f.q.trim() || f.owner !== "all" || f.period !== "all" || f.status !== "all" || f.types.length || f.tooth || f.report || f.reader,
  );
  const sortKeys = parseSort(f.sort);
  const setSort = (primary: SortKey | null | undefined, secondary: SortKey | null | undefined) =>
    set({ sort: formatSort([primary, secondary].filter((k): k is SortKey => Boolean(k))) });

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      toast("Lien copié : il rouvre cette sélection pour qui a le droit de la voir.");
    } catch {
      toast("Copie impossible : copiez l’adresse de la page.");
    }
  };
  const saveView = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const name = viewName.trim();
    if (!name) return;
    setSavingView(true);
    try {
      const saved = await saveHistoryView(name, f);
      setViews((list) => [...list.filter((v) => v.id !== saved.id && v.name !== saved.name), saved].sort((a, b) => a.name.localeCompare(b.name)));
      setViewName("");
      toast(`Vue « ${saved.name} » enregistrée.`);
    } catch (cause) {
      toast(toAppError(cause).message);
    } finally {
      setSavingView(false);
    }
  };
  const removeView = async (view: HistoryView) => {
    try {
      await deleteHistoryView(view.id);
      setViews((list) => list.filter((v) => v.id !== view.id));
      toast(`Vue « ${view.name} » supprimée.`);
    } catch (cause) {
      toast(toAppError(cause).message);
    }
  };
  const set = (patch: Partial<HistoryFilters>) => setF((v) => ({ ...v, ...patch }));
  const applyView = (v: HistoryView) => setF({ ...v.filters, types: [...v.filters.types] });
  const openPreview = (r: HistoryItem) => {
    setPreview(r);
    setPreviewOpen(true);
  };
  // L'aperçu se ferme avant d'ouvrir une fenêtre (fiche d'historique, suppression).
  const fromPreview = (action: (r: HistoryItem) => void) => (r: HistoryItem) => {
    setPreviewOpen(false);
    action(r);
  };
  const ownerLabel = (o: string) =>
    o === "mine" ? "Mes analyses" : `Déposées par ${page.depositors.find((d) => d.id === o)?.name ?? "un praticien"}`;

  // Types proposés au filtre : ceux du modèle actif, plus ceux déjà présents dans les analyses (anciens
  // modèles) et ceux choisis : un filtre n'est jamais retiré à qui en a besoin.
  const typeFilterLabels = anomalyLabelsFor(activeVersion(versions)?.anomalyClasses, [...page.typesPresent, ...f.types]);
  const chips: [key: string, label: string, reset: Partial<HistoryFilters>][] = [];
  if (f.q.trim()) chips.push(["q", `Recherche : ${f.q.trim()}`, { q: "" }]);
  if (f.owner !== "all") chips.push(["owner", ownerLabel(f.owner), { owner: "all" }]);
  if (f.period !== "all") chips.push(["period", `Période : ${PERIOD[f.period]}`, { period: "all", from: "", to: "" }]);
  f.types.forEach((t) => chips.push([`type:${t}`, `Anomalie : ${DETECTION_TYPES[t]!.label}`, { types: f.types.filter((x) => x !== t) }]));
  if (f.tooth) chips.push(["tooth", `Dent ${f.tooth}`, { tooth: "" }]);
  if (f.report) chips.push(["report", REPORT_FILTER[f.report], { report: "" }]);
  if (f.reader) chips.push(["reader", `Confiées à ${page.readers.find((d) => d.id === f.reader)?.name ?? "un lecteur"}`, { reader: "" }]);

  const exportCsv = async () => {
    setExporting(true);
    try {
      const { blob, fileName } = await fetchHistoryCsv(historyParams(query));
      saveBlob(blob, fileName);
      toast(`Export CSV : ${page.total} analyse${page.total > 1 ? "s" : ""}. L’export est inscrit au journal d’audit.`);
    } catch (cause) {
      toast(toAppError(cause).message);
    } finally {
      setExporting(false);
    }
  };

  const relaunch = async (r: HistoryItem) => {
    try {
      const next = await launchAnalysis(r.id);
      setPageData((pg) => ({
        ...pg,
        items: pg.items.map((x) =>
          x.id === r.id ? { ...x, processing: next.processing, status: displayStatus(next.processing, x.closed, x.reviewed) } : x,
        ),
      }));
      toast(`Analyse ${r.ref} remise en file d’attente.`);
    } catch (cause) {
      toast(toAppError(cause).message);
    }
  };

  const confirmDelete = async () => {
    const target = pendingDelete;
    setPendingDelete(null);
    if (!target) return;
    try {
      await deleteAnalysis(target.id);
      reload();
      toast(`Analyse ${target.ref} supprimée, image et compte rendu compris. L’opération est inscrite au journal d’audit.`);
    } catch (cause) {
      toast(toAppError(cause).message);
    }
  };

  let content: ReactNode;
  if (isLoading) {
    content = (
      <>
        <div className="table-wrap" style={{ background: "var(--color-surface)" }}>
          {Array.from({ length: 6 }, (_, i) => (
            <div key={i} className="sk-row">
              {Array.from({ length: 7 }, (__, j) => (
                <span key={j} className="skeleton" />
              ))}
            </div>
          ))}
        </div>
        <p className="sr-only">Chargement de l’historique…</p>
      </>
    );
  } else if (error) {
    content = (
      <Alert tone="danger" icon="alert" role="alert" title="L’historique n’a pas pu être chargé.">
        {error.message} Vos analyses n’ont pas été modifiées.
        <div style={{ marginTop: "var(--space-3)" }}>
          <Button size="sm" variant="secondary" onClick={reload}>
            <Icon name="refresh" />
            Réessayer
          </Button>
        </div>
      </Alert>
    );
  } else if (rows.length === 0 && !hasFilters && !everHadRows) {
    content = (
      <div className="card state-box">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img className="illus ill-img" src="/medias/etat-vide.webp" width="1024" height="1024" alt="" aria-hidden="true" />
        <h3>Aucune analyse pour le moment</h3>
        <p>
          {seesAll
            ? "Les analyses que vous lancerez apparaîtront ici, avec leur statut de relecture."
            : "Vous ne voyez que les analyses qu’un praticien vous a confiées : aucune ne l’est encore. Vous serez prévenu dès qu’on vous en confiera une."}
        </p>
        {canCreate ? (
          <Button href="/nouvelle-analyse">
            <Icon name="plus" />
            Nouvelle analyse
          </Button>
        ) : seesAll ? (
          <p>Un praticien doit déposer une première radiographie.</p>
        ) : null}
      </div>
    );
  } else if (rows.length === 0) {
    content = (
      <div className="card state-box">
        <Icon name="search" className="ill" />
        <h3>Aucune analyse ne correspond à ces critères.</h3>
        <p>
          {f.owner === "mine"
            ? "Vous n’avez pas encore déposé d’analyse correspondante : affichez celles de tout le cabinet."
            : "Vérifiez la référence saisie ou élargissez la période."}
        </p>
        <Button variant="secondary" onClick={() => setF({ ...EMPTY_HISTORY_FILTERS })}>
          Effacer les filtres
        </Button>
      </div>
    );
  } else {
    content = (
      <div className="table-wrap">
        <table className="table stack">
          <caption className="sr-only">Analyses, de la plus récente à la plus ancienne</caption>
          <thead>
            <tr>
              <th scope="col">Date</th>
              <th scope="col">N°</th>
              <th scope="col">Référence</th>
              <th scope="col">Statut de revue</th>
              <th scope="col">Anomalies retenues</th>
              <th scope="col">Déposée par</th>
              {seesAll ? <th scope="col">Confiée à</th> : null}
              <th scope="col" className="r">
                Actions
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => {
              const S = ANALYSIS_STATUS[r.status];
              const n = formatAnalysisNumber(r.number);
              const closed = r.status === AnalysisStatus.CLOSED;
              const failed = r.status === AnalysisStatus.FAILED;
              const notReady = failed || isProcessing(r);
              return (
                <tr
                  key={r.id}
                  className="hist-row"
                  data-active={previewOpen && preview?.id === r.id ? "true" : undefined}
                  onClick={(e) => {
                    // Un clic sur un bouton ou un lien de la ligne garde son action.
                    if ((e.target as Element).closest("a, button")) return;
                    openPreview(r);
                  }}
                >
                  <td data-label="Date" className="nowrap">
                    {formatDate(r.createdAt)}
                    {r.examDate ? <span className="sub">Examen du {formatDate(r.examDate)}</span> : null}
                  </td>
                  <td data-label="N°">
                    <NumChip>{n}</NumChip>
                  </td>
                  <td data-label="Référence">
                    <IdChip>{r.ref}</IdChip>
                  </td>
                  <td data-label="Statut de revue">
                    <Badge tone={S.tone} dot>
                      {S.label}
                    </Badge>
                  </td>
                  <td data-label="Anomalies retenues">
                    <span className="dets">
                      <span
                        className="n mono"
                        title={notReady ? undefined : `${r.detectionCount} détection${r.detectionCount > 1 ? "s" : ""} du modèle`}
                      >
                        {notReady ? "—" : r.retainedCount}
                      </span>
                      <span className="sw">
                        {r.labels.map((t) => (
                          <TypeChip key={t} label={t} />
                        ))}
                      </span>
                    </span>
                  </td>
                  <td data-label="Déposée par">
                    <WhoChip name={r.depositorId && r.depositorId === me?.id ? `${r.depositorName ?? ""} (vous)`.trim() : r.depositorName} />
                  </td>
                  {seesAll ? (
                    <td data-label="Confiée à" data-lecteurs>
                      {r.readers.length ? r.readers.join(", ") : <span className="hint">—</span>}
                    </td>
                  ) : null}
                  <td className="td-actions">
                    <div className="row-actions">
                      <Button size="sm" variant="secondary" href={analysisPath(r.id)}>
                        {readOnly ? "Consulter" : "Ouvrir"}
                        <span className="sr-only"> l’analyse n° {n}</span>
                      </Button>
                      {failed && canCreate ? (
                        <IconAction icon="refresh" label={`Relancer l’analyse n° ${n}`} title="Relancer l’analyse" onClick={() => relaunch(r)} />
                      ) : null}
                      {/* Compte rendu : seulement une fois l'analyse clôturée (l'aperçu dit pourquoi sinon). */}
                      {closed ? <IconAction icon="file" href={reportPath(r.id)} label={`Compte rendu de l’analyse n° ${n}`} title="Compte rendu" /> : null}
                      <IconAction icon="eye" label={`Aperçu de l’analyse n° ${n}`} title="Aperçu" onClick={() => openPreview(r)} />
                      <IconAction
                        icon="history"
                        label={`Historique de l’analyse n° ${n}`}
                        title="Historique de l’analyse"
                        onClick={() => setTimeline(r)}
                      />
                      {canDeleteRow(r) ? (
                        <IconAction
                          icon="trash"
                          danger
                          label={`Supprimer l’analyse ${r.ref}`}
                          title="Supprimer"
                          onClick={() => setPendingDelete(r)}
                        />
                      ) : null}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    );
  }

  const showFoot = !isLoading && !error && rows.length > 0;
  // Filtres du tiroir actifs, pour la pastille du bouton « Filtres ».
  const drawerFilterCount = [f.tooth, f.report, f.reader].filter(Boolean).length + f.types.length + (f.sort && f.sort !== "recent" ? 1 : 0);
  const first = (cursors.length - 1) * PAGE_SIZE + 1;

  return (
    <AppShell
      page="historique"
      title="Historique"
      docTitle="Historique des analyses"
      permission={Permission.ANALYSIS_READ}
      className="v-historique"
      overlay={
        <>
          <AnalysisTimeline analysis={timeline} onClose={() => setTimeline(null)} />
          <HistoryPreview
            analysis={preview}
            open={previewOpen}
            onClose={() => setPreviewOpen(false)}
            meId={me?.id}
            readOnly={readOnly}
            seesAll={seesAll}
            canRelaunch={canCreate}
            canDelete={Boolean(preview && canDeleteRow(preview))}
            onTimeline={fromPreview(setTimeline)}
            onRelaunch={fromPreview(relaunch)}
            onDelete={fromPreview(setPendingDelete)}
          />
          <FiltersDrawer
            open={filtersOpen}
            onClose={() => setFiltersOpen(false)}
            filters={f}
            set={set}
            readers={seesAll ? page.readers : null}
            typeLabels={typeFilterLabels}
            sortKeys={sortKeys}
            setSort={setSort}
            total={isLoading || error ? null : page.total}
            onReset={() => setF({ ...EMPTY_HISTORY_FILTERS, owner: f.owner, q: f.q, period: f.period, from: f.from, to: f.to, status: f.status })}
            views={views}
            onApplyView={applyView}
            onRemoveView={removeView}
            viewName={viewName}
            setViewName={setViewName}
            onSaveView={saveView}
            savingView={savingView}
            onCopyLink={copyLink}
          />
          <Modal open={Boolean(pendingDelete)} onClose={() => setPendingDelete(null)} labelledBy="del-title">
            <h2 id="del-title">
              Supprimer l’analyse <span className="mono">{pendingDelete?.ref ?? ""}</span> ?
            </h2>
            <p>
              Cette action est définitive : l’image anonymisée, ses détections et son compte rendu sont effacés du serveur. L’opération est inscrite
              au journal d’audit.
            </p>
            <div className="modal-actions">
              <Button variant="secondary" onClick={() => setPendingDelete(null)}>
                Annuler
              </Button>
              <Button variant="danger" onClick={confirmDelete}>
                Supprimer définitivement
              </Button>
            </div>
          </Modal>
        </>
      }
    >
      <div className="page-head">
        <div>
          <h2>Historique des analyses</h2>
          <p>Retrouvez un examen par sa référence anonyme, sa date ou son statut.</p>
        </div>
        <div style={{ display: "flex", gap: "var(--space-3)", alignItems: "center", flexWrap: "wrap" }}>
          {readOnly ? (
            <Badge tone="info" className="ro">
              <Icon name="eye" />
              Accès en lecture seule
            </Badge>
          ) : null}
          <Button variant="secondary" onClick={exportCsv} disabled={exporting || isLoading || Boolean(error) || page.total === 0}>
            <Icon name="download" />
            {exporting ? "Export…" : "Exporter (CSV)"}
          </Button>
          {canCreate ? (
            <Button href="/nouvelle-analyse">
              <Icon name="plus" />
              Nouvelle analyse
            </Button>
          ) : null}
        </div>
      </div>

      <section className="card hist-bar" aria-label="Recherche et filtres" data-inactif={error || (!isLoading && rows.length === 0 && !hasFilters && !everHadRows) ? "oui" : undefined}>
        <div className="hist-bar-row">
          <div className="field hist-search">
            <label className="label" htmlFor="q">
              Référence, n°, note ou conclusion
            </label>
            <div className="search-wrap">
              <Icon name="search" />
              <input className="input" id="q" type="search" placeholder="Par exemple : PDX-2026-0042, 0042 ou lésion" autoComplete="off" value={f.q} onChange={(e) => set({ q: e.target.value })} />
            </div>
          </div>
          <div className="field">
            <label className="label" htmlFor="owner">
              Déposées par
            </label>
            <select className="select" id="owner" value={f.owner} onChange={(e) => set({ owner: e.target.value })}>
              <option value="all">Tout le cabinet</option>
              <option value="mine">Moi</option>
              {page.depositors
                .filter((d) => d.id !== me?.id)
                .map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
            </select>
          </div>
          <div className="field">
            <label className="label" htmlFor="period">
              Période
            </label>
            <select className="select" id="period" value={f.period} onChange={(e) => set({ period: e.target.value })}>
              <option value="all">Toutes les dates</option>
              <option value="today">Aujourd’hui</option>
              <option value="7">7 jours</option>
              <option value="30">30 jours</option>
              <option value="custom">Personnalisée</option>
            </select>
          </div>
          <div className="hist-bar-tools">
            <Button variant="secondary" onClick={() => setFiltersOpen(true)} aria-haspopup="dialog">
              <Icon name="filter" />
              Filtres
              {drawerFilterCount ? <span className="hist-count" aria-label={`${drawerFilterCount} actif${drawerFilterCount > 1 ? "s" : ""}`}>{drawerFilterCount}</span> : null}
            </Button>
            <DropdownMenu>
              <DropdownMenuTrigger>
                <button type="button" className="btn btn-secondary hist-views-trigger">
                  <Bookmark aria-hidden="true" className="size-4" />
                  Vues
                  <ChevronDown aria-hidden="true" className="size-4" />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" sideOffset={6} className="app-menu">
                <DropdownMenuLabel className="user-menu-head">Vues enregistrées</DropdownMenuLabel>
                {views.length ? (
                  views.map((v) => (
                    <DropdownMenuItem key={v.id} onSelect={() => applyView(v)}>
                      <Bookmark aria-hidden="true" />
                      {v.name}
                    </DropdownMenuItem>
                  ))
                ) : (
                  <DropdownMenuItem disabled>Aucune vue enregistrée</DropdownMenuItem>
                )}
                <DropdownMenuSeparator />
                <DropdownMenuItem onSelect={() => setFiltersOpen(true)}>
                  <BookmarkPlus aria-hidden="true" />
                  Enregistrer ou gérer les vues…
                </DropdownMenuItem>
                <DropdownMenuItem onSelect={() => void copyLink()}>
                  <Link2 aria-hidden="true" />
                  Copier le lien de la sélection
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
        {f.period === "custom" ? (
          <div className="hist-bar-row hist-dates">
            <div className="field">
              <label className="label" htmlFor="from">
                Du
              </label>
              <input className="input" id="from" type="date" value={f.from} onChange={(e) => set({ from: e.target.value })} />
            </div>
            <div className="field">
              <label className="label" htmlFor="to">
                Au
              </label>
              <input className="input" id="to" type="date" value={f.to} onChange={(e) => set({ to: e.target.value })} />
            </div>
          </div>
        ) : null}
        {chips.length ? (
          <div className="chips" aria-live="polite">
            {chips.map(([key, label, reset]) => (
              <span key={key} className="chip">
                {label}
                <button type="button" aria-label={`Retirer le filtre ${label}`} onClick={() => set(reset)}>
                  <Icon name="x" />
                </button>
              </span>
            ))}
            <button className="btn btn-sm btn-ghost" type="button" onClick={() => setF({ ...EMPTY_HISTORY_FILTERS, sort: f.sort })}>
              Effacer les filtres
            </button>
          </div>
        ) : null}
      </section>

      <Tabs value={f.status} onValueChange={(status) => set({ status })} variant="pill" className="page-tabs hist-tabs">
        <TabsList aria-label="Statut de revue">
          {STATUS_TABS.map(([value, label]) => (
            <TabsTrigger key={value} value={value}>
              {label}
              {counts[value as CountedStatus] != null ? (
                <span className="hist-tab-count" data-zero={counts[value as CountedStatus] === 0 ? "true" : undefined}>
                  {counts[value as CountedStatus]}
                </span>
              ) : null}
            </TabsTrigger>
          ))}
        </TabsList>
        <TabsContent value={f.status} className="hist-panel">
          <section aria-label="Liste des analyses" aria-busy={isLoading}>
            {content}
          </section>

          {showFoot ? (
            <div className="foot">
              <p className="muted" data-testid="pagination">
                {first}–{first + rows.length - 1} sur {page.total} analyse{page.total > 1 ? "s" : ""}
                {hasFilters ? ` trouvée${page.total > 1 ? "s" : ""}` : ""}
              </p>
              <div className="btn-row" role="group" aria-label="Pagination">
                <Button size="sm" variant="secondary" disabled={cursors.length === 1} onClick={() => setCursors((c) => c.slice(0, -1))}>
                  <Icon name="chevronleft" /> Précédentes
                </Button>
                <Button size="sm" variant="secondary" disabled={!page.next} onClick={() => setCursors((c) => [...c, page.next!])}>
                  Suivantes <Icon name="chevron" />
                </Button>
              </div>
            </div>
          ) : null}
        </TabsContent>
      </Tabs>
    </AppShell>
  );
}
