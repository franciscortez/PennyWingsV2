import { zodResolver } from '@hookform/resolvers/zod'
import { MoneyInput } from '@/shared/ui/MoneyInput'
import { ArrowLeft, Banknote, Check, HandCoins, Landmark, Smartphone, Wallet, type LucideIcon } from 'lucide-react'
import { ProviderChoices } from './ProviderChoices'
import { memo, useCallback, useEffect, useRef, useState } from 'react'
import {
  useForm,
  type FieldErrors,
  type FieldPath,
  type FieldPathValue,
} from 'react-hook-form'
import { z } from 'zod'

import { AccountColorChoices } from '@/features/accounts/components/AccountColorChoices'
import { AppButton } from '@/shared/ui/Button'
import { fieldInput, fieldLabel, fieldError } from '@/shared/ui/fieldStyles'
import { textMuted } from '@/shared/ui/surfaces'
import { accountModalPanel } from '@/features/accounts/lib/accountStyles'
import { ModalFrame } from '@/shared/ui/ModalFrame'

import type { AccountColor, AccountCreateValues } from '@/features/accounts/model/accounts.types'
import { BankCardFace } from '@/features/accounts/components/BankCardFace'
import { MoneyNoteFace } from '@/features/accounts/components/MoneyNoteFace'
import {
  buildCustomCardDesign,
  getDesignForProvider,
  noteColors,
} from '@/features/accounts/lib/bankCardDesigns'
import {
  accountColors,
  digitalBankOptions,
  eWalletProviderOptions,
  traditionalBankOptions,
} from '@/features/accounts/lib/accountOptions'
import { accountSchema } from '@/features/accounts/model/accounts.schema'

type AccountCreationWizardProps = {
  hasCashAccount: boolean
  saving: boolean
  onClose: () => void
  onCreate: (values: AccountCreateValues) => Promise<boolean>
}

type SetupType = 'traditional' | 'digital' | 'ewallet' | 'cash' | 'lent'
type Step = 1 | 2 | 3

type WizardForm = {
  accountName: string
  balance: string
  color: AccountColor
  provider: string
  setupType: SetupType | ''
}

const initialForm: WizardForm = {
  accountName: '',
  balance: '',
  color: accountColors[0],
  provider: '',
  setupType: '',
}

const wizardSchema = z
  .object({
    accountName: z.string(),
    balance: z.string(),
    color: z.custom<AccountColor>(),
    provider: z.string(),
    setupType: z.enum(['', 'traditional', 'digital', 'ewallet', 'cash', 'lent']),
  })
  .superRefine((form, context) => {
    if (!form.setupType) {
      context.addIssue({
        code: 'custom',
        message: 'Choose an account type.',
        path: ['setupType'],
      })
      return
    }

    if (!isDirectSetupType(form.setupType) && !form.provider) {
      context.addIssue({
        code: 'custom',
        message: 'Choose a bank or wallet provider.',
        path: ['provider'],
      })
      return
    }

    const result = buildCreateValues(form)
    if (result.success) return

    for (const issue of result.error.issues) {
      const field = issue.path[0]
      const path =
        field === 'name'
          ? ['accountName']
          : field === 'balance'
            ? ['balance']
            : field === 'color' || field === 'textColor'
              ? ['color']
              : field === 'accountType' || field === 'kind'
                ? ['provider']
                : ['accountName']

      context.addIssue({ code: 'custom', message: issue.message, path })
    }
  })

const accountTypes: Array<{
  icon: LucideIcon
  id: SetupType
  label: string
}> = [
  { id: 'traditional', label: 'Traditional Bank', icon: Landmark },
  { id: 'digital', label: 'Digital Bank', icon: Smartphone },
  { id: 'ewallet', label: 'E-Wallet', icon: Wallet },
  { id: 'cash', label: 'Cash on Hand', icon: Banknote },
  { id: 'lent', label: 'Lent Money', icon: HandCoins },
]

const directSetupTypes = ['cash', 'lent'] as const

const isDirectSetupType = (
  setupType: SetupType | '',
): setupType is (typeof directSetupTypes)[number] =>
  directSetupTypes.includes(setupType as (typeof directSetupTypes)[number])

const providerOptions: Record<Exclude<SetupType, 'cash' | 'lent'>, string[]> = {
  digital: digitalBankOptions,
  ewallet: eWalletProviderOptions,
  traditional: traditionalBankOptions,
}

const formatProviderValue = (value: string) =>
  value.toLowerCase().replace(/\s+/g, '')

