// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { FEATURES } from '../../../config/services'
import styles from './FeaturesSection.module.scss'

// 8 feature cards (config/services.js), in a responsive Bootstrap grid:
// 1 column on phones, 2 on tablets, 4 on desktops.
export function FeaturesSection() {
  return (
    <section id="features" className={styles.section} aria-labelledby="features-title">
      <div className="container">
        <header className={styles.header}>
          <span className="eyebrow">
            <i className="bi bi-stars" aria-hidden="true" /> Features
          </span>
          <h2 id="features-title" className={styles.title}>
            Rescue today. Prevent tomorrow.
          </h2>
          <p className={styles.subtitle}>
            Five roadside services, plus smart tools that help you avoid the breakdown in the first place.
          </p>
        </header>

        <div className="row row-cols-1 row-cols-sm-2 row-cols-xl-4 g-3">
          {FEATURES.map((feature) => (
            <div className="col" key={feature.title}>
              <article
                className={`card h-100 card-hover ${styles.card} ${feature.tone === 'warning' ? styles.warning : ''}`}
              >
                <span className={styles.icon}>
                  <i className={`bi ${feature.icon}`} aria-hidden="true" />
                </span>
                <h3 className={styles.name}>{feature.title}</h3>
                <p className={styles.text}>{feature.text}</p>
              </article>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}
