import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Trash, Eye, MagnifyingGlass, X } from '@phosphor-icons/react'
import { Stepper } from './ui.jsx'
import { useToast } from '../shell/toastContext.js'

const AUTOSAVE_MS = 300   // Tippen entprellen; Schließen und App-Wechsel schreiben sofort

/**
 * Einheitliches Bearbeiten-Sheet mit Autosave („eintragen und wegwischen genügt“):
 * Titel | Löschen | ✕ → Vorlagen-Chips → Felder → Vorschau. Kein Speichern-/Abbrechen-Knopf.
 * - Bestehender Eintrag (isNew=false): jede Änderung wird entprellt sofort geschrieben (auch bei
 *   App-Wechsel/Neuladen kein Verlust), solange `valid`. Beim Schließen (Wischen, Hintergrund,
 *   Esc, ✕) Toast „<Name> gespeichert“ mit Rückgängig – nur wenn sich etwas geändert hat.
 * - Neuer Eintrag: wird beim Schließen angelegt, wenn etwas eingetragen wurde und `valid`;
 *   sonst Hinweis „Nicht angelegt – <missing>“ (unberührt → still verwerfen).
 * value = zu speicherndes Objekt (stabil je Render, keine Zufalls-IDs), onSave(value) schreibt
 * ohne zu schließen (Rückgabe false = abgelehnt), snapshot() liefert beim Öffnen die Rückgängig-Funktion.
 */
export function EditSheet({ title, onDelete, onClose, templatesLabel, templates, children, preview, lang,
  value, isNew = false, valid = true, name, missing, onSave, snapshot }) {
  const L = lang === 'de'
  const toast = useToast()
  const sig = JSON.stringify(value ?? null)
  const st = useRef({ initial: sig, written: sig, deleted: false, timer: null })
  const [undo] = useState(() => snapshot?.() ?? null)   // Stand vor dem Öffnen
  const cur = useRef(null)
  useLayoutEffect(() => { cur.current = { value, sig, valid, isNew, onSave, name: name || title, missing, undo, toast, L } })

  // Bestehenden Eintrag schreiben (nur gültig und geändert)
  const write = useCallback(() => {
    const s = st.current, c = cur.current
    clearTimeout(s.timer); s.timer = null
    if (!c || s.deleted || c.isNew || !c.valid || c.sig === s.written) return
    if (c.onSave?.(c.value) !== false) s.written = c.sig
  }, [])
  useEffect(() => {
    const s = st.current
    if (isNew || sig === s.written) return
    clearTimeout(s.timer)
    s.timer = setTimeout(write, AUTOSAVE_MS)
  }, [sig, isNew, write])
  // App geht in den Hintergrund / wird geschlossen → sofort schreiben
  useEffect(() => {
    const onVis = () => { if (document.visibilityState === 'hidden') write() }
    document.addEventListener('visibilitychange', onVis)
    window.addEventListener('pagehide', write)
    return () => { document.removeEventListener('visibilitychange', onVis); window.removeEventListener('pagehide', write) }
  }, [write])
  // Schließen (egal wie) = Fenster verschwindet → übernehmen
  useEffect(() => {
    const s = st.current
    return () => {
      const c = cur.current
      clearTimeout(s.timer)
      if (s.deleted || !c) return
      if (c.isNew) {
        if (c.sig === s.initial) return   // nichts eingetragen
        if (!c.valid) { c.toast(c.L ? `Nicht angelegt – ${c.missing ?? 'Name fehlt'}` : `Not added – ${c.missing ?? 'name missing'}`); return }
        if (c.onSave?.(c.value) === false) return
        s.written = c.sig
        c.toast(c.L ? `${c.name} angelegt` : `${c.name} added`, c.undo ? { undo: c.undo } : undefined)
        return
      }
      write()
      if (s.written !== s.initial) c.toast(c.L ? `${c.name} gespeichert` : `${c.name} saved`, c.undo ? { undo: c.undo } : undefined)
    }
  }, [write])

  const del = useCallback(() => { st.current.deleted = true; clearTimeout(st.current.timer); onDelete?.() }, [onDelete])
  return (
    <div className="nc-edit">
      <div className="nc-edit-head">
        <span className="nc-sheet-title nc-ellipsis">{title}</span>
        {onDelete && <button className="nc-btn nc-btn-ghost nc-neg nc-edit-del" onClick={del} aria-label={L ? 'Löschen' : 'Delete'}><Trash /><span className="nc-edit-del-text">{L ? 'Löschen' : 'Delete'}</span></button>}
        {onClose && <button className="nc-icon-btn nc-edit-close" onClick={onClose} aria-label={L ? 'Schließen' : 'Close'} title={L ? 'Schließen' : 'Close'}><X /></button>}
      </div>
      {templates?.length > 0 && (
        <Field label={templatesLabel ?? (L ? 'Vorlagen' : 'Templates')}>
          <div className="nc-chips">
            {templates.map(t => <button key={t.key} className={`nc-chip ${t.on ? 'is-on' : ''}`} onClick={t.pick}>{t.label}</button>)}
          </div>
        </Field>
      )}
      {children}
      {preview && <div className="nc-edit-preview"><Eye /><span>{preview}</span></div>}
    </div>
  )
}

