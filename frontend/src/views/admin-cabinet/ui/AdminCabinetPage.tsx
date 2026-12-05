import { useEffect, useRef, useState } from "react";
import type { ChangeEvent, FormEvent } from "react";

import {
  CABINET_LIMITS, RETENTION_LIMITS, fetchCabinet, parseRetention, removeCabinetLogo, saveCabinet, saveRetention, uploadCabinetLogo,
  validateCabinet, validateLogoFile,
} from "@/entities/cabinet";
import type { Cabinet } from "@/entities/cabinet";
import { Permission } from "@/entities/session";
import { toAppError } from "@/shared/api";
import { formatDateTime, useAsyncResource } from "@/shared/lib";
import { Alert, Button, Field, Icon, Input, useToast } from "@/shared/ui";
import { AppShell } from "@/widgets/app-shell";

const LOGO_TYPES = ["image/png", "image/jpeg", "image/webp"];
/** Champs de l'en-tête tels que saisis dans le formulaire : l'adresse tient en deux lignes. */
interface HeaderValues {
  name: string;
  street: string;
  city: string;
  notes: string;
}

const EMPTY: HeaderValues = { name: "", street: "", city: "", notes: "" };

/** Lignes non vides d'un texte saisi sur plusieurs lignes. */
const lines = (text: string): string[] =>
  text
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean);

/**
 * Valeurs du formulaire tirées du cabinet enregistré. Une adresse de plus de
 * deux lignes (saisie avant les champs d'une ligne) garde ses lignes suivantes
 * sur la seconde, séparées par une virgule ; les mentions tiennent sur une ligne.
 */
function toHeaderValues(c: Pick<Cabinet, "name" | "address" | "notes">): HeaderValues {
  const [street = "", ...rest] = lines(c.address);
  return { name: c.name, street, city: rest.join(", "), notes: lines(c.notes).join(" ") };
}

/** Adresse telle qu'enregistrée : une ligne par champ rempli. */
const toAddress = (v: HeaderValues): string =>
  [v.street, v.city]
    .map((l) => l.trim())
    .filter(Boolean)
    .join("\n");

/** En-tête du compte rendu tel qu'il sera imprimé : logo, nom, adresse ; mentions au pied. */
interface HeaderPreviewProps {
  values: HeaderValues;
  logoUrl?: string | null;
}

function HeaderPreview({ values, logoUrl }: HeaderPreviewProps) {
  const address = lines(toAddress(values));
  return (
    <div className="cab-sheet" aria-label="Aperçu de l’en-tête du compte rendu">
      <div className="cab-sheet-head">
        {logoUrl ? <img src={logoUrl} alt="" className="cab-sheet-logo" /> : <span className="cab-sheet-nologo">Logo</span>}
        <div className="cab-sheet-id">
          <strong className={values.name.trim() ? undefined : "is-empty"}>{values.name.trim() || "Nom du cabinet"}</strong>
          {address.length ? address.map((l) => <span key={l}>{l}</span>) : <span className="is-empty">Adresse du cabinet</span>}
        </div>
      </div>
      <p className="cab-sheet-title">Compte rendu d’analyse panoramique</p>
      <div className="cab-sheet-body" aria-hidden="true">
        <span />
        <span />
        <span />
        <span />
      </div>
      {/* <div className="cab-sheet-foot">
        <span>PanoraDent AI — prototype de recherche non certifié. Le praticien garde la décision.</span>
        {values.notes.trim() ? <span>{values.notes.trim()}</span> : null}
      </div> */}
    </div>
  );
}

/**
 * Paramètres du cabinet (sprint 8) : en-tête des comptes rendus — nom,
 * adresse, mentions, logo. Modification réservée à `cabinet:manage`,
 * journalisée par le serveur. La mention « prototype non certifié » est
 * fixée par le code : elle figure sur chaque page, quoi qu'on saisisse ici.
 */
