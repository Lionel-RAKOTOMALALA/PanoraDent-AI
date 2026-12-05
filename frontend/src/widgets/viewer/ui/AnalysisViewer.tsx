import { forwardRef, useImperativeHandle, useRef, useState } from "react";
import type { ReactNode } from "react";
import { useShallow } from "zustand/react/shallow";

import type { AnalysisViewModel, ViewDetection } from "@/entities/analysis";
import { isVisible, useAnalysisWorkspace } from "@/entities/analysis";
import type { Box } from "@/entities/detection";
import { downloadBlob } from "@/shared/lib";

import { buildAnnotations, exportFileName } from "../lib/export-png";
import { Viewer } from "./Viewer";
import type { ViewerHandle } from "./Viewer";

/**
 * Visionneuse de l'analyse ouverte, branchée sur l'espace de lecture (store) :
 * détections, sélection, survol, couches, tracé et correction de cadres.
 * Les gestes qui touchent à la relecture (sélection, clic sur une dent, fin
 * d'un tracé) viennent de la page. La référence expose zoom, cadrage et centrage.
 */
export interface AnalysisViewerHandle {
  zoomIn: () => void;
  zoomOut: () => void;
  fit: () => void;
  /** Centre la vue sur un cadre (pixels de l'image), si l'image est zoomée. */
  centerOn: (box: Box | null | undefined) => void;
}

export interface AnalysisViewerProps {
  vm: AnalysisViewModel | null | undefined;
  canReview: boolean;
  onSelect: (detectionId: string) => void;
  onPickTooth?: (fdi: number) => void;
  onDrawEnd: () => void;
  /** Double-clic sur un cadre : le corriger. */
  onEdit?: (detectionId: string) => void;
  onCorrectSave?: () => void;
  onCorrectCancel?: () => void;
  loading?: boolean;
  error?: { message: string } | null;
  onRetry?: () => void;
  children?: ReactNode;
}

export const AnalysisViewer = forwardRef<AnalysisViewerHandle, AnalysisViewerProps>(function AnalysisViewer(
  { vm, canReview, onSelect, onPickTooth, onDrawEnd, onEdit, onCorrectSave, onCorrectCancel, loading, error, onRetry, children },
  ref,
) {
  const inner = useRef<ViewerHandle>(null);
  useImperativeHandle(
    ref,
    () => ({
      zoomIn: () => inner.current?.zoomIn(),
      zoomOut: () => inner.current?.zoomOut(),
      fit: () => inner.current?.fit(),
      centerOn: (box) => inner.current?.centerOn(box),
    }),
    [],
  );
  const { dets, ui, patch, updateDet, toggleLayer, toggleAllLayers, showToast } = useAnalysisWorkspace(
    useShallow((s) => ({
      dets: s.dets,
      ui: s.ui,
      patch: s.patch,
      updateDet: s.updateDet,
      toggleLayer: s.toggleLayer,
      toggleAllLayers: s.toggleAllLayers,
      showToast: s.showToast,
    })),
  );
  const [exporting, setExporting] = useState(false);
  const visible = (d: ViewDetection): boolean => isVisible(d, ui);
  const current = dets.find((d) => d.id === ui.sel);

  const exportPng = async () => {
    if (!vm || exporting) return;
    setExporting(true);
    try {
      const viewer = inner.current;
      if (!viewer) throw new Error("Export impossible.");
      const blob = await viewer.exportPng(buildAnnotations(vm, dets, { visible, show: ui.show }));
      downloadBlob(blob, exportFileName(vm));
      showToast("Image annotée exportée (PNG).");
    } catch (cause) {
      showToast((cause instanceof Error && cause.message) || "Export impossible.");
    } finally {
      setExporting(false);
    }
  };

  return (
    <Viewer
      ref={inner}
      vm={vm}
      dets={dets}
      visible={visible}
      show={ui.show}
      onToggleLayer={toggleLayer}
      onToggleAll={toggleAllLayers}
      onExport={exportPng}
      exporting={exporting}
      sel={ui.sel}
      hover={ui.hover}
      onHover={(h) => patch({ hover: h })}
      onSelect={onSelect}
      mode={ui.mode}
      draft={ui.draft}
      onDraft={(draft) => patch({ draft })}
      onDrawEnd={onDrawEnd}
      onBoxChange={(detId, box) => updateDet(detId, { box })}
      focusTooth={ui.tooth ?? current?.fdi}
      onPickTooth={onPickTooth}
      canReview={canReview}
      hint={ui.hint}
      onEdit={onEdit}
      onCorrectSave={onCorrectSave}
      onCorrectCancel={onCorrectCancel}
      busy={ui.busy}
      panelClosed={ui.panelClosed}
      onTogglePanel={() => patch({ panelClosed: true })}
      loading={loading}
      error={error}
      onRetry={onRetry}
    >
      {children}
    </Viewer>
  );
});
