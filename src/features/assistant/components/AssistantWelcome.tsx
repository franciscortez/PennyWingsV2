import {
  ArrowUpRight,
  CalendarDays,
  ChartNoAxesColumnIncreasing,
  CircleDollarSign,
  ReceiptText,
  Target,
  WalletCards,
  type LucideIcon,
} from 'lucide-react'

type SuggestedQuestion = {
  icon: LucideIcon
  question: string
}

type AssistantWelcomeProps = {
  disabled: boolean
  onSelect: (question: string) => void
}

const suggestions: SuggestedQuestion[] = [
  {
    icon: WalletCards,
    question: 'Give me a summary of my finances.',
  },
  {
    icon: CircleDollarSign,
    question: 'What is my current net worth?',
  },
  {
    icon: CalendarDays,
    question: 'How much have I spent this month?',
  },
  {
    icon: ReceiptText,
    question: 'What are my largest recent expenses?',
  },
  {
    icon: ChartNoAxesColumnIncreasing,
    question: 'Am I staying within my budgets?',
  },
  {
    icon: Target,
    question: 'How are my savings goals progressing?',
  },
]

export function AssistantWelcome({
  disabled,
  onSelect,
}: AssistantWelcomeProps) {
  return (
    <div className="assistant-welcome">
      <h3>What would you like to know?</h3>
      <p>Choose a question to send or write your own.</p>
      <ul>
        {suggestions.map(({ icon: Icon, question }) => (
          <li key={question}>
            <button
              type="button"
              onClick={() => onSelect(question)}
              disabled={disabled}
            >
              <Icon size={20} aria-hidden="true" />
              <span>{question}</span>
              <ArrowUpRight size={17} aria-hidden="true" />
            </button>
          </li>
        ))}
      </ul>
    </div>
  )
}
