// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { useState } from 'react'
import { getErrorMessage } from '../../../api/errors'
import { aiApi } from '../../../api/safetyApi'
import { LoadingButton } from '../../../components/LoadingButton/LoadingButton'
import { useLocalStorage } from '../../../hooks/useLocalStorage'
import { useSpeechRecognition } from '../../../hooks/useSpeechRecognition'
import styles from './Booking.module.scss'

// Language toggle: the browser's recogniser needs a BCP-47 tag, the
// backend's voice-intent route wants 'ur' or 'en'
const LANGUAGES = [
  { tag: 'ur-PK', api: 'ur', label: 'اردو Urdu' },
  { tag: 'en-US', api: 'en', label: 'English' },
]

// Tap to try without a microphone (handy in the viva too)
const EXAMPLES = {
  'ur-PK': [
    'Mera petrol khatam ho gaya hai, 3 litre chahiye, F-7 Markaz ke paas',
    'گاڑی بند ہو گئی، اسٹارٹ نہیں ہو رہی',
  ],
  'en-US': ['Front left tyre is flat near Faisal Mosque', 'My battery is dead, I need a jump start in G-9'],
}

const MAX_TEXT = 500 // VoiceIntentDto: @MaxLength(500)

// Voice booking (extra feature):
// 1. the browser turns speech into text (useSpeechRecognition, Web Speech API)
// 2. the text goes to POST /api/ai/voice-intent (Gemini, or keyword rules)
// 3. onResult(intent, text) fills the wizard; the customer reviews it.
// If the browser has no speech recognition, or the mic is blocked, the same
// box can simply be TYPED into: step 2 and 3 still work.
export function VoicePanel({ onResult }) {
  const speech = useSpeechRecognition()
  const [lang, setLang] = useLocalStorage('hamraah.voiceLang', 'ur-PK')
  const [sending, setSending] = useState(false)
  const [error, setError] = useState(null)
  const [noMatch, setNoMatch] = useState(false)

  const language = LANGUAGES.find((option) => option.tag === lang) ?? LANGUAGES[0]
  const text = speech.transcript

  const toggleMic = () => {
    setNoMatch(false)
    if (speech.listening) speech.stop()
    else speech.start(language.tag)
  }

  const understand = async () => {
    const sentence = text.trim()
    if (!sentence) return
    if (speech.listening) speech.stop()
    setSending(true)
    setError(null)
    setNoMatch(false)
    try {
      const intent = await aiApi.voiceIntent({ text: sentence.slice(0, MAX_TEXT), lang: language.api })
      // confidence 0 = it could not tell which service: let the customer choose
      if (!intent.serviceCode) setNoMatch(true)
      onResult(intent, sentence)
    } catch (failure) {
      setError(getErrorMessage(failure))
    } finally {
      setSending(false)
    }
  }

  return (
    <div className={styles.voice}>
      <div className={styles.voiceHead}>
        <div>
          <h3 className={styles.voiceTitle}>
            <i className="bi bi-mic-fill" aria-hidden="true" /> Book by voice
          </h3>
          <p className={styles.voiceHint}>
            Say what happened in Urdu, Roman Urdu or English. We fill in the form for you.
          </p>
        </div>
        <div className="btn-group btn-group-sm" role="group" aria-label="Speech language">
          {LANGUAGES.map((option) => (
            <button
              key={option.tag}
              type="button"
              className={`btn ${option.tag === language.tag ? 'btn-primary' : 'btn-outline-primary'}`}
              aria-pressed={option.tag === language.tag}
              onClick={() => setLang(option.tag)}
              disabled={speech.listening}
            >
              {option.label}
            </button>
          ))}
        </div>
      </div>

      {!speech.supported && (
        <div className="alert alert-info small mb-0" role="status">
          <i className="bi bi-browser-chrome me-1" aria-hidden="true" />
          Voice input works in <strong>Google Chrome</strong> or <strong>Microsoft Edge</strong>. You can type the
          sentence below instead and it works the same way.
        </div>
      )}

      <div className={styles.voiceBody}>
        {speech.supported && (
          <button
            type="button"
            className={`${styles.mic} ${speech.listening ? styles.listening : ''}`}
            onClick={toggleMic}
            aria-pressed={speech.listening}
            aria-label={speech.listening ? 'Stop listening' : `Start speaking in ${language.label}`}
          >
            <i className={`bi ${speech.listening ? 'bi-stop-fill' : 'bi-mic-fill'}`} aria-hidden="true" />
            {/* Sound bars while listening (pure CSS animation) */}
            <span className={styles.bars} aria-hidden="true">
              <span />
              <span />
              <span />
              <span />
            </span>
          </button>
        )}

        <div className="flex-grow-1 min-w-0">
          <label htmlFor="voice-text" className="form-label">
            {speech.listening ? 'Listening… speak now' : 'What happened?'}
          </label>
          <textarea
            id="voice-text"
            className="form-control"
            rows={3}
            maxLength={MAX_TEXT}
            dir="auto" // Urdu script is right-to-left, English left-to-right
            value={speech.listening && speech.interim ? `${text} ${speech.interim}`.trim() : text}
            onChange={(event) => speech.setTranscript(event.target.value)}
            readOnly={speech.listening}
            placeholder={EXAMPLES[language.tag][0]}
            aria-describedby="voice-live"
          />
          <div id="voice-live" className={styles.live} aria-live="polite">
            {speech.listening && (speech.interim ? 'Hearing you…' : 'Waiting for your voice…')}
          </div>
        </div>
      </div>

      {speech.error && (
        <div className="alert alert-warning small mb-0" role="alert">
          <i className="bi bi-mic-mute-fill me-1" aria-hidden="true" />
          {speech.error}
        </div>
      )}
      {error && (
        <div className="alert alert-danger small mb-0" role="alert">
          {error}
        </div>
      )}
      {noMatch && (
        <div className="alert alert-info small mb-0" role="status">
          We could not tell which service you need from that sentence. Please choose it from the list, or try saying
          &ldquo;petrol&rdquo;, &ldquo;puncture&rdquo;, &ldquo;battery&rdquo;, &ldquo;mechanic&rdquo; or
          &ldquo;tow&rdquo;.
        </div>
      )}

      <div className={styles.voiceFoot}>
        <div className={styles.examples}>
          <span className="text-muted-hm small">Try:</span>
          {EXAMPLES[language.tag].map((example) => (
            <button
              key={example}
              type="button"
              className={styles.example}
              dir="auto"
              onClick={() => speech.setTranscript(example)}
              disabled={speech.listening}
            >
              {example}
            </button>
          ))}
        </div>
        <LoadingButton onClick={understand} loading={sending} loadingText="Understanding…" disabled={!text.trim()}>
          <i className="bi bi-magic" aria-hidden="true" /> Fill the form
        </LoadingButton>
      </div>
    </div>
  )
}