const getWizardDesign = (form: Pick<WizardForm, 'provider' | 'setupType'>) =>
  form.setupType && !isDirectSetupType(form.setupType)
    ? getDesignForProvider(form.provider)
    : null

function buildCreateValues(form: WizardForm) {
  const design = getWizardDesign(form)
  const name =
    form.setupType === 'cash'
      ? 'Cash on Hand'
      : form.setupType === 'lent'
        ? form.accountName.trim()
        : form.accountName.trim() || form.provider
  const accountType =
    form.setupType === 'cash'
      ? 'cash'
      : form.setupType === 'lent'
        ? 'lent'
        : form.setupType === 'ewallet'
          ? formatProviderValue(form.provider)
          : form.setupType === 'traditional'
            ? 'savings'
            : 'debit'
  const kind =
    form.setupType === 'cash'
      ? 'cash'
      : form.setupType === 'lent'
        ? 'lent'
        : form.setupType === 'ewallet'
          ? 'wallet'
          : 'card'

  const noteKind =
    form.setupType === 'cash' || form.setupType === 'lent'
      ? form.setupType
      : null

  return accountSchema.safeParse({
    accountType,
    balance: form.balance,
    color: design
      ? design.primary
      : noteKind
        ? noteColors[noteKind]
        : form.color.value,
    kind,
    name,
    textColor: design ? design.text : noteKind ? '#ffffff' : form.color.text,
  })
}

export function AccountCreationWizard({
  hasCashAccount,
  onClose,
  onCreate,
  saving,
}: AccountCreationWizardProps) {
  const [step, setStep] = useState<Step>(1)
  const {
    clearErrors,
    formState: { errors },
    handleSubmit: handleWizardSubmit,
    setValue,
    trigger,
    watch,
  } = useForm<WizardForm>({
    defaultValues: initialForm,
    resolver: zodResolver(wizardSchema),
  })

  // eslint-disable-next-line react-hooks/incompatible-library
  const form = watch()

  const bodyRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!bodyRef.current) return

    const panel = bodyRef.current.closest('.account-wizard')
    if (panel) panel.scrollTop = 0
    bodyRef.current.querySelector<HTMLElement>('.wizard-step')?.focus({ preventScroll: true })
    if (typeof bodyRef.current.scrollTo === 'function') {
      bodyRef.current.scrollTo({ behavior: 'instant', top: 0 })
    } else {
      bodyRef.current.scrollTop = 0
    }
  }, [step])

  const handleFieldChange = useCallback(
    <TField extends FieldPath<WizardForm>>(
      field: TField,
      value: FieldPathValue<WizardForm, TField>,
    ) => {
      setValue(field, value, { shouldDirty: true })
      clearErrors(field)
    },
    [clearErrors, setValue],
  )

  const handleSelectType = useCallback(
    (setupType: SetupType) => {
      if (setupType === form.setupType) return
      setValue(
        'accountName',
        setupType === 'cash'
          ? 'Cash on Hand'
          : setupType === 'lent'
            ? ''
            : isDirectSetupType(form.setupType) ? '' : form.accountName,
        { shouldDirty: true },
      )
      setValue('provider', '', { shouldDirty: true })
      setValue('setupType', setupType, { shouldDirty: true })
      clearErrors(['accountName', 'provider', 'setupType'])
    },
    [clearErrors, form.accountName, form.setupType, setValue],
  )

  const handleStep1Next = async () => {
    if (!(await trigger('setupType'))) return

    setStep(isDirectSetupType(form.setupType) ? 3 : 2)
  }

  const handleStep2Next = async () => {
    if (!(await trigger('provider'))) return

    setStep(3)
  }

  const handleBack = () => {
    setStep((current) => {
      if (current === 3 && isDirectSetupType(form.setupType)) {
        return 1
      }

      return current === 3 ? 2 : 1
    })
  }

  const handleSubmit = handleWizardSubmit(async (values) => {
    const result = buildCreateValues(values)
    if (!result.success) return

    const created = await onCreate(result.data as AccountCreateValues)

    if (created) {
      onClose()
    }
  })

  const direct = isDirectSetupType(form.setupType)
  const total = direct ? 2 : 3
  const current = Math.min(step, total)
  const typeLabel = accountTypes.find(type => type.id === form.setupType)?.label
  const title = step === 1 ? 'Add account'
    : step === 2 ? (form.setupType === 'ewallet' ? 'Choose a wallet' : 'Choose a bank')
    : direct && typeLabel ? typeLabel
    : 'Account details'
  const context = step === 1 ? 'Account type' : step === 2 ? typeLabel : direct ? 'Details' : form.provider
  const advance = step === 1 ? handleStep1Next : step === 2 ? handleStep2Next : handleSubmit

  const backButton =
    step > 1 ? (
      <button
        type="button"
        disabled={saving}
        onClick={handleBack}
        className={`${textMuted} flex h-11 w-11 shrink-0 items-center justify-center rounded-full focus-visible:outline-2`}
        aria-label="Back"
      >
        <ArrowLeft className="h-5 w-5" aria-hidden="true" />
      </button>
    ) : null

  return (
    <ModalFrame mobilePresentation="sheet"
      bodyRef={bodyRef}
      closeDisabled={saving}
      closeLabel="Close account setup"
      headerLeading={backButton}
      onClose={onClose}
      panelClassName={`${accountModalPanel} account-wizard max-w-md`}
      description={<span aria-live="polite">Step {current} of {total} · {context}</span>}
      actions={
        <AppButton
          type="button"
          onClick={() => void advance()}
          disabled={saving || (step === 1 && !form.setupType) || (step === 2 && !form.provider)}
          className="min-h-12 w-full min-w-0 whitespace-normal rounded-xl"
        >
          {saving ? 'Creating...' : step === 3 ? 'Finalize Account' : 'Continue'}
        </AppButton>
      }
      title={title}
      titleId="account-creation-title"
    >
      <div className="wizard-progress" aria-hidden="true">
        {Array.from({ length: total }, (_, index) => <span key={index} data-active={index < current} />)}
      </div>
      <div key={step} className="wizard-step" role="group" aria-label={title} tabIndex={-1}>
        {step === 1 ? (
          <StepOne
            errors={errors}
            form={form}
            hasCashAccount={hasCashAccount}
            onSelectType={handleSelectType}
          />
        ) : null}

        {step === 2 && form.setupType && !isDirectSetupType(form.setupType) ? (
          <StepTwo
            errors={errors}
            form={form}
            providers={providerOptions[form.setupType]}
            onChange={handleFieldChange}
          />
        ) : null}

        {step === 3 ? (
          <StepThree
            errors={errors}
            form={form}
            onChange={handleFieldChange}
          />
        ) : null}
      </div>
    </ModalFrame>
  )
}