export function AdminCabinetPage() {
  const toast = useToast();
  const cabinet = useAsyncResource(fetchCabinet);
  const [values, setValues] = useState(EMPTY);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const [retention, setRetention] = useState("");
  const data = cabinet.data;

  useEffect(() => {
    if (data) {
      setValues(toHeaderValues(data));
      setRetention(String(data.retentionDays));
    }
  }, [data]);

  const saveRetentionDays = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const parsed = parseRetention(retention);
    if (parsed.error !== undefined) {
      setError(parsed.error);
      return;
    }
    run(() => saveRetention(parsed.days), "Durée de conservation du journal enregistrée.");
  };
  const lowering = !!data && Number(retention) < data.retentionDays;

  const set = (key: keyof HeaderValues) => (event: ChangeEvent<HTMLInputElement>) => setValues((v) => ({ ...v, [key]: event.target.value }));
  const saved = data ? toHeaderValues(data) : EMPTY;
  const dirty = !!data && (Object.keys(EMPTY) as (keyof HeaderValues)[]).some((k) => values[k] !== saved[k]);
  const payload = { name: values.name, address: toAddress(values), notes: values.notes };

  const run = async (action: () => Promise<Cabinet>, success: string) => {
    setBusy(true);
    setError(null);
    try {
      cabinet.setData(await action());
      toast(success);
    } catch (cause) {
      setError(toAppError(cause).message);
    } finally {
      setBusy(false);
    }
  };

  const save = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const invalid = validateCabinet(payload);
    if (invalid) {
      setError(invalid);
      return;
    }
    run(() => saveCabinet(payload), "Paramètres du cabinet enregistrés.");
  };

  const onFile = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    const invalid = validateLogoFile(file);
    if (invalid) {
      setError(invalid);
      return;
    }
    run(() => uploadCabinetLogo(file), "Logo importé.");
  };

  return (
    <AppShell page="admin-cabinet" title="Cabinet" crumbs="Administration" permission={Permission.CABINET_MANAGE} className="v-admin-cabinet">
      <div className="page-head">
        <div>
          <h2>Cabinet</h2>
          <p>En-tête des comptes rendus : nom, adresse, logo et mentions propres au cabinet.</p>
        </div>
      </div>

      {cabinet.error ? (
        <Alert tone="danger" role="alert">
          {cabinet.error.message}
        </Alert>
      ) : null}
      {error ? (
        <Alert tone="danger" role="alert">
          {error}
        </Alert>
      ) : null}

      <div className="cab-split">
        <div className="cab-editor">
          <div className="card cab-panel">
            <form id="cab-form" onSubmit={save} aria-labelledby="h-cab" noValidate>
              <section className="cab-section">
                <header className="cab-section-h">
                  <h3 id="h-cab">Identité</h3>
                  <p>En haut de chaque page, à côté du logo.</p>
                </header>
                <Field label="Nom du cabinet" htmlFor="cab-nom" hint={`${values.name.length} / ${CABINET_LIMITS.name}`}>
                  <Input id="cab-nom" value={values.name} maxLength={CABINET_LIMITS.name} required onChange={set("name")} disabled={!data || busy} />
                </Field>
                <div className="cab-pair">
                  <Field label="Adresse" htmlFor="cab-adresse">
                    <Input id="cab-adresse" value={values.street} autoComplete="address-line1" placeholder="ex. 12 rue du Lac" onChange={set("street")} disabled={!data || busy} />
                  </Field>
                  <Field label="Code postal et ville" htmlFor="cab-ville">
                    <Input id="cab-ville" value={values.city} autoComplete="address-level2" placeholder="ex. 101 Antananarivo" onChange={set("city")} disabled={!data || busy} />
                  </Field>
                </div>
              </section>

              <section className="cab-section">
                <header className="cab-section-h">
                  <h3 id="h-mentions">Pied de page</h3>
                  <p>Après la mention « prototype non certifié », qui reste obligatoire.</p>
                </header>
                <Field label="Mentions du cabinet (facultatives)" htmlFor="cab-mentions">
                  <Input id="cab-mentions" value={values.notes} maxLength={CABINET_LIMITS.notes} placeholder="ex. Document destiné au dossier du patient." onChange={set("notes")} disabled={!data || busy} />
                </Field>
              </section>
            </form>

            <section className="cab-section" aria-labelledby="h-logo">
              <header className="cab-section-h">
                <h3 id="h-logo">Logo</h3>
                <p>PNG, JPEG ou WebP, 1 Mo au plus ; enregistré dès l’import.</p>
              </header>
              <div className="cab-logo-row">
                <div className="cab-logo">{data?.logoUrl ? <img src={data.logoUrl} alt="Logo du cabinet" /> : <Icon name="square" />}</div>
                <div className="cab-logo-actions">
                  <input ref={inputRef} type="file" accept={LOGO_TYPES.join(",")} hidden onChange={onFile} data-testid="cab-logo-input" />
                  <Button variant="secondary" size="sm" disabled={!data || busy} onClick={() => inputRef.current?.click()}>
                    <Icon name="upload" /> {data?.hasLogo ? "Changer le logo" : "Importer un logo"}
                  </Button>
                  {data?.hasLogo ? (
                    <Button variant="ghost" size="sm" disabled={busy} onClick={() => run(removeCabinetLogo, "Logo retiré.")}>
                      Retirer le logo
                    </Button>
                  ) : null}
                </div>
              </div>
            </section>

            <footer className="cab-savebar">
              <span className="cab-saved">
                {dirty ? (
                  "Modifications non enregistrées"
                ) : data?.updatedAt ? (
                  <>
                    Modifié le {formatDateTime(data.updatedAt)}
                    {data.updatedBy ? ` par ${data.updatedBy}` : ""}
                  </>
                ) : null}
              </span>
              <Button type="submit" form="cab-form" disabled={!dirty || busy}>
                Enregistrer
              </Button>
            </footer>
          </div>

          <form className="card cab-panel cab-section" onSubmit={saveRetentionDays} aria-labelledby="h-retention" noValidate>
            <header className="cab-section-h">
              <h3 id="h-retention">Conservation du journal d’audit</h3>
              <p>
                De {RETENTION_LIMITS.min} jours (6 mois) à {RETENTION_LIMITS.max} jours (10 ans) ; {RETENTION_LIMITS.default} par défaut. Au-delà, les entrées
                peuvent être purgées depuis le journal d’audit.
              </p>
            </header>
            <div className="cab-inline">
              <Field label="Durée (jours)" htmlFor="cab-retention">
                <Input
                  id="cab-retention"
                  type="number"
                  min={RETENTION_LIMITS.min}
                  max={RETENTION_LIMITS.max}
                  step={1}
                  value={retention}
                  onChange={(e) => setRetention(e.target.value)}
                  disabled={!data || busy}
                />
              </Field>
              <Button type="submit" variant="secondary" disabled={!data || busy || String(data.retentionDays) === retention}>
                Enregistrer la durée
              </Button>
            </div>
            {lowering ? (
              <Alert tone="warning" role="note">
                Abaisser la durée rend purgeables des entrées plus récentes. Par sécurité, la purge ne sera pas possible dans cette session.
              </Alert>
            ) : null}
          </form>
        </div>

        <aside className="cab-preview" aria-labelledby="h-apercu">
          <div className="cab-preview-h">
            <h3 id="h-apercu">Aperçu</h3>
            <span>Haut de la première page du compte rendu</span>
          </div>
          <HeaderPreview values={values} logoUrl={data?.logoUrl} />
        </aside>
      </div>
    </AppShell>
  );
}
