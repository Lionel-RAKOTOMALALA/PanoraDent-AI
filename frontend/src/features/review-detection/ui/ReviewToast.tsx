import { useAnalysisWorkspace } from "@/entities/analysis";

/** Message éphémère de la relecture, avec « Annuler » après un verdict ou un ajout. */
export function ReviewToast() {
  const toast = useAnalysisWorkspace((s) => s.toast);
  const hideToast = useAnalysisWorkspace((s) => s.hideToast);
  return (
    <div className="toast" role="status" aria-live="polite" data-show={toast ? "true" : "false"}>
      <span>{toast?.text}</span>
      {toast?.undo ? (
        <button
          type="button"
          onClick={() => {
            toast.undo?.();
            hideToast();
          }}
        >
          Annuler
        </button>
      ) : null}
    </div>
  );
}
