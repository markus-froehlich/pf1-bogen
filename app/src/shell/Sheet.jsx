import { useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'

/**
 * Sheet: Handy = von unten (Griff, Backdrop 62 %), Touch-Tablet = Seitenpanel rechts (400px),
 * Desktop und alles mit Maus = zentriertes Fenster (Backdrop 38 %). Esc schließt (README „App-Shell" / „Responsive").
 * Wischen schließt wie in nativen Apps: Handy nach unten, Seitenpanel auf Touch-Geräten nach rechts.
 * Handy: ist der Inhalt gescrollt, scrollt er erst zurück und ab oben übernimmt in derselben Geste
 * das Fenster; auf Griff/Kopfzeile (obere 3,5rem) wird immer das Fenster gezogen; Ziehen geht
 * auch vom abgedunkelten Hintergrund aus (ein Tap dort schließt sofort).
 */
export function Sheet({ open, onClose, layout, children, label }) {
  const sheetRef = useRef(null)
  const backRef = useRef(null)
  const closeRef = useRef(onClose)
  const backDragRef = useRef(false)   // Hintergrund wurde gezogen → folgenden Klick ignorieren
  useEffect(() => { closeRef.current = onClose }, [onClose])

  useEffect(() => {
    if (!open) return
    const onKey = e => { if (e.key === 'Escape') onClose?.() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])

  const phone = layout === 'phone'
  // Zentriert am Desktop und überall mit Maus (auch Tablet-Layout am Mac); Seitenpanel nur auf Touch-Tablets
  const finePointer = typeof window !== 'undefined' && window.matchMedia?.('(hover: hover) and (pointer: fine)').matches
  const center = layout === 'desktop' || (layout === 'tablet' && finePointer)
  useEffect(() => {
    const el = sheetRef.current
    const back = backRef.current
    if (!open || !el || center) return   // zentriert: kein Wischen (Maus)
    const axisY = phone
    let g = null   // { x0, y0, t0, can, active, d, head, back, st0 }
    const setOffset = d => {
      el.style.transform = d ? (axisY ? `translateY(${d}px)` : `translateX(${d}px)`) : ''
      const size = axisY ? el.offsetHeight : el.offsetWidth
      if (back) back.style.opacity = d ? String(Math.max(0.15, 1 - d / size)) : ''
    }
    const begin = (e, fromBack) => {
      if (e.touches.length !== 1) { g = null; return }
      const t = e.touches[0]
      // nicht in eigenen Scrollbereichen/Textfeldern beginnen
      const inner = !fromBack && e.target.closest?.('textarea, input[type="range"], .nc-no-swipe')
      // Griff oder Kopfbereich (obere 3,5rem ab Fensteroberkante): immer das Fenster ziehen
      const rem = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16
      const head = !fromBack && !inner && axisY &&
        (!!e.target.closest?.('.nc-sheet-grab') || t.clientY - el.getBoundingClientRect().top < 3.5 * rem)
      g = { x0: t.clientX, y0: t.clientY, t0: Date.now(), can: !inner, active: false, d: 0, head, back: fromBack, st0: el.scrollTop }
    }
    const start = e => begin(e, false)
    const startBack = e => begin(e, true)
    const move = e => {
      if (!g || !g.can) return
      const t = e.touches[0]
      const free = axisY && !g.head && !g.back   // Start im Inhalt: Übergabe Scrollen → Ziehen
      // Inhalt noch nicht oben: nativ scrollen lassen und Startpunkt mitführen (Übergabe ohne Sprung)
      if (free && !g.active && el.scrollTop > 0) {
        g.x0 = t.clientX; g.y0 = t.clientY; g.t0 = Date.now()
        return
      }
      const dx = t.clientX - g.x0
      const dy = t.clientY - g.y0
      const d = axisY ? dy : dx
      const cross = axisY ? dx : dy
      if (!g.active) {
        if (Math.abs(d) < 8 && Math.abs(cross) < 8) return
        // quer zur Wischachse → normales Scrollen, kein Ziehen
        if (Math.abs(cross) > Math.abs(d)) { g.can = false; return }
        if (d <= 0) {
          // nach oben: im Inhalt weiter beobachten (kommt evtl. zurück), sonst aufgeben
          if (free) { g.x0 = t.clientX; g.y0 = t.clientY; g.t0 = Date.now() } else g.can = false
          return
        }
        g.active = true
        el.style.transition = 'none'
        if (back) back.style.transition = 'none'
        // eigenes Scrollen sperren (auch iOS-Gummiband); Kopfzone: kurz angelaufenen Scroll zurücknehmen
        el.style.overflowY = 'hidden'
        if (g.head) el.scrollTop = g.st0
        else if (el.scrollTop < 0) el.scrollTop = 0
      }
      if (e.cancelable) e.preventDefault()
      g.d = Math.max(0, d)   // zurück nach oben: Fenster fährt bis 0, Inhalt scrollt nicht
      setOffset(g.d)
    }
    const end = () => {
      if (!g?.active) { g = null; return }
      if (g.back) {
        backDragRef.current = true
        setTimeout(() => { backDragRef.current = false }, 400)
      }
      el.style.overflowY = ''
      const size = axisY ? el.offsetHeight : el.offsetWidth
      const speed = g.d / Math.max(1, Date.now() - g.t0)   // px/ms
      const shut = g.d > Math.min(140, size * 0.3) || (speed > 0.6 && g.d > 30)
      el.style.transition = 'transform 180ms ease-out'
      if (back) back.style.transition = 'opacity 180ms ease-out'
      if (shut) {
        setOffset(size + 40)
        setTimeout(() => closeRef.current?.(), 170)
      } else {
        setOffset(0)
      }
      g = null
    }
    el.addEventListener('touchstart', start, { passive: true })
    el.addEventListener('touchmove', move, { passive: false })
    el.addEventListener('touchend', end)
    el.addEventListener('touchcancel', end)
    back?.addEventListener('touchstart', startBack, { passive: true })
    back?.addEventListener('touchmove', move, { passive: false })
    back?.addEventListener('touchend', end)
    back?.addEventListener('touchcancel', end)
    return () => {
      el.removeEventListener('touchstart', start)
      el.removeEventListener('touchmove', move)
      el.removeEventListener('touchend', end)
      el.removeEventListener('touchcancel', end)
      back?.removeEventListener('touchstart', startBack)
      back?.removeEventListener('touchmove', move)
      back?.removeEventListener('touchend', end)
      back?.removeEventListener('touchcancel', end)
    }
  }, [open, phone, center])

  if (!open) return null
  return createPortal(
    <div className={`nc-sheet-layer ${phone ? 'is-phone' : center ? 'is-panel is-center' : 'is-panel'}`}>
      <div className="nc-sheet-backdrop" ref={backRef} onClick={() => { if (!backDragRef.current) onClose?.() }} />
      <div className="nc-sheet" role="dialog" aria-modal="true" aria-label={label} ref={sheetRef}>
        {phone && <div className="nc-sheet-grab" />}
        {children}
      </div>
    </div>,
    document.body,
  )
}
