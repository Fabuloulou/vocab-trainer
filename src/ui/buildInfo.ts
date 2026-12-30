// Informations de build injectées par Vite (voir vite.config.ts → define).
// Servent à l'onglet « À propos » pour vérifier que la dernière version est chargée.
export const APP_VERSION: string = __APP_VERSION__
export const BUILD_DATE_ISO: string = __BUILD_DATE__
export const GIT_COMMIT: string = __GIT_COMMIT__

export function formatBuildDate(iso: string): string {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return iso
  return d.toLocaleString('fr-FR', { dateStyle: 'full', timeStyle: 'short' })
}
