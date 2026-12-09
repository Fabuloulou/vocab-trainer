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
    if (needRefresh && !inSession) {
      // updateServiceWorker(true) : skipWaiting + rechargement automatique
      // de la page une fois le nouveau service worker actif.
      void updateServiceWorker(true)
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
