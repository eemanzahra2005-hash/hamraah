// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import api from './axios'

// Backend: PaymentsController and WalletController (Day 5).
// The pay body has NO amount: the server decides what is due, so the
// browser can never choose to pay PKR 1 for a PKR 1,000 job.
export const paymentsApi = {
  // GET /api/payments/requests/:id
  // -> { requestId, status, service, summary: { totalPrice, fuelCost, paid,
  //    refunded, waitingForCash, amountDue, nextPayment: { type, amount } | null,
  //    fullyPaid, message }, payments: [...] }
  forRequest: (id, signal) => api.get(`/payments/requests/${id}`, { signal }).then((res) => res.data),

  // POST /api/payments/requests/:id/pay { method, cardNumber? | mobileNumber? }
  // -> 201 { message, payment, summary }; 402 = card declined or wallet too low
  pay: (id, body) => api.post(`/payments/requests/${id}/pay`, body).then((res) => res.data),

  // Day 10 (provider): POST /api/payments/requests/:id/cash-received
  // -> every PENDING cash payment of the job becomes PAID; 409 = none waiting
  cashReceived: (id) => api.post(`/payments/requests/${id}/cash-received`).then((res) => res.data),
}

export const walletApi = {
  // GET /api/wallet/me?page=&limit=
  // -> { balance, currency, topUpLimits: { min, max }, transactions: { data, meta } }
  mine: (params = { page: 1, limit: 10 }, signal) => api.get('/wallet/me', { params, signal }).then((res) => res.data),

  // POST /api/wallet/top-up { amount, method: CARD|JAZZCASH|EASYPAISA, cardNumber?|mobileNumber? }
  topUp: (body) => api.post('/wallet/top-up', body).then((res) => res.data),
}
