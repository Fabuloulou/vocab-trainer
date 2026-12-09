import { useEffect } from 'react'
import { useLocation } from 'react-router-dom'
import { useRegisterSW } from 'virtual:pwa-register/react'

// Flag posé avant le rechargement : garantit qu'on ne recharge qu'une seule
// fois par onglet, même si needRefresh reste vrai après le reload (sinon le
// badge resterait affiché en permanence avec un rechargement toutes les 2 s).
const RELOAD_FLAG = 'vocab-trainer:pwa-reloaded'

/**
 * Détecte une nouvelle version de l'app (service worker fraîchement téléchargé)
 * et recharge la page dès qu'elle prend le contrôle, pour que l'utilisateur soit
 * toujours sur la dernière version sans action manuelle.
 *
 * - Le rechargement est différé pendant une session (`/session`) : recharger à
 *   ce moment détruirait le runner en mémoire et ferait perdre la session.
 * - Un seul rechargement automatique par onglet (flag sessionStorage) ; si la
 *   mise à jour n'est toujours pas appliquée après ce rechargement, un toast
 *   non bloquant invite à recharger manuellement.
 */
export default function PwaUpdater() {
  const { needRefresh, updateServiceWorker } = useRegisterSW()
  const { pathname } = useLocation()
  const inSession = pathname === '/session'
  const alreadyReloaded =
    typeof sessionStorage !== 'undefined' && sessionStorage.getItem(RELOAD_FLAG) === '1'

  useEffect(() => {
    // En contexte non sécurisé (ex. HTTP sur IP LAN), navigator.serviceWorker
    // est undefined : ne jamais y accéder sans guard pour éviter un crash React.
    if (!needRefresh || inSession || alreadyReloaded || !('serviceWorker' in navigator)) return
    sessionStorage.setItem(RELOAD_FLAG, '1')
    let cancelled = false
    const onControllerChange = () => {
      if (!cancelled) window.location.reload()
    }
    navigator.serviceWorker.addEventListener('controllerchange', onControllerChange)
    // updateServiceWorker(true) : skipWaiting + rechargement au controllerchange.
    void updateServiceWorker(true)
    // Fallback si le rechargement interne ne se déclenche pas.
    const fallback = setTimeout(() => {
      if (!cancelled) window.location.reload()
    }, 2000)
    return () => {
      cancelled = true
      clearTimeout(fallback)
      navigator.serviceWorker.removeEventListener('controllerchange', onControllerChange)
    }
  }, [needRefresh, inSession, alreadyReloaded, updateServiceWorker])

  // Après le rechargement auto, ne plus rien afficher : needRefresh peut rester
  // figé à true dans la page rechargée, le badge ne doit jamais persister.
  if (!needRefresh || alreadyReloaded) return null
  return (
    <div className="pwa-toast" role="status">
      {inSession
        ? 'Nouvelle version disponible — appliquée à la fin de la session'
        : 'Nouvelle version disponible — rechargement…'}
    </div>
  )
}
