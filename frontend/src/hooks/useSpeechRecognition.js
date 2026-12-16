// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { useCallback, useEffect, useRef, useState } from 'react'

// The Web Speech API is built into Chrome and Edge (prefixed as
// webkitSpeechRecognition). Firefox does not have it, so we check first.
const Recognition = typeof window === 'undefined' ? null : window.SpeechRecognition || window.webkitSpeechRecognition

// Friendly text for the API's error codes
const SPEECH_ERRORS = {
  'not-allowed':
    'Microphone permission was denied. Click the mic icon in the address bar to allow it, or type what happened below.',
  'service-not-allowed': 'This browser blocked speech recognition. Please type what happened below.',
  'no-speech': 'We did not hear anything. Tap the mic and speak again.',
  'audio-capture': 'No microphone was found. Plug one in, or type what happened below.',
  network: 'Speech recognition needs the internet (the browser sends the audio to its speech service).',
  'language-not-supported': 'This browser cannot recognise this language. Switch language or type it below.',
}

// Custom hook around the Web Speech API (speech -> text, in the browser).
//
//   const speech = useSpeechRecognition()
//   speech.start('ur-PK')   // or 'en-US'
//   speech.transcript       // final words so far
//   speech.interim          // words still being recognised (live, grey)
//   speech.stop()
//
// Only TEXT leaves this hook: the booking page sends it to the backend's
// /ai/voice-intent route, which turns it into a service and its details.
export function useSpeechRecognition() {
  const [listening, setListening] = useState(false)
  const [transcript, setTranscript] = useState('')
  const [interim, setInterim] = useState('')
  const [error, setError] = useState(null)
  const recognitionRef = useRef(null)

  const supported = Boolean(Recognition)

  const stop = useCallback(() => {
    recognitionRef.current?.stop() // stop() still delivers the last result
  }, [])

  const start = useCallback((lang = 'en-US') => {
    if (!Recognition) {
      setError('Voice input works in Google Chrome or Microsoft Edge. You can type what happened instead.')
      return
    }
    recognitionRef.current?.abort() // never two at once

    const recognition = new Recognition()
    recognition.lang = lang // 'ur-PK' = Urdu (Pakistan), 'en-US' = English
    recognition.continuous = true // keep listening through short pauses
    recognition.interimResults = true // live words while the person speaks
    recognition.maxAlternatives = 1

    recognition.onstart = () => {
      setListening(true)
      setError(null)
      setInterim('')
    }

    // event.results holds every phrase of this session. A phrase is
    // "final" when the engine is sure; until then it is "interim".
    recognition.onresult = (event) => {
      let finalText = ''
      let interimText = ''
      for (let i = event.resultIndex; i < event.results.length; i += 1) {
        const phrase = event.results[i][0].transcript
        if (event.results[i].isFinal) finalText += phrase
        else interimText += phrase
      }
      if (finalText) setTranscript((previous) => `${previous} ${finalText}`.trim())
      setInterim(interimText)
    }

    recognition.onerror = (event) => {
      if (event.error === 'aborted') return // we stopped it ourselves
      setError(SPEECH_ERRORS[event.error] ?? 'Voice input stopped. Please try again or type instead.')
    }

    recognition.onend = () => {
      setListening(false)
      setInterim('')
      if (recognitionRef.current === recognition) recognitionRef.current = null
    }

    recognitionRef.current = recognition
    setTranscript('')
    try {
      recognition.start() // the browser asks for the mic permission here
    } catch {
      setError('Voice input could not start. Please try again.')
    }
  }, [])

  const reset = useCallback(() => {
    recognitionRef.current?.abort()
    setTranscript('')
    setInterim('')
    setError(null)
  }, [])

  // Leaving the page switches the microphone off
  useEffect(() => () => recognitionRef.current?.abort(), [])

  return { supported, listening, transcript, setTranscript, interim, error, start, stop, reset }
}
