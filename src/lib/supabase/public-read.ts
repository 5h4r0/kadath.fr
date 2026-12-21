/**
 * Délai maximal d'une lecture de page publique, en millisecondes.
 *
 * À utiliser avec `.retry(false)` : par défaut, le client Supabase réessaie
 * après 1, 2 puis 4 secondes. Base injoignable, chaque visite attendait donc
 * 7 secondes avant d'afficher le contenu de secours.
 */
const PUBLIC_READ_TIMEOUT_MS = 3000

export const publicReadSignal = () => AbortSignal.timeout(PUBLIC_READ_TIMEOUT_MS)
