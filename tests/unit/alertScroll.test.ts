import { waitFor } from '@testing-library/react'
import Swal from 'sweetalert2'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { alerts } from '@/shared/lib/alert'
import { getOverlayCount, registerOverlay } from '@/shared/lib/overlayStack'
import {
  acquireScrollLock,
  getScrollLockOwnerCount,
} from '@/shared/lib/scrollLock'
import {
  resetDocumentStyles,
  stubScrollEnvironment,
} from '../helpers/scrollEnvironment'

describe('alert scroll lock and overlay integration', () => {
  beforeEach(() => {
    resetDocumentStyles()
    stubScrollEnvironment()
  })

  afterEach(() => {
    Swal.close()
    resetDocumentStyles()
    vi.restoreAllMocks()
  })

  it('acquires a scroll lock and registers as overlay when confirming, releasing on cancel', async () => {
    expect(getScrollLockOwnerCount()).toBe(0)
    expect(getOverlayCount()).toBe(0)

    const confirmPromise = alerts.confirm({
      title: 'Confirm action?',
      text: 'Are you sure?',
    })

    expect(getScrollLockOwnerCount()).toBe(1)
    expect(getOverlayCount()).toBe(1)
    expect(document.body.style.position).toBe('fixed')

    Swal.clickCancel()
    const result = await confirmPromise

    expect(result).toBe(false)
    expect(getScrollLockOwnerCount()).toBe(0)
    expect(getOverlayCount()).toBe(0)
    expect(document.body.style.position).toBe('')
  })

  it('keeps the page locked when closed underneath an existing modal owner', async () => {
    const modalOverlay = registerOverlay(document)
    const releaseModalLock = acquireScrollLock(document)

    expect(getScrollLockOwnerCount()).toBe(1)
    expect(getOverlayCount()).toBe(1)
    expect(modalOverlay.isTopmost()).toBe(true)

    const confirmPromise = alerts.confirmDelete('Member', 'Remove this member?')

    // Alert joins the lock and becomes topmost
    expect(getScrollLockOwnerCount()).toBe(2)
    expect(getOverlayCount()).toBe(2)
    expect(modalOverlay.isTopmost()).toBe(false)

    Swal.clickConfirm()
    const result = await confirmPromise

    expect(result).toBe(true)
    // Alert released, but modal remains locked and is topmost again
    expect(getScrollLockOwnerCount()).toBe(1)
    expect(getOverlayCount()).toBe(1)
    expect(modalOverlay.isTopmost()).toBe(true)
    expect(document.body.style.position).toBe('fixed')

    releaseModalLock()
    modalOverlay.release()

    expect(getScrollLockOwnerCount()).toBe(0)
    expect(getOverlayCount()).toBe(0)
    expect(document.body.style.position).toBe('')
  })

  it('focuses cancel button and uses AA contrast colors on confirmDelete in light mode', async () => {
    const confirmPromise = alerts.confirmDelete('Debt', 'Delete this debt?')

    const cancelButton = Swal.getCancelButton()
    const confirmButton = Swal.getConfirmButton()

    await waitFor(() => {
      expect(document.activeElement).toBe(cancelButton)
    })
    expect(cancelButton?.style.getPropertyValue('--swal2-cancel-button-background-color')).toBe('#475569')
    expect(confirmButton?.style.getPropertyValue('--swal2-confirm-button-background-color')).toBe('#be123c')

    Swal.clickCancel()
    await expect(confirmPromise).resolves.toBe(false)
  })

  it('preserves focus when the user tabs to confirm before the open callback runs', async () => {
    let didOpen!: () => void
    const opened = new Promise<void>(resolve => { didOpen = resolve })
    const choice = alerts.confirm({ title: 'Continue?', didOpen })
    const confirm = Swal.getConfirmButton()
    confirm?.focus()
    await opened
    expect(document.activeElement).toBe(confirm)
    Swal.clickCancel()
    await expect(choice).resolves.toBe(false)
  })

  it('promotes toast container to top layer via popover API while keeping it in body', async () => {
    const showPopover = vi.fn()
    const proto = HTMLElement.prototype as HTMLElement & { showPopover?: () => void }
    const originalShowPopover = proto.showPopover
    proto.showPopover = showPopover

    try {
      alerts.error('Insufficient balance')
      const container = document.querySelector('body > .swal2-container')

      expect(container).not.toBeNull()
      await waitFor(() => {
        expect(container?.getAttribute('popover')).toBe('manual')
        expect(showPopover).toHaveBeenCalledTimes(1)
      })
    } finally {
      proto.showPopover = originalShowPopover
    }
  })

  it('mounts confirmation dialogs inside an open native dialog when present', async () => {
    const nativeDialog = document.createElement('dialog')
    nativeDialog.setAttribute('data-native-modal', '')
    nativeDialog.setAttribute('open', '')
    document.body.appendChild(nativeDialog)

    try {
      const confirmPromise = alerts.confirm({
        title: 'Confirm inside modal?',
      })

      expect(nativeDialog.querySelector('.swal2-container')).not.toBeNull()
      Swal.clickCancel()
      await expect(confirmPromise).resolves.toBe(false)
    } finally {
      nativeDialog.remove()
    }
  })

  it('keeps sign-out confirmation active when a background error toast fires during pending sign-out, cleans up, and shows deferred toast on cancel', async () => {
    let resolveSignOut!: (value: boolean) => void
    const onConfirm = vi.fn(() => new Promise<boolean>((resolve) => {
      resolveSignOut = resolve
    }))
    const duplicateConfirm = vi.fn(async () => true)

    const confirmPromise = alerts.confirmLogout(onConfirm)
    expect(getScrollLockOwnerCount()).toBe(1)
    expect(getOverlayCount()).toBe(1)

    Swal.clickConfirm()
    await waitFor(() => {
      expect(onConfirm).toHaveBeenCalledTimes(1)
      expect(Swal.isLoading()).toBe(true)
    })

    alerts.error('Failed to load accounts')

    try {
      expect(Swal.isLoading()).toBe(true)
      expect(document.querySelector('.sign-out-confirmation')).not.toBeNull()
      expect(document.querySelector('.swal2-toast')).toBeNull()

      await expect(alerts.confirmLogout(duplicateConfirm)).resolves.toBe(false)
      expect(duplicateConfirm).not.toHaveBeenCalled()
      expect(Swal.isLoading()).toBe(true)
    } finally {
      resolveSignOut(false)
    }

    await waitFor(() => {
      expect(Swal.isLoading()).toBe(false)
      expect(Swal.getValidationMessage()?.textContent).toBe('Couldn’t sign out. Try again.')
    })
    expect(document.activeElement).toBe(Swal.getCancelButton())
    expect(document.querySelector('.swal2-toast')).toBeNull()

    Swal.clickCancel()
    await expect(confirmPromise).resolves.toBe(false)
    expect(getScrollLockOwnerCount()).toBe(0)
    expect(getOverlayCount()).toBe(0)
    expect(document.body.style.position).toBe('')

    await waitFor(() => {
      expect(document.querySelector('.swal2-toast')).not.toBeNull()
      expect(Swal.getTitle()?.innerText).toBe('Failed to load accounts')
    })
  })

  it('discards deferred background toast when sign-out succeeds on retry and releases overlay and scroll lock', async () => {
    let attempt = 0
    let resolveFirst!: (value: boolean) => void
    const onConfirm = vi.fn(() => {
      attempt += 1
      if (attempt === 1) {
        return new Promise<boolean>((resolve) => {
          resolveFirst = resolve
        })
      }
      return Promise.resolve(true)
    })

    const confirmPromise = alerts.confirmLogout(onConfirm)
    Swal.clickConfirm()
    await waitFor(() => {
      expect(onConfirm).toHaveBeenCalledTimes(1)
    })

    alerts.error('Background query failed')
    resolveFirst(false)

    await waitFor(() => {
      expect(Swal.getValidationMessage()?.textContent).toBe('Couldn’t sign out. Try again.')
      expect(document.activeElement).toBe(Swal.getCancelButton())
    })

    Swal.clickConfirm()
    await expect(confirmPromise).resolves.toBe(true)
    expect(onConfirm).toHaveBeenCalledTimes(2)
    expect(getScrollLockOwnerCount()).toBe(0)
    expect(getOverlayCount()).toBe(0)
    expect(document.body.style.position).toBe('')

    await new Promise((resolve) => setTimeout(resolve, 150))
    expect(document.querySelector('.swal2-toast')).toBeNull()
  })

  it('focuses Cancel immediately after a failed sign-out confirmation even when popup held focus', async () => {
    const onConfirm = vi.fn(async () => false)
    const confirmPromise = alerts.confirmLogout(onConfirm)

    await waitFor(() => {
      expect(document.activeElement).toBe(Swal.getCancelButton())
    })
    Swal.getPopup()?.focus()
    expect(document.activeElement).toBe(Swal.getPopup())
    Swal.clickConfirm()

    await waitFor(() => {
      expect(Swal.getValidationMessage()?.textContent).toBe('Couldn’t sign out. Try again.')
    })
    expect(document.activeElement).toBe(Swal.getCancelButton())

    Swal.clickCancel()
    await expect(confirmPromise).resolves.toBe(false)
  })
})
