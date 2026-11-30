import { useLayoutEffect, useRef, type ReactNode, type TextareaHTMLAttributes } from 'react'
import { createPortal } from 'react-dom'
import { IconCheck, IconClose, IconPlus, IconSearch } from '../icons'
import { cx, haptic } from '../lib/util'

/* ---------- Switch ---------- */

export function Switch({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      className={cx('switch', checked && 'is-on')}
      onClick={() => {
        haptic(6)
        onChange(!checked)
      }}
    >
      <span className="switch-knob" />
    </button>
  )
}

/* ---------- Segmented control ---------- */

interface SegOption<T extends string> {
  value: T
  label: ReactNode
}

export function Segmented<T extends string>({
  options,
  value,
  onChange,
  label,
}: {
  options: SegOption<T>[]
  value: T
  onChange: (v: T) => void
  label: string
}) {
  return (
    <div className="seg" role="radiogroup" aria-label={label}>
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={o.value === value}
          className={cx('seg-btn', o.value === value && 'is-on')}
          onClick={() => onChange(o.value)}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}

/* ---------- Chips ---------- */

export function Chip({
  selected,
  onClick,
  children,
  count,
}: {
  selected?: boolean
  onClick?: () => void
  children: ReactNode
  count?: number
}) {
  return (
    <button type="button" className={cx('chip', selected && 'is-on')} aria-pressed={selected} onClick={onClick}>
      {children}
      {count !== undefined && count > 0 && <span className="chip-count num">{count}</span>}
    </button>
  )
}

export function ChipRow({ children, scroll }: { children: ReactNode; scroll?: boolean }) {
  return <div className={cx('chip-row', scroll && 'chip-row-scroll')}>{children}</div>
}

/* ---------- Round check (tasks) ---------- */

export function CircleCheck({
  checked,
  onChange,
  label,
  small,
}: {
  checked: boolean
  onChange: () => void
  label: string
  small?: boolean
}) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={checked}
      aria-label={label}
      className={cx('circle', checked && 'is-on', small && 'circle-sm')}
      onClick={(e) => {
        e.stopPropagation()
        if (!checked) haptic()
        onChange()
      }}
    >
      <span className="circle-ring">
        <IconCheck size={small ? 13 : 15} />
      </span>
    </button>
  )
}

/* ---------- Floating add button ---------- */

export function Fab({ label, onClick }: { label: string; onClick: () => void }) {
  return createPortal(
    <button type="button" className="fab" aria-label={label} onClick={onClick}>
      <IconPlus size={26} />
    </button>,
    document.body,
  )
}

/* ---------- Text area that grows with its text ---------- */

export function AutoTextarea({
  className,
  value,
  ref: outerRef,
  ...rest
}: TextareaHTMLAttributes<HTMLTextAreaElement> & { ref?: (el: HTMLTextAreaElement | null) => void }) {
  const ref = useRef<HTMLTextAreaElement>(null)
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    el.style.height = 'auto'
    el.style.height = `${el.scrollHeight}px`
  }, [value])
  return (
    <textarea
      ref={(el) => {
        ref.current = el
        outerRef?.(el)
      }}
      rows={1}
      className={cx('autotext', className)}
      value={value}
      {...rest}
    />
  )
}

/* ---------- Search ---------- */

export function SearchField({
  value,
  onChange,
  placeholder,
}: {
  value: string
  onChange: (v: string) => void
  placeholder: string
}) {
  return (
    <label className="search">
      <IconSearch size={20} />
      <input
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        enterKeyHint="search"
        aria-label={placeholder}
      />
      {value && (
        <button type="button" className="search-clear" aria-label="Clear search" onClick={() => onChange('')}>
          <IconClose size={18} />
        </button>
      )}
    </label>
  )
}

/* ---------- Collapsible "Completed (n)" header ---------- */

export function Disclosure({
  open,
  onToggle,
  children,
}: {
  open: boolean
  onToggle: () => void
  children: ReactNode
}) {
  return (
    <button type="button" className={cx('disclosure', open && 'is-open')} aria-expanded={open} onClick={onToggle}>
      <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" className="disclosure-caret">
        <path d="m9.5 6 6 6-6 6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      {children}
    </button>
  )
}
