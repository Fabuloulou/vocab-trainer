import { useEffect } from 'react'
import { useRegisterSW } from 'virtual:pwa-register/react'

/**
 * Détecte une nouvelle version de l'app (service worker fraîchement téléchargé)
 * et recharge la page dès qu'elle prend le contrôle, pour que l'utilisateur soit
 * toujours sur la dernière version sans action manuelle.
 */
export default function PwaUpdater() {
  const { needRefresh, updateServiceWorker } = useRegisterSW()

  useEffect(() => {
    if (needRefresh) {
      // updateServiceWorker(true) : skipWaiting + rechargement automatique
      // de la page une fois le nouveau service worker actif.
      void updateServiceWorker(true)
    }
  }, [needRefresh, updateServiceWorker])

  if (!needRefresh) return null
  return (
    <div className="pwa-toast" role="status">
      Nouvelle version disponible — rechargement…
    </div>
  )
}
