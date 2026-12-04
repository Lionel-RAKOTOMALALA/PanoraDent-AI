import { ShieldCheck, SlidersHorizontal, UserRound } from "lucide-react";
import { useRouter } from "next/router";
import { useCallback, useEffect, useState } from "react";
import type { ChangeEvent, FormEvent, ReactNode } from "react";

import {
  GOOGLE_LINK_URL,
  Permission,
  changeMyPassword,
  displayName,
  fetchMySessions,
  removeMyPhoto,
  revokeMySession,
  roleLabel,
  updateMyPreferences,
  updateMyProfile,
  uploadMyPhoto,
  useCurrentUser,
} from "@/entities/session";
import type { AccountSession, CurrentUser, PhotoSource, UserPreferences } from "@/entities/session";
import { NewPasswordFields, checkNewPassword } from "@/features/set-password";
import { toAppError } from "@/shared/api";
import { formatDateTime } from "@/shared/lib";
import { Alert, Avatar, Badge, Button, Field, FileUpload, GoogleMark, Icon, Input, PasswordInput, Select, Tabs, TabsContent, TabsList, TabsTrigger } from "@/shared/ui";
import type { AlertTone, FileUploadItem } from "@/shared/ui";
import { AppShell } from "@/widgets/app-shell";

type TabId = "informations" | "preferences" | "securite";

const TABS: readonly { id: TabId; label: string; icon: ReactNode }[] = [
  { id: "informations", label: "Informations", icon: <UserRound aria-hidden="true" className="size-4" /> },
  { id: "preferences", label: "Préférences", icon: <SlidersHorizontal aria-hidden="true" className="size-4" /> },
  { id: "securite", label: "Sécurité", icon: <ShieldCheck aria-hidden="true" className="size-4" /> },
];

const PHOTO_TYPES = ["image/jpeg", "image/png", "image/webp"];
const PHOTO_MAX = 2 * 1024 * 1024;

/** Message affiché sous une carte. */
interface Notice {
  tone: AlertTone;
  text: string;
}

const SOURCE_LABEL: Readonly<Record<PhotoSource, string>> = {
  importee: "Photo importée",
  google: "Photo de votre compte Google",
};

/** Retours du rattachement Google (`?google=rattache` ou `?erreur=<code>`). */
const LINK_RESULTS: Readonly<Record<string, Notice | undefined>> = {
  rattache: { tone: "success", text: "Votre compte Google est rattaché : vous pouvez désormais vous connecter avec « Continuer avec Google »." },
  google_non_rattache: {
    tone: "danger",
    text: "Ce compte Google n’a pas pu être rattaché : il doit porter la même adresse que votre compte PanoraDent AI, et ne pas être déjà utilisé par un autre compte.",
  },
  google_non_autorise: { tone: "danger", text: "La connexion Google n’est pas autorisée pour votre compte. Demandez-la à l’administrateur." },
  compte_desactive: { tone: "danger", text: "Votre compte est désactivé." },
  adresse_non_verifiee: { tone: "danger", text: "Google n’a pas confirmé que cette adresse vous appartient." },
  session_expiree: { tone: "info", text: "Votre session avait expiré pendant le rattachement. Recommencez." },
  etat_invalide: { tone: "info", text: "Le rattachement n’a pas abouti (demande expirée ou interrompue). Recommencez." },
  echec_google: { tone: "info", text: "Google n’a pas pu confirmer votre identité. Recommencez." },
};

const q = (value: string | string[] | undefined): string => (typeof value === "string" ? value : "");

/** « Chrome · Windows » à partir du User-Agent enregistré avec la session. */
export function describeAgent(agent = "") {
  const ua = agent || "";
  const browser = /Edg\//.test(ua)
    ? "Edge"
    : /OPR\//.test(ua)
      ? "Opera"
      : /Firefox\//.test(ua)
        ? "Firefox"
        : /Chrome\//.test(ua)
          ? "Chrome"
          : /Safari\//.test(ua)
            ? "Safari"
            : null;
  const os = /Windows/.test(ua) ? "Windows" : /Android/.test(ua) ? "Android" : /iPhone|iPad/.test(ua) ? "iOS" : /Mac OS X/.test(ua) ? "macOS" : /Linux/.test(ua) ? "Linux" : null;
  if (browser || os) return [browser, os].filter(Boolean).join(" · ");
  return ua ? ua.slice(0, 40) : "Appareil inconnu";
}

