/**
 * Types de l'état des services : page de santé publique (`GET /health`),
 * supervision détaillée (`GET /supervision`) et volume du stockage objet
 * (`GET /stockage`, `StockageOut`) — `backend/app/routers/health.py`,
 * `backend/app/services/supervision.py`.
 */

/** Service sondé. */
export type ServiceKey = "base" | "stockage" | "file" | "inference";

/** État d'un service. */
export type ServiceStateName = "ok" | "degrade" | "panne";

/** État global : `ok` si tout va bien, `degrade` sinon. */
export type GlobalStateName = "ok" | "degrade";

/** `GET /health` : un état par service, rien d'autre. */
export interface HealthDto {
  statut: GlobalStateName;
  services?: Partial<Record<ServiceKey, ServiceStateName>>;
}

/** État des services tel qu'affiché par le bandeau de l'application. */
export interface SystemStatus {
  isOnline: boolean;
  /** État global du serveur, ou « backend indisponible ». */
  backendStatus: string;
  inferenceReachable: boolean;
  /** Plus publié par la page de santé depuis le sprint 11. */
  inferenceMode: null;
  services: Partial<Record<ServiceKey, ServiceStateName>>;
}

/** Service sondé, dans l'ordre d'affichage. */
export interface ServiceDescriptor {
  key: ServiceKey;
  name: string;
  /** Nom d'icône de `shared/ui`. */
  icon: string;
}

/** Présentation d'un état de service. */
export interface ServiceStateInfo {
  label: string;
  tone: "success" | "warning" | "danger";
  icon: string;
}

/** Alerte du bandeau : une par service touché, ou une si le serveur ne répond pas. */
export interface ServiceAlert {
  key: ServiceKey | "serveur";
  tone: "danger" | "warning";
  text: string;
}

/** Résultat d'une sonde (`_resultat`). */
export interface ProbeDto {
  /** Un `ServiceStateName` ; tout autre état est lu « en panne ». */
  etat: string;
  detail?: string;
  latence_ms?: number | null;
}

/** Indicateurs d'exploitation des derniers jours (`supervision.indicateurs`). */
export interface OperatingIndicatorsDto {
  jours: number;
  analyses_par_jour?: { jour: string; analyses: number }[];
  duree_moyenne_ms?: number | null;
  taux_echec?: number | null;
  traitees?: number;
  echouees?: number;
}

/** `GET /supervision` (`user:manage`). */
export interface SupervisionDto {
  statut: GlobalStateName;
  services?: Partial<Record<ServiceKey, ProbeDto>>;
  /** null si la base n'a pas répondu à temps. */
  indicateurs: OperatingIndicatorsDto | null;
}

export interface SupervisedService extends ServiceDescriptor {
  state: ServiceStateName;
  detail: string;
  latencyMs: number | null;
}

export interface OperatingIndicators {
  days: { day: string; count: number }[];
  averageMs: number | null;
  failureRate: number | null;
  processed: number;
  failed: number;
}

/** Supervision normalisée (administration). */
export interface Supervision {
  status: GlobalStateName;
  services: SupervisedService[];
  indicators: OperatingIndicators | null;
}

/** `StockageOut`. */
export interface StorageDto {
  objets: number;
  octets: number;
  seuil_octets: number;
  alerte: boolean;
}

/** Volume occupé dans le stockage objet et seuil d'alerte. */
export interface StorageUsage {
  objects: number;
  bytes: number;
  thresholdBytes: number;
  alert: boolean;
}
