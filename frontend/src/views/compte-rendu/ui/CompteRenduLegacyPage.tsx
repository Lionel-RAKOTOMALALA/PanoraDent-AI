import { reportPath } from "@/shared/config";
import { LegacyIdRedirect } from "@/shared/lib";

import { CompteRenduPage } from "./CompteRenduPage";

/** Ancienne adresse `/compte-rendu?id=…` → `/analyses/<id>/compte-rendu` ; sans identifiant : la démonstration. */
export function CompteRenduLegacyPage() {
  return <LegacyIdRedirect to={reportPath} fallback={<CompteRenduPage />} />;
}
