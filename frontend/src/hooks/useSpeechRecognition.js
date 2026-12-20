// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { useCallback, useEffect, useRef, useState } from 'react'

// The Web Speech API is built into Chrome and Edge (Chrome still calls it
// webkitSpeechRecognition). Firefox has none, so we check first.
// Fix: voice booking. Looked up when it is NEEDED (not once when this file
// loads), so a test can put a fake one on window first.
export const getRecognitionClass = () =>
  typeof window === 'undefined' ? null : window.SpeechRecognition || window.webkitSpeechRecognition || null

// Friendly text for every error code of the API (and two of our own).
// Each one says what happened AND what to do next.
export const SPEECH_ERRORS = {
  'not-allowed':
    'The microphone is blocked for this site. In Chrome, click the icon at the left of the address bar (the lock or the crossed-out microphone), set Microphone to “Allow”, then reload the page. You can also type what happened below.',
  'service-not-allowed':
    'This browser does not allow its speech service here (for example Brave, or a school/work policy). Please type what happened below.',
  'no-speech':
    'We did not hear anything. Check that the right microphone is selected, press the mic and speak, or type below.',
  'audio-capture':
    'No microphone was found, or another app is using it. Plug one in or close the other app, or type what happened below.',
  network:
    'Voice input needs the internet: Chrome sends the audio to Google’s speech service. Check your connection, or type what happened below.',
  'language-not-supported': 'This browser cannot recognise this language. Switch the language or type it below.',
  'bad-grammar': 'Voice input stopped. Please try again or type what happened below.',
  unsupported:
    'This browser has no voice input. Use Google Chrome or Microsoft Edge (computer or Android), or simply type what happened below — it works the same way.',
  insecure: 'Voice input only works on a secure page (https:// or http://localhost). Please type what happened below.',
  'start-failed': 'The microphone could not start. Please try again, or type what happened below.',
}

// Glue the typed text and the spoken words together with one space
const join = (...parts) =>
  parts
    .map((part) => part.trim())
    .filter(Boolean)
    .join(' ')

// Custom hook around the Web Speech API (speech -> text, in the browser).
//
//   const speech = useSpeechRecognition()
//   speech.start('ur-PK')   // or 'en-US'; the browser asks for the mic here
//   speech.status           // 'idle' | 'starting' | 'listening' | 'hearing'
//   speech.transcript       // typed text + the final spoken words
//   speech.interim          // words still being recognised (live)
//   speech.stop()           // stop; the last words still arrive
//
// Only TEXT leaves this hook: the booking page sends it to the backend's
// /ai/voice-intent route, which turns it into a service and its details.
export function useSpeechRecognition() {
  const [status, setStatus] = useState('idle')
  const [transcript, setTranscript] = useState('')
  const [interim, setInterim] = useState('')
  const [errorCode, setErrorCode] = useState(null)
  const recognitionRef = useRef(null)
  const transcriptRef = useRef('') // the latest transcript, read by start()

  useEffect(() => {
    transcriptRef.current = transcript
  }, [transcript])

  const supported = Boolean(getRecognitionClass())

  const stop = useCallback(() => {
    recognitionRef.current?.stop() // stop() still delivers the last result
  }, [])

  const start = useCallback((lang = 'en-US') => {
    const Recognition = getRecognitionClass()
    if (!Recognition) {
      setErrorCode('unsupported')
      return
    }
    // Browsers only give the microphone to secure pages (https or localhost)
    if (window.isSecureContext === false) {
      setErrorCode('insecure')
      return
    }
    recognitionRef.current?.abort() // never two at once

    const recognition = new Recognition()
    recognition.lang = lang // 'ur-PK' = Urdu (Pakistan), 'en-US' = English
    recognition.continuous = true // keep listening through short pauses
    recognition.interimResults = true // live words while the person speaks
    recognition.maxAlternatives = 1

    // What was in the box before speaking is kept; spoken words go after it
    const base = transcriptRef.current
    let spoken = base // base + final words of this session
    let pending = '' // interim words not yet final

    recognition.onstart = () => setStatus('listening')
    recognition.onspeechstart = () => setStatus('hearing')

    // event.results holds EVERY phrase of this session; a phrase is "final"
    // when the engine is sure. We rebuild the whole text from index 0 each
    // time instead of adding only the new part (event.resultIndex): Chrome
    // on Android repeats earlier phrases, and this way nothing is doubled.
    recognition.onresult = (event) => {
      let finalText = ''
      let interimText = ''
      for (let i = 0; i < event.results.length; i += 1) {
        const phrase = event.results[i][0]?.transcript ?? ''
        if (event.results[i].isFinal) finalText += ` ${phrase}`
        else interimText += ` ${phrase}`
      }
      spoken = join(base, finalText)
      pending = interimText.trim()
      setStatus('hearing')
      setTranscript(spoken)
      setInterim(pending)
    }

    recognition.onerror = (event) => {
      if (event.error === 'aborted') return // we stopped it ourselves
      setErrorCode(SPEECH_ERRORS[event.error] ? event.error : 'start-failed')
    }

    recognition.onend = () => {
      // Words that were still "interim" when it stopped are kept, not lost
      if (pending) setTranscript(join(spoken, pending))
      setInterim('')
      setStatus('idle')
      if (recognitionRef.current === recognition) recognitionRef.current = null
    }

    recognitionRef.current = recognition
    setErrorCode(null)
    setInterim('')
    setStatus('starting')
    try {
      recognition.start() // the browser asks for the mic permission here
    } catch {
      setStatus('idle')
      setErrorCode('start-failed')
      recognitionRef.current = null
    }
  }, [])

  const reset = useCallback(() => {
    recognitionRef.current?.abort()
    recognitionRef.current = null
    setStatus('idle')
    setTranscript('')
    setInterim('')
    setErrorCode(null)
  }, [])

  const clearError = useCallback(() => setErrorCode(null), [])

  // Leaving the page switches the microphone off
  useEffect(() => () => recognitionRef.current?.abort(), [])

  return {
    supported,
    status,
    listening: status !== 'idle',
    transcript,
    setTranscript,
    interim,
    // typed + final + live words: what the textarea shows
    fullText: join(transcript, interim),
    errorCode,
    error: errorCode ? SPEECH_ERRORS[errorCode] : null,
    clearError,
    start,
    stop,
    reset,
  }
}