export function Field({ label, hint, children }) {
  return (
    <div className="nc-edit-field">
      <span className="nc-edit-label">{label}</span>
      {children}
      {hint && <span className="nc-hint">{hint}</span>}
    </div>
  )
}

export function TextField({ label, value, onChange, placeholder, hint, area }) {
  return (
    <Field label={label} hint={hint}>
      {area
        ? <AutoTextarea value={value ?? ''} placeholder={placeholder} onChange={onChange} />
        : <input className="nc-input" value={value ?? ''} placeholder={placeholder} onChange={e => onChange(e.target.value)} />}
    </Field>
  )
}

/** Mehrzeiliges Feld, das beim Tippen mit dem Inhalt wächst (JS statt field-sizing, damit iOS Safari sicher mitspielt). */
function AutoTextarea({ value, placeholder, onChange }) {
  const ref = useRef(null)
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const fit = () => { el.style.height = 'auto'; el.style.height = `${el.scrollHeight + el.offsetHeight - el.clientHeight}px` }
    fit()
    let w = el.clientWidth
    const ro = new ResizeObserver(() => { if (el.clientWidth !== w) { w = el.clientWidth; fit() } })   // Drehen, Schriftgröße
    ro.observe(el)
    return () => ro.disconnect()
  }, [value])
  return <textarea ref={ref} className="nc-input nc-textarea is-auto" value={value} placeholder={placeholder} onChange={e => onChange(e.target.value)} />
}

export function NumField({ label, value, onChange, min, max, format, hint }) {
  return (
    <Field label={label} hint={hint}>
      <Stepper value={Number(value) || 0} onChange={onChange} min={min} max={max} format={format ?? (v => String(v))} label={label} />
    </Field>
  )
}

/** Chips: options = [[value, label]]; multi → value ist ein Objekt {key: bool}. */
export function ChipsField({ label, options, value, onChange, hint, multi }) {
  return (
    <Field label={label} hint={hint}>
      <div className="nc-chips">
        {options.map(([v, text]) => {
          const on = multi ? !!value?.[v] : value === v
          return <button key={v} className={`nc-chip ${on ? 'is-on' : ''}`} aria-pressed={on}
            onClick={() => onChange(multi ? { ...value, [v]: !on } : v)}>{text}</button>
        })}
      </div>
    </Field>
  )
}

/** Suchfeld mit Trefferliste (für große Listen wie die 377 Waffen). */
export function SearchPick({ label, items, selectedId, onPick, placeholder, render, hint, max = 8 }) {
  const [q, setQ] = useState('')
  const hits = useMemo(() => {
    const s = q.trim().toLowerCase()
    return (s ? items.filter(i => i.label.toLowerCase().includes(s)) : []).slice(0, max)
  }, [q, items, max])
  const selected = items.find(i => i.id === selectedId)
  return (
    <Field label={label} hint={hint}>
      <div className="nc-search">
        <MagnifyingGlass className="nc-accent-soft" />
        <input value={q} onChange={e => setQ(e.target.value)} placeholder={selected ? selected.label : placeholder} />
      </div>
      {hits.length > 0 && (
        <div className="nc-search-hits">
          {hits.map(i => (
            <button key={i.id} className={`nc-search-hit ${i.id === selectedId ? 'is-on' : ''}`} onClick={() => { onPick(i); setQ('') }}>
              {render ? render(i) : <span className="nc-ellipsis">{i.label}</span>}
            </button>
          ))}
        </div>
      )}
    </Field>
  )
}
