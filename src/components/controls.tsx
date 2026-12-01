import { useLayoutEffect, useRef, useState, type ReactNode, type TextareaHTMLAttributes } from 'react'
import { createPortal } from 'react-dom'
import { IconCheck, IconChevron, IconClose, IconMinus, IconPlus, IconSearch } from '../icons'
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

/* ---------- "Add a line" row (subtasks, exercises) ---------- */

/**
 * Type and add with the + button, the keyboard's return/done key, or by just
 * tapping away (what you typed is never lost). Stays ready for the next one.
 */
export function AddRow({ placeholder, onAdd }: { placeholder: string; onAdd: (text: string) => void }) {
  const [text, setText] = useState('')
  const ref = useRef<HTMLInputElement>(null)

  const commit = (keepFocus: boolean) => {
    const v = text.trim()
    if (!v) {
      if (keepFocus) ref.current?.focus()
      return
    }
    onAdd(v)
    setText('')
    haptic()
    if (keepFocus) ref.current?.focus()
  }

  return (
    <form
      className="sub-add"
      onSubmit={(e) => {
        e.preventDefault()
        commit(true)
      }}
    >
      <button
        type="submit"
        className={cx('sub-add-btn', text.trim() && 'is-ready')}
        aria-label={placeholder}
        // Keep the keyboard up so you can add several in a row.
        onMouseDown={(e) => e.preventDefault()}
      >
        <IconPlus size={20} />
      </button>
      <input
        ref={ref}
        className="sub-input"
        value={text}
        onChange={(e) => setText(e.target.value)}
        onBlur={() => commit(false)}
        placeholder={placeholder}
        enterKeyHint="done"
        aria-label={placeholder}
      />
      {text.trim() && (
        <button type="submit" className="sub-add-go" onMouseDown={(e) => e.preventDefault()}>
          Add
        </button>
      )}
    </form>
  )
}

/* ---------- Date picker that works on iPhone and Android ---------- */

/**
 * A real date input laid invisibly over its button, so a tap opens the
 * phone's own date picker directly (no showPicker(), which older iPhones lack).
 */
export function DateTap({
  value,
  onChange,
  label,
  children,
  className,
}: {
  value: string | null
  onChange: (v: string | null) => void
  label: string
  children: ReactNode
  className?: string
}) {
  return (
    <span className={cx('date-tap', className)}>
      {children}
      <input
        type="date"
        className="date-tap-input"
        value={value ?? ''}
        onChange={(e) => onChange(e.target.value || null)}
        onClick={(e) => {
          // Phones open their picker on tap; a mouse needs asking.
          if (!window.matchMedia('(pointer: coarse)').matches) {
            try {
              e.currentTarget.showPicker()
            } catch {
              /* not supported */
            }
          }
        }}
        aria-label={label}
      />
    </span>
  )
}

/* ---------- Number stepper ---------- */

export function Stepper({
  value,
  onChange,
  min,
  max,
  label,
}: {
  value: number
  onChange: (v: number) => void
  min: number
  max: number
  label: string
}) {
  return (
    <span className="stepper" role="group" aria-label={label}>
      <button type="button" className="stepper-btn" aria-label={`Fewer ${label.toLowerCase()}`} disabled={value <= min} onClick={() => onChange(value - 1)}>
        <IconMinus size={18} />
      </button>
      <span className="stepper-value num" aria-live="polite">
        {value}
      </span>
      <button type="button" className="stepper-btn" aria-label={`More ${label.toLowerCase()}`} disabled={value >= max} onClick={() => onChange(value + 1)}>
        <IconPlus size={18} />
      </button>
    </span>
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

/* ---------- Picker: shows the current choice; tap to change it ---------- */

export function Picker<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string
  value: T
  options: Array<{ value: T; label: string }>
  onChange: (v: T) => void
}) {
  const [open, setOpen] = useState(false)
  const current = options.find((o) => o.value === value) ?? options[0]
  return (
    <div className={cx('picker', open && 'is-open')}>
      <button type="button" className="picker-btn" aria-expanded={open} onClick={() => setOpen((v) => !v)}>
        <span className="picker-label">{label}</span>
        <span className="picker-value">{current?.label}</span>
        <IconChevron size={18} className="picker-caret" />
      </button>
      {open && (
        <div className="picker-list" role="listbox" aria-label={label}>
          {options.map((o) => (
            <button
              key={o.value}
              type="button"
              role="option"
              aria-selected={o.value === value}
              className={cx('picker-opt', o.value === value && 'is-on')}
              onClick={() => {
                onChange(o.value)
                setOpen(false)
              }}
            >
              <span>{o.label}</span>
              {o.value === value && <IconCheck size={18} />}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
