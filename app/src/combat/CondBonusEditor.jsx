import { useState } from 'react'
import { Plus, X, PencilSimple } from '@phosphor-icons/react'
import { Stepper } from './ui.jsx'
import { sg } from './breakdown.js'
import { appliesTo, acOf, acLabel, AC_KEYS, AC_LABELS, AC_DEFAULT } from '../engine/condBonuses.js'

/**
 * „Bedingte Boni" in einer Aufschlüsselung: Liste (automatische + eigene) und Formular zum Hinzufügen.
 * Zählen nicht in den Wert; erscheinen in der Übersicht als eigene Kachel.
 */
export function CondBonusEditor({ target, all = [], manual = [], onChange, lang }) {
  const L = lang === 'de'
  const [value, setValue] = useState(0)   // 0 = noch nichts eingetragen (sonst sieht es aus, als gälte schon ein Bonus)
  const [text, setText] = useState('')
  const shown = all.filter(e => appliesTo(e, target))
  const add = () => {
    if (!text.trim() || !value) return
    onChange([...manual, { id: 'cb_' + Math.random().toString(36).slice(2, 9), target, value, text: text.trim() }])
    setText('')
    setValue(0)
  }
  return (
    <div className="nc-bd-misc nc-cond-bonus">
      <span className="nc-bd-text"><span>{L ? 'Bedingte Boni' : 'Conditional bonuses'}</span>
        <span className="nc-bd-sub">{L ? 'gelten nur in bestimmten Fällen – zählen nicht in den Wert, stehen aber in der Übersicht' : 'only in certain situations – not added to the total'}</span></span>
      {shown.map(e => (
        <div key={e.id} className="nc-cond-bonus-row">
          <b>{sg(Number(e.value) || 0)}</b>
          <span className="nc-cond-bonus-text">{e.text}{e.auto && <span className="nc-bd-sub"> · {L ? 'automatisch (Regel)' : 'automatic'}</span>}{e.target === 'saves' && target !== 'saves' && <span className="nc-bd-sub"> · {L ? 'alle RW' : 'all saves'}</span>}</span>
          {!e.auto && <button className="nc-icon-btn nc-muted" onClick={() => onChange(manual.filter(x => x.id !== e.id))} aria-label={L ? 'Entfernen' : 'Remove'}><X /></button>}
        </div>
      ))}
      <div className="nc-cond-bonus-add">
        <Stepper value={value} onChange={setValue} min={-20} max={20} label={L ? 'Wert' : 'Value'} />
        <input className="nc-input" value={text} onChange={e => setText(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') add() }}
          placeholder={L ? 'Bedingung, z. B. gg. Gift' : 'Condition, e.g. vs. poison'} aria-label={L ? 'Bedingung' : 'Condition'} />
        <button className="nc-icon-btn nc-accent" disabled={!text.trim() || !value} onClick={add} aria-label={L ? 'Hinzufügen' : 'Add'}><Plus /></button>
      </div>
    </div>
  )
}

/** Schalter RK · Ber. · Fuß: für welche RK-Werte ein Eintrag gilt. Mindestens einer bleibt an. */
function AcToggles({ ac, onChange, L }) {
  return (
    <span className="nc-chips nc-cond-ac" role="group" aria-label={L ? 'Gilt für' : 'Applies to'}>
      {AC_KEYS.map(k => {
        const on = ac.includes(k)
        const last = on && ac.length === 1
        return (
          <button key={k} className={`nc-chip ${on ? 'is-on' : ''}`} aria-pressed={on} aria-disabled={last || undefined}
            title={last ? (L ? 'Mindestens ein Wert bleibt an' : 'At least one stays on') : undefined}
            onClick={() => { if (!last) onChange(on ? ac.filter(x => x !== k) : AC_KEYS.filter(x => x === k || ac.includes(x))) }}>
            {AC_LABELS[k][L ? 0 : 1]}</button>
        )
      })}
    </span>
  )
}

/**
 * Bedingte Boni auf die RK – einziger Ort zum Eintragen (Verteidigung bearbeiten).
 * Je Eintrag gilt er für RK, Berührung und/oder falschen Fuß (ac); ältere Einträge ohne ac = RK + Ber.
 */
export function CondBonusAcEditor({ all = [], manual = [], onChange, lang }) {
  const L = lang === 'de'
  const [value, setValue] = useState(0)
  const [text, setText] = useState('')
  const [ac, setAc] = useState(AC_DEFAULT)
  const shown = all.filter(e => e.target === 'rk')
  const add = () => {
    if (!text.trim() || !value) return
    onChange([...manual, { id: 'cb_' + Math.random().toString(36).slice(2, 9), target: 'rk', value, text: text.trim(), ac }])
    setText('')
    setValue(0)
    setAc(AC_DEFAULT)
  }
  const setEntryAc = (id, next) => onChange(manual.map(x => (x.id === id ? { ...x, ac: next } : x)))
  return (
    <div className="nc-bd-misc nc-cond-bonus">
      <span className="nc-bd-text"><span>{L ? 'Bedingte Boni (RK)' : 'Conditional bonuses (AC)'}</span>
        <span className="nc-bd-sub">{L ? 'gelten nur in bestimmten Fällen – zählen nicht in den Wert. Ausweichboni gelten nicht auf dem falschen Fuß.' : 'only in certain situations – not added to the total. Dodge bonuses do not apply when flat-footed.'}</span></span>
      {shown.map(e => (
        <div key={e.id} className="nc-cond-bonus-row nc-cond-ac-row">
          <b>{sg(Number(e.value) || 0)}</b>
          <span className="nc-cond-bonus-text">{e.text}{e.auto && <span className="nc-bd-sub"> · {acLabel(e, L)} · {L ? 'automatisch (Regel)' : 'automatic'}</span>}</span>
          {!e.auto && <button className="nc-icon-btn nc-muted" onClick={() => onChange(manual.filter(x => x.id !== e.id))} aria-label={L ? 'Entfernen' : 'Remove'}><X /></button>}
          {!e.auto && <AcToggles ac={acOf(e)} onChange={next => setEntryAc(e.id, next)} L={L} />}
        </div>
      ))}
      <div className="nc-cond-bonus-add">
        <Stepper value={value} onChange={setValue} min={-20} max={20} label={L ? 'Wert' : 'Value'} />
        <input className="nc-input" value={text} onChange={e => setText(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') add() }}
          placeholder={L ? 'z. B. gg. Riesen' : 'e.g. vs. giants'} aria-label={L ? 'Bedingung' : 'Condition'} />
        <AcToggles ac={ac} onChange={setAc} L={L} />
        <button className="nc-icon-btn nc-accent" disabled={!text.trim() || !value} onClick={add} aria-label={L ? 'Hinzufügen' : 'Add'}><Plus /></button>
      </div>
    </div>
  )
}

/** Aufschlüsselung RK / Berührung / Falscher Fuß: nur die Einträge, die für diesen Wert gelten (nur lesen). */
export function CondBonusAcList({ target, all = [], onEdit, lang }) {
  const L = lang === 'de'
  const shown = all.filter(e => appliesTo(e, target))
  return (
    <div className="nc-bd-misc nc-cond-bonus">
      <span className="nc-bd-text"><span>{L ? 'Bedingte Boni' : 'Conditional bonuses'}</span>
        <span className="nc-bd-sub">{shown.length
          ? (L ? 'gelten nur in bestimmten Fällen – zählen nicht in den Wert' : 'only in certain situations – not added to the total')
          : (L ? 'keine für diesen Wert' : 'none for this value')}</span></span>
      {shown.map(e => (
        <div key={e.id} className="nc-cond-bonus-row">
          <b>{sg(Number(e.value) || 0)}</b>
          <span className="nc-cond-bonus-text">{e.text}<span className="nc-bd-sub"> · {acLabel(e, L)}{e.auto ? (L ? ' · automatisch (Regel)' : ' · automatic') : ''}</span></span>
        </div>
      ))}
      {onEdit && <button className="nc-btn nc-btn-ghost nc-cond-ac-edit" onClick={onEdit}><PencilSimple />{L ? 'In Verteidigung bearbeiten' : 'Edit in Defense'}</button>}
    </div>
  )
}