const StepOne = memo(function StepOne({
  errors,
  form,
  hasCashAccount,
  onSelectType,
}: {
  errors: FieldErrors<WizardForm>
  form: WizardForm
  hasCashAccount: boolean
  onSelectType: (type: SetupType) => void
}) {
  return (
    <>
      <div className="wizard-types">
        {accountTypes.filter(type => type.id !== 'cash' || !hasCashAccount).map(({ id, label, icon: Icon }) => (
          <button
            type="button"
            key={id}
            className="wizard-choice"
            onClick={() => onSelectType(id)}
            aria-pressed={form.setupType === id}
          >
            <span className="wizard-icon"><Icon size={21} aria-hidden="true" /></span>
            <span>{label}</span>
            <ChoiceMark />
          </button>
        ))}
      </div>
      {errors.setupType && <p role="alert" className={fieldError}>{errors.setupType.message}</p>}
    </>
  )
})

function ChoiceMark() {
  return <span aria-hidden="true" className="wizard-mark"><Check size={14} strokeWidth={3} /></span>
}

const StepTwo = memo(function StepTwo({
  errors,
  form,
  onChange,
  providers,
}: {
  errors: FieldErrors<WizardForm>
  form: WizardForm
  providers: string[]
  onChange: <TField extends FieldPath<WizardForm>>(
    field: TField,
    value: FieldPathValue<WizardForm, TField>,
  ) => void
}) {
  return (
    <div className="space-y-6">
      <fieldset aria-describedby={errors.provider ? 'account-provider-error' : undefined}>
        <legend className="sr-only">Select Provider</legend>
        <ProviderChoices
          name="account-provider"
          providers={providers}
          value={form.provider}
          onChange={provider => onChange('provider', provider)}
        />
        {errors.provider && <p role="alert" id="account-provider-error" className={fieldError}>{errors.provider.message}</p>}
      </fieldset>

      <div>
        <label htmlFor="account-custom-name" className={`mb-3 block ${fieldLabel}`}>
          Custom Name (Optional)
        </label>
        <input
          id="account-custom-name"
          type="text"
          placeholder="e.g. My Savings"
          value={form.accountName}
          onChange={(event) => onChange('accountName', event.target.value)}
          className={fieldInput(false, "min-w-0")}
        />
      </div>
    </div>
  )
})

