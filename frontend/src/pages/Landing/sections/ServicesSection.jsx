// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { getErrorMessage } from '../../../api/errors'
import { serviceTypesApi } from '../../../api/serviceTypesApi'
import { EmptyState } from '../../../components/EmptyState/EmptyState'
import { Reveal } from '../../../components/Reveal/Reveal'
import { Skeleton, SkeletonText } from '../../../components/Skeleton/Skeleton'
import { Icon3D } from '../../../components/Icon3D/Icon3D'
import { serviceStyle } from '../../../config/services'
import { formatPKR } from '../../../utils/format'
import styles from './ServicesSection.module.scss'

// The 5 services, loaded LIVE from GET /api/service-types (public route).
// Three states: loading (skeleton cards), error (message + "Try again"),
// success (the cards). Local state is enough here: no other page needs it.
// UI animations: the heading fades up and the cards follow one by one when
// the section scrolls into view (<Reveal>); each card lifts on hover.
export function ServicesSection() {
  const [services, setServices] = useState([])
  const [status, setStatus] = useState('loading') // 'loading' | 'success' | 'error'
  const [error, setError] = useState('')
  const [reloadKey, setReloadKey] = useState(0)

  useEffect(() => {
    // AbortController cancels the request if the user leaves the page
    // before it finishes (no state update on an unmounted component).
    const controller = new AbortController()

    serviceTypesApi
      .list(controller.signal)
      .then((data) => {
        setServices(data)
        setStatus('success')
      })
      .catch((err) => {
        if (controller.signal.aborted) return
        setError(getErrorMessage(err))
        setStatus('error')
      })

    return () => controller.abort()
  }, [reloadKey])

  const retry = useCallback(() => {
    setStatus('loading')
    setReloadKey((key) => key + 1) // changing the key re-runs the effect
  }, [])

  return (
    <section id="services" className={styles.section} aria-labelledby="services-title">
      <div className="container">
        <Reveal as="header" className={styles.header}>
          <span className="eyebrow">
            <i className="bi bi-grid-fill" aria-hidden="true" /> Services
          </span>
          <h2 id="services-title" className={styles.title}>
            Whatever stopped you, we bring the fix
          </h2>
          <p className={styles.subtitle}>
            Upfront prices: a fixed call-out fee plus a small charge per kilometre. No surprises at the roadside.
          </p>
        </Reveal>

        {status === 'error' && (
          <div className="card">
            <EmptyState
              tone="danger"
              icon="bi-cloud-slash"
              title="Services could not be loaded"
              message={error}
              action={
                <button type="button" className="btn btn-primary" onClick={retry}>
                  <i className="bi bi-arrow-clockwise me-1" aria-hidden="true" /> Try again
                </button>
              }
            />
          </div>
        )}

        {status !== 'error' && (
          <Reveal className={styles.grid} stagger aria-busy={status === 'loading'} aria-live="polite">
            {status === 'loading'
              ? Array.from({ length: 5 }, (_, i) => (
                  <div key={i} className={`card ${styles.card}`}>
                    <Skeleton width={48} height={48} radius={12} className="mb-3" />
                    <Skeleton width="70%" height={18} className="mb-3" />
                    <SkeletonText lines={3} />
                    <Skeleton width="50%" height={22} className="mt-4" />
                  </div>
                ))
              : services.map((service) => {
                  const look = serviceStyle(service.code)
                  return (
                    <article
                      key={service.id}
                      className={`card hm-card-hover ${styles.card}`}
                      style={{ '--tone': look.color }}
                    >
                      <span className={styles.icon}>
                        <Icon3D name={look.icon3d} size={48} />
                      </span>
                      <h3 className={styles.name}>{service.name}</h3>
                      <p className={styles.description}>{service.description}</p>
                      <div className={styles.price}>
                        <span className={styles.from}>From</span>
                        <strong>{formatPKR(service.baseFee)}</strong>
                        <span className={styles.perKm}>+ {formatPKR(service.perKmRate)}/km</span>
                      </div>
                    </article>
                  )
                })}
          </Reveal>
        )}

        <p className={styles.note}>
          <i className="bi bi-moon-stars me-1" aria-hidden="true" /> A night surcharge applies late at night. Fuel is
          charged at the current per-litre price. <Link to="/register">Create an account</Link> to get an exact quote.
        </p>
      </div>
    </section>
  )
}
