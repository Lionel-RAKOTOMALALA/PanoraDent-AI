import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { describe, expect, it } from "vitest";

/**
 * Architecture Feature-Sliced Design (FSD) de l'interface, vérifiée à chaque
 * exécution des tests : une violation fait échouer la suite.
 *
 * Couches, de la plus haute à la plus basse :
 *   app → views → widgets → features → entities → shared
 * (`views` tient le rôle de la couche `pages` de FSD : avec Next.js, `pages/`
 * est réservé au routage, et ne contient que des adaptateurs d'une ligne.)
 *
 * Règles :
 * 1. une couche n'importe que les couches situées SOUS elle ;
 * 2. deux tranches d'une même couche ne s'importent pas, sauf par l'API
 *    croisée `@x` (entités) ;
 * 3. on n'entre dans une tranche que par son API publique (`index.ts`) ou `@x` ;
 * 4. on n'entre dans `shared` que par un segment (`@/shared/ui`, `@/shared/api`…) ;
 * 5. chaque tranche a son `index.ts` ;
 * 6. chaque fichier de `pages/` se contente de réexporter une vue.
 *
 * Steiger, le vérificateur officiel, n'est pas utilisé : il ne lit les alias
 * que dans `tsconfig.json` et ne connaît pas `views`.
 */

const SRC = path.dirname(fileURLToPath(import.meta.url));
const PAGES = path.join(SRC, "..", "pages");
const COUCHES = ["app", "views", "widgets", "features", "entities", "shared"];
const RANG: Record<string, number> = Object.fromEntries(COUCHES.map((c, i) => [c, i]));
const TRANCHEES = ["views", "widgets", "features", "entities"];
const IMPORT = /(?:import|export)\s[^'"]*?from\s+['"]([^'"]+)['"]|import\(\s*['"]([^'"]+)['"]\s*\)|^\s*import\s+['"]([^'"]+)['"]/gm;

function fichiers(dossier: string): string[] {
  return readdirSync(dossier).flatMap((nom): string[] => {
    const chemin = path.join(dossier, nom);
    if (statSync(chemin).isDirectory()) return fichiers(chemin);
    return /\.(js|jsx|ts|tsx)$/.test(nom) && !nom.endsWith(".d.ts") ? [chemin] : [];
  });
}

/** Imports d'un fichier (`relatif` : chemin sous `src/`), résolus en morceaux de chemin sous `src/`. */
interface Import {
  cible: string;
  morceaux: string[];
}

function imports(relatif: string, texte: string): Import[] {
  const fichier = path.join(SRC, relatif);
  return [...texte.matchAll(IMPORT)]
    .map((m) => m[1] ?? m[2] ?? m[3])
    .map((cible): Import | null => {
      if (cible.startsWith("@/")) return { cible, morceaux: cible.slice(2).split("/") };
      if (cible.startsWith(".")) {
        const relatif = path.relative(SRC, path.resolve(path.dirname(fichier), cible));
        return relatif.startsWith("..") ? null : { cible, morceaux: relatif.split(path.sep) };
      }
      return null;
    })
    .filter((i): i is Import => i !== null);
}

/** Violations d'un fichier (`relatif` : chemin sous `src/`, `texte` : son contenu). */
function violations(relatif: string, texte: string): string[] {
  const [couche, tranche] = relatif.split(/[\\/]/);
  if (!(couche in RANG)) return [];
  const lieu = relatif.replaceAll("\\", "/");
  const trouvees: string[] = [];
  for (const { cible, morceaux } of imports(relatif, texte)) {
    const [c2, t2, segment] = morceaux;
    if (!(c2 in RANG)) continue;
    if (RANG[c2] < RANG[couche]) trouvees.push(`${lieu} : la couche « ${couche} » importe la couche supérieure « ${c2} » (${cible})`);
    if (TRANCHEES.includes(c2)) {
      const memeTranche = c2 === couche && t2 === tranche;
      if (c2 === couche && !memeTranche && segment !== "@x") {
        trouvees.push(`${lieu} : import entre deux tranches de « ${couche} » (${cible})`);
      } else if (!memeTranche && morceaux.length > 2 && segment !== "@x") {
        trouvees.push(`${lieu} : entre dans « ${c2}/${t2} » sans passer par son API publique (${cible})`);
      }
    }
    if (c2 === "shared" && couche !== "shared" && morceaux.length > 2) {
      trouvees.push(`${lieu} : entre dans un segment de « shared » sans passer par son index (${cible})`);
    }
  }
  return trouvees;
}

describe("architecture Feature-Sliced Design", () => {
  it("couches présentes, et rien d'autre à la racine de src/", () => {
    const dossiers = readdirSync(SRC).filter((n) => statSync(path.join(SRC, n)).isDirectory());
    expect(dossiers.sort()).toEqual([...COUCHES].sort());
  });

  it("règles d'import respectées (sens des couches, tranches, API publiques)", () => {
    const toutes = fichiers(SRC).flatMap((f) => violations(path.relative(SRC, f), readFileSync(f, "utf-8")));
    expect(toutes).toEqual([]);
  });

  it("chaque tranche expose une API publique (index.ts)", () => {
    const sansIndex = TRANCHEES.flatMap((couche) =>
      readdirSync(path.join(SRC, couche))
        .filter((t) => statSync(path.join(SRC, couche, t)).isDirectory())
        .filter((t) => ![".ts", ".js"].some((ext) => existsSync(path.join(SRC, couche, t, `index${ext}`))))
        .map((t) => `${couche}/${t}`),
    );
    expect(sansIndex).toEqual([]);
  });

  it("pages/ ne fait que réexporter une vue (routage Next.js)", () => {
    const ecarts = fichiers(PAGES)
      .filter((f) => !/[\\/]_(app|document)\.[jt]sx?$/.test(f))
      .filter((f) => !/^export \{ \w+ as default \} from "@\/views\/[\w-]+";\s*$/.test(readFileSync(f, "utf-8")))
      .map((f) => path.relative(PAGES, f));
    expect(ecarts).toEqual([]);
  });

  it("le contrôle détecte bien chaque sorte de violation (contrôle du contrôle)", () => {
    const fichier = "entities/faux/ui/Faux.jsx";
    const viole = (ligne: string) => violations(fichier, `${ligne}\n`).length > 0;
    expect(viole('import { CreateUserModal } from "@/features/manage-users";')).toBe(true); // couche supérieure
    expect(viole('import { fetchAnalysis } from "@/entities/analysis";')).toBe(true); // autre tranche, même couche
    expect(viole('import { x } from "@/shared/ui/button";')).toBe(true); // segment de shared sans index
    expect(viole('import { describeAgent } from "../../../views/profil/ui/ProfilPage";')).toBe(true); // relatif, couche sup.
    expect(viole('import { normalizeDetection } from "@/entities/detection/@x/analysis";')).toBe(false); // @x autorisé
    expect(viole('import { Button } from "@/shared/ui";')).toBe(false);
    expect(viole('import { faux } from "../model/faux";')).toBe(false); // même tranche
    // L'écart corrigé dans ce lot : un test de la vue connexion qui importait la vue profil.
    const ancien = 'import { describeAgent } from "../../profil/ui/ProfilPage";';
    expect(violations("views/connexion/ui/connexion.test.js", ancien).length).toBe(1);
  });
});
