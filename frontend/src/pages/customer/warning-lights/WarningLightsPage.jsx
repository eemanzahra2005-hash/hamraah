// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { useCallback, useEffect, useRef, useState } from 'react'
import { getErrorMessage } from '../../../api/errors'
import { warningLightsApi } from '../../../api/warningLightsApi'
import { LoadingButton } from '../../../components/LoadingButton/LoadingButton'
import { PageHeader } from '../../../components/PageHeader/PageHeader'
import { Reveal } from '../../../components/Reveal/Reveal'
import { Skeleton } from '../../../components/Skeleton/Skeleton'
import { DETECTOR_STATE, MAX_PHOTO_MB, SEVERITY } from '../../../config/warningLights'
import { plural } from '../../../utils/format'
import { preparePhoto } from '../../../utils/image'
import pageStyles from '../Customer.module.scss'
import { DetectionCanvas } from './DetectionCanvas'
import { LightGuide } from './LightGuide'
import { ResultPanel } from './ResultPanel'
import { ScanHistory } from './ScanHistory'
import styles from './WarningLights.module.scss'

const IDLE = { status: 'idle', progress: 0, result: null, error: null }

// /customer/warning-lights (Day 12): photograph the dashboard, and Hamraah
// marks every warning light on the photo, says how urgent it is, what to
// do, and offers the right service in one click.
//   status:  GET  /warning-lights/status  (is the detector ready?)
//   scan:    POST /warning-lights/scan    (photo -> lights)
//   guide:   GET  /warning-lights/guide   (works even without the model)
//   history: GET  /warning-lights/scans
// UI animations: <Reveal stagger> fades the cards and sections up one after
// another when they scroll into view (useInView hook).
export default function WarningLightsPage() {
  const [detector, setDetector] = useState({ status: 'loading', message: '', classes: [], knownLights: null })
  const [detectorAttempt, setDetectorAttempt] = useState(0)
  const [guide, setGuide] = useState({ status: 'loading', items: [], error: null })
  const [guideAttempt, setGuideAttempt] = useState(0)
  const [photo, setPhoto] = useState(null) // { file, url }
  const [scan, setScan] = useState(IDLE)
  const [activeKey, setActiveKey] = useState(null)
  const [historyKey, setHistoryKey] = useState(0)
  const [dragging, setDragging] = useState(false)

  const cameraRef = useRef(null)
  const uploadRef = useRef(null)
  const resultsRef = useRef(null)
  // Every scan gets a number; an answer that arrives after a NEWER photo was
  // chosen is ignored, so an old result never covers the new photo
  const scanId = useRef(0)

  const canScan = DETECTOR_STATE[detector.status]?.canScan === true
  const notice = DETECTOR_STATE[detector.status]?.canScan === false ? DETECTOR_STATE[detector.status] : null

  // ---------- Is the detector ready? ----------
  useEffect(() => {
    const controller = new AbortController()
    warningLightsApi
      .status(controller.signal)
      .then((data) => setDetector(data))
      .catch((error) => {
        if (controller.signal.aborted) return
        setDetector({ status: 'UNAVAILABLE', message: getErrorMessage(error), classes: [], knownLights: null })
      })
    return () => controller.abort()
  }, [detectorAttempt])

  // useCallback: runScan below uses it, so it must not change every render
  const recheck = useCallback(() => {
    setDetector((old) => ({ ...old, status: 'loading' }))
    setDetectorAttempt((n) => n + 1)
  }, [])

  // ---------- The guide ----------
  useEffect(() => {
    const controller = new AbortController()
    warningLightsApi
      .guide(controller.signal)
      .then((items) => setGuide({ status: 'done', items, error: null }))
      .catch((error) => {
        if (!controller.signal.aborted) setGuide({ status: 'error', items: [], error: getErrorMessage(error) })
      })
    return () => controller.abort()
  }, [guideAttempt])

  // The preview uses a blob: URL; free it when the photo changes or the page closes
  useEffect(() => {
    if (!photo) return undefined
    return () => URL.revokeObjectURL(photo.url)
  }, [photo])

  // ---------- Scan ----------
  const runScan = useCallback(
    async (file) => {
      const id = ++scanId.current
      setActiveKey(null)
      setScan({ status: 'uploading', progress: 0, result: null, error: null })
      try {
        const result = await warningLightsApi.scan(file, (progress) => {
          if (id === scanId.current) setScan((old) => ({ ...old, progress }))
        })
        if (id !== scanId.current) return
        setScan({ status: 'done', progress: 100, result, error: null })
        setHistoryKey((n) => n + 1) // the new scan appears in the history
        // On a phone the results are BELOW the photo: bring them into view
        if (window.matchMedia('(max-width: 991.98px)').matches) {
          requestAnimationFrame(() => resultsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }))
        }
      } catch (error) {
        if (id !== scanId.current) return
        setScan({ ...IDLE, status: 'error', error: getErrorMessage(error) })
        // 503: the detector went away (not trained / down): show its state
        if (error?.response?.status === 503) recheck()
      }
    },
    [recheck],
  )

  // A photo was taken, picked or dropped
  const choose = async (file) => {
    if (!file) return
    scanId.current += 1 // forget any scan still running
    setScan({ ...IDLE, status: 'preparing' })
    try {
      const prepared = await preparePhoto(file)
      setPhoto({ file: prepared, url: URL.createObjectURL(prepared) })
      if (canScan) runScan(prepared)
      else setScan(IDLE)
    } catch (error) {
      setScan({ ...IDLE, status: 'error', error: error.message })
    }
  }

  const onInput = (event) => {
    choose(event.target.files?.[0])
    event.target.value = '' // the same photo can be chosen again
  }

  const onDrop = (event) => {
    event.preventDefault()
    setDragging(false)
    choose(event.dataTransfer.files?.[0])
  }

  const busy = scan.status === 'uploading' || scan.status === 'preparing'

  return (
    <div className={pageStyles.page}>
      <PageHeader
        title="Warning lights"
        subtitle="Take a photo of your dashboard. Hamraah marks each warning light, tells you if it is safe to drive and what to do next."
        actions={
          detector.status === 'READY' && (
            <span className={styles.readyPill}>
              <i className="bi bi-cpu-fill" aria-hidden="true" />
              Detector ready
              {detector.classes.length > 0 && ` · knows ${plural(detector.classes.length, 'light', 'lights')}`}
            </span>
          )
        }
      />

      {notice && (
        <section className={`${styles.banner} ${styles[notice.tone]}`} role="status">
          <i className={`bi ${notice.icon} ${styles.bannerIcon}`} aria-hidden="true" />
          <div className="flex-grow-1">
            <h3>{notice.title}</h3>
            <p>{notice.text}</p>
          </div>
          <button type="button" className="btn btn-sm btn-outline-primary flex-shrink-0" onClick={recheck}>
            <i className="bi bi-arrow-repeat me-1" aria-hidden="true" />
            Check again
          </button>
        </section>
      )}

      <Reveal className="row g-3" stagger>
        <div className="col-lg-7">
          <section className={`card ${pageStyles.section}`} aria-labelledby="wl-photo-title">
            <div className={pageStyles.sectionHeader}>
              <h3 id="wl-photo-title">Your dashboard photo</h3>
              {detector.status === 'loading' && <span className="small text-muted-hm">Checking the detector…</span>}
            </div>
            <div className={pageStyles.sectionBody}>
              {/* The real file inputs. capture="environment" opens the BACK
                  camera on a phone; on a computer it is a normal file picker. */}
              <input
                ref={cameraRef}
                type="file"
                accept="image/*"
                capture="environment"
                className={styles.fileInput}
                onChange={onInput}
                tabIndex={-1}
                aria-hidden="true"
              />
              <input
                ref={uploadRef}
                type="file"
                accept="image/jpeg,image/png,image/webp,image/*"
                className={styles.fileInput}
                onChange={onInput}
                tabIndex={-1}
                aria-hidden="true"
              />

              {photo ? (
                <>
                  <DetectionCanvas
                    src={photo.url}
                    alt={
                      scan.result
                        ? `Your dashboard photo with ${plural(scan.result.detections.length, 'warning light', 'warning lights')} marked`
                        : 'Your dashboard photo'
                    }
                    detections={scan.result?.detections}
                    image={scan.result?.image}
                    activeKey={activeKey}
                  >
                    {scan.status === 'uploading' && (
                      <div className={styles.scanning} role="status">
                        <span className={styles.scanLine} aria-hidden="true" />
                        <span className="spinner-border spinner-border-sm" aria-hidden="true" />
                        {scan.progress < 100 ? `Uploading… ${scan.progress}%` : 'Finding warning lights…'}
                      </div>
                    )}
                  </DetectionCanvas>
                  <div className={styles.photoActions}>
                    {canScan && !busy && scan.status !== 'done' && (
                      <LoadingButton onClick={() => runScan(photo.file)}>
                        <i className="bi bi-radar me-1" aria-hidden="true" />
                        Scan this photo
                      </LoadingButton>
                    )}
                    <button
                      type="button"
                      className="btn btn-outline-primary"
                      onClick={() => cameraRef.current?.click()}
                      disabled={busy}
                    >
                      <i className="bi bi-camera-fill me-1" aria-hidden="true" />
                      Take another photo
                    </button>
                    <button
                      type="button"
                      className="btn btn-outline-secondary"
                      onClick={() => uploadRef.current?.click()}
                      disabled={busy}
                    >
                      <i className="bi bi-image me-1" aria-hidden="true" />
                      Upload another
                    </button>
                  </div>
                  {!canScan && detector.status !== 'loading' && (
                    <p className="small text-muted-hm mt-2 mb-0">
                      Scanning is switched off until the detector is ready.
                    </p>
                  )}
                </>
              ) : (
                <div
                  className={`${styles.dropzone} ${dragging ? styles.dragging : ''}`}
                  onDragOver={(event) => {
                    event.preventDefault()
                    setDragging(true)
                  }}
                  onDragLeave={() => setDragging(false)}
                  onDrop={onDrop}
                >
                  <span className={styles.dropIcon}>
                    {scan.status === 'preparing' ? (
                      <span className="spinner-border" aria-hidden="true" />
                    ) : (
                      <i className="bi bi-camera-fill" aria-hidden="true" />
                    )}
                  </span>
                  <div>
                    <p className={styles.dropTitle}>Snap the lights on your dashboard</p>
                    <p className="small text-muted-hm mb-0">
                      JPG, PNG or WEBP. Big photos are made smaller before upload (max {MAX_PHOTO_MB} MB). You can also
                      drop a photo here.
                    </p>
                  </div>
                  <div className={styles.pickButtons}>
                    <button
                      type="button"
                      className="btn btn-primary"
                      onClick={() => cameraRef.current?.click()}
                      disabled={busy}
                    >
                      <i className="bi bi-camera-fill me-1" aria-hidden="true" />
                      Take a photo
                    </button>
                    <button
                      type="button"
                      className="btn btn-outline-primary"
                      onClick={() => uploadRef.current?.click()}
                      disabled={busy}
                    >
                      <i className="bi bi-cloud-arrow-up-fill me-1" aria-hidden="true" />
                      Upload a photo
                    </button>
                  </div>
                  <ul className={styles.tips}>
                    <li>
                      <i className="bi bi-key-fill" aria-hidden="true" /> Ignition on, lights visible
                    </li>
                    <li>
                      <i className="bi bi-brightness-high" aria-hidden="true" /> No glare or reflections
                    </li>
                    <li>
                      <i className="bi bi-arrows-angle-contract" aria-hidden="true" /> Fill the photo with the dashboard
                    </li>
                  </ul>
                </div>
              )}

              {scan.status === 'error' && (
                <div className="alert alert-danger d-flex gap-2 mt-3 mb-0" role="alert">
                  <i className="bi bi-exclamation-octagon-fill" aria-hidden="true" />
                  <div>{scan.error}</div>
                </div>
              )}
            </div>
          </section>
        </div>

        <div className="col-lg-5" ref={resultsRef}>
          <section className={`card ${pageStyles.section}`} aria-labelledby="wl-result-title" aria-live="polite">
            <div className={pageStyles.sectionHeader}>
              <h3 id="wl-result-title">What we found</h3>
            </div>
            <div className={pageStyles.sectionBody}>
              {scan.status === 'done' ? (
                <ResultPanel result={scan.result} activeKey={activeKey} onActivate={setActiveKey} />
              ) : scan.status === 'uploading' ? (
                <div aria-busy="true">
                  <Skeleton height={96} radius={12} className="mb-3" />
                  <Skeleton height={72} radius={12} className="mb-3" />
                  <Skeleton height={140} radius={12} />
                </div>
              ) : (
                <ResultPlaceholder />
              )}
            </div>
          </section>
        </div>
      </Reveal>

      <section className="card" aria-labelledby="wl-guide-title">
        <div className={pageStyles.sectionHeader}>
          <h3 id="wl-guide-title">Warning light guide</h3>
          <span className="small text-muted-hm">Most urgent first</span>
        </div>
        <div className={pageStyles.sectionBody}>
          <LightGuide
            guide={guide}
            onRetry={() => {
              setGuide({ status: 'loading', items: [], error: null })
              setGuideAttempt((n) => n + 1)
            }}
          />
        </div>
      </section>

      <section className="card" aria-labelledby="wl-history-title">
        <div className={pageStyles.sectionHeader}>
          <h3 id="wl-history-title">My scans</h3>
        </div>
        <div className={pageStyles.sectionBody}>
          <ScanHistory refreshKey={historyKey} />
        </div>
      </section>
    </div>
  )
}

// Before the first scan: what the three colours mean
function ResultPlaceholder() {
  return (
    <div className="text-center py-3">
      <span className={styles.dropIcon}>
        <i className="bi bi-speedometer2" aria-hidden="true" />
      </span>
      <p className="fw-semibold mt-3 mb-1">Your results appear here</p>
      <p className="small text-muted-hm mb-0">Each light is marked in its colour:</p>
      <ul className={styles.legend}>
        {Object.entries(SEVERITY).map(([key, look]) => (
          <li key={key}>
            <span className={`${styles.pill} ${styles[look.tone]}`}>
              <i className={`bi ${look.icon}`} aria-hidden="true" />
              {look.label}
            </span>
            {look.hint}
          </li>
        ))}
      </ul>
    </div>
  )
}
