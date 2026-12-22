import { AppButton, ModalFrame } from '@/shared/ui'
import { appModalPanel } from '@/shared/ui/appDesignStyles'
import { fieldInput, fieldLabel, fieldError } from '@/shared/ui/fieldStyles'
import { zodResolver } from '@hookform/resolvers/zod'
import { AlertTriangle, ShieldAlert, Trash2 } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { useForm, useWatch } from 'react-hook-form'
import { useNavigate } from 'react-router'

import { useAuth } from '@/features/auth'
import { alerts } from '@/shared/lib/alert'
import type {
  DeleteAccountFormValues,
  DeleteUserDataFormValues,
} from '@/features/profile/model/profile.schema'
import {
  DELETE_USER_DATA_CONFIRMATION,
  deleteAccountFormSchema,
  deleteUserDataFormSchema,
} from '@/features/profile/model/profile.schema'

type DangerSectionProps = {
  googleReauthenticationComplete: boolean
  onGoogleReauthenticationHandled: () => void
  onDeleteAllData?: () => Promise<void>
}

export default function DangerSection({
  googleReauthenticationComplete,
  onGoogleReauthenticationHandled,
  onDeleteAllData,
}: DangerSectionProps) {
  const { user, deleteAccount, reauthenticateWithGoogleForDeletion } = useAuth()
  const navigate = useNavigate()
  const [deletingData, setDeletingData] = useState(false)
  const [showDeleteDataModal, setShowDeleteDataModal] = useState(false)
  const [deletingAccount, setDeletingAccount] = useState(false)
  const [reauthenticating, setReauthenticating] = useState(false)
  const [showDeleteModal, setShowDeleteModal] = useState(false)
  const handledGoogleReauthentication = useRef(false)

  const isGoogleUser =
    user?.app_metadata?.provider === 'google' ||
    user?.identities?.some((identity) => identity.provider === 'google')

  const {
    control: deleteDataControl,
    register: registerDeleteData,
    handleSubmit: handleSubmitDeleteData,
    formState: { errors: deleteDataErrors },
    reset: resetDeleteDataForm,
  } = useForm<DeleteUserDataFormValues>({
    resolver: zodResolver(deleteUserDataFormSchema),
    defaultValues: {
      confirmation: '',
    },
  })

  useEffect(() => {
    if (!showDeleteDataModal) {
      resetDeleteDataForm()
    }
  }, [showDeleteDataModal, resetDeleteDataForm])

  const {
    register: registerDelete,
    handleSubmit: handleSubmitDelete,
    watch: watchDelete,
    formState: { errors: deleteErrors },
    reset: resetDeleteForm,
  } = useForm<DeleteAccountFormValues>({
    resolver: zodResolver(deleteAccountFormSchema),
    defaultValues: {
      password: '',
    },
  })

  useEffect(() => {
    if (!showDeleteModal) {
      resetDeleteForm()
    }
  }, [showDeleteModal, resetDeleteForm])

  const deleteDataConfirmation = useWatch({
    control: deleteDataControl,
    name: 'confirmation',
  })
  const isDeleteDataConfirmed =
    deleteDataConfirmation.trim() === DELETE_USER_DATA_CONFIRMATION

  // eslint-disable-next-line react-hooks/incompatible-library
  const isPasswordEntered = !!watchDelete('password')

  const onConfirmDeleteAllData = useCallback(async () => {
    if (!onDeleteAllData) {
      return
    }

    setDeletingData(true)

    try {
      await onDeleteAllData()
      setShowDeleteDataModal(false)
      await alerts.success('All of your financial data has been deleted.')
    } catch (error) {
      await alerts.error(
        error instanceof Error
          ? error.message
          : 'Unable to delete your data. Please try again.',
      )
    } finally {
      setDeletingData(false)
    }
  }, [onDeleteAllData])

  const onDeleteAccount = useCallback(async (values?: DeleteAccountFormValues) => {
    setDeletingAccount(true)

    try {
      const { error } = await deleteAccount(values?.password)

      if (error) {
        await alerts.error(error.message)
      } else {
        setShowDeleteModal(false)
        await alerts.success('Your account has been deleted.')
        navigate('/login')
      }
    } finally {
      setDeletingAccount(false)
    }
  }, [deleteAccount, navigate])

  const confirmGoogleDeletion = useCallback(async () => {
    const confirmed = await alerts.confirmDelete(
      'Account',
      'Delete your account permanently? All bank cards, wallets, transactions, budgets, goals, and reports will be deleted.',
    )

    if (confirmed) {
      await onDeleteAccount()
    }
  }, [onDeleteAccount])

  useEffect(() => {
    if (
      !googleReauthenticationComplete ||
      handledGoogleReauthentication.current
    ) {
      return
    }

    handledGoogleReauthentication.current = true
    onGoogleReauthenticationHandled()
    void confirmGoogleDeletion()
  }, [
    confirmGoogleDeletion,
    googleReauthenticationComplete,
    onGoogleReauthenticationHandled,
  ])

  const handleDeleteTrigger = async () => {
    if (isGoogleUser) {
      const confirmed = await alerts.confirmDelete(
        'Verify with Google',
        'Continue to Google to verify your identity before permanently deleting this account.',
      )

      if (confirmed) {
        setReauthenticating(true)
        const { error } = await reauthenticateWithGoogleForDeletion()

        if (error) {
          setReauthenticating(false)
          await alerts.error(error.message)
        }
      }
    } else {
      setShowDeleteModal(true)
    }
  }

  return (
    <>
      <div className="space-y-5">
        <article className="pw-glass-card overflow-hidden rounded-[1.75rem] border-red-200/80 dark:border-red-950/60">
          <div className="flex flex-col items-center gap-4 p-6 text-center sm:flex-row sm:p-7 sm:text-left">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-red-500/12 text-red-700 dark:bg-red-400/15 dark:text-red-300">
              <Trash2 className="h-6 w-6" aria-hidden="true" />
            </div>
            <div>
              <h2 className="text-base font-semibold tracking-[-0.01em] text-slate-950 dark:text-white">
                Delete all data
              </h2>
              <p className="mt-1 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                Permanently delete all bank cards, digital wallets, transactions, debts, budgets, goals, monthly reports, custom categories, and shared-account links. Your login and profile stay intact. This action is irreversible.
              </p>
            </div>
          </div>

          <div className="flex items-center justify-center border-t border-red-100/80 bg-red-500/[0.03] px-6 py-4 sm:justify-end sm:px-7 dark:border-red-950/50 dark:bg-red-950/20">
            <AppButton
              type="button"
              variant="danger"
              onClick={() => setShowDeleteDataModal(true)}
              disabled={deletingData || deletingAccount || reauthenticating}
              className="w-full bg-red-700 text-white hover:bg-red-800 hover:text-white sm:w-auto dark:bg-red-700 dark:text-white dark:hover:bg-red-800 dark:hover:text-white motion-reduce:transform-none motion-reduce:transition-none"
            >
              Delete all my data
            </AppButton>
          </div>
        </article>

        <article className="pw-glass-card overflow-hidden rounded-[1.75rem] border-red-200/80 dark:border-red-950/60">
          <div className="flex flex-col items-center gap-4 p-6 text-center sm:flex-row sm:p-7 sm:text-left">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-red-500/12 text-red-700 dark:bg-red-400/15 dark:text-red-300">
              <ShieldAlert className="h-6 w-6" aria-hidden="true" />
            </div>
            <div>
              <h2 className="text-base font-semibold tracking-[-0.01em] text-slate-950 dark:text-white">
                Delete account
              </h2>
              <p className="mt-1 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                Permanently delete your profile and all associated data, including bank cards, digital wallets, and transaction histories. This action is irreversible.
              </p>
            </div>
          </div>

          <div className="flex items-center justify-center border-t border-red-100/80 bg-red-500/[0.03] px-6 py-4 sm:justify-end sm:px-7 dark:border-red-950/50 dark:bg-red-950/20">
            <AppButton
              type="button"
              variant="danger"
              onClick={handleDeleteTrigger}
              disabled={deletingData || deletingAccount || reauthenticating}
              className="w-full bg-red-700 text-white hover:bg-red-800 hover:text-white sm:w-auto dark:bg-red-700 dark:text-white dark:hover:bg-red-800 dark:hover:text-white motion-reduce:transform-none motion-reduce:transition-none"
            >
              {reauthenticating ? 'Opening Google...' : 'Delete my account'}
            </AppButton>
          </div>
        </article>
      </div>

      {showDeleteDataModal ? (
        <ModalFrame mobilePresentation="sheet" title="Delete all data" titleId="delete-user-data-title" closeLabel="Close delete data modal" onClose={() => setShowDeleteDataModal(false)} closeDisabled={deletingData} panelClassName={`${appModalPanel} max-w-md`} headerLeading={<AlertTriangle className="h-5 w-5 shrink-0 text-red-700 dark:text-red-300" aria-hidden="true" />} actions={
          <div className="flex flex-wrap justify-end gap-3">
            <AppButton type="button" variant="secondary" disabled={deletingData} onClick={() => setShowDeleteDataModal(false)}>Cancel</AppButton>
            <AppButton type="submit" form="delete-user-data-form" variant="danger" disabled={deletingData || !isDeleteDataConfirmed} className="bg-red-700 text-white hover:bg-red-800 hover:text-white dark:bg-red-700 dark:text-white dark:hover:bg-red-800 dark:hover:text-white">{deletingData ? 'Deleting...' : 'Delete all data'}</AppButton>
          </div>
        }>
          <form id="delete-user-data-form" onSubmit={handleSubmitDeleteData(() => onConfirmDeleteAllData())} className="space-y-6">
            <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-400">
              This permanently removes all of your accounts, transactions, debts, budgets, goals, monthly reports, custom categories, and shared-account links. Your PennyWings login and profile will remain active.
            </p>
            <div className="space-y-2">
              <label htmlFor="delete-user-data-confirmation" className={fieldLabel}>
                Type {DELETE_USER_DATA_CONFIRMATION} to confirm
              </label>
              <input id="delete-user-data-confirmation" autoComplete="off" type="text" placeholder={DELETE_USER_DATA_CONFIRMATION} {...registerDeleteData('confirmation')} aria-invalid={!!deleteDataErrors.confirmation} aria-describedby={deleteDataErrors.confirmation ? 'delete-user-data-confirmation-error' : undefined} className={fieldInput(!!deleteDataErrors.confirmation)} />
              {deleteDataErrors.confirmation ? <p id="delete-user-data-confirmation-error" aria-live="polite" className={fieldError}>{deleteDataErrors.confirmation.message}</p> : null}
            </div>
          </form>
        </ModalFrame>
      ) : null}

      {showDeleteModal ? (
        <ModalFrame mobilePresentation="sheet" title="Verify password" titleId="delete-account-title" closeLabel="Close verify modal" onClose={() => setShowDeleteModal(false)} closeDisabled={deletingAccount} panelClassName={`${appModalPanel} max-w-md`} headerLeading={<AlertTriangle className="h-5 w-5 shrink-0 text-red-700 dark:text-red-300" aria-hidden="true" />} actions={
          <div className="flex flex-wrap justify-end gap-3">
            <AppButton type="button" variant="secondary" disabled={deletingAccount} onClick={() => setShowDeleteModal(false)}>Cancel</AppButton>
            <AppButton type="submit" form="delete-account-form" variant="danger" disabled={deletingAccount || !isPasswordEntered} className="bg-red-700 text-white hover:bg-red-800 hover:text-white dark:bg-red-700 dark:text-white dark:hover:bg-red-800 dark:hover:text-white">{deletingAccount ? 'Deleting...' : 'Delete account'}</AppButton>
          </div>
        }>
          <form id="delete-account-form" onSubmit={handleSubmitDelete((values) => onDeleteAccount(values))} className="space-y-6">
            <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-400">For security, please enter your password to confirm deleting your PennyWings account.</p>
            <div className="space-y-2">
              <label htmlFor="delete-account-password" className={fieldLabel}>Password</label>
              <input id="delete-account-password" autoComplete="current-password" type="password" placeholder="••••••••" {...registerDelete('password')} aria-invalid={!!deleteErrors.password} aria-describedby={deleteErrors.password ? 'delete-account-password-error' : undefined} className={fieldInput(!!deleteErrors.password)} />
              {deleteErrors.password ? <p id="delete-account-password-error" aria-live="polite" className={fieldError}>{deleteErrors.password.message}</p> : null}
            </div>
          </form>
        </ModalFrame>
      ) : null}
    </>
  )
}
