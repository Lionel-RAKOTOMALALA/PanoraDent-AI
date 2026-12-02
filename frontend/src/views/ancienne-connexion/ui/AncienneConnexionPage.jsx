import { useRouter } from "next/router";
import { useEffect } from "react";

/** Ancienne adresse de connexion (`/login`), conservée pour les liens existants. */
export function AncienneConnexionPage() {
  const router = useRouter();
  useEffect(() => {
    if (router.isReady) router.replace({ pathname: "/connexion", query: router.query });
  }, [router]);
  return null;
}
