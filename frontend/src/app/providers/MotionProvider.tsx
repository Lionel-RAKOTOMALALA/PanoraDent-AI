import { MotionConfig } from "motion/react";
import type { ReactNode } from "react";

import { LocaleProvider } from "@/shared/lib";
import { BEUI_MESSAGES_FR, TooltipProvider } from "@/shared/ui";

/**
 * Socle des composants animés (beUI) : textes en français et nombres au format
 * français, réglages de mouvement communs (`reducedMotion="user"` : les animations
 * suivent le réglage « réduire les animations » du système), info-bulles partagées.
 */
export function MotionProvider({ children }: { children?: ReactNode }) {
  return (
    <LocaleProvider locale="fr-FR" messages={BEUI_MESSAGES_FR}>
      <MotionConfig reducedMotion="user">
        <TooltipProvider>{children}</TooltipProvider>
      </MotionConfig>
    </LocaleProvider>
  );
}
