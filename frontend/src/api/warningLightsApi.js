// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import api from './axios'

const body = (res) => res.data

// Day 12: the dashboard warning-light detector (customer only).
// The backend sends the photo to the Python ML service (YOLOv8) and adds
// the meaning of each light from backend/data/warning-lights.json.
export const warningLightsApi = {
  // GET /api/warning-lights/status
  // -> { status: READY | MODEL_NOT_TRAINED | UNAVAILABLE, message, classes, knownLights }
  status: (signal) => api.get('/warning-lights/status', { signal }).then(body),

  // GET /api/warning-lights/guide -> [{ key, name, severity, meaning, whatToDo, service }]
  // (worst first; works even before the model is trained)
  guide: (signal) => api.get('/warning-lights/guide', { signal }).then(body),

  // POST /api/warning-lights/scan (multipart "image": JPG/PNG/WEBP, max 5 MB)
  // -> 201 { id, createdAt, severity, lights[], detections[] (boxes in photo
  //    pixels), suggestedService, explanation: { text, provider }, image: { width, height } }
  // 503 = the model is not trained yet or the ML service is down
  scan: (file, onProgress) => {
    const form = new FormData()
    form.append('image', file)
    return api
      .post('/warning-lights/scan', form, {
        headers: { 'Content-Type': 'multipart/form-data' },
        // upload + the neural network (+ Gemini): more than the usual 15 s
        timeout: 60_000,
        onUploadProgress: (event) => {
          if (onProgress && event.total) onProgress(Math.round((event.loaded / event.total) * 100))
        },
      })
      .then(body)
  },

  // GET /api/warning-lights/scans?page=&limit= -> { data, meta } (my scans, newest first)
  history: (params, signal) => api.get('/warning-lights/scans', { params, signal }).then(body),
}
