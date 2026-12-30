import { useEffect, useState } from 'react'
import { APP_VERSION, BUILD_DATE_ISO, GIT_COMMIT, formatBuildDate } from '../buildInfo'

type SwState = 'unknown' | 'unsupported' | 'installing' | 'active' | 'inactive'

/**
 * Onglet « À propos » : version, commit et date de build de l'app servie,
 * état réel du service worker (hors ligne), et bouton pour recharger la
 * dernière version depuis le serveur.
 */
export default function AboutPage() {
  const [checking, setChecking] = useState(false)
  const [swState, setSwState] = useState<SwState>('unknown')

  // État réel du service worker : enregistré ET actif (pas seulement l'API disponible).
  useEffect(() => {
    if (!('serviceWorker' in navigator) || !window.isSecureContext) {
      setSwState('unsupported')
      return
    }
    let cancelled = false
    const check = async () => {
      try {
        const reg = await navigator.serviceWorker.getRegistration()
        if (cancelled) return
        if (reg?.active) setSwState('active')
        else if (reg?.installing || reg?.waiting) setSwState('installing')
        else setSwState('inactive')
      } catch {
        if (!cancelled) setSwState('inactive')
      }
    }
    void check()
    navigator.serviceWorker.addEventListener('controllerchange', check)
    return () => {
      cancelled = true
      navigator.serviceWorker.removeEventListener('controllerchange', check)
    }
  }, [])

  const secure = typeof window !== 'undefined' && window.isSecureContext

  const offlineLabel =
    swState === 'active' ? '✅ actif (service worker enregistré et actif)' :
    swState === 'installing' ? '⏳ installation en cours…' :
    swState === 'unsupported' ? '❌ indisponible — nécessite HTTPS (contexte sécurisé)' :
    swState === 'inactive' ? '❌ inactif — recharge la page ou visite https://…:8443' :
    '…'

  const reloadLatest = async () => {
    setChecking(true)
    try {
      if ('serviceWorker' in navigator) {
        const reg = await navigator.serviceWorker.getRegistration()
        if (reg) {
          // Attendre l'activation effective d'un nouveau worker (skipWaiting est
          // configuré côté workbox), avec garde-fou temporel.
          const activated = new Promise<void>((resolve) => {
            const w = reg.installing ?? reg.waiting
            if (!w || w.state === 'activated' || w.state === 'redundant') return resolve()
            w.addEventListener('statechange', () => {
              if (w.state === 'activated' || w.state === 'redundant') resolve()
            })
          })
          await reg.update()
          await Promise.race([activated, new Promise((r) => setTimeout(r, 5000))])
        }
      }
      // Purge UNIQUEMENT les caches de l'application (préfixe workbox),
      // jamais les autres caches de l'origine. cleanupOutdatedCaches nettoie
      // de toute façon les anciens caches à l'activation du nouveau worker.
      if (typeof caches !== 'undefined') {
        const keys = await caches.keys()
        await Promise.all(keys.filter((k) => k.includes('workbox')).map((k) => caches.delete(k)))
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
    ['Hors ligne', offlineLabel],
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
          ? 'Vérification d’une version plus récente auprès du serveur, purge des caches de l’app, puis rechargement…'
          : 'Ce bouton attend l’activation du service worker à jour, purge uniquement les caches de l’app, puis recharge depuis le serveur. Les données (listes, progression) sont conservées.'}
      </p>
    </section>
  )
}
