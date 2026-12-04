import { useAnalysisWorkspace } from "@/entities/analysis";
import { Button, Icon } from "@/shared/ui";

/** Bouton d'en-tête : ouvre la fenêtre de clôture. */
export function CloseAnalysisButton() {
  const patch = useAnalysisWorkspace((s) => s.patch);
  return (
    <Button size="sm" onClick={() => patch({ modal: "close" })}>
      <Icon name="lock" />
      Clôturer l&apos;analyse
    </Button>
  );
}

/** Bouton du bandeau d'une analyse clôturée : ouvre la fenêtre de réouverture. */
export function ReopenAnalysisButton() {
  const patch = useAnalysisWorkspace((s) => s.patch);
  return (
    <button type="button" className="vbtn outline" onClick={() => patch({ modal: "reopen" })}>
      <Icon name="unlock" />
      Rouvrir l&apos;analyse
    </button>
  );
}
