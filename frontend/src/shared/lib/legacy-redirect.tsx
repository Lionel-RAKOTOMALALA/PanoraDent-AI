import { useRouter } from "next/router";
import { useEffect } from "react";
import type { ReactElement } from "react";

/**
 * Ancienne adresse à `?id=` (liens des e-mails et notifications déjà envoyés) :
 * renvoie vers l'adresse à identifiant dans le chemin, sans entrée d'historique.
 * Sans `id`, affiche `fallback` (démonstration).
 */
export function LegacyIdRedirect({ to, fallback }: { to: (id: string) => string; fallback: ReactElement }) {
  const router = useRouter();
  const id = typeof router.query.id === "string" ? router.query.id : null;
  useEffect(() => {
    if (router.isReady && id) router.replace(to(id));
  }, [router, id, to]);
  if (!router.isReady || id) return null;
  return fallback;
}
