import "axios";

/**
 * Options propres au client de `shared/api`, portées par la config axios
 * de chaque requête (voir `client.ts`).
 */
declare module "axios" {
  interface AxiosRequestConfig {
    /** Sur 401, ne tente aucun rafraîchissement de session. */
    skipRefresh?: boolean;
    /** Posé par l'intercepteur : la requête a déjà été rejouée une fois. */
    _retried?: boolean;
  }
}
