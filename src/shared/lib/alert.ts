import Swal, { type SweetAlertIcon, type SweetAlertOptions } from 'sweetalert2'
import 'sweetalert2/dist/sweetalert2.min.css'
import './alert.css'

import { registerOverlay } from '@/shared/lib/overlayStack'
import { acquireScrollLock, reassertScrollLock } from '@/shared/lib/scrollLock'

type AlertMessage =
  | string
  | {
      text?: string
      title: string
    }

const lightTheme = {
  background: '#ffffff',
  cancelButtonColor: '#475569',
  color: '#111827',
  confirmButtonColor: 'var(--color-pink-800)',
  dangerButtonColor: '#be123c',
  iconColor: 'var(--color-pink-800)',
}

const darkTheme = {
  background: '#0f172a',
  cancelButtonColor: '#475569',
  color: '#e2e8f0',
  confirmButtonColor: 'var(--color-pink-800)',
  dangerButtonColor: '#e11d48',
  iconColor: 'var(--color-pink-300)',
}

const normalizeMessage = (message: AlertMessage) =>
  typeof message === 'string' ? { title: message } : message

const getAlertTheme = () =>
  document.documentElement.classList.contains('dark') ? darkTheme : lightTheme

const toast = Swal.mixin({
  toast: true,
  position: 'top-end',
  showConfirmButton: false,
  showCloseButton: true,
  closeButtonAriaLabel: 'Dismiss notification',
  timer: 4000,
  timerProgressBar: false,
  customClass: { container: 'mobile-alert-toast' },
})

const confirm = Swal.mixin({
  reverseButtons: true,
  focusCancel: true,
  focusConfirm: false,
  customClass: { container: 'mobile-alert-confirm' },
})

const getActiveNativeDialog = () => {
  const dialogs = document.querySelectorAll<HTMLDialogElement>('dialog[data-native-modal][open]')
  return dialogs.length > 0 ? dialogs[dialogs.length - 1] : null
}

const promoteToastToTopLayer = (popup: HTMLElement) => {
  const container = popup.parentElement as (HTMLElement & { showPopover?: () => void }) | null
  if (!container || typeof container.showPopover !== 'function') {
    return
  }

  container.setAttribute('popover', 'manual')
  try {
    container.showPopover()
  } catch {
    return
  }
}

const demoteToastFromTopLayer = (popup: HTMLElement) => {
  const container = popup.parentElement as (HTMLElement & { hidePopover?: () => void }) | null
  if (!container || typeof container.hidePopover !== 'function') {
    return
  }

  try {
    container.hidePopover()
  } catch {
    return
  }
}

let activeConfirmations = 0
let pendingToast: { icon: SweetAlertIcon; message: AlertMessage } | null = null

const flushPendingToast = () => {
  if (activeConfirmations > 0 || !pendingToast) return
  const next = pendingToast
  pendingToast = null
  showToast(next.icon, next.message)
}

const showToast = (icon: SweetAlertIcon, message: AlertMessage) => {
  if (activeConfirmations > 0) {
    pendingToast = { icon, message }
    return
  }

  pendingToast = null
  const { text, title } = normalizeMessage(message)
  const theme = getAlertTheme()
  const activeDialog = icon === 'success' ? null : getActiveNativeDialog()

  void toast.fire({
    background: theme.background,
    color: theme.color,
    icon,
    iconColor: theme.iconColor,
    target: activeDialog ?? document.body,
    text,
    titleText: title,
    didOpen: (popup) => {
      const resume = () => {
        if (!popup.matches(':hover, :focus-within')) Swal.resumeTimer()
      }
      popup.addEventListener('mouseenter', Swal.stopTimer)
      popup.addEventListener('mouseleave', resume)
      popup.addEventListener('focusin', Swal.stopTimer)
      popup.addEventListener('focusout', () => queueMicrotask(resume))
      if (!activeDialog) {
        promoteToastToTopLayer(popup)
      }
    },
    willClose: (popup) => {
      if (!activeDialog) {
        demoteToastFromTopLayer(popup)
      }
    },
  })
}

const ask = async (options: SweetAlertOptions) => {
  if (activeConfirmations > 0) {
    return false
  }

  activeConfirmations += 1
  const theme = getAlertTheme()
  const overlay = registerOverlay(document)
  const releaseLock = acquireScrollLock(document)
  const target = getActiveNativeDialog() ?? document.body

  try {
    const result = await confirm.fire({
      background: theme.background,
      cancelButtonColor: theme.cancelButtonColor,
      color: theme.color,
      confirmButtonColor: theme.confirmButtonColor,
      showCancelButton: true,
      target,
      ...options,
      icon: options.icon === 'question' ? undefined : options.icon,
      willOpen: (popup) => {
        document.body.classList.add('swal2-iosfix')
        options.willOpen?.(popup)
      },
      didOpen: (popup) => {
        document.body.classList.remove('swal2-iosfix')
        reassertScrollLock(document)
        if (options.focusCancel !== false && (document.activeElement === popup || !popup.contains(document.activeElement))) {
          Swal.getCancelButton()?.focus({ preventScroll: true })
        }
        options.didOpen?.(popup)
      },
      didClose: () => {
        reassertScrollLock(document)
        options.didClose?.()
        queueMicrotask(flushPendingToast)
      },
    })

    return result.isConfirmed
  } finally {
    activeConfirmations = Math.max(0, activeConfirmations - 1)
    document.body.classList.remove('swal2-iosfix')
    overlay.release()
    releaseLock()
  }
}

export const alerts = {
  success: (message: AlertMessage) => showToast('success', message),
  error: (message: AlertMessage) => showToast('error', message),
  warning: (message: AlertMessage) => showToast('warning', message),
  info: (message: AlertMessage) => showToast('info', message),
  confirm: ask,
  confirmDelete: (
    itemName = 'item',
    text?: string,
    confirmButtonText = `Delete ${itemName.toLowerCase()}`,
    title = `Delete ${itemName.toLowerCase()}?`,
  ) =>
    ask({
      titleText: title,
      text: text ?? 'This action cannot be undone.',
      confirmButtonText,
      cancelButtonText: 'Cancel',
      confirmButtonColor: getAlertTheme().dangerButtonColor,
    }),
  confirmLogout: (onConfirm: () => Promise<boolean>) =>
    ask({
      title: 'Sign out?',
      text: 'You’ll need to sign in again to access your accounts on this device.',
      background: 'var(--sign-out-surface)',
      color: 'var(--sign-out-ink)',
      confirmButtonText: 'Sign out',
      confirmButtonColor: 'var(--color-red-700)',
      cancelButtonText: 'Cancel',
      customClass: { container: 'mobile-alert-confirm', popup: 'sign-out-confirmation' },
      showLoaderOnConfirm: true,
      loaderHtml: 'Signing out…',
      allowEscapeKey: () => !Swal.isLoading(),
      allowOutsideClick: () => !Swal.isLoading(),
      preConfirm: async () => {
        if (await onConfirm()) {
          pendingToast = null
          return true
        }
        Swal.showValidationMessage('Couldn’t sign out. Try again.')
        Swal.hideLoading()
        Swal.getCancelButton()?.focus({ preventScroll: true })
        return false
      },
    }),
}
