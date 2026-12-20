// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { Modal } from '../../../components/Modal/Modal'
import { VIDEOS } from '../../../config/videos'
import { useReducedMotion } from '../../../hooks/useReducedMotion'
import styles from './DemoVideoModal.module.scss'

// The four steps under the video (short versions of the HowItWorks section)
const STEPS = [
  'Say or tap what happened',
  'See the price first',
  'The nearest provider accepts',
  'Track live, OTP, pay',
]

// Video backgrounds: the hero's "How it works" button opens this dialog with
// a demo video. The clip in public/videos/demo-720.* is a PLACEHOLDER (a
// driver checking a map on the phone). Replace the two files with a real
// screen recording of the app under the same names (and a new poster) and
// nothing in the code needs to change.
//
// Unlike the background videos this one has controls (pause, full screen,
// seek): the person opened it on purpose. It starts muted (the browser
// only allows muted autoplay) and does not start by itself at all when
// "reduce motion" is on. Closing the dialog removes the <video>, which
// stops it and frees its memory.
export function DemoVideoModal({ show, onClose }) {
  const reducedMotion = useReducedMotion()

  // "Read the steps": close the dialog and scroll to the HowItWorks section
  const readSteps = () => {
    onClose()
    document.getElementById('how-it-works')?.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth' })
  }

  return (
    <Modal
      show={show}
      onClose={onClose}
      title="How Hamraah works"
      icon="bi-play-circle"
      size="lg"
      footer={
        <>
          <button type="button" className="btn btn-outline-primary" onClick={readSteps}>
            <i className="bi bi-list-ol me-1" aria-hidden="true" /> Read the 4 steps
          </button>
          <button type="button" className="btn btn-primary" onClick={onClose}>
            Close
          </button>
        </>
      }
    >
      <div className={styles.player}>
        <video
          className={styles.video}
          controls
          autoPlay={!reducedMotion}
          muted
          loop
          playsInline
          preload="metadata"
          poster={VIDEOS.demo.poster}
          aria-label="Demo video: how to book roadside help with Hamraah (placeholder clip)"
        >
          <source src={VIDEOS.demo.webm} type="video/webm" />
          <source src={VIDEOS.demo.mp4} type="video/mp4" />
        </video>
        <span className={styles.badge}>Placeholder demo</span>
      </div>

      <ol className={styles.steps}>
        {STEPS.map((step) => (
          <li key={step}>{step}</li>
        ))}
      </ol>
      <p className="small text-body-secondary mb-0">
        This short clip is a placeholder. A screen recording of the real app (voice booking, live tracking and the OTP
        check) will replace it.
      </p>
    </Modal>
  )
}
