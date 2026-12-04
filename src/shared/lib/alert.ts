import Swal, { type SweetAlertIcon, type SweetAlertOptions } from 'sweetalert2'
import 'sweetalert2/dist/sweetalert2.min.css'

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
  confirmButtonColor: '#be185d',
  dangerButtonColor: '#be123c',
  iconColor: '#be185d',
}

const darkTheme = {
  background: '#0f172a',
  cancelButtonColor: '#475569',
  color: '#e2e8f0',
  confirmButtonColor: '#db2777',
  dangerButtonColor: '#e11d48',
  iconColor: '#f472b6',
}

const normalizeMessage = (message: AlertMessage) =>
  typeof message === 'string' ? { title: message } : message

const getAlertTheme = () =>
  document.documentElement.classList.contains('dark') ? darkTheme : lightTheme

const toastClasses = {
  container: 'mobile-alert-toast',
  popup: 'rounded-2xl border border-pink-50 shadow-lg dark:border-slate-800',
}

const confirmClasses = {
  container: 'mobile-alert-confirm',
  popup: 'rounded-[2.5rem] border border-pink-50 p-8 shadow-lg dark:border-slate-800',
  title: 'mb-2 text-2xl font-black tracking-tight',
  htmlContainer: 'mb-4 text-base font-medium opacity-80',
  confirmButton: 'mr-2 rounded-2xl px-8 py-4 text-sm font-black uppercase',
  cancelButton: 'rounded-2xl px-6 py-4 text-sm font-black uppercase',
}

const toast = Swal.mixin({
  toast: true,
  position: 'top-end',
  showConfirmButton: false,
  timer: 2500,
  timerProgressBar: false,
  customClass: toastClasses,
})

const confirm = Swal.mixin({
  reverseButtons: false,
  customClass: confirmClasses,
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

const showToast = (icon: SweetAlertIcon, message: AlertMessage) => {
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
      willOpen: (popup) => {
        document.body.classList.add('swal2-iosfix')
        options.willOpen?.(popup)
      },
      didOpen: (popup) => {
        document.body.classList.remove('swal2-iosfix')
        reassertScrollLock(document)
        options.didOpen?.(popup)
      },
      didClose: () => {
        reassertScrollLock(document)
        options.didClose?.()
      },
    })

    return result.isConfirmed
  } finally {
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
  confirmDelete: (itemName = 'item', text?: string, confirmButtonText = 'Yes, Delete It') =>
    ask({
      title: `Delete ${itemName}?`,
      text: text ?? 'Every penny counts! This action cannot be undone.',
      icon: 'warning',
      confirmButtonText,
      cancelButtonText: 'Cancel',
      confirmButtonColor: getAlertTheme().dangerButtonColor,
      focusCancel: true,
      focusConfirm: false,
      didOpen: () => {
        Swal.getCancelButton()?.focus()
      },
    }),
  confirmLogout: () =>
    ask({
      title: 'Wait! Leaving?',
      text: 'Are you sure you want to sign out?',
      icon: 'warning',
      confirmButtonText: 'Yes, Log Me Out',
      cancelButtonText: 'Cancel',
    }),
}
