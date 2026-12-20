// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { useState } from 'react'
import { adminApi } from '../../api/adminApi'
import { getErrorMessage } from '../../api/errors'
import { ConfirmModal } from '../../components/ConfirmModal/ConfirmModal'
import { EmptyState } from '../../components/EmptyState/EmptyState'
import { PageHeader } from '../../components/PageHeader/PageHeader'
import { SkeletonText } from '../../components/Skeleton/Skeleton'
import { serviceStyle } from '../../config/services'
import { useKeyedFetch } from '../../hooks/useKeyedFetch'
import { useToast } from '../../hooks/useToast'
import { formatDateTime, plural } from '../../utils/format'
import shared from '../customer/Customer.module.scss'
import styles from './Admin.module.scss'

const GROUPS = [
  {
    key: 'FUEL',
    title: 'Fuel prices',
    icon: 'bi-fuel-pump-fill',
    hint: 'The price per litre in every new fuel quote.',
  },
  {
    key: 'FEES',
    title: 'Fees',
    icon: 'bi-cash-coin',
    hint: 'Fuel delivery per km, and the fee after a provider has set off.',
  },
  {
    key: 'NIGHT',
    title: 'Night surcharge',
    icon: 'bi-moon-stars-fill',
    hint: 'Added to the service fee at night (Pakistan time). 22 to 6 means 10 pm to 6 am.',
  },
  {
    key: 'COMMISSION',
    title: 'Commission',
    icon: 'bi-percent',
    hint: "Hamraah's share of each job. Jobs already done keep the % they were paid with.",
  },
]
// UpdateServiceTypeDto: baseFee 0-50000, perKmRate 0-1000 (2 decimals)
const SERVICE_LIMITS = { baseFee: { min: 0, max: 50000 }, perKmRate: { min: 0, max: 1000 } }

// '' when the text is a valid value for these limits, else the reason.
// The backend checks the same rules (setting-rules.ts, the DTOs); this is
// only so the admin sees the problem before pressing Save.
function problemOf(text, { min, max, integer = false }) {
  if (String(text).trim() === '') return 'Enter a value'
  const value = Number(text)
  if (!Number.isFinite(value)) return 'Enter a number'
  if (value < min || value > max) return `Between ${min} and ${max}`
  if (integer && !Number.isInteger(value)) return 'A whole number'
  // Checked on the TEXT: 0.29 * 100 is 28.999... in floating point
  if (!integer && !/^\d+(\.\d{1,2})?$/.test(String(text).trim())) return 'At most 2 decimals'
  return ''
}

