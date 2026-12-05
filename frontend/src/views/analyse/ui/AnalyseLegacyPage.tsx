import { analysisPath } from "@/shared/config";
import { LegacyIdRedirect } from "@/shared/lib";

import { AnalysePage } from "./AnalysePage";

/** Ancienne adresse `/analyse?id=…` → `/analyses/<id>` ; sans identifiant : la démonstration. */
export function AnalyseLegacyPage() {
  return <LegacyIdRedirect to={analysisPath} fallback={<AnalysePage />} />;
}