const StepThree = memo(function StepThree({
  errors,
  form,
  onChange,
}: {
  errors: FieldErrors<WizardForm>
  form: WizardForm
  onChange: <TField extends FieldPath<WizardForm>>(
    field: TField,
    value: FieldPathValue<WizardForm, TField>,
  ) => void
}) {
  const handleColorClick = useCallback(
    (color: AccountColor) => onChange('color', color),
    [onChange],
  )

  const design = getWizardDesign(form)
  const isCardAccount =
    Boolean(form.setupType) && !isDirectSetupType(form.setupType)
  const previewTypeLabel =
    form.setupType === 'traditional'
      ? 'Savings'
      : form.setupType === 'digital'
        ? 'Debit'
        : 'Wallet'

  return (
    <div className="space-y-5">
      {form.setupType === 'lent' ? (
        <div>
          <label
            htmlFor="lent-account-name"
            className={`mb-3 block ${fieldLabel}`}
          >
            Person or Lending Label
          </label>
          <input
            aria-describedby={errors.accountName ? 'lent-account-name-error' : undefined}
            aria-invalid={Boolean(errors.accountName)}
            id="lent-account-name"
            type="text"
            placeholder="e.g. Juan's utang"
            value={form.accountName}
            onChange={(event) => onChange('accountName', event.target.value)}
            className={fieldInput(false, "min-w-0")}
          />
          {errors.accountName ? (
            <p id="lent-account-name-error" className={`mt-2 ${fieldError}`}>
              {errors.accountName.message}
            </p>
          ) : null}
          <p className={`mt-2 text-xs ${textMuted}`}>
            Use a name that identifies who owes you this money.
          </p>
        </div>
      ) : null}

      <div className="text-left">
        <label htmlFor="account-initial-balance" className={`mb-3 block ${fieldLabel}`}>
          Initial Balance
        </label>
        <div className="relative inline-block w-full">
          <span className="pointer-events-none absolute left-5 top-1/2 -translate-y-1/2 text-base text-slate-600 dark:text-slate-400">
            PHP
          </span>
          <MoneyInput
            id="account-initial-balance"
            aria-describedby={errors.balance ? 'account-balance-error' : undefined}
            aria-invalid={Boolean(errors.balance)}
            placeholder="0.00"
            value={form.balance}
            onValueChange={(value) => onChange('balance', value)}
            className={fieldInput(Boolean(errors.balance), "pl-16 text-xl font-semibold tabular-nums")}
          />
        </div>
        {errors.balance ? (
          <p id="account-balance-error" className={`mt-2 ${fieldError}`}>
            {errors.balance.message}
          </p>
        ) : null}
      </div>

      {isCardAccount && !design ? (
        <div className="space-y-2">
          <AccountColorChoices label="Card Color" value={form.color.value} onChange={handleColorClick} />
          {errors.color ? (
            <p className={`mt-2 ${fieldError}`}>{errors.color.message}</p>
          ) : null}
        </div>
      ) : null}

      {isCardAccount ? (
        <div className="space-y-3">
          <label className={`mb-3 block ${fieldLabel}`}>
            {design ? 'Official Card Design' : 'Card Preview'}
          </label>
          <div data-account-artwork>
            <BankCardFace
              className="aspect-[8/5] w-full"
              design={design ?? buildCustomCardDesign(form.color.value, form.color.text)}
              holderName={form.accountName.trim() || form.provider}
              numberLine="••••  ••••  ••••  ••••"
              typeLabel={previewTypeLabel}
            />
          </div>
          {design ? (
            <p className={`ml-1 text-xs ${textMuted}`}>
              {design.wordmark}&rsquo;s official card design is applied
              automatically.
            </p>
          ) : null}
        </div>
      ) : (
        <div className="space-y-3">
          <label className={`mb-3 block ${fieldLabel}`}>
            Note Preview
          </label>
          <div data-account-artwork>
            <MoneyNoteFace
              className="aspect-[8/5] w-full"
              serial={form.setupType === 'lent' ? 'IOU 00000000' : 'PW 00000000'}
              subtitle={
                form.setupType === 'lent' ? 'Money lent out' : 'Cash on hand'
              }
              title={
                form.setupType === 'lent'
                  ? form.accountName.trim() || 'Lent Money'
                  : 'Cash on Hand'
              }
              variant={form.setupType === 'lent' ? 'lent' : 'cash'}
            />
          </div>
          <p className={`ml-1 text-xs ${textMuted}`}>
            {form.setupType === 'lent' ? 'Lent money' : 'Cash'} accounts use
            this fixed banknote design.
          </p>
        </div>
      )}
    </div>
  )
})
