import { Check } from 'lucide-react'
import { useState } from 'react'
import type { FormEvent } from 'react'

import { AppButton } from '@/shared/ui/Button'
import { fieldInput, fieldLabel, fieldError, fieldHint } from '@/shared/ui/fieldStyles'
import { AccountColorChoices } from '@/features/accounts/components/AccountColorChoices'
import { AccountLogoChip } from './AccountLogoChip'
import { ProviderChoices } from './ProviderChoices'
import { getAccountLogo } from '@/features/accounts/lib/bankLogos'
import { accountModalPanel } from '@/features/accounts/lib/accountStyles'
import { ModalFrame } from '@/shared/ui/ModalFrame'
import { BankCardFace } from '@/features/accounts/components/BankCardFace'
import { MoneyNoteFace } from '@/features/accounts/components/MoneyNoteFace'
import {
  buildCustomCardDesign,
  getAccountCardDesign,
  getDesignForProvider,
  getNoteSerial,
  noteColors,
} from '@/features/accounts/lib/bankCardDesigns'
import { accountColors, cardTypeOptions, walletTypeOptions } from '@/features/accounts/lib/accountOptions'
import type { Account, AccountUpdateValues } from '@/features/accounts/model/accounts.types'
import { accountUpdateSchema } from '@/features/accounts/model/accounts.schema'
import './editAccount.css'

type EditAccountModalProps = {
  account: Account
  saving: boolean
  onClose: () => void
  onUpdate: (values: AccountUpdateValues) => Promise<boolean>
}

const walletLabels = walletTypeOptions.map(option => option.label)
const accountKinds = { card: 'Bank card', wallet: 'E-wallet', cash: 'Cash on hand', lent: 'Lent money' }

const textColorOptions = [
  { label: 'White', value: '#ffffff' },
  { label: 'Dark Slate', value: '#0f172a', dark: true },
  { label: 'Soft Pink', value: '#fce7f3' },
]

