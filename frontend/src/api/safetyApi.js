// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import api from './axios'

// Day 6 backend modules used by the customer portal: weather alerts, SOS,
// voice intent and the public leaderboard / reviews.

export const weatherApi = {
  // GET /api/weather/alerts?lat=&lng= (public)
  // -> { source: 'open-meteo' | 'unavailable', alerts: [{ type: FOG|RAIN|WIND|SMOG,
  //    level: INFO|WARNING|DANGER, message, messageUrdu, expectedAt }] } (worst first)
  alerts: ({ lat, lng }, signal) =>
    api.get('/weather/alerts', { params: { lat, lng }, signal }).then((res) => res.data),
}

export const sosApi = {
  // POST /api/sos { lat, lng, requestId?, message? }
  // -> 201 { sos, emergencyNumbers, mapsUrl, shareUrl, contactMessages: [{ name,
  //    relation, phone, text, smsUrl, whatsappUrl }], notified: { admins, partner } }
  send: (body) => api.post('/sos', body).then((res) => res.data),
}

export const aiApi = {
  // POST /api/ai/voice-intent { text (max 500), lang: 'ur' | 'en' }
  // -> { serviceCode | null, litres?, problem?, tyrePosition?, vehicleType?,
  //    placeText?, confidence (0-1), provider: 'gemini' | 'rules' }
  // Nothing is booked: the answer only pre-fills the form.
  voiceIntent: (body) => api.post('/ai/voice-intent', body).then((res) => res.data),
}

export const leaderboardApi = {
  // GET /api/leaderboard?period=week|month&service= (public)
  // -> { period, service, from, to, weights, badges: [...], data: [{ rank, providerId,
  //    name, score, completedJobs, ratingAvg, ratingCount, avgEtaMinutes,
  //    avgArrivalMinutes, parts, badges }] }
  list: (params, signal) => api.get('/leaderboard', { params, signal }).then((res) => res.data),

  // GET /api/providers/:id/reviews?page=&limit= (public, first names only)
  reviews: (providerId, params = { page: 1, limit: 5 }, signal) =>
    api.get(`/providers/${providerId}/reviews`, { params, signal }).then((res) => res.data),
}
