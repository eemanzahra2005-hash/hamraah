// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
// Day 10: the four onboarding documents of a provider and their upload
// rules. They MIRROR the backend (uploads.constants.ts + the PHOTO check in
// ProvidersService), so a wrong file is refused at once, before the upload.
// The server still checks every file (it reads the real type from the bytes).

export const MAX_DOCUMENT_MB = 3 // backend MAX_DOCUMENT_MB
export const MAX_DOCUMENT_BYTES = MAX_DOCUMENT_MB * 1024 * 1024

const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp']
const DOCUMENT_TYPES = [...IMAGE_TYPES, 'application/pdf']

// type = the backend's ProviderDocumentType (?type= of the upload route)
export const DOCUMENT_SLOTS = [
  {
    type: 'CNIC_FRONT',
    label: 'CNIC (front)',
    hint: 'The side with your photo and CNIC number.',
    icon: 'bi-person-vcard',
    accept: DOCUMENT_TYPES,
    typesLabel: 'JPG, PNG, WEBP or PDF',
  },
  {
    type: 'CNIC_BACK',
    label: 'CNIC (back)',
    hint: 'The side with your address.',
    icon: 'bi-credit-card-2-back',
    accept: DOCUMENT_TYPES,
    typesLabel: 'JPG, PNG, WEBP or PDF',
  },
  {
    type: 'LICENCE',
    label: 'Driving licence',
    hint: 'Valid for the vehicle you ride or drive.',
    icon: 'bi-card-heading',
    accept: DOCUMENT_TYPES,
    typesLabel: 'JPG, PNG, WEBP or PDF',
  },
  {
    type: 'PHOTO',
    label: 'Profile photo',
    hint: 'A clear photo of your face. Customers see it when you accept.',
    icon: 'bi-person-bounding-box',
    accept: IMAGE_TYPES, // never a PDF (the backend answers 400)
    typesLabel: 'JPG, PNG or WEBP',
  },
]

// The slots that have no file yet
export const missingDocuments = (profile) => DOCUMENT_SLOTS.filter((slot) => !profile?.documents?.[slot.type])

// '' = the file is fine; otherwise the message to show under the slot
export function checkDocumentFile(slot, file) {
  if (!file) return 'Choose a file.'
  if (!slot.accept.includes(file.type)) return `Choose a ${slot.typesLabel} file.`
  if (file.size > MAX_DOCUMENT_BYTES) {
    return `The file is ${(file.size / 1024 / 1024).toFixed(1)} MB. The limit is ${MAX_DOCUMENT_MB} MB.`
  }
  return ''
}

// The badge of an approval status. PENDING is yellow (#CA8A04, Bootstrap's
// "warning" in our theme), never orange.
export const APPROVAL_INFO = {
  PENDING: { label: 'Pending approval', tone: 'warning', icon: 'bi-hourglass-split' },
  APPROVED: { label: 'Approved', tone: 'success', icon: 'bi-patch-check-fill' },
  REJECTED: { label: 'Rejected', tone: 'danger', icon: 'bi-x-octagon-fill' },
}