function Msg({ msg }: { msg: Notice | null }) {
  return <div aria-live="polite">{msg ? <Alert tone={msg.tone}>{msg.text}</Alert> : null}</div>;
}

// --- Informations -------------------------------------------------------------------------------

/** Photo du compte, en ligne en tête de la carte d'identité : avatar à gauche, dépôt beUI à droite. */
function PhotoField() {
  const { user, setUser } = useCurrentUser();
  const [items, setItems] = useState<FileUploadItem[]>([]);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<Notice | null>(null);
  const name = displayName(user);
  const source = user?.photoSource;

  const patch = (id: string, next: Partial<FileUploadItem>) => setItems((list) => list.map((it) => (it.id === id ? { ...it, ...next } : it)));

  const upload = async (item: FileUploadItem, file: File | undefined) => {
    setMsg(null);
    if (!file) return;
    if (!PHOTO_TYPES.includes(file.type)) {
      patch(item.id, { status: "error", error: "formats acceptés : JPEG, PNG ou WebP" });
      return;
    }
    if (file.size > PHOTO_MAX) {
      patch(item.id, { status: "error", error: "la photo dépasse 2 Mo" });
      return;
    }
    patch(item.id, { status: "uploading", progress: 60 });
    setBusy(true);
    try {
      setUser(await uploadMyPhoto(file));
      patch(item.id, { status: "success", progress: 100 });
    } catch (cause) {
      patch(item.id, { status: "error", error: toAppError(cause).message });
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    setBusy(true);
    setMsg(null);
    try {
      setUser(await removeMyPhoto());
      setItems([]);
      setMsg({ tone: "success", text: "Photo importée retirée." });
    } catch (cause) {
      setMsg({ tone: "danger", text: toAppError(cause).message });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="profil-photo" role="group" aria-labelledby="h-photo">
      <Avatar src={user?.photoUrl} name={name} className="profil-photo-avatar" />
      <div className="profil-photo-body">
        <div className="profil-photo-head">
          <span id="h-photo" className="label">
            Photo de profil
          </span>
          <span className="hint">{source ? SOURCE_LABEL[source] : "Aucune photo : vos initiales sont affichées."}</span>
          {source === "importee" ? (
            <Button variant="ghost" size="sm" disabled={busy} onClick={remove}>
              Retirer la photo importée
            </Button>
          ) : null}
        </div>
        <FileUpload
          value={items}
          onValueChange={(next) => setItems(next.slice(-1))}
          onFilesAdded={(added, files) => added.forEach((it, i) => upload(it, files[i]))}
          onRetry={(it) => upload(it, it.file)}
          accept={PHOTO_TYPES.join(",")}
          multiple={false}
          disabled={busy}
          title={source === "importee" ? "Changer la photo" : "Importer une photo"}
          description="JPEG, PNG ou WebP, 2 Mo au plus : elle sera recadrée en carré."
          className="profil-photo-upload"
        />
        <Msg msg={msg} />
      </div>
    </div>
  );
}

/** Champs d'identité, aux noms attendus par le serveur. */
interface IdentityForm {
  prenom: string;
  nom: string;
  titre: string;
  specialite: string;
  numero_ordre: string;
  telephone: string;
}

interface IdentityField {
  key: keyof IdentityForm;
  label: string;
  placeholder?: string;
  autoComplete?: string;
  type?: string;
  max: number;
}

const IDENTITY_FIELDS: readonly IdentityField[] = [
  { key: "prenom", label: "Prénom", autoComplete: "given-name", max: 120 },
  { key: "nom", label: "Nom", autoComplete: "family-name", max: 120 },
  { key: "titre", label: "Titre", placeholder: "Dr, Pr…", autoComplete: "honorific-prefix", max: 80 },
  { key: "specialite", label: "Spécialité", placeholder: "Orthodontie, omnipratique…", max: 120 },
  { key: "numero_ordre", label: "Numéro d’ordre", placeholder: "Inscription à l’Ordre", max: 60 },
  { key: "telephone", label: "Téléphone professionnel", autoComplete: "tel", type: "tel", max: 30 },
];

function fromUser(user: CurrentUser | null): IdentityForm {
  return {
    prenom: user?.prenom ?? "",
    nom: user?.nom ?? "",
    titre: user?.titre ?? "",
    specialite: user?.specialite ?? "",
    numero_ordre: user?.numeroOrdre ?? "",
    telephone: user?.telephone ?? "",
  };
}

/** Comment ces informations apparaîtront en signature du compte rendu. */
function SignaturePreview({ form, email }: { form: IdentityForm; email?: string }) {
  const name = [form.titre, form.prenom, form.nom].map((s) => s.trim()).filter(Boolean).join(" ") || email;
  const lines = [form.specialite, form.numero_ordre && `N° d’ordre ${form.numero_ordre}`, form.telephone].map((s) => (s || "").trim()).filter(Boolean);
  return (
    <div className="field">
      <span className="label">Aperçu de la signature du compte rendu</span>
      <div className="signature" aria-live="polite">
        <span className="nom">{name}</span>
        {lines.map((line) => (
          <span key={line} className="ligne">
            {line}
          </span>
        ))}
      </div>
    </div>
  );
}

function IdentityCard() {
  const { user, setUser } = useCurrentUser();
  const [form, setForm] = useState(() => fromUser(user));
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<Notice | null>(null);
  const set = (key: keyof IdentityForm) => (event: ChangeEvent<HTMLInputElement>) => setForm((f) => ({ ...f, [key]: event.target.value }));

  const save = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setBusy(true);
    setMsg(null);
    try {
      const updated = await updateMyProfile(Object.fromEntries(Object.entries(form).map(([k, v]) => [k, v.trim()])));
      setUser(updated);
      setForm(fromUser(updated));
      setMsg({ tone: "success", text: "Informations enregistrées." });
    } catch (cause) {
      setMsg({ tone: "danger", text: toAppError(cause).message });
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="card card-pad" aria-labelledby="h-info">
      <div className="card-head">
        <h3 id="h-info">Identité et coordonnées</h3>
      </div>
      <PhotoField />
      <form className="form" onSubmit={save}>
        <div className="grid-2">
          {IDENTITY_FIELDS.map((f) => (
            <Field key={f.key} label={f.label} htmlFor={`i-${f.key}`}>
              <Input id={`i-${f.key}`} type={f.type ?? "text"} autoComplete={f.autoComplete} placeholder={f.placeholder} maxLength={f.max} value={form[f.key]} onChange={set(f.key)} />
            </Field>
          ))}
        </div>
        <div className="grid-2">
          <Field label="Adresse e-mail" htmlFor="i-mail" hint="Identifiant de connexion : modifiable uniquement par l’administrateur.">
            <Input className="ro" id="i-mail" type="email" value={user?.email ?? ""} readOnly />
          </Field>
          <Field label="Rôle" htmlFor="i-role" hint="Modifiable uniquement par l’administrateur.">
            <Input className="ro" id="i-role" value={roleLabel(user?.role)} readOnly />
          </Field>
        </div>
        <SignaturePreview form={form} email={user?.email} />
        <Msg msg={msg} />
        <div>
          <Button type="submit" disabled={busy}>
            {busy ? "Enregistrement…" : "Enregistrer"}
          </Button>
        </div>
      </form>
    </section>
  );
}

// --- Préférences -------------------------------------------------------------------------------

function PreferencesCard() {
  const { user: sessionUser, setUser, can } = useCurrentUser();
  // Page protégée par AppShell : le compte est chargé.
  const user = sessionUser!;
  const gereLesComptes = can(Permission.USER_MANAGE);
  // Lecteur : il ne voit que les analyses qu'on lui confie, et en est prévenu.
  const recoitDesAnalyses = can(Permission.ANALYSIS_READ) && !can(Permission.ANALYSIS_READ_ALL);
  const [prefs, setPrefs] = useState<Partial<UserPreferences>>(() => ({ ...user.preferences }));
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<Notice | null>(null);
  const set = <K extends keyof UserPreferences>(key: K, value: UserPreferences[K]) => setPrefs((p) => ({ ...p, [key]: value }));

  const save = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setBusy(true);
    setMsg(null);
    try {
      const preferences = await updateMyPreferences({
        theme: prefs.theme,
        langue: prefs.langue,
        seuil_confiance_defaut: Number(prefs.seuil_confiance_defaut),
        courriel_analyse_echouee: Boolean(prefs.courriel_analyse_echouee),
        courriel_analyse_rouverte: Boolean(prefs.courriel_analyse_rouverte),
        ...(recoitDesAnalyses ? { courriel_analyse_confiee: Boolean(prefs.courriel_analyse_confiee) } : {}),
        ...(gereLesComptes ? { courriel_demande_acces: Boolean(prefs.courriel_demande_acces) } : {}),
      });
      setUser({ ...user, preferences });
      setMsg({ tone: "success", text: "Préférences enregistrées. Elles s’appliquent sur tous vos postes." });
    } catch (cause) {
      setMsg({ tone: "danger", text: toAppError(cause).message });
    } finally {
      setBusy(false);
    }
  };

  const seuil = Math.round(Number(prefs.seuil_confiance_defaut ?? 0.5) * 100);
  return (
    <section className="card card-pad" aria-labelledby="h-prefs">
      <div className="card-head">
        <h3 id="h-prefs">Préférences</h3>
      </div>
      <form className="form" onSubmit={save}>
        <fieldset className="choices">
          <legend>Thème</legend>
          {([
            ["clair", "Clair"],
            ["sombre", "Sombre"],
            ["systeme", "Comme l’appareil"],
          ] as const).map(([value, label]) => (
            <label key={value} className="choice">
              <input type="radio" name="theme" value={value} checked={prefs.theme === value} onChange={() => set("theme", value)} />
              {label}
            </label>
          ))}
        </fieldset>
        <Field label="Langue" htmlFor="p-langue" hint="L’interface est en français ; l’anglais viendra plus tard.">
          <Select id="p-langue" value={prefs.langue} onChange={(e) => set("langue", e.target.value as UserPreferences["langue"])}>
            <option value="fr">Français</option>
            <option value="en">English</option>
          </Select>
        </Field>
        <Field label="Seuil de confiance par défaut" htmlFor="p-seuil" hint="Détections affichées à l’ouverture d’une analyse ; vous pourrez toujours le déplacer.">
          <div className="range-row">
            <input
              id="p-seuil"
              type="range"
              min="5"
              max="95"
              step="5"
              value={seuil}
              onChange={(e) => set("seuil_confiance_defaut", Number(e.target.value) / 100)}
              aria-valuetext={`${seuil} %`}
            />
            <output htmlFor="p-seuil">{seuil}&nbsp;%</output>
          </div>
        </Field>
        <fieldset className="choices">
          <legend>Recevoir par e-mail</legend>
          <label className="check">
            <input type="checkbox" checked={Boolean(prefs.courriel_analyse_echouee)} onChange={(e) => set("courriel_analyse_echouee", e.target.checked)} />
            Une de mes analyses a échoué
          </label>
          <label className="check">
            <input type="checkbox" checked={Boolean(prefs.courriel_analyse_rouverte)} onChange={(e) => set("courriel_analyse_rouverte", e.target.checked)} />
            Une analyse que j’avais clôturée a été rouverte
          </label>
          {recoitDesAnalyses ? (
            <label className="check">
              <input type="checkbox" checked={Boolean(prefs.courriel_analyse_confiee)} onChange={(e) => set("courriel_analyse_confiee", e.target.checked)} />
              Une analyse m’a été confiée
            </label>
          ) : null}
          {gereLesComptes ? (
            <label className="check">
              <input type="checkbox" checked={Boolean(prefs.courriel_demande_acces)} onChange={(e) => set("courriel_demande_acces", e.target.checked)} />
              Une demande d’accès attend une décision
            </label>
          ) : null}
          <p className="hint">
            Toutes les notifications arrivent aussi dans l’application (cloche). L’e-mail ne part que si vous ne les avez pas lues dans les 2 minutes, au plus un toutes les 5 minutes,
            avec la seule référence anonyme de l’analyse.
          </p>
        </fieldset>
        <Msg msg={msg} />
        <div>
          <Button type="submit" disabled={busy}>
            {busy ? "Enregistrement…" : "Enregistrer mes préférences"}
          </Button>
        </div>
      </form>
    </section>
  );
}

// --- Sécurité ----------------------------------------------------------------------------------

function LoginModesCard() {
  const { user: sessionUser } = useCurrentUser();
  // Page protégée par AppShell : le compte est chargé.
  const user = sessionUser!;
  const passwordAllowed = user.loginModes.includes("mot_de_passe");
  const googleAllowed = user.loginModes.includes("google");
  return (
    <section className="card card-pad" aria-labelledby="h-modes">
      <div className="card-head">
        <h3 id="h-modes">Modes de connexion</h3>
        <p className="hint" style={{ margin: 0 }}>
          Choisis par l’administrateur de votre cabinet.
        </p>
      </div>
      <ul className="rows">
        <li>
          <span className="ico" aria-hidden="true">
            <Icon name="key" />
          </span>
          <span className="txt">
            <strong>Adresse e-mail et mot de passe</strong>
            <span className="muted">{!passwordAllowed ? "Non autorisé pour ce compte." : user.hasPassword ? "Mot de passe défini." : "Aucun mot de passe : définissez-en un ci-dessous."}</span>
          </span>
          {passwordAllowed ? (
            <Badge tone={user.hasPassword ? "success" : "warning"} dot>
              {user.hasPassword ? "Actif" : "À définir"}
            </Badge>
          ) : (
            <Badge>Non autorisé</Badge>
          )}
        </li>
        <li>
          <span className="ico" aria-hidden="true">
            <GoogleMark />
          </span>
          <span className="txt">
            <strong>Compte Google</strong>
            <span className="muted">
              {!googleAllowed ? "Non autorisé pour ce compte." : user.googleLinked ? `Rattaché (${user.email}).` : `Pas encore rattaché. Utilisez le compte Google de l’adresse ${user.email}.`}
            </span>
          </span>
          {googleAllowed && !user.googleLinked ? (
            <a className="btn btn-secondary btn-sm" href={GOOGLE_LINK_URL}>
              Rattacher mon compte Google
            </a>
          ) : (
            <Badge tone={googleAllowed ? "success" : undefined} dot={googleAllowed}>
              {googleAllowed ? "Rattaché" : "Non autorisé"}
            </Badge>
          )}
        </li>
      </ul>
    </section>
  );
}

function PasswordCard({ onChanged }: { onChanged: () => void }) {
  const { user: sessionUser, reload } = useCurrentUser();
  // Page protégée par AppShell : le compte est chargé.
  const user = sessionUser!;
  const [current, setCurrent] = useState("");
  const [value, setValue] = useState({ password: "", confirm: "" });
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<Notice | null>(null);

  if (!user.loginModes.includes("mot_de_passe")) return null;

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const problem = checkNewPassword(value, user.email);
    if (problem) {
      setMsg({ tone: "danger", text: problem });
      return;
    }
    setBusy(true);
    setMsg(null);
    try {
      await changeMyPassword(user.hasPassword ? current : null, value.password);
      setCurrent("");
      setValue({ password: "", confirm: "" });
      await reload();
      onChanged();
      setMsg({ tone: "success", text: "Mot de passe enregistré. Vos autres sessions ont été fermées ; celle-ci reste ouverte." });
    } catch (cause) {
      setMsg({ tone: "danger", text: toAppError(cause).message });
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="card card-pad" aria-labelledby="h-mdp">
      <div className="card-head">
        <h3 id="h-mdp">{user.hasPassword ? "Changer de mot de passe" : "Définir un mot de passe"}</h3>
        {!user.hasPassword ? (
          <p className="hint" style={{ margin: 0 }}>
            Utile si la connexion à Google est indisponible au cabinet.
          </p>
        ) : null}
      </div>
      <form className="form" onSubmit={submit}>
        <fieldset disabled={busy} className="form" style={{ border: 0, padding: 0, margin: 0 }}>
          {user.hasPassword ? (
            <Field label="Mot de passe actuel" htmlFor="s-actuel">
              <PasswordInput id="s-actuel" autoComplete="current-password" value={current} onChange={(e) => setCurrent(e.target.value)} required />
            </Field>
          ) : null}
          <NewPasswordFields value={value} onChange={setValue} email={user.email} idPrefix="s" disabled={busy} />
          <Msg msg={msg} />
          <div>
            <Button type="submit" disabled={busy}>
              {busy ? "Enregistrement…" : "Enregistrer le mot de passe"}
            </Button>
          </div>
        </fieldset>
      </form>
    </section>
  );
}

function SessionsCard({ version }: { version: number }) {
  const router = useRouter();
  const { logout } = useCurrentUser();
  const [sessions, setSessions] = useState<AccountSession[] | null>(null);
  const [msg, setMsg] = useState<Notice | null>(null);

  const load = useCallback(async () => {
    try {
      setSessions(await fetchMySessions());
    } catch (cause) {
      setMsg({ tone: "danger", text: toAppError(cause).message });
    }
  }, []);

  useEffect(() => {
    load();
  }, [load, version]);

  const signOut = async () => {
    await logout();
    router.replace({ pathname: "/connexion", query: { etat: "deconnecte" } });
  };

  const revoke = async (session: AccountSession) => {
    if (session.current) return signOut();
    try {
      await revokeMySession(session.id);
      setMsg({ tone: "success", text: `Session fermée : ${describeAgent(session.agent)}.` });
      load();
    } catch (cause) {
      setMsg({ tone: "danger", text: toAppError(cause).message });
    }
    return undefined;
  };

  return (
    <section className="card card-pad" aria-labelledby="h-sess">
      <div className="card-head">
        <h3 id="h-sess">Sessions ouvertes</h3>
        <p className="hint" style={{ margin: 0 }}>
          Une session inconnue ? Fermez-la, puis changez votre mot de passe.
        </p>
      </div>
      {sessions === null ? (
        <p className="muted">Chargement…</p>
      ) : (
        <ul className="rows" aria-label="Sessions ouvertes">
          {sessions.map((s) => (
            <li key={s.id}>
              <span className="ico" aria-hidden="true">
                <Icon name="monitor" />
              </span>
              <span className="txt">
                <strong>
                  {describeAgent(s.agent)} {s.current ? <Badge tone="primary">Cette session</Badge> : null}
                </strong>
                <span className="muted">
                  {s.ip || "Adresse inconnue"} · ouverte le {formatDateTime(s.createdAt)}
                </span>
              </span>
              <Button variant={s.current ? "secondary" : "ghost"} size="sm" onClick={() => revoke(s)}>
                {s.current ? (
                  <>
                    <Icon name="logout" /> Se déconnecter
                  </>
                ) : (
                  "Fermer cette session"
                )}
              </Button>
            </li>
          ))}
        </ul>
      )}
      <Msg msg={msg} />
    </section>
  );
}

function SecurityTab() {
  const router = useRouter();
  const [version, setVersion] = useState(0);
  const code = q(router.query.google) || q(router.query.erreur);
  const result = LINK_RESULTS[code];
  return (
    <>
      {result ? (
        <Alert tone={result.tone} role={result.tone === "danger" ? "alert" : "status"} data-erreur={code}>
          {result.text}
        </Alert>
      ) : null}
      <LoginModesCard />
      <PasswordCard onChanged={() => setVersion((v) => v + 1)} />
      <SessionsCard version={version} />
    </>
  );
}

// --- Page -----------------------------------------------------------------------------------------

/** En-tête du profil : photo, nom, adresse et rôle du compte. */
function ProfileHero() {
  const { user } = useCurrentUser();
  const name = displayName(user);
  return (
    <header className="profil-hero">
      <Avatar src={user?.photoUrl} name={name} className="profil-hero-photo" />
      <div className="profil-hero-text">
        <h2>{name}</h2>
        {user?.email && user.email !== name ? <p className="muted">{user.email}</p> : null}
      </div>
      <Badge tone="primary" className="profil-hero-role">
        {roleLabel(user?.role)}
      </Badge>
    </header>
  );
}

/**
 * Profil en trois onglets (beUI Tabs) : Informations (photo, identité, signature),
 * Préférences (thème, langue, seuil, e-mails de notification) et Sécurité (modes de
 * connexion, mot de passe, sessions ouvertes). L'onglet est dans l'URL
 * (`?onglet=`) : le retour du rattachement Google ouvre « Sécurité ». Seul
 * l'onglet affiché est rendu : les autres ne chargent rien.
 */
export function ProfilPage() {
  const router = useRouter();
  const asked = q(router.query.onglet);
  const tab: TabId = TABS.find((t) => t.id === asked)?.id ?? "informations";

  const select = (id: TabId) => {
    router.replace({ pathname: "/profil", query: id === "informations" ? {} : { onglet: id } }, undefined, { shallow: true });
  };

  return (
    <AppShell page="profil" title="Profil" crumbs="Compte" className="v-profil">
      <ProfileHero />
      <Tabs<TabId> value={tab} onValueChange={select} variant="pill" className="profil-tabs">
        <TabsList aria-label="Sections du profil">
          {TABS.map((t) => (
            <TabsTrigger key={t.id} value={t.id} icon={t.icon}>
              {t.label}
            </TabsTrigger>
          ))}
        </TabsList>
        <TabsContent value="informations" className="profil-panel profil-panel-informations">
          {tab === "informations" ? (
            <IdentityCard />
          ) : null}
        </TabsContent>
        <TabsContent value="preferences" className="profil-panel profil-panel-preferences">
          {tab === "preferences" ? <PreferencesCard /> : null}
        </TabsContent>
        <TabsContent value="securite" className="profil-panel profil-panel-securite">
          {tab === "securite" ? <SecurityTab /> : null}
        </TabsContent>
      </Tabs>
    </AppShell>
  );
}
