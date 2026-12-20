// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { Icon3D } from '../../../components/Icon3D/Icon3D'
import { Reveal } from '../../../components/Reveal/Reveal'
import { FEATURES } from '../../../config/services'
import styles from './FeaturesSection.module.scss'

// 8 feature cards (config/services.js), in a responsive Bootstrap grid:
// 1 column on phones, 2 on tablets, 4 on desktops.
// UI animations: heading and cards fade up on scroll (<Reveal>, the cards
// one after the other), each card lifts on hover (hm-card-hover).
export function FeaturesSection() {
  return (
    <section id="features" className={styles.section} aria-labelledby="features-title">
      <div className="container">
        <Reveal as="header" className={styles.header}>
          <span className="eyebrow">
            <i className="bi bi-stars" aria-hidden="true" /> Features
          </span>
          <h2 id="features-title" className={styles.title}>
            Rescue today. Prevent tomorrow.
          </h2>
          <p className={styles.subtitle}>
            Five roadside services, plus smart tools that help you avoid the breakdown in the first place.
          </p>
        </Reveal>

        <Reveal className="row row-cols-1 row-cols-sm-2 row-cols-lg-3 row-cols-xl-5 g-3" stagger>
          {FEATURES.map((feature) => (
            <div className="col" key={feature.title}>
              <article
                className={`card h-100 hm-card-hover ${styles.card} ${feature.tone === 'warning' ? styles.warning : ''}`}
              >
                <span className={styles.icon}>
                  <Icon3D name={feature.icon} size={48} />
                </span>
                <h3 className={styles.name}>{feature.title}</h3>
                <p className={styles.text}>{feature.text}</p>
              </article>
            </div>
          ))}
        </Reveal>
      </div>
    </section>
  )
}
