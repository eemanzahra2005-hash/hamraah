// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { act, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { aiApi } from '../../../api/safetyApi'
import { VoicePanel } from './VoicePanel'

// Fix: voice booking. The panel with the API mocked (no server needed):
// typed text, the "Try:" chips, the live transcript, the error messages
// and the offline fallback when the server cannot be reached.
vi.mock('../../../api/safetyApi', () => ({ aiApi: { voiceIntent: vi.fn() } }))

let recognition = null
class FakeRecognition {
  constructor() {
    recognition = this
  }
  start() {}
  stop() {}
  abort() {}
}

const fillButton = () => screen.getByRole('button', { name: /fill the form/i })
const box = () => screen.getByRole('textbox')

describe('<VoicePanel>', () => {
  beforeEach(() => {
    window.webkitSpeechRecognition = FakeRecognition
    localStorage.setItem('hamraah.voiceLang', JSON.stringify('en-US'))
  })
  afterEach(() => {
    delete window.webkitSpeechRecognition
    recognition = null
  })

  it('"Fill the form" is enabled as soon as there is typed text', async () => {
    const user = userEvent.setup()
    render(<VoicePanel onResult={vi.fn()} />)
    expect(fillButton()).toBeDisabled()
    await user.type(box(), 'tyre flat')
    expect(fillButton()).toBeEnabled()
  })

  it('a "Try:" chip fills the box, and the answer of the API fills the form', async () => {
    const user = userEvent.setup()
    const onResult = vi.fn()
    const intent = { serviceCode: 'TYRE', tyrePosition: 'FRONT_LEFT', confidence: 0.75, provider: 'rules' }
    aiApi.voiceIntent.mockResolvedValue(intent)
    render(<VoicePanel onResult={onResult} />)

    await user.click(screen.getByRole('button', { name: 'Front left tyre is flat near Faisal Mosque' }))
    expect(box()).toHaveValue('Front left tyre is flat near Faisal Mosque')
    await user.click(fillButton())

    expect(aiApi.voiceIntent).toHaveBeenCalledWith({ text: 'Front left tyre is flat near Faisal Mosque', lang: 'en' })
    await waitFor(() => expect(onResult).toHaveBeenCalledWith(intent, 'Front left tyre is flat near Faisal Mosque'))
  })

  it('server unreachable: the offline rules still fill the form', async () => {
    const user = userEvent.setup()
    const onResult = vi.fn()
    aiApi.voiceIntent.mockRejectedValue(new Error('Network Error')) // no .response = no server
    render(<VoicePanel onResult={onResult} />)

    await user.type(box(), 'Battery dead hai G-9 mein')
    await user.click(fillButton())

    await waitFor(() => expect(onResult).toHaveBeenCalled())
    expect(onResult.mock.calls[0][0]).toMatchObject({ serviceCode: 'BATTERY', placeText: 'G-9', provider: 'offline' })
    expect(screen.getByText(/could not be reached/i)).toBeInTheDocument()
  })

  it('a 400 from the server is shown, not hidden by the fallback', async () => {
    const user = userEvent.setup()
    const onResult = vi.fn()
    aiApi.voiceIntent.mockRejectedValue({ response: { status: 400, data: { message: 'text must not be empty' } } })
    render(<VoicePanel onResult={onResult} />)
    await user.type(box(), 'petrol')
    await user.click(fillButton())
    expect(await screen.findByText('Text must not be empty')).toBeInTheDocument()
    expect(onResult).not.toHaveBeenCalled()
  })

  it('while listening: a clear "Listening…" state and the live words in the box', async () => {
    const user = userEvent.setup()
    render(<VoicePanel onResult={vi.fn()} />)
    await user.click(screen.getByRole('button', { name: /start speaking/i }))
    act(() => recognition.onstart())
    expect(screen.getByText('Listening… speak now')).toBeInTheDocument()

    act(() =>
      recognition.onresult({
        resultIndex: 0,
        results: [Object.assign([{ transcript: 'petrol khatam' }], { isFinal: false })],
      }),
    )
    expect(box()).toHaveValue('petrol khatam')
    // the live words are enough to press "Fill the form"
    expect(fillButton()).toBeEnabled()
  })

  it('a blocked microphone explains how to allow it', async () => {
    const user = userEvent.setup()
    render(<VoicePanel onResult={vi.fn()} />)
    await user.click(screen.getByRole('button', { name: /start speaking/i }))
    act(() => recognition.onerror({ error: 'not-allowed' }))
    act(() => recognition.onend())
    const alert = screen.getByRole('alert')
    expect(alert).toHaveTextContent(/microphone is blocked/i)
    expect(alert).toHaveTextContent(/Reload the page/i)
  })

  it('no speech recognition (Firefox): no mic button, typing still works', () => {
    delete window.webkitSpeechRecognition
    render(<VoicePanel onResult={vi.fn()} />)
    expect(screen.queryByRole('button', { name: /start speaking/i })).toBeNull()
    expect(screen.getByText(/Google Chrome/)).toBeInTheDocument()
    expect(box()).toBeEnabled()
  })
})
