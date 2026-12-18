// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { getErrorMessage } from '../api/errors'
import { requestsApi } from '../api/requestsApi'
import { shortId } from './format'

// GET /api/requests/:id/invoice -> a PDF, saved as a file.
// The PDF is binary, so it is fetched as a Blob WITH the login token and
// saved through a temporary object URL: a plain <a href> to the API would
// not send the Authorization header. Used by the customer's request page
// (Day 8) and the provider's job page (Day 10).
// Throws an Error with the server's message (e.g. "not completed yet").
export async function downloadInvoice(requestId) {
  try {
    const blob = await requestsApi.invoice(requestId)
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `hamraah-invoice-${shortId(requestId).slice(1)}.pdf`
    document.body.appendChild(link)
    link.click()
    link.remove()
    setTimeout(() => URL.revokeObjectURL(url), 10_000) // free the memory
  } catch (error) {
    // With responseType 'blob', the JSON error body is a Blob too
    let message = getErrorMessage(error)
    const body = error?.response?.data
    if (body instanceof Blob) {
      try {
        message = JSON.parse(await body.text()).message ?? message
      } catch {
        // not JSON: keep the general message
      }
    }
    throw new Error(message, { cause: error })
  }
}
