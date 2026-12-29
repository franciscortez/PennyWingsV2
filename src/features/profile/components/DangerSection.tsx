import { AppButton, ModalFrame } from '@/shared/ui'
import { appModalPanel } from '@/shared/ui/appDesignStyles'
import { fieldInput, fieldLabel, fieldError } from '@/shared/ui/fieldStyles'
import { zodResolver } from '@hookform/resolvers/zod'
import { AlertTriangle } from 'lucide-react'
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
  const deletionPending = useRef(false)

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
    if (!onDeleteAllData || deletionPending.current) {
      return
    }

    deletionPending.current = true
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
      deletionPending.current = false
      setDeletingData(false)
    }
  }, [onDeleteAllData])

  const onDeleteAccount = useCallback(async (values?: DeleteAccountFormValues) => {
    if (deletionPending.current) return
    deletionPending.current = true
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
      deletionPending.current = false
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
        'Continue to Google',
        'Verify with Google?',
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
      <div className="profile-panel profile-removal">
        <article>
          <h2>Delete all data</h2>
          <p>Keep your login and profile. Permanently remove bank cards, wallets, transactions, debts, budgets, goals, monthly reports, custom categories and shared-account links.</p>
          <AppButton
            type="button"
            variant="danger"
            onClick={event => {
              event.currentTarget.focus()
              setShowDeleteDataModal(true)
            }}
            disabled={deletingData || deletingAccount || reauthenticating}
          >
            Delete all my data
          </AppButton>
        </article>
        <article>
          <h2>Delete account</h2>
          <p>Permanently remove your login, profile and all associated financial data. This cannot be undone.</p>
          <AppButton
            type="button"
            variant="danger"
            onClick={event => {
              event.currentTarget.focus()
              void handleDeleteTrigger()
            }}
            disabled={deletingData || deletingAccount || reauthenticating}
          >
            {reauthenticating ? 'Opening Google…' : 'Delete my account'}
          </AppButton>
        </article>
      </div>

      {showDeleteDataModal ? (
        <ModalFrame mobilePresentation="sheet" title="Delete all data" titleId="delete-user-data-title" closeLabel="Close delete data modal" onClose={() => { if (!deletionPending.current) setShowDeleteDataModal(false) }} closeDisabled={deletingData} panelClassName={`${appModalPanel} profile-dialog max-w-md`} headerLeading={<AlertTriangle className="h-5 w-5 shrink-0 text-red-700 dark:text-red-300" aria-hidden="true" />} actions={
          <div className="flex flex-wrap justify-end gap-3">
            <AppButton type="button" variant="secondary" disabled={deletingData} onClick={() => setShowDeleteDataModal(false)}>Cancel</AppButton>
            <AppButton type="submit" form="delete-user-data-form" variant="danger" disabled={deletingData || !isDeleteDataConfirmed} className="bg-red-700 text-white hover:bg-red-800 hover:text-white dark:bg-red-700 dark:text-white dark:hover:bg-red-800 dark:hover:text-white">{deletingData ? 'Deleting...' : 'Delete all data'}</AppButton>
          </div>
        }>
          <form method="post" id="delete-user-data-form" onSubmit={handleSubmitDeleteData(() => onConfirmDeleteAllData())} className="space-y-4">
            <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-400">
              You’ll keep your login and profile. Your accounts, transactions, debts, budgets, goals, monthly reports, custom categories and shared-account links will be permanently deleted.
            </p>
            <div className="space-y-2">
              <label htmlFor="delete-user-data-confirmation" className={fieldLabel}>
                Type {DELETE_USER_DATA_CONFIRMATION} to confirm
              </label>
              <input id="delete-user-data-confirmation" autoComplete="off" spellCheck={false} autoCapitalize="characters" autoCorrect="off" type="text" placeholder={DELETE_USER_DATA_CONFIRMATION} {...registerDeleteData('confirmation')} aria-invalid={!!deleteDataErrors.confirmation} aria-describedby={deleteDataErrors.confirmation ? 'delete-user-data-confirmation-error' : undefined} className={fieldInput(!!deleteDataErrors.confirmation)} />
              {deleteDataErrors.confirmation ? <p id="delete-user-data-confirmation-error" aria-live="polite" className={fieldError}>{deleteDataErrors.confirmation.message}</p> : null}
            </div>
          </form>
        </ModalFrame>
      ) : null}

      {showDeleteModal ? (
        <ModalFrame mobilePresentation="sheet" title="Verify password" titleId="delete-account-title" closeLabel="Close verify modal" onClose={() => { if (!deletionPending.current) setShowDeleteModal(false) }} closeDisabled={deletingAccount} panelClassName={`${appModalPanel} profile-dialog max-w-md`} headerLeading={<AlertTriangle className="h-5 w-5 shrink-0 text-red-700 dark:text-red-300" aria-hidden="true" />} actions={
          <div className="flex flex-wrap justify-end gap-3">
            <AppButton type="button" variant="secondary" disabled={deletingAccount} onClick={() => setShowDeleteModal(false)}>Cancel</AppButton>
            <AppButton type="submit" form="delete-account-form" variant="danger" disabled={deletingAccount || !isPasswordEntered} className="bg-red-700 text-white hover:bg-red-800 hover:text-white dark:bg-red-700 dark:text-white dark:hover:bg-red-800 dark:hover:text-white">{deletingAccount ? 'Deleting...' : 'Delete account'}</AppButton>
          </div>
        }>
          <form method="post" id="delete-account-form" onSubmit={handleSubmitDelete((values) => onDeleteAccount(values))} className="space-y-4">
            <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-400">Deleting your account permanently removes your login, profile and financial data. Enter your password to confirm.</p>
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
