// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import styles from './ProgressSteps.module.scss'

// Progress of a multi-step form: a bar (Bootstrap .progress) plus the
// numbered steps. Finished steps can be clicked to go back; future steps
// cannot be skipped to (onStepClick is only called for earlier steps).
// Day 10: label = what the steps are for (the provider onboarding uses it too)
export function ProgressSteps({ steps, current, onStepClick, label = 'Booking progress' }) {
  const percent = Math.round((current / (steps.length - 1)) * 100)

  return (
    <nav className={styles.wrap} aria-label={label}>
      <div className={styles.mobile}>
        Step {current + 1} of {steps.length}: <strong>{steps[current].label}</strong>
      </div>

      <div
        className="progress"
        role="progressbar"
        aria-label={label}
        aria-valuenow={current + 1}
        aria-valuemin={1}
        aria-valuemax={steps.length}
        style={{ height: 6 }}
      >
        <div className={`progress-bar ${styles.bar}`} style={{ width: `${percent}%` }} />
      </div>

      <ol className={styles.steps}>
        {steps.map((step, index) => {
          const state = index < current ? styles.done : index === current ? styles.current : ''
          return (
            <li
              key={step.label}
              className={`${styles.step} ${state}`}
              aria-current={index === current ? 'step' : undefined}
            >
              {index < current && onStepClick ? (
                <button type="button" className={styles.stepButton} onClick={() => onStepClick(index)}>
                  {step.label}
                </button>
              ) : (
                <span className={styles.stepButton}>{step.label}</span>
              )}
            </li>
          )
        })}
      </ol>
    </nav>
  )
}
