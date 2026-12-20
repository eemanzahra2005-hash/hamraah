// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { useCallback, useEffect, useState } from 'react'
import { useSelector } from 'react-redux'
import { getErrorMessage, getFieldErrors } from '../../api/errors'
import { contactsApi } from '../../api/usersApi'
import { ConfirmModal } from '../../components/ConfirmModal/ConfirmModal'
import { EmptyState } from '../../components/EmptyState/EmptyState'
import { LoadingButton } from '../../components/LoadingButton/LoadingButton'
import { Modal } from '../../components/Modal/Modal'
import { PageHeader } from '../../components/PageHeader/PageHeader'
import { Reveal } from '../../components/Reveal/Reveal'
import { Skeleton } from '../../components/Skeleton/Skeleton'
import { selectCurrentUser } from '../../features/auth/authSlice'
import { useToast } from '../../hooks/useToast'
import { humanize, initials } from '../../utils/format'
import { CONTACT_RELATIONS, MAX_CONTACTS, normalisePhone, validateContact } from '../../utils/validators'
import styles from './Customer.module.scss'

const EMPTY = { name: '', phone: '', relation: '' }

// /customer/contacts: up to 3 people who get a ready-made message when the
// customer presses SOS (GET/POST/PATCH/DELETE /api/users/me/emergency-contacts).
// This list is only used on this page, so it lives in local state, not Redux.
// UI animations: the cards lift on hover / tap, a gradient border runs
// around them and their icon bounces (hm-card-hover, _motion.scss).
// UI animations: <Reveal stagger> fades the cards and sections up one after
// another when they scroll into view (useInView hook).
export default function ContactsPage() {
  const toast = useToast()
  const user = useSelector(selectCurrentUser)
  const [contacts, setContacts] = useState([])
  const [status, setStatus] = useState('loading')
  const [loadError, setLoadError] = useState(null)
  const [editing, setEditing] = useState(null) // null | {} (add) | contact (edit)
  const [form, setForm] = useState(EMPTY)
  const [errors, setErrors] = useState({})
  const [saving, setSaving] = useState(false)
  const [deleting, setDeleting] = useState(null)

  // attempt grows on "Try again" and re-runs the effect; state is set only
  // when the answer arrives (AbortController cancels it if the page closes)
  const [attempt, setAttempt] = useState(0)
  useEffect(() => {
    const controller = new AbortController()
    contactsApi
      .list(controller.signal)
      .then((list) => {
        setContacts(list)
        setStatus('done')
      })
      .catch((error) => {
        if (controller.signal.aborted) return
        setLoadError(getErrorMessage(error))
        setStatus('failed')
      })
    return () => controller.abort()
  }, [attempt])

  const load = () => {
    setStatus('loading')
    setAttempt((count) => count + 1)
  }

  const openForm = (contact) => {
    setEditing(contact)
    setForm(contact?.id ? { name: contact.name, phone: contact.phone, relation: contact.relation } : EMPTY)
    setErrors({})
  }
  const closeForm = useCallback(() => setEditing(null), [])
  const closeDelete = useCallback(() => setDeleting(null), [])

  const update = (field) => (event) => setForm((current) => ({ ...current, [field]: event.target.value }))

  const save = async (event) => {
    event.preventDefault()
    const found = validateContact(form, user?.phone)
    setErrors(found)
    if (Object.keys(found).length > 0) return

    const body = { name: form.name.trim(), phone: normalisePhone(form.phone), relation: form.relation }
    setSaving(true)
    try {
      if (editing?.id) {
        const saved = await contactsApi.update(editing.id, body)
        setContacts((list) => list.map((contact) => (contact.id === saved.id ? saved : contact)))
      } else {
        const saved = await contactsApi.create(body)
        setContacts((list) => [...list, saved])
      }
      toast.success(`${body.name} will get your SOS message.`, editing?.id ? 'Contact updated' : 'Contact added')
      setEditing(null)
    } catch (error) {
      setErrors(getFieldErrors(error))
      toast.error(getErrorMessage(error)) // e.g. 409 duplicate number, 400 more than 3
    } finally {
      setSaving(false)
    }
  }

  const confirmDelete = async () => {
    setSaving(true)
    try {
      await contactsApi.remove(deleting.id)
      setContacts((list) => list.filter((contact) => contact.id !== deleting.id))
      toast.success(`${deleting.name} was removed.`, 'Contact deleted')
      setDeleting(null)
    } catch (error) {
      toast.error(getErrorMessage(error))
    } finally {
      setSaving(false)
    }
  }

  const full = contacts.length >= MAX_CONTACTS

  return (
    <div className={styles.page}>
      <PageHeader
        title="SOS contacts"
        subtitle={`When you press SOS, Hamraah prepares an SMS and WhatsApp message with your live location for these people (at most ${MAX_CONTACTS}).`}
        actions={
          <button type="button" className="btn btn-primary" onClick={() => openForm({})} disabled={full}>
            <i className="bi bi-person-plus-fill me-1" aria-hidden="true" /> Add contact
          </button>
        }
      />

      {status === 'loading' ? (
        <Reveal className="row g-3" aria-busy="true" stagger>
          {[1, 2].map((key) => (
            <div key={key} className="col-md-6 col-xl-4">
              <div className="card p-3 d-flex flex-row gap-3 align-items-center">
                <Skeleton circle width={44} height={44} />
                <div className="flex-grow-1">
                  <Skeleton width="55%" height={14} className="mb-2" />
                  <Skeleton width="40%" height={12} />
                </div>
              </div>
            </div>
          ))}
        </Reveal>
      ) : status === 'failed' ? (
        <div className="card">
          <EmptyState
            tone="danger"
            icon="bi-wifi-off"
            title="Could not load your contacts"
            message={loadError}
            action={
              <button type="button" className="btn btn-outline-primary" onClick={load}>
                Try again
              </button>
            }
          />
        </div>
      ) : contacts.length === 0 ? (
        <div className="card">
          <EmptyState
            icon="bi-people"
            title="No SOS contacts yet"
            message="Add a parent, spouse or friend. In an emergency one tap sends them where you are."
            action={
              <button type="button" className="btn btn-primary" onClick={() => openForm({})}>
                Add a contact
              </button>
            }
          />
        </div>
      ) : (
        <>
          {full && (
            <div className="alert alert-info mb-0" role="status">
              <i className="bi bi-info-circle me-2" aria-hidden="true" />
              You have {MAX_CONTACTS} contacts, the most allowed. Edit or delete one to change it.
            </div>
          )}
          <Reveal className="row g-3" stagger>
            {contacts.map((contact) => (
              <div key={contact.id} className="col-md-6 col-xl-4">
                <article className={`card hm-card-hover ${styles.itemCard}`}>
                  <div className={styles.itemTop}>
                    <span className="icon-tile fw-bold" aria-hidden="true">
                      {initials(contact.name)}
                    </span>
                    <div className="min-w-0">
                      <h3 className={styles.itemTitle}>{contact.name}</h3>
                      <div className={styles.itemSub}>{humanize(contact.relation)}</div>
                    </div>
                  </div>
                  <div className="px-3 pb-3">
                    <a href={`tel:${contact.phone}`} className={styles.mono}>
                      <i className="bi bi-telephone me-1" aria-hidden="true" />
                      {contact.phone}
                    </a>
                  </div>
                  <div className={styles.itemActions}>
                    <button
                      type="button"
                      className="btn btn-sm btn-outline-secondary ms-auto"
                      onClick={() => openForm(contact)}
                      aria-label={`Edit ${contact.name}`}
                    >
                      <i className="bi bi-pencil" aria-hidden="true" /> Edit
                    </button>
                    <button
                      type="button"
                      className="btn btn-sm btn-outline-danger"
                      onClick={() => setDeleting(contact)}
                      aria-label={`Delete ${contact.name}`}
                    >
                      <i className="bi bi-trash3" aria-hidden="true" />
                    </button>
                  </div>
                </article>
              </div>
            ))}
          </Reveal>
        </>
      )}

      <Modal
        show={editing !== null}
        title={editing?.id ? 'Edit contact' : 'Add an SOS contact'}
        icon="bi-person-heart"
        onClose={closeForm}
        busy={saving}
        footer={
          <>
            <button type="button" className="btn btn-outline-secondary" onClick={closeForm} disabled={saving}>
              Cancel
            </button>
            <LoadingButton type="submit" form="contact-form" loading={saving} loadingText="Saving…">
              Save contact
            </LoadingButton>
          </>
        }
      >
        <form id="contact-form" noValidate onSubmit={save} className="d-flex flex-column gap-3">
          <div>
            <label htmlFor="c-name" className="form-label">
              Name
            </label>
            <input
              id="c-name"
              className={`form-control ${errors.name ? 'is-invalid' : ''}`}
              value={form.name}
              onChange={update('name')}
              placeholder="Bilal Khan"
              maxLength={100}
              autoComplete="off"
            />
            {errors.name && <div className="invalid-feedback">{errors.name}</div>}
          </div>
          <div>
            <label htmlFor="c-phone" className="form-label">
              Mobile number
            </label>
            <input
              id="c-phone"
              type="tel"
              inputMode="tel"
              className={`form-control ${errors.phone ? 'is-invalid' : ''}`}
              value={form.phone}
              onChange={update('phone')}
              placeholder="0300-1234567"
              maxLength={14}
            />
            {errors.phone && <div className="invalid-feedback">{errors.phone}</div>}
          </div>
          <div>
            <label htmlFor="c-relation" className="form-label">
              Relation
            </label>
            <select
              id="c-relation"
              className={`form-select ${errors.relation ? 'is-invalid' : ''}`}
              value={form.relation}
              onChange={update('relation')}
            >
              <option value="">Choose…</option>
              {CONTACT_RELATIONS.map((relation) => (
                <option key={relation} value={relation}>
                  {humanize(relation)}
                </option>
              ))}
            </select>
            {errors.relation && <div className="invalid-feedback">{errors.relation}</div>}
          </div>
        </form>
      </Modal>

      <ConfirmModal
        show={Boolean(deleting)}
        title={`Remove ${deleting?.name ?? ''}?`}
        message="They will no longer get a message when you press SOS."
        confirmLabel="Remove"
        variant="danger"
        icon="bi-person-x"
        loading={saving}
        onConfirm={confirmDelete}
        onCancel={closeDelete}
      />
    </div>
  )
}
