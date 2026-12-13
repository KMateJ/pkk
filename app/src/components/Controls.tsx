import { useEffect, useRef, type ReactNode } from 'react'
import { Icon } from './Icon'

export function SectionLabel({ children, id }: { children: ReactNode; id?: string }) {
  return (
    <h2 className="section-label" id={id}>
      {children}
    </h2>
  )
}

export function PageHead({ eyebrow, title, lead }: { eyebrow?: ReactNode; title: ReactNode; lead?: ReactNode }) {
  return (
    <header className="page-head">
      {eyebrow && <p className="eyebrow">{eyebrow}</p>}
      <h1>{title}</h1>
      {lead && <p className="lead">{lead}</p>}
    </header>
  )
}

/** HTML-tartalom (a build során KaTeX-szel előrenderelve) */
export function Html({ html, className, as = 'div' }: { html: string; className?: string; as?: 'div' | 'span' | 'p' }) {
  const Tag = as
  return <Tag className={className} dangerouslySetInnerHTML={{ __html: html }} />
}

interface Choice<T extends string | number> {
  value: T
  label: ReactNode
  meta?: ReactNode
  disabled?: boolean
}

/** szegmentált választó (2–5 opció) */
export function Segmented<T extends string | number>({
  label,
  value,
  onChange,
  choices,
}: {
  label: string
  value: T
  onChange: (v: T) => void
  choices: Choice<T>[]
}) {
  return (
    <div className="segmented" role="radiogroup" aria-label={label}>
      {choices.map((c) => (
        <button
          type="button"
          key={String(c.value)}
          role="radio"
          aria-checked={value === c.value}
          className={value === c.value ? 'on' : ''}
          disabled={c.disabled}
          onClick={() => onChange(c.value)}
        >
          {c.label}
          {c.meta !== undefined && <span className="seg-meta num">{c.meta}</span>}
        </button>
      ))}
    </div>
  )
}

/** egyválasztós lista (sok opcióhoz) */
export function ChoiceList<T extends string | number>({
  label,
  value,
  onChange,
  choices,
}: {
  label: string
  value: T
  onChange: (v: T) => void
  choices: Choice<T>[]
}) {
  return (
    <div className="choice-list" role="radiogroup" aria-label={label}>
      {choices.map((c) => (
        <button
          type="button"
          key={String(c.value)}
          role="radio"
          aria-checked={value === c.value}
          className={value === c.value ? 'on' : ''}
          disabled={c.disabled}
          onClick={() => onChange(c.value)}
        >
          <span className="cl-mark" aria-hidden />
          <span className="cl-label">{c.label}</span>
          {c.meta !== undefined && <span className="cl-meta num">{c.meta}</span>}
        </button>
      ))}
    </div>
  )
}

/** többválasztós lista jelölőnégyzetekkel */
export function CheckList<T extends string | number>({
  label,
  values,
  onChange,
  choices,
}: {
  label: string
  values: T[]
  onChange: (v: T[]) => void
  choices: (Choice<T> & { desc?: ReactNode })[]
}) {
  return (
    <div className="choice-list check" role="group" aria-label={label}>
      {choices.map((c) => {
        const on = values.includes(c.value)
        return (
          <button
            type="button"
            key={String(c.value)}
            role="checkbox"
            aria-checked={on}
            className={on ? 'on' : ''}
            disabled={c.disabled}
            onClick={() => onChange(on ? values.filter((v) => v !== c.value) : [...values, c.value])}
          >
            <span className="cl-box" aria-hidden>
              {on && <Icon name="check" size={14} />}
            </span>
            <span className="cl-label">
              {c.label}
              {c.desc && <span className="cl-desc">{c.desc}</span>}
            </span>
            {c.meta !== undefined && <span className="cl-meta num">{c.meta}</span>}
          </button>
        )
      })}
    </div>
  )
}

export function Toggle({
  checked,
  onChange,
  children,
}: {
  checked: boolean
  onChange: (v: boolean) => void
  children: ReactNode
}) {
  return (
    <label className="toggle">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span className="toggle-track" aria-hidden>
        <span className="toggle-thumb" />
      </span>
      <span className="toggle-label">{children}</span>
    </label>
  )
}

/** megerősítő párbeszédablak a natív <dialog> elemmel */
export function ConfirmDialog({
  open,
  title,
  body,
  confirmLabel,
  onConfirm,
  onCancel,
}: {
  open: boolean
  title: string
  body: ReactNode
  confirmLabel: string
  onConfirm: () => void
  onCancel: () => void
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const d = ref.current
    if (!d) return
    if (open && !d.open) d.showModal()
    if (!open && d.open) d.close()
  }, [open])
  return (
    <dialog ref={ref} className="dialog" onCancel={onCancel} onClose={onCancel}>
      <h2>{title}</h2>
      <div className="dialog-body">{body}</div>
      <div className="dialog-actions">
        <button type="button" className="btn btn-ghost" onClick={onCancel}>
          Mégse
        </button>
        <button type="button" className="btn btn-danger" onClick={onConfirm}>
          {confirmLabel}
        </button>
      </div>
    </dialog>
  )
}

export function Loading({ label = 'Betöltés…' }: { label?: string }) {
  return (
    <p className="loading" role="status">
      {label}
    </p>
  )
}

/** önértékelő gombsor (nem megy / bizonytalan / megy) */
export function GradeButtons({
  value,
  onChange,
  labels,
  hotkeys,
}: {
  value?: 0 | 1 | 2
  onChange: (g: 0 | 1 | 2) => void
  labels: Record<0 | 1 | 2, string>
  hotkeys?: boolean
}) {
  return (
    <div className="grade-buttons" role="radiogroup" aria-label="Önértékelés">
      {([0, 1, 2] as const).map((g) => (
        <button
          key={g}
          type="button"
          role="radio"
          aria-checked={value === g}
          className={`grade g${g}${value === g ? ' on' : ''}`}
          onClick={() => onChange(g)}
        >
          {labels[g]}
          {hotkeys && <kbd>{g + 1}</kbd>}
        </button>
      ))}
    </div>
  )
}
