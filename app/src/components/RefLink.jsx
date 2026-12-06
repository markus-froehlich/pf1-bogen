import { useSyncExternalStore } from 'react'

const LS_KEY = 'pf1_links_external'
const listeners = new Set()

/** 'app' | 'browser' | 'safari' (gespeichert als '0' | '1' | 'safari' – alte Werte bleiben gültig) */
export function getExternalLinksPref() {
  const v = localStorage.getItem(LS_KEY)
  return v === 'safari' ? 'safari' : v === '1' ? 'browser' : 'app'
}
export function setExternalLinksPref(mode) {
  localStorage.setItem(LS_KEY, mode === 'safari' ? 'safari' : mode === 'browser' ? '1' : '0')
  listeners.forEach(l => l())
}
function subscribe(cb) { listeners.add(cb); return () => listeners.delete(cb) }
export function useExternalLinksPref() {
  return useSyncExternalStore(subscribe, getExternalLinksPref)
}

/** Reference link to an external site (prd.5footstep.de, GitHub Gist, …).
 * Behavior depends on the global "Links extern öffnen" setting:
 *  - off (default): target="_blank" — on an installed iOS home-screen app this
 *    opens a single in-app overlay (closes before the next one can be opened).
 *  - on: no target — a normal top-level navigation, which on an installed iOS
 *    app hands off fully to Safari, letting the user open several links as
 *    real, independently-switchable Safari tabs.
 *  - safari: inoffizielles Schema x-safari-https:// – soll die Safari-App öffnen (laut Berichten iOS 15/17/18,
 *    nicht iOS 16; aus der Homescreen-App heraus nicht dokumentiert, Nutzer testet). */
export function RefLink({ href, className, title, children, onClick }) {
  const mode = useExternalLinksPref()
  const url = mode === 'safari' && /^https?:\/\//.test(href ?? '') ? 'x-safari-' + href : href
  return (
    <a
      className={className}
      href={url}
      title={title}
      onClick={e => { e.stopPropagation(); onClick?.(e) }}
      {...(mode === 'app' ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
    >
      {children}
    </a>
  )
}
