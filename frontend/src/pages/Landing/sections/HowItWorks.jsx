// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { Reveal } from '../../../components/Reveal/Reveal'
import styles from './HowItWorks.module.scss'

// The booking flow of the backend, in 4 steps a customer understands
const STEPS = [
  {
    icon: 'bi-mic-fill',
    title: 'Tell us what happened',
    text: 'Tap a service or just say it — “tyre puncture ho gaya” — in Urdu, Roman Urdu or English. Your location is picked up automatically.',
  },
  {
    icon: 'bi-receipt',
    title: 'See the price first',
    text: 'You get an upfront quote: call-out fee, distance and fuel litres. Nothing is booked until you confirm.',
  },
  {
    icon: 'bi-broadcast',
    title: 'The nearest verified provider accepts',
    text: 'Your job is offered to the best-rated provider nearby. If they do not answer within 45 seconds, the next one is asked.',
  },
  {
    icon: 'bi-geo-alt-fill',
    title: 'Track live, verify, pay',
    text: 'Watch them arrive on the map, share the trip with family, read out your OTP before work starts, then pay by cash, card, JazzCash, Easypaisa or wallet.',
  },
]

// Vertical timeline. The numbered dots and the line joining them are NOT
// HTML elements: they are ::before and ::after pseudo-elements (see SCSS).
// UI animations: the intro fades up, the 4 steps follow one by one
// (<Reveal stagger> on the <ol>), each step card lifts on hover.
export function HowItWorks() {
  return (
    <section id="how-it-works" className={styles.section} aria-labelledby="how-title">
      <div className="container">
        {/* Day 13: a small gutter on phones. A row's negative margin is half the
            gutter; g-4/g-5 (2-3 rem here) is wider than the container's padding and
            made the page scroll sideways at 360 px. */}
        <div className="row g-3 g-lg-5 align-items-start">
          <div className="col-lg-5">
            <Reveal className={styles.intro}>
              <span className="eyebrow">
                <i className="bi bi-signpost-split-fill" aria-hidden="true" /> How it works
              </span>
              <h2 id="how-title" className={styles.title}>
                From stranded to sorted in four steps
              </h2>
              <p className={styles.text}>
                Every step is tracked on the server: who accepted, when the provider arrived, the OTP check and the
                payment. You always know what is happening — and so does your family.
              </p>
              <div className={styles.safety}>
                <i className="bi bi-sign-stop-fill" aria-hidden="true" />
                <div>
                  <strong>SOS on every job</strong>
                  <span>One tap alerts our team and gives you 1122, 130 and 15.</span>
                </div>
              </div>
            </Reveal>
          </div>

          <div className="col-lg-7">
            <Reveal as="ol" className={styles.timeline} stagger>
              {STEPS.map((step) => (
                <li key={step.title} className={styles.step}>
                  <div className={`card hm-card-hover ${styles.card}`}>
                    <span className="icon-tile">
                      <i className={`bi ${step.icon}`} aria-hidden="true" />
                    </span>
                    <div>
                      <h3 className={styles.stepTitle}>{step.title}</h3>
                      <p className={styles.stepText}>{step.text}</p>
                    </div>
                  </div>
                </li>
              ))}
            </Reveal>
          </div>
        </div>
      </div>
    </section>
  )
}
