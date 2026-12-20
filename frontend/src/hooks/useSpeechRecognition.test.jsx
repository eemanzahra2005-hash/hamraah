// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { SPEECH_ERRORS, useSpeechRecognition } from './useSpeechRecognition'

// Fix: voice booking. A FAKE SpeechRecognition (jsdom has none). The test
// plays the browser: it calls onstart / onresult / onerror / onend itself,
// exactly like Chrome would while someone speaks.
let instances = []
class FakeRecognition {
  constructor() {
    this.started = false
    this.stopped = false
    this.aborted = false
    instances.push(this)
  }
  start() {
    this.started = true
  }
  stop() {
    this.stopped = true
  }
  abort() {
    this.aborted = true
  }
}

// One "result" like the browser builds it: [[{ transcript }]] + isFinal
const result = (transcript, isFinal) => Object.assign([{ transcript }], { isFinal })
const speak = (recognition, ...results) => act(() => recognition.onresult({ resultIndex: 0, results }))
const last = () => instances.at(-1)

describe('useSpeechRecognition', () => {
  beforeEach(() => {
    instances = []
    window.webkitSpeechRecognition = FakeRecognition // Chrome's prefixed name
  })
  afterEach(() => {
    delete window.webkitSpeechRecognition
    delete window.SpeechRecognition
  })

  it('uses window.SpeechRecognition || window.webkitSpeechRecognition', () => {
    const { result: hook } = renderHook(() => useSpeechRecognition())
    expect(hook.current.supported).toBe(true)

    delete window.webkitSpeechRecognition
    window.SpeechRecognition = FakeRecognition // the standard name
    act(() => hook.current.start('en-US'))
    expect(last().started).toBe(true)
  })

  it('starts with the chosen language, live (interim) results and continuous listening', () => {
    const { result: hook } = renderHook(() => useSpeechRecognition())
    act(() => hook.current.start('ur-PK'))
    expect(last()).toMatchObject({ lang: 'ur-PK', interimResults: true, continuous: true, started: true })
    expect(hook.current.status).toBe('starting')
    expect(hook.current.listening).toBe(true)

    act(() => last().onstart())
    expect(hook.current.status).toBe('listening')
  })

  it('shows the live words while speaking, then keeps the final text', () => {
    const { result: hook } = renderHook(() => useSpeechRecognition())
    act(() => hook.current.start('en-US'))
    act(() => last().onstart())

    speak(last(), result('front left', false))
    expect(hook.current.status).toBe('hearing')
    expect(hook.current.interim).toBe('front left')
    expect(hook.current.fullText).toBe('front left')

    speak(last(), result('front left tyre is flat', true), result('near Faisal', false))
    expect(hook.current.transcript).toBe('front left tyre is flat')
    expect(hook.current.fullText).toBe('front left tyre is flat near Faisal')

    act(() => last().onend())
    // the words still "interim" when it ended are kept, not lost
    expect(hook.current.transcript).toBe('front left tyre is flat near Faisal')
    expect(hook.current.interim).toBe('')
    expect(hook.current.listening).toBe(false)
  })

  it('never doubles words when the browser repeats earlier phrases (Chrome on Android)', () => {
    const { result: hook } = renderHook(() => useSpeechRecognition())
    act(() => hook.current.start('en-US'))
    speak(last(), result('petrol', true))
    speak(last(), result('petrol', true), result('khatam', true))
    expect(hook.current.transcript).toBe('petrol khatam')
  })

  it('keeps what was typed before and adds the spoken words after it', () => {
    const { result: hook } = renderHook(() => useSpeechRecognition())
    act(() => hook.current.setTranscript('Battery dead hai'))
    act(() => hook.current.start('ur-PK'))
    speak(last(), result('G-9 mein', true))
    expect(hook.current.transcript).toBe('Battery dead hai G-9 mein')
  })

  it.each(['not-allowed', 'no-speech', 'audio-capture', 'network', 'service-not-allowed'])(
    'turns the "%s" error into a friendly message',
    (code) => {
      const { result: hook } = renderHook(() => useSpeechRecognition())
      act(() => hook.current.start('en-US'))
      act(() => last().onerror({ error: code }))
      act(() => last().onend())
      expect(hook.current.errorCode).toBe(code)
      expect(hook.current.error).toBe(SPEECH_ERRORS[code])
      expect(hook.current.listening).toBe(false)
    },
  )

  it('explains how to allow a blocked microphone', () => {
    expect(SPEECH_ERRORS['not-allowed']).toMatch(/address bar/)
    expect(SPEECH_ERRORS['not-allowed']).toMatch(/Allow/)
  })

  it('ignores "aborted" (we stopped it ourselves) and unknown codes get a general message', () => {
    const { result: hook } = renderHook(() => useSpeechRecognition())
    act(() => hook.current.start('en-US'))
    act(() => last().onerror({ error: 'aborted' }))
    expect(hook.current.error).toBeNull()
    act(() => last().onerror({ error: 'something-new' }))
    expect(hook.current.errorCode).toBe('start-failed')
  })

  it('an unsupported browser (Firefox) gets a message instead of a crash', () => {
    delete window.webkitSpeechRecognition
    const { result: hook } = renderHook(() => useSpeechRecognition())
    expect(hook.current.supported).toBe(false)
    act(() => hook.current.start('en-US'))
    expect(hook.current.errorCode).toBe('unsupported')
    expect(hook.current.error).toMatch(/Chrome/)
    expect(hook.current.listening).toBe(false)
  })

  it('a page that is not https or localhost cannot use the mic', () => {
    const secure = Object.getOwnPropertyDescriptor(window, 'isSecureContext')
    Object.defineProperty(window, 'isSecureContext', { value: false, configurable: true })
    try {
      const { result: hook } = renderHook(() => useSpeechRecognition())
      act(() => hook.current.start('en-US'))
      expect(hook.current.errorCode).toBe('insecure')
      expect(instances).toHaveLength(0)
    } finally {
      if (secure) Object.defineProperty(window, 'isSecureContext', secure)
      else delete window.isSecureContext
    }
  })

  it('start() throwing (already started) shows a message', () => {
    const { result: hook } = renderHook(() => useSpeechRecognition())
    FakeRecognition.prototype.start = function start() {
      throw new Error('InvalidStateError')
    }
    try {
      act(() => hook.current.start('en-US'))
      expect(hook.current.errorCode).toBe('start-failed')
      expect(hook.current.listening).toBe(false)
    } finally {
      FakeRecognition.prototype.start = function start() {
        this.started = true
      }
    }
  })

  it('stop() asks the browser to stop; reset() aborts and clears; unmount switches the mic off', () => {
    const { result: hook, unmount } = renderHook(() => useSpeechRecognition())
    act(() => hook.current.start('en-US'))
    act(() => hook.current.stop())
    expect(last().stopped).toBe(true)

    speak(last(), result('petrol', true))
    act(() => hook.current.reset())
    expect(last().aborted).toBe(true)
    expect(hook.current.transcript).toBe('')
    expect(hook.current.listening).toBe(false)

    act(() => hook.current.start('en-US'))
    unmount()
    expect(last().aborted).toBe(true)
  })
})
