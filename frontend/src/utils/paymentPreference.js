// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
// The payment method chosen in the booking wizard, remembered per request
// in localStorage, so the request page can pre-select it when a payment is
// due. Only the METHOD name is kept (e.g. "CARD"): never a card number.

const key = (requestId) => `hamraah.payMethod.${requestId}`

export function rememberPaymentMethod(requestId, method) {
  try {
    localStorage.setItem(key(requestId), method)
  } catch {
    // storage blocked: the request page simply starts with Cash
  }
}

export function rememberedPaymentMethod(requestId) {
  try {
    return localStorage.getItem(key(requestId))
  } catch {
    return null
  }
}
