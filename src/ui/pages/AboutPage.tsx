import { useState } from 'react'
import { APP_VERSION, BUILD_DATE_ISO, GIT_COMMIT, formatBuildDate } from '../buildInfo'

/**
 * Onglet « À propos » : version, commit et date de build de l'app servie,
 * état du service worker (hors ligne), et bouton pour recharger la
 * dernière version depuis le serveur (utile si le navigateur a servi
 * une ancienne version en cache malgré le service worker).
 */
export default function AboutPage() {
  const [checking, setChecking] = useState(false)
  const swSupported = typeof navigator !== 'undefined' && 'serviceWorker' in navigator
  const secure = typeof window !== 'undefined' && window.isSecureContext
  const offlineReady = secure && swSupported

  const reloadLatest = async () => {
    setChecking(true)
    try {
      // Demande au service worker de chercher une version plus récente.
      if (swSupported) {
        const reg = await navigator.serviceWorker.getRegistration()
        await reg?.update()
      }
      // Purge les caches du service worker pour forcer le re-téléchargement
      // complet depuis le serveur au prochain chargement.
      if (typeof caches !== 'undefined') {
        const keys = await caches.keys()
        await Promise.all(keys.map((k) => caches.delete(k)))
      }
    } catch {
      // On recharge quand même : le pire cas est de recharger la version en cache.
    }
    window.location.reload()
  }

  const rows: [string, string][] = [
    ['Version', `v${APP_VERSION}`],
    ['Commit', GIT_COMMIT],
    ['Build du', formatBuildDate(BUILD_DATE_ISO)],
    ['Adresse', window.location.origin],
    ['Protocole', secure ? 'HTTPS (sécurisé)' : 'HTTP (non sécurisé)'],
    ['Hors ligne', offlineReady ? '✅ actif (service worker)' : '❌ inactif — nécessite HTTPS'],
  ]

  return (
    <section className="card" data-testid="about-page">
      <div className="section-head">
        <h2>ℹ️ À propos</h2>
        <span className="type-badge">v{APP_VERSION}</span>
      </div>
      <p className="muted">
        Ces informations correspondent à la version actuellement chargée dans ce navigateur.
        Compare-les avec la dernière version déployée pour savoir si une mise à jour est en attente.
      </p>

      <div style={{ marginBottom: 'var(--sp-4)' }}>
        {rows.map(([label, value]) => (
          <div
            key={label}
            className="btn-row"
            style={{ justifyContent: 'space-between', padding: 'var(--sp-2) 0', borderBottom: '1px solid var(--border)' }}
          >
            <span className="muted">{label}</span>
            <strong data-testid={`about-${label.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z]+/g, '-')}`}>{value}</strong>
          </div>
        ))}
      </div>

      <div className="btn-row">
        <button
          className="btn"
          data-testid="reload-latest"
          onClick={reloadLatest}
          disabled={checking}
        >
          {checking ? '⏳ Recherche de la dernière version…' : '🔄 Recharger la dernière version depuis le serveur'}
        </button>
      </div>
      <p className="muted" style={{ fontSize: 'var(--fs-sm)', marginTop: 'var(--sp-3)' }}>
        {checking
          ? 'Vérification d’une version plus récente auprès du serveur, purge des caches, puis rechargement…'
          : 'Ce bouton vérifie auprès du serveur s’une version plus récente existe, purge les caches du navigateur, puis recharge l’app. Les données (listes, progression) sont conservées.'}
      </p>
    </section>
  )
}
