// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
// Turns an axios error into ONE friendly sentence for the screen.
//
// The backend's AllExceptionsFilter always answers errors with
// { statusCode, message, path, timestamp }, where message is a string, or a
// list of strings when the ValidationPipe rejected several fields.

export function getErrorMessage(error, fallback = 'Something went wrong. Please try again.') {
  // No response at all: server down, wrong URL, CORS, or no internet
  if (error?.code === 'ECONNABORTED') {
    return 'The server is taking too long to answer. Please try again.'
  }
  if (!error?.response) {
    return navigator.onLine
      ? 'Cannot reach the Hamraah server. Is the backend running on port 4000?'
      : 'You are offline. Check your internet connection.'
  }

  const { status, data } = error.response

  // 429 from @nestjs/throttler: login and register allow 5 tries a minute
  if (status === 429) {
    return 'Too many attempts. Please wait a minute and try again.'
  }
  // Day 12: a 503 is a planned "try again later" (e.g. the warning-light
  // detector is not trained yet): its message is written for the user
  if (status === 503 && typeof data?.message === 'string' && data.message) {
    return data.message
  }
  if (status >= 500) {
    return 'The server had a problem. Please try again in a moment.'
  }

  const message = data?.message
  if (Array.isArray(message)) return message.map(capitalise).join('. ')
  if (typeof message === 'string' && message) return capitalise(message)
  return fallback
}

// Field-level errors from the ValidationPipe, e.g. "phone must be a ..."
// -> { phone: 'Phone must be a ...' } so they can be shown under the input.
export function getFieldErrors(error) {
  const message = error?.response?.data?.message
  if (!Array.isArray(message)) return {}
  const fields = {}
  for (const text of message) {
    const field = text.split(' ')[0]
    if (field && !fields[field]) fields[field] = capitalise(text)
  }
  return fields
}

function capitalise(text) {
  return text.charAt(0).toUpperCase() + text.slice(1)
}
