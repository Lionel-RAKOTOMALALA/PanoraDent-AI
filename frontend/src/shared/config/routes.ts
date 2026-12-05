/**
 * Adresses des écrans d'une analyse. L'identifiant est dans le chemin
 * (`/analyses/<id>`) ; les anciennes adresses `/analyse?id=` et
 * `/compte-rendu?id=` (liens des e-mails déjà envoyés) y redirigent.
 */
export const analysisPath = (id: string): string => `/analyses/${encodeURIComponent(id)}`;
export const reportPath = (id: string): string => `${analysisPath(id)}/compte-rendu`;
