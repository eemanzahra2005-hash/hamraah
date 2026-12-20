// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { useState } from 'react'
import { getErrorMessage } from '../../../api/errors'
import { aiApi } from '../../../api/safetyApi'
import { LoadingButton } from '../../../components/LoadingButton/LoadingButton'
import { useLocalStorage } from '../../../hooks/useLocalStorage'
import { useSpeechRecognition } from '../../../hooks/useSpeechRecognition'
import { parseVoiceIntent } from '../../../utils/voiceIntent'
import styles from './Booking.module.scss'

// Language toggle: the browser's recogniser needs a BCP-47 tag, the
// backend's voice-intent route wants 'ur' or 'en'
const LANGUAGES = [
  { tag: 'ur-PK', api: 'ur', label: 'اردو Urdu' },
  { tag: 'en-US', api: 'en', label: 'English' },
]

// "Try:" chips. A tap puts the sentence in the box (no microphone needed,
// handy in the viva too); then press "Fill the form".
const EXAMPLES = {
  'ur-PK': ['Petrol khatam ho gaya hai', 'Battery dead hai G-9 mein', 'گاڑی بند ہو گئی، اسٹارٹ نہیں ہو رہی'],
  'en-US': [
    'Front left tyre is flat near Faisal Mosque',
    'My battery is dead, I need a jump start in G-9',
    'Out of petrol, need 5 litres near Centaurus Mall',
  ],
}

const MAX_TEXT = 500 // VoiceIntentDto: @MaxLength(500)

// What the label above the box says while the microphone is on
const STATUS_TEXT = {
  starting: 'Starting the microphone…',
  listening: 'Listening… speak now',
  hearing: 'Hearing you…',
}

// When the server cannot answer at all (offline, down, 429 "too many"),
// the sentence is read IN THE BROWSER by the same keyword rules
const serverUnreachable = (failure) =>
  !failure?.response || failure.response.status >= 500 || failure.response.status === 429

// Voice booking (extra feature):
// 1. the browser turns speech into text (useSpeechRecognition, Web Speech API)
// 2. the text goes to POST /api/ai/voice-intent (Gemini with a key; the
//    keyword rules without one or when Gemini fails)
// 3. onResult(intent, text) fills the wizard; the customer reviews it.
// Typing works too: no microphone, Firefox, or a blocked mic all end at step 2.
// Fix: voice booking. If step 2 cannot reach the server, utils/voiceIntent.js
// (the same rules, offline) answers instead, so the form still fills.
export function VoicePanel({ onResult }) {
  const speech = useSpeechRecognition()
  const [lang, setLang] = useLocalStorage('hamraah.voiceLang', 'ur-PK')
  const [sending, setSending] = useState(false)
  const [error, setError] = useState(null)
  const [notice, setNotice] = useState(null)
  const [noMatch, setNoMatch] = useState(false)

  const language = LANGUAGES.find((option) => option.tag === lang) ?? LANGUAGES[0]
  // typed + spoken (+ the words still being recognised while listening)
  const text = speech.listening ? speech.fullText : speech.transcript
  const hasText = text.trim().length > 0

  const toggleMic = () => {
    setNoMatch(false)
    setNotice(null)
    if (speech.listening) speech.stop()
    else speech.start(language.tag)
  }

  const fillWith = (sentence) => {
    speech.clearError()
    setNoMatch(false)
    speech.setTranscript(sentence)
  }

  const understand = async () => {
    const sentence = text.trim().slice(0, MAX_TEXT)
    if (!sentence) return
    if (speech.listening) {
      speech.stop()
      speech.setTranscript(sentence) // keep the live words that are on screen
    }
    setSending(true)
    setError(null)
    setNotice(null)
    setNoMatch(false)
    let intent
    try {
      intent = await aiApi.voiceIntent({ text: sentence, lang: language.api })
      // Gemini could not tell the service: the rules may still know it
      if (!intent.serviceCode) {
        const offline = parseVoiceIntent(sentence, language.api)
        if (offline.serviceCode) intent = offline
      }
    } catch (failure) {
      if (!serverUnreachable(failure)) {
        setError(getErrorMessage(failure))
        setSending(false)
        return
      }
      intent = parseVoiceIntent(sentence, language.api)
      setNotice('The server could not be reached, so this device read your sentence (offline keyword rules).')
    }
    setSending(false)
    // confidence 0 = it could not tell which service: let the customer choose
    if (!intent.serviceCode) setNoMatch(true)
    onResult(intent, sentence)
  }

  return (
    <div className={styles.voice}>
      <div className={styles.voiceHead}>
        <div>
          <h3 className={styles.voiceTitle}>
            <i className="bi bi-mic-fill" aria-hidden="true" /> Book by voice
          </h3>
          <p className={styles.voiceHint}>
            Say or type what happened in Urdu, Roman Urdu or English. We fill in the form for you.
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
            title={speech.listening ? 'Stop listening' : 'Press and speak'}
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
          <div className="d-flex align-items-center justify-content-between gap-2">
            <label htmlFor="voice-text" className={`form-label ${speech.listening ? styles.liveLabel : ''}`}>
              {speech.listening && <span className={styles.liveDot} aria-hidden="true" />}
              {STATUS_TEXT[speech.status] ?? 'What happened?'}
            </label>
            {hasText && !speech.listening && (
              <button type="button" className="btn btn-link btn-sm p-0 mb-2" onClick={speech.reset}>
                Clear
              </button>
            )}
          </div>
          <textarea
            id="voice-text"
            className={`form-control ${speech.listening ? styles.liveText : ''}`}
            rows={3}
            maxLength={MAX_TEXT}
            dir="auto" // Urdu script is right-to-left, English left-to-right
            value={text}
            onChange={(event) => {
              setNoMatch(false)
              speech.setTranscript(event.target.value)
            }}
            readOnly={speech.listening} // the live words are being written in
            placeholder={EXAMPLES[language.tag][0]}
            aria-describedby="voice-live"
          />
          <div id="voice-live" className={styles.live} aria-live="polite">
            {speech.status === 'listening' && 'The microphone is on. Speak now, then press stop or “Fill the form”.'}
            {speech.status === 'hearing' && (speech.interim ? 'Writing down what you say…' : 'Still listening…')}
          </div>
        </div>
      </div>

      {speech.error && (
        <div className="alert alert-warning small mb-0" role="alert">
          <i className="bi bi-mic-mute-fill me-1" aria-hidden="true" />
          {speech.error}
          {speech.errorCode === 'not-allowed' && (
            <ol className="mb-0 mt-2 ps-3">
              <li>Click the icon at the left of the address bar.</li>
              <li>
                Set <strong>Microphone</strong> to <strong>Allow</strong> (Chrome: Site settings → Microphone).
              </li>
              <li>Reload the page and press the mic again.</li>
            </ol>
          )}
        </div>
      )}
      {error && (
        <div className="alert alert-danger small mb-0" role="alert">
          {error}
        </div>
      )}
      {notice && (
        <div className="alert alert-info small mb-0" role="status">
          <i className="bi bi-wifi-off me-1" aria-hidden="true" />
          {notice}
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
              onClick={() => fillWith(example)}
              disabled={speech.listening}
            >
              {example}
            </button>
          ))}
        </div>
        <LoadingButton onClick={understand} loading={sending} loadingText="Understanding…" disabled={!hasText}>
          <i className="bi bi-magic" aria-hidden="true" /> Fill the form
        </LoadingButton>
      </div>
    </div>
  )
}
