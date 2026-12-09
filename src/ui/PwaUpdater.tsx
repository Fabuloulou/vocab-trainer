import { useEffect } from 'react'
import { useLocation } from 'react-router-dom'
import { useRegisterSW } from 'virtual:pwa-register/react'

/**
 * Détecte une nouvelle version de l'app (service worker fraîchement téléchargé)
 * et recharge la page dès qu'elle prend le contrôle, pour que l'utilisateur soit
 * toujours sur la dernière version sans action manuelle.
 *
 * Le rechargement est différé pendant une session d'entraînement (`/session`) :
 * recharger à ce moment détruirait le runner en mémoire et ferait perdre la
 * session en cours. La mise à jour est appliquée dès la sortie de la session.
 */
export default function PwaUpdater() {
  const { needRefresh, updateServiceWorker } = useRegisterSW()
  const { pathname } = useLocation()
  const inSession = pathname === '/session'

  useEffect(() => {
    // En contexte non sécurisé (ex. HTTP sur IP LAN), navigator.serviceWorker
    // est undefined : ne jamais y accéder sans guard pour éviter un crash React.
    if (!needRefresh || inSession || !('serviceWorker' in navigator)) return
    // updateServiceWorker(true) : skipWaiting + rechargement au controllerchange.
    // Fallback : si le rechargement interne ne se déclenche pas (le nouveau SW
    // peut déjà contrôler la page avant l'écoute de controllerchange), on
    // recharge nous-mêmes après un court délai pour ne jamais rester bloqué.
    let cancelled = false
    const onControllerChange = () => {
      if (!cancelled) window.location.reload()
    }
    navigator.serviceWorker.addEventListener('controllerchange', onControllerChange)
    void updateServiceWorker(true)
    const fallback = setTimeout(() => {
      if (!cancelled) window.location.reload()
    }, 2000)
    return () => {
      cancelled = true
      clearTimeout(fallback)
      navigator.serviceWorker.removeEventListener('controllerchange', onControllerChange)
    }
  }, [needRefresh, inSession, updateServiceWorker])

  if (!needRefresh) return null
  return (
    <div className="pwa-toast" role="status">
      {inSession
        ? 'Nouvelle version disponible — appliquée à la fin de la session'
        : 'Nouvelle version disponible — rechargement…'}
    </div>
  )
}
