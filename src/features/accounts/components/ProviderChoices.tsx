import { Check, Landmark, Wallet } from 'lucide-react'
import { getProviderLogo } from '@/features/accounts/lib/bankLogos'
import { AccountLogoChip } from './AccountLogoChip'
import './accountWizard.css'

type ProviderChoicesProps = {
  name: string
  providers: readonly string[]
  value: string
  onChange: (provider: string) => void
}

export function ProviderChoices({ name, providers, value, onChange }: ProviderChoicesProps) {
  return (
    <div className="wizard-providers">
      {providers.map(provider => {
        const Icon = provider === 'Other' ? Wallet : Landmark
        return (
          <label key={provider} className="wizard-choice">
            <input
              type="radio"
              className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
              name={name}
              value={provider}
              checked={value === provider}
              onChange={() => onChange(provider)}
            />
            <AccountLogoChip
              compact
              logo={getProviderLogo(provider)}
              fallback={<Icon size={22} aria-hidden="true" />}
            />
            <span className="provider-name">{provider}</span>
            <span aria-hidden="true" className="wizard-mark"><Check size={14} strokeWidth={3} /></span>
          </label>
        )
      })}
    </div>
  )
}
