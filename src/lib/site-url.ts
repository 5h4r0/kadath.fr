/** Adresse publique du site, sans barre finale. Fixée à la construction. */
export const SITE_URL = (process.env.NEXT_PUBLIC_APP_URL ?? 'https://kadath.fr').replace(/\/+$/, '')
