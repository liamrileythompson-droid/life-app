import { useEffect, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { IconBack } from '../icons'
import { useBackHandler } from '../lib/back'
import { useToast } from '../lib/toast'
import { cx } from '../lib/util'
import { Button, IconButton } from './ui'

/** Keeps an overlay mounted long enough to play its closing animation. */
export function usePresence(open: boolean, ms = 240) {
  const [render, setRender] = useState(open)
  const [shown, setShown] = useState(false)
  useEffect(() => {
    if (open) {
      setRender(true)
      const raf = requestAnimationFrame(() => requestAnimationFrame(() => setShown(true)))
      return () => cancelAnimationFrame(raf)
    }
    setShown(false)
    const t = window.setTimeout(() => setRender(false), ms)
    return () => window.clearTimeout(t)
  }, [open, ms])
  return { render, shown }
}

/** A message left over from before shouldn't sit on top of a sheet or screen that just opened. */
function useClearToastOnOpen(open: boolean) {
  useEffect(() => {
    if (open) useToast.getState().hide()
  }, [open])
}

/**
 * While a full screen (a note, a review) is open, pulling down at the top must
 * not reload the page (Chrome's pull-to-refresh) and close what you were reading.
 */
let screensOpen = 0
export function useNoPullToRefresh(open: boolean) {
  useEffect(() => {
    if (!open) return
    screensOpen++
    document.documentElement.classList.add('no-pull')
    return () => {
      screensOpen--
      if (!screensOpen) document.documentElement.classList.remove('no-pull')
    }
  }, [open])
}

/* ---------- Bottom sheet ---------- */

interface SheetProps {
  open: boolean
  onClose: () => void
  title?: string
  children: ReactNode
  footer?: ReactNode
}

export function Sheet({ open, onClose, title, children, footer }: SheetProps) {
  useBackHandler(open, onClose)
  useClearToastOnOpen(open)
  useNoPullToRefresh(open)
  const { render, shown } = usePresence(open)
  if (!render) return null
  return createPortal(
    <div className={cx('sheet-layer', shown && 'is-open')}>
      <div className="sheet-backdrop" onClick={onClose} />
      <div className="sheet" role="dialog" aria-modal="true" aria-label={title}>
        <div className="sheet-grabber" />
        {title && <h2 className="sheet-title">{title}</h2>}
        <div className="sheet-body">{children}</div>
        {footer && <div className="sheet-footer">{footer}</div>}
      </div>
    </div>,
    document.body,
  )
}

/* ---------- Confirm ---------- */

interface ConfirmProps {
  open: boolean
  title: string
  message: ReactNode
  confirmLabel: string
  destructive?: boolean
  onConfirm: () => void
  onClose: () => void
}

export function Confirm({ open, title, message, confirmLabel, destructive, onConfirm, onClose }: ConfirmProps) {
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={title}
      footer={
        <div className="btn-pair">
          <Button onClick={onClose}>Cancel</Button>
          <Button
            variant={destructive ? 'danger' : 'primary'}
            onClick={() => {
              onConfirm()
              onClose()
            }}
          >
            {confirmLabel}
          </Button>
        </div>
      }
    >
      <p className="sheet-text">{message}</p>
    </Sheet>
  )
}

/* ---------- Full screen (detail pages) ---------- */

interface ScreenProps {
  /** Desktop: a wider side panel (e.g. statistics). */
  wide?: boolean
  open: boolean
  onClose: () => void
  title: string
  actions?: ReactNode
  children: ReactNode
  footer?: ReactNode
  /** No title bar: the content brings its own header (it must offer a way back). */
  bare?: boolean
  /** Something to show in place of the plain title (e.g. a tappable category). */
  heading?: ReactNode
}

export function Screen({ open, onClose, title, actions, children, footer, wide, bare, heading }: ScreenProps) {
  useBackHandler(open, onClose)
  useClearToastOnOpen(open)
  useNoPullToRefresh(open)
  const { render, shown } = usePresence(open, 280)
  if (!render) return null
  return createPortal(
    <>
    {/* Desktop: clicking outside the side panel closes it (changes are already saved). */}
    <div className={cx('screen-backdrop', shown && 'is-open')} onClick={onClose} aria-hidden="true" />
    <div className={cx('screen', shown && 'is-open', wide && 'screen-wide')} role="dialog" aria-modal="true" aria-label={title}>
      {!bare && (
        <div className="screen-bar">
          <IconButton label="Back" icon={IconBack} onClick={onClose} />
          <h1 className="screen-title">{heading ?? title}</h1>
          <div className="screen-actions">{actions}</div>
        </div>
      )}
      <div className={cx('screen-body', bare && 'is-bare')}>{children}</div>
      {footer && <div className="screen-footer">{footer}</div>}
    </div>
    </>,
    document.body,
  )
}