// Day 11: /admin/pricing. Prices are DATA, not code (Day 4 pricing strategy):
//   GET/PATCH /api/admin/settings       fuel prices, fees, night, commission
//   GET /api/admin/service-types, PATCH /api/admin/service-types/:code
//                                       base fee and per-km rate of a service
// Only the CHANGED fields are kept in state (overrides): the inputs show
// "override ?? value from the server", so no copy of the server data has to
// be synced into state. Save asks for confirmation with an old -> new list.
// The next quote uses the new numbers at once; booked requests keep theirs.
export default function PricingPage() {
  const toast = useToast()
  const settings = useKeyedFetch('settings', (signal) => adminApi.settings(signal))
  const services = useKeyedFetch('services', (signal) => adminApi.serviceTypes(signal))
  const [edits, setEdits] = useState({}) // { 'setting:FUEL_PRICE_PETROL': '300', 'service:TYRE:baseFee': '400' }
  const [confirming, setConfirming] = useState(false)
  const [saving, setSaving] = useState(false)

  const settingRows = settings.data ?? []
  const serviceRows = services.data ?? []

  // Every edited field that really differs from the server value
  const changes = []
  for (const row of settingRows) {
    const id = `setting:${row.key}`
    if (id in edits && Number(edits[id]) !== row.value) {
      changes.push({
        id,
        label: row.rule.label,
        unit: row.rule.unit,
        from: row.value,
        to: edits[id],
        rule: row.rule,
        key: row.key,
      })
    }
  }
  for (const row of serviceRows) {
    for (const field of ['baseFee', 'perKmRate']) {
      const id = `service:${row.code}:${field}`
      if (id in edits && Number(edits[id]) !== row[field]) {
        changes.push({
          id,
          label: `${row.name}: ${field === 'baseFee' ? 'base fee' : 'per km'}`,
          unit: field === 'baseFee' ? 'PKR' : 'PKR / km',
          from: row[field],
          to: edits[id],
          rule: SERVICE_LIMITS[field],
          code: row.code,
          field,
        })
      }
    }
  }
  const invalid = changes.some((change) => problemOf(change.to, change.rule))

  const edit = (id, text) => setEdits((old) => ({ ...old, [id]: text }))

  const save = async () => {
    setSaving(true)
    const settingChanges = changes.filter((change) => change.key)
    const byService = new Map()
    for (const change of changes.filter((item) => item.code)) {
      byService.set(change.code, { ...byService.get(change.code), [change.field]: Number(change.to) })
    }
    const saved = []
    try {
      // 1. All settings in ONE call (the backend saves them in one transaction)
      if (settingChanges.length) {
        await adminApi.updateSettings(settingChanges.map((change) => ({ key: change.key, value: Number(change.to) })))
        saved.push(...settingChanges.map((change) => change.id))
      }
      // 2. One call per changed service
      for (const [code, prices] of byService) {
        await adminApi.updateServiceType(code, prices)
        saved.push(...changes.filter((change) => change.code === code).map((change) => change.id))
      }
      toast.success(`${plural(changes.length, 'price', 'prices')} saved. New quotes use them now.`, 'Pricing updated')
      setConfirming(false)
    } catch (error) {
      toast.error(getErrorMessage(error), saved.length ? 'Saved only in part' : 'Nothing was saved')
    } finally {
      // Forget the edits that were saved; failed ones stay for another try
      setEdits((old) => Object.fromEntries(Object.entries(old).filter(([id]) => !saved.includes(id))))
      setSaving(false)
      settings.reload()
      services.reload()
    }
  }

  const loadError = settings.error ?? services.error
  if (loadError && !settings.previous && !services.previous) {
    return (
      <div className={shared.page}>
        <PageHeader title="Pricing & settings" />
        <div className="card">
          <EmptyState
            tone="danger"
            icon="bi-exclamation-triangle"
            title="Could not load the prices"
            message={loadError}
            action={
              <button
                type="button"
                className="btn btn-outline-primary"
                onClick={() => {
                  settings.reload()
                  services.reload()
                }}
              >
                Try again
              </button>
            }
          />
        </div>
      </div>
    )
  }

  const loaded = settings.data && services.data

  return (
    <div className={shared.page}>
      <PageHeader
        title="Pricing & settings"
        subtitle="Fuel prices, service fees and the commission. A change is used by the next quote; booked requests keep their price."
      />

      {!loaded ? (
        <div className="row g-3">
          {[1, 2, 3, 4].map((index) => (
            <div key={index} className="col-lg-6">
              <div className="card card-body">
                <SkeletonText lines={4} />
              </div>
            </div>
          ))}
        </div>
      ) : (
        <form
          onSubmit={(event) => {
            event.preventDefault()
            if (changes.length && !invalid) setConfirming(true)
          }}
          noValidate
        >
          <div className="row g-3">
            {GROUPS.map((group) => (
              <div key={group.key} className="col-lg-6">
                <section className="card card-body h-100">
                  <h2 className="h6 mb-1">
                    <i className={`bi ${group.icon} text-primary me-2`} aria-hidden="true" />
                    {group.title}
                  </h2>
                  <p className="small text-muted-hm mb-2">{group.hint}</p>
                  {settingRows
                    .filter((row) => row.rule.group === group.key)
                    .map((row) => (
                      <PriceField
                        key={row.key}
                        id={`setting:${row.key}`}
                        label={row.rule.label}
                        note={row.updatedAt ? `Changed ${formatDateTime(row.updatedAt)}` : 'Not set: run the seed'}
                        unit={row.rule.unit}
                        rule={row.rule}
                        serverValue={row.value}
                        edits={edits}
                        onEdit={edit}
                      />
                    ))}
                </section>
              </div>
            ))}

            <div className="col-12">
              <section className="card overflow-hidden">
                <div className="card-body pb-0">
                  <h2 className="h6 mb-1">
                    <i className="bi bi-tags-fill text-primary me-2" aria-hidden="true" />
                    Service base prices
                  </h2>
                  <p className="small text-muted-hm mb-2">
                    The fixed fee of each service and its rate per km of the provider&apos;s trip (fuel uses the
                    delivery fee above instead).
                  </p>
                </div>
                <div className="table-responsive">
                  <table className={`table ${styles.table}`}>
                    <thead>
                      <tr>
                        <th scope="col">Service</th>
                        <th scope="col">Base fee (PKR)</th>
                        <th scope="col">Per km (PKR)</th>
                      </tr>
                    </thead>
                    <tbody>
                      {serviceRows.map((row) => {
                        const look = serviceStyle(row.code)
                        return (
                          <tr key={row.code}>
                            <td>
                              <i className={`bi ${look.icon} me-2`} style={{ color: look.color }} aria-hidden="true" />
                              <span className="fw-semibold">{row.name}</span>
                              {!row.isActive && <span className="badge text-bg-secondary ms-2">Switched off</span>}
                            </td>
                            {['baseFee', 'perKmRate'].map((field) => (
                              <td key={field} style={{ minWidth: '9rem' }}>
                                <NumberInput
                                  id={`service:${row.code}:${field}`}
                                  label={`${row.name} ${field === 'baseFee' ? 'base fee' : 'per km rate'}`}
                                  rule={SERVICE_LIMITS[field]}
                                  serverValue={row[field]}
                                  edits={edits}
                                  onEdit={edit}
                                />
                              </td>
                            ))}
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>
                </div>
              </section>
            </div>
          </div>

          {/* The save bar: sticks to the bottom while there are changes */}
          <div
            className="card card-body mt-3 d-flex flex-row flex-wrap align-items-center gap-2 position-sticky bottom-0 shadow-sm"
            style={{ zIndex: 5 }}
          >
            <span className="me-auto small">
              {changes.length ? (
                <strong>{plural(changes.length, 'unsaved change', 'unsaved changes')}</strong>
              ) : (
                <span className="text-muted-hm">No changes</span>
              )}
              {invalid && <span className="text-danger ms-2">Fix the red fields first.</span>}
            </span>
            <button
              type="button"
              className="btn btn-outline-secondary"
              disabled={!changes.length}
              onClick={() => setEdits({})}
            >
              Discard
            </button>
            <button type="submit" className="btn btn-primary" disabled={!changes.length || invalid}>
              <i className="bi bi-check2-circle me-1" aria-hidden="true" /> Review & save
            </button>
          </div>
        </form>
      )}

      <ConfirmModal
        show={confirming}
        title="Save these prices?"
        message="New quotes use them at once. Requests already booked keep the price they were booked with."
        icon="bi-tags-fill"
        confirmLabel={`Save ${plural(changes.length, 'change', 'changes')}`}
        loading={saving}
        onConfirm={save}
        onCancel={() => setConfirming(false)}
      >
        <ul className={styles.diff}>
          {changes.map((change) => (
            <li key={change.id}>
              <span>{change.label}</span>
              <span className="text-nowrap">
                <del>{change.from ?? '—'}</del> → <strong>{Number(change.to)}</strong>{' '}
                <span className="text-muted-hm small">{change.unit}</span>
              </span>
            </li>
          ))}
        </ul>
      </ConfirmModal>
    </div>
  )
}

// One setting: label, unit, last change and the number box
function PriceField({ id, label, note, unit, rule, serverValue, edits, onEdit }) {
  const changed = id in edits && Number(edits[id]) !== serverValue
  return (
    <div className={`${styles.settingRow} ${changed ? styles.changed : ''}`}>
      <div className="min-w-0">
        <label htmlFor={id} className="fw-semibold d-block">
          {label}
        </label>
        <span className="small text-muted-hm">
          {unit} · {rule.min}–{rule.max} · {note}
        </span>
      </div>
      <NumberInput
        id={id}
        label={label}
        rule={rule}
        serverValue={serverValue}
        edits={edits}
        onEdit={onEdit}
        hideLabel
      />
    </div>
  )
}

function NumberInput({ id, label, rule, serverValue, edits, onEdit, hideLabel = false }) {
  const text = id in edits ? edits[id] : (serverValue ?? '')
  const problem = id in edits ? problemOf(text, rule) : ''
  const changed = id in edits && Number(edits[id]) !== serverValue
  return (
    <div className={changed ? styles.changed : undefined}>
      {!hideLabel && (
        <label htmlFor={id} className="visually-hidden">
          {label}
        </label>
      )}
      <input
        id={id}
        type="number"
        inputMode="decimal"
        className={`form-control ${problem ? 'is-invalid' : ''}`}
        value={text}
        min={rule.min}
        max={rule.max}
        step={rule.integer ? 1 : 0.01}
        onChange={(event) => onEdit(id, event.target.value)}
        aria-invalid={Boolean(problem)}
        aria-describedby={problem ? `${id}-problem` : undefined}
      />
      {problem && (
        <div id={`${id}-problem`} className="invalid-feedback">
          {problem}
        </div>
      )}
    </div>
  )
}
