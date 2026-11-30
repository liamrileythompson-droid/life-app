import type { ButtonHTMLAttributes, InputHTMLAttributes, ReactNode } from 'react'
import { IconCheck, IconChevron, type Icon } from '../icons'
import { cx, haptic } from '../lib/util'

/* ---------- Buttons: one height (48), one radius, four looks ---------- */

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger'

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant
  block?: boolean
  icon?: Icon
}

export function Button({ variant = 'secondary', block, icon: I, className, children, ...rest }: ButtonProps) {
  return (
    <button type="button" className={cx('btn', `btn-${variant}`, block && 'btn-block', className)} {...rest}>
      {I && <I size={20} />}
      {children}
    </button>
  )
}

interface IconButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  label: string
  icon: Icon
  tone?: 'default' | 'accent'
}

export function IconButton({ label, icon: I, tone = 'default', className, ...rest }: IconButtonProps) {
  return (
    <button type="button" aria-label={label} className={cx('icon-btn', tone === 'accent' && 'icon-btn-accent', className)} {...rest}>
      <I size={20} />
    </button>
  )
}

/* ---------- Tick box ---------- */

interface TickProps {
  checked: boolean
  onChange: (next: boolean) => void
  label: string
  muted?: boolean
}

export function Tick({ checked, onChange, label, muted }: TickProps) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={checked}
      aria-label={label}
      className={cx('tick', checked && 'is-on', muted && 'is-muted')}
      onClick={() => {
        if (!checked) haptic()
        onChange(!checked)
      }}
    >
      <span className="tick-box">
        <IconCheck size={18} />
      </span>
    </button>
  )
}

/* ---------- Text field ---------- */

interface FieldProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string
}

export function TextField({ label, className, ...rest }: FieldProps) {
  return (
    <label className={cx('field', className)}>
      {label && <span className="field-label">{label}</span>}
      <input className="field-input" {...rest} />
    </label>
  )
}

/* ---------- Page header ---------- */

export function PageHeader({ title, subtitle, actions }: { title: string; subtitle?: string; actions?: ReactNode }) {
  return (
    <header className="page-header">
      <div className="page-header-text">
        <h1>{title}</h1>
        {subtitle && <p>{subtitle}</p>}
      </div>
      {actions && <div className="page-header-actions">{actions}</div>}
    </header>
  )
}

/* ---------- Grouped list ---------- */

export function Group({ title, footnote, children }: { title?: string; footnote?: ReactNode; children: ReactNode }) {
  return (
    <section className="group">
      {title && <h2 className="group-title">{title}</h2>}
      <div className="group-card">{children}</div>
      {footnote && <p className="group-footnote">{footnote}</p>}
    </section>
  )
}

interface RowProps {
  icon?: Icon
  label: ReactNode
  detail?: ReactNode
  chevron?: boolean
  onClick?: () => void
  disabled?: boolean
  tone?: 'default' | 'danger'
}

export function Row({ icon: I, label, detail, chevron, onClick, disabled, tone = 'default' }: RowProps) {
  const body = (
    <>
      {I && (
        <span className="row-icon">
          <I size={22} />
        </span>
      )}
      <span className="row-label">{label}</span>
      {detail !== undefined && <span className="row-detail">{detail}</span>}
      {chevron && <IconChevron size={20} className="row-chevron" />}
    </>
  )
  const cls = cx('row', tone === 'danger' && 'row-danger', disabled && 'is-disabled')
  return onClick ? (
    <button type="button" className={cls} onClick={onClick} disabled={disabled}>
      {body}
    </button>
  ) : (
    <div className={cls}>{body}</div>
  )
}

/* ---------- Empty state ---------- */

export function Empty({ icon: I, title, text, action }: { icon: Icon; title: string; text: string; action?: ReactNode }) {
  return (
    <div className="empty">
      <div className="empty-mark">
        <I size={30} />
      </div>
      <h2>{title}</h2>
      <p>{text}</p>
      {action}
    </div>
  )
}