export function EditAccountModal({
  account,
  onClose,
  onUpdate,
  saving,
}: EditAccountModalProps) {
  const [name, setName] = useState(account.name)
  const [accountType, setAccountType] = useState(account.accountType)
  const [lastFour, setLastFour] = useState(account.lastFour ?? '')
  const [accountIdentifier, setAccountIdentifier] = useState(
    account.accountIdentifier ?? '',
  )
  const [color, setColor] = useState(account.color || accountColors[0].value)
  const [textColor, setTextColor] = useState(account.textColor || textColorOptions[0].value)
  const [errors, setErrors] = useState<Record<string, string>>({})

  const isCard = account.kind === 'card'
  const isDirectAccount = account.kind === 'cash' || account.kind === 'lent'
  const isBankCard = !isDirectAccount
  const changedWallet = account.kind === 'wallet' && accountType !== account.accountType
  const selectedWallet = walletTypeOptions.find(option => option.value === accountType)
  const previewAccount = { accountType, color, kind: account.kind, name }
  const detectedDesign = changedWallet
    ? getDesignForProvider(accountType)
    : getAccountCardDesign(previewAccount)
  const logo = isCard ? getAccountLogo(previewAccount) : null
  const changeWallet = (label: string) => {
    const nextType = walletTypeOptions.find(option => option.label === label)?.value
    if (!nextType) return
    const previousBrand = getDesignForProvider(account.accountType)
    if (nextType === account.accountType && previousBrand) {
      setColor(account.color || accountColors[0].value)
      setTextColor(account.textColor || textColorOptions[0].value)
    } else if (nextType === 'other' && previousBrand?.primary.toLowerCase() === color.toLowerCase()) {
      setColor(accountColors[0].value)
      setTextColor(accountColors[0].text)
    }
    setAccountType(nextType)
  }

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()

    if (saving) return

    const rawValues: AccountUpdateValues = {
      accountIdentifier: isCard ? undefined : accountIdentifier,
      accountType: isDirectAccount ? account.kind : accountType,
      color: isDirectAccount
        ? noteColors[account.kind === 'lent' ? 'lent' : 'cash']
        : changedWallet && detectedDesign
          ? detectedDesign.primary
          : color,
      kind: account.kind,
      lastFour: isCard ? lastFour : undefined,
      name,
      textColor: isDirectAccount
        ? textColorOptions[0].value
        : changedWallet && detectedDesign
          ? detectedDesign.text
          : textColor,
    }

    const validationResult = accountUpdateSchema.safeParse(rawValues)

    if (!validationResult.success) {
      const formattedErrors: Record<string, string> = {}

      for (const issue of validationResult.error.issues) {
        const fieldName = issue.path[0]
        if (typeof fieldName === 'string' && !formattedErrors[fieldName]) {
          formattedErrors[fieldName] = issue.message
        }
      }

      setErrors(formattedErrors)
      const form = event.currentTarget
      const firstInvalid = Array.from(form.elements).find(
        field => field instanceof HTMLInputElement && formattedErrors[field.name],
      )
      if (firstInvalid instanceof HTMLInputElement) firstInvalid.focus()
      return
    }

    setErrors({})
    await onUpdate(validationResult.data as AccountUpdateValues)
  }

  const formId = 'edit-account-form'

  return (
    <ModalFrame
      mobilePresentation="sheet"
      actions={
        <div className="edit-account-actions">
          <AppButton
            type="button"
            variant="secondary"
            onClick={onClose}
            disabled={saving}
            className="min-w-0 whitespace-normal px-3"
          >
            Cancel
          </AppButton>
          <AppButton
            type="submit"
            form={formId}
            disabled={saving}
            className="min-w-0 whitespace-normal px-3"
          >
            {saving ? 'Saving...' : 'Save Changes'}
          </AppButton>
        </div>
      }
      backdrop="none"
      closeDisabled={saving}
      closeLabel="Close edit account"
      description={accountKinds[account.kind]}
      headerLeading={logo ? (
        <span className="hidden sm:flex"><AccountLogoChip logo={logo} fallback={null} /></span>
      ) : undefined}
      onClose={onClose}
      overlayClassName="z-50 bg-slate-950/60"
      panelClassName={`${accountModalPanel} account-wizard edit-account max-w-md`}
      title="Edit Account"
      titleId="edit-account-title"
    >
      <form
        id={formId}
        onSubmit={handleSubmit}
        onChange={event => {
          const input = event.target
          if (input instanceof HTMLInputElement && errors[input.name]) {
            setErrors({ ...errors, [input.name]: '' })
          }
        }}
        noValidate
        aria-busy={saving}
      >
        <fieldset className="min-w-0 space-y-5" disabled={saving}>
          <div>
            <label
              htmlFor="account-name-input"
              className={`mb-2 block ${fieldLabel}`}
            >
              Account Name
            </label>
            <input
              id="account-name-input"
              name="name"
              required
              aria-invalid={Boolean(errors.name)}
              aria-describedby={errors.name ? 'account-name-input-error' : undefined}
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className={fieldInput(Boolean(errors.name), 'min-w-0 px-4')}
              placeholder="e.g. BDO Savings, GCash"
            />
            {errors.name ? (
              <p id="account-name-input-error" className={fieldError} role="alert">{errors.name}</p>
            ) : null}
          </div>

          {!isDirectAccount ? (
            <fieldset
              className="min-w-0"
              aria-invalid={Boolean(errors.accountType)}
              aria-describedby={errors.accountType ? 'account-type-error' : undefined}
            >
              <legend className={`mb-2 ${fieldLabel}`}>Account Type</legend>
              {isCard ? (
                <div className="edit-account-types">
                  {cardTypeOptions.map(option => (
                    <label key={option.value}>
                      <input
                        type="radio"
                        name="accountType"
                        value={option.value}
                        checked={accountType === option.value}
                        onChange={() => setAccountType(option.value)}
                      />
                      <span>{option.label}</span>
                    </label>
                  ))}
                </div>
              ) : (
                <ProviderChoices
                  name="accountType"
                  providers={walletLabels}
                  value={selectedWallet?.label ?? ''}
                  onChange={changeWallet}
                />
              )}
              {errors.accountType ? (
                <p id="account-type-error" className={fieldError} role="alert">{errors.accountType}</p>
              ) : null}
            </fieldset>
          ) : null}

          {isCard ? (
            <div>
              <label
                htmlFor="last-four-input"
                className={`mb-2 block ${fieldLabel}`}
              >
                Card Last 4 Digits (Optional)
              </label>
              <input
                id="last-four-input"
                name="lastFour"
                inputMode="numeric"
                autoComplete="off"
                aria-invalid={Boolean(errors.lastFour)}
                aria-describedby={errors.lastFour ? 'last-four-input-error' : undefined}
                type="text"
                maxLength={4}
                value={lastFour}
                onChange={(e) => setLastFour(e.target.value.replace(/\D/g, ''))}
                className={fieldInput(Boolean(errors.lastFour), 'min-w-0 px-4 tabular-nums tracking-widest')}
                placeholder="1234"
              />
              {errors.lastFour ? (
                <p id="last-four-input-error" className={fieldError} role="alert">
                  {errors.lastFour}
                </p>
              ) : null}
            </div>
          ) : !isDirectAccount ? (
            <div>
              <label
                htmlFor="account-identifier-input"
                className={`mb-2 block ${fieldLabel}`}
              >
                Account Identifier (Optional)
              </label>
              <input
                id="account-identifier-input"
                name="accountIdentifier"
                autoComplete="off"
                aria-invalid={Boolean(errors.accountIdentifier)}
                aria-describedby={errors.accountIdentifier ? 'account-identifier-input-error' : undefined}
                type="text"
                value={accountIdentifier}
                onChange={(e) => setAccountIdentifier(e.target.value)}
                className={fieldInput(Boolean(errors.accountIdentifier), 'min-w-0 px-4')}
                placeholder="Mobile number or account ID"
              />
              {errors.accountIdentifier ? (
                <p id="account-identifier-input-error" className={fieldError} role="alert">
                  {errors.accountIdentifier}
                </p>
              ) : null}
            </div>
          ) : null}

          {isBankCard ? (
            <div className="edit-account-preview">
              <h3 className={`mb-2 block ${fieldLabel}`}>
                {detectedDesign ? 'Official Card Design' : 'Card Preview'}
              </h3>
              <div data-account-artwork>
                <BankCardFace
                  className="aspect-[8/5] w-full"
                  design={detectedDesign ?? buildCustomCardDesign(color, textColor)}
                  holderName={name}
                  numberLine={
                    isCard
                      ? `••••  ••••  ••••  ${lastFour || '••••'}`
                      : accountIdentifier || '••••  ••••  ••••  ••••'
                  }
                  typeLabel={
                    isCard
                      ? accountType.charAt(0).toUpperCase() + accountType.slice(1)
                      : 'Wallet'
                  }
                />
              </div>
              {detectedDesign ? (
                <p className={fieldHint}>
                  The {detectedDesign.wordmark} design uses fixed colors.
                </p>
              ) : null}
            </div>
          ) : (
            <div className="edit-account-preview">
              <h3 className={`mb-2 block ${fieldLabel}`}>
                Note Preview
              </h3>
              <div data-account-artwork>
                <MoneyNoteFace
                  className="aspect-[8/5] w-full"
                  serial={getNoteSerial(
                    account.kind === 'lent' ? 'lent' : 'cash',
                    account.id,
                  )}
                  subtitle={
                    account.kind === 'lent' ? 'Money lent out' : 'Cash on hand'
                  }
                  title={name}
                  variant={account.kind === 'lent' ? 'lent' : 'cash'}
                />
              </div>
              <p className={fieldHint}>
                {account.kind === 'lent' ? 'Lent money' : 'Cash'} accounts have a fixed design.
              </p>
            </div>
          )}

          {!detectedDesign && !isDirectAccount ? (
            <AccountColorChoices
              label="Account Card Theme"
              value={color}
              onChange={option => {
                setColor(option.value)
                if (option.text) setTextColor(option.text)
              }}
            />
          ) : null}

          {!detectedDesign && !isDirectAccount ? (
            <fieldset className="min-w-0">
              <legend className={`mb-2 ${fieldLabel}`}>Card Text Color</legend>
              <div className="edit-account-ink">
                {textColorOptions.map(option => {
                  const active = textColor.toLowerCase() === option.value.toLowerCase()
                  return (
                    <button
                      key={option.value}
                      type="button"
                      onClick={() => setTextColor(option.value)}
                      aria-pressed={active}
                    >
                      <span
                        className="grid size-5 shrink-0 place-items-center rounded-full border border-slate-500"
                        style={{ backgroundColor: option.value }}
                        aria-hidden="true"
                      >
                        {active && <Check size={14} strokeWidth={3} className={option.dark ? 'text-white' : 'text-slate-950'} />}
                      </span>
                      <span>{option.label}</span>
                    </button>
                  )
                })}
              </div>
            </fieldset>
          ) : null}
        </fieldset>
      </form>
    </ModalFrame>
  )
}
