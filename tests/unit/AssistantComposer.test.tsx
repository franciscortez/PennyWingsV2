import { createRef } from 'react'
import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import { AssistantComposer } from '@/features/assistant/components/AssistantComposer'

describe('AssistantComposer IME Enter guard', () => {
  const renderComposer = (onSend = vi.fn().mockResolvedValue(undefined)) => {
    const inputRef = createRef<HTMLTextAreaElement>()
    render(
      <AssistantComposer
        error={null}
        inputRef={inputRef}
        onCancel={vi.fn()}
        onQuestionChange={vi.fn()}
        onSend={onSend}
        question="テスト"
        sending={false}
      />,
    )
    return { input: screen.getByLabelText('Message PennyWings AI'), onSend }
  }

  it('does not send on Enter while IME composition is active', () => {
    const { input, onSend } = renderComposer()

    fireEvent.keyDown(input, { key: 'Enter', isComposing: true })

    expect(onSend).not.toHaveBeenCalled()
  })

  it('does not send on Enter when keyCode is 229', () => {
    const { input, onSend } = renderComposer()

    fireEvent.keyDown(input, { key: 'Enter', keyCode: 229 })

    expect(onSend).not.toHaveBeenCalled()
  })

  it('sends on plain Enter outside IME composition and ignores Shift+Enter', () => {
    const { input, onSend } = renderComposer()

    fireEvent.keyDown(input, { key: 'Enter', shiftKey: true })
    expect(onSend).not.toHaveBeenCalled()

    fireEvent.keyDown(input, { key: 'Enter' })
    expect(onSend).toHaveBeenCalledTimes(1)
  })
})
