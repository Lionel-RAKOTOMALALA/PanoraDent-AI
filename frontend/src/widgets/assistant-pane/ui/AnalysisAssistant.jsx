import { useAnalysisWorkspace, useCurrentDetection } from "@/entities/analysis";

import { AssistantPane } from "./AssistantPane";

/**
 * Assistant de l'analyse ouverte, branché sur l'espace de lecture : détection
 * sélectionnée, question posée depuis une détection, analyse clôturée.
 * `onInsertConclusion` : insertion d'une réponse dans la conclusion (absent :
 * pas d'insertion).
 */
export function AnalysisAssistant({ vm, canAsk, onInsertConclusion }) {
  const current = useCurrentDetection();
  const question = useAnalysisWorkspace((s) => s.ui.question);
  const closed = useAnalysisWorkspace((s) => s.ui.closed);
  const patch = useAnalysisWorkspace((s) => s.patch);
  return (
    <AssistantPane
      key={vm.id ?? "demo"}
      vm={vm}
      current={current}
      pendingQuestion={question}
      onQuestionHandled={() => patch({ question: null })}
      canAsk={canAsk}
      closed={closed}
      onInsertConclusion={onInsertConclusion}
    />
  );
}
