import { Send, Square } from 'lucide-react'
import type {
  FormEvent,
  KeyboardEvent,
  RefObject,
} from 'react'

import { AppButton } from '@/shared/ui'
import { ASSISTANT_QUESTION_MAX_LENGTH } from '@/features/assistant/model/assistant.schema'

type AssistantComposerProps = {
  error: string | null
  inputRef: RefObject<HTMLTextAreaElement | null>
  onCancel: () => void
  onQuestionChange: (question: string) => void
  onSend: () => Promise<void>
  question: string
  sending: boolean
}

export function AssistantComposer({
  error,
  inputRef,
  onCancel,
  onQuestionChange,
  onSend,
  question,
  sending,
}: AssistantComposerProps) {
  const handleSubmit = (event: FormEvent) => {
    event.preventDefault()
    if (!sending) void onSend()
  }

  const handleInputKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.nativeEvent.isComposing || event.keyCode === 229) {
      return
    }
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault()
      if (!sending) void onSend()
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="shrink-0 border-t border-pink-100 bg-white p-3 dark:border-slate-800 dark:bg-slate-900"
    >
      {error ? (
        <p
          className="animate-assistant-message-in mb-2 rounded-lg bg-rose-50 px-3 py-2 text-sm font-medium text-rose-800 dark:bg-rose-950/30 dark:text-rose-300"
          role="alert"
        >
          {error}
        </p>
      ) : null}
      <div className="flex items-end gap-2">
        <label htmlFor="assistant-question" className="sr-only">
          Message PennyWings AI
        </label>
        <textarea
          ref={inputRef}
          id="assistant-question"
          value={question}
          onChange={(event) => onQuestionChange(event.target.value)}
          onKeyDown={handleInputKeyDown}
          maxLength={ASSISTANT_QUESTION_MAX_LENGTH}
          enterKeyHint="send"
          rows={1}
          placeholder={sending ? 'You can prepare your next question' : 'Ask about your finances'}
          className="min-h-12 min-w-0 flex-1 resize-none rounded-xl border border-slate-400 bg-white px-3 py-3 text-base text-slate-950 placeholder:text-slate-600 focus-visible:outline-2 focus-visible:outline-pink-800 dark:border-slate-500 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-400 dark:focus-visible:outline-pink-300"
        />
        {sending ? (
          <AppButton
            type="button"
            onClick={onCancel}
            size="icon"
            variant="secondary"
            className="h-12 w-12 shrink-0 rounded-xl"
            aria-label="Stop generating response"
            title="Stop response"
          >
            <Square className="h-4 w-4 fill-current" aria-hidden="true" />
          </AppButton>
        ) : (
          <AppButton
            type="submit"
            size="icon"
            className="group/send h-12 w-12 shrink-0 rounded-xl disabled:bg-slate-100 disabled:text-slate-600 disabled:opacity-100 dark:disabled:bg-slate-800 dark:disabled:text-slate-300"
            disabled={!question.trim()}
            aria-label="Send message"
            title="Send message"
          >
            <Send
              className="h-5 w-5 transition-transform duration-200 group-hover/send:-translate-y-0.5 group-hover/send:translate-x-0.5 motion-reduce:transform-none"
              aria-hidden="true"
            />
          </AppButton>
        )}
      </div>
    </form>
  )
}
