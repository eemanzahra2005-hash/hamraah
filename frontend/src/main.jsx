// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { Provider } from 'react-redux'
import { BrowserRouter } from 'react-router-dom'
// Day 13 (PWA): start listening for "beforeinstallprompt" straight away;
// the browser fires it only once, possibly before React has rendered.
import './pwa/installPrompt'

// Day 13: the Inter font is now ONE variable font file, declared in
// styles/_fonts.scss (self-hosted, no request to Google Fonts)
// Bootstrap Icons font (<i className="bi bi-fuel-pump-fill" />)
import 'bootstrap-icons/font/bootstrap-icons.css'
// Our customised Bootstrap + design tokens (Sass, compiled by Vite)
import './styles/main.scss'

import { setSessionExpiredHandler } from './api/axios'
import App from './App'
import { store } from './app/store'
import { ThemeProvider } from './context/ThemeProvider'
import { ToastProvider } from './context/ToastProvider'
import { sessionExpired } from './features/auth/authSlice'

// When the axios interceptor cannot refresh the token, tell Redux.
// (Injected here so axios.js does not import the store: no circular import.)
setSessionExpiredHandler(() => store.dispatch(sessionExpired()))

// Provider order, outside in:
// Redux store -> router -> theme -> toasts -> the app.
// StrictMode runs extra checks in development (e.g. effects run twice to
// reveal missing cleanups); it does nothing in the production build.
createRoot(document.getElementById('root')).render(
  <StrictMode>
    <Provider store={store}>
      <BrowserRouter>
        <ThemeProvider>
          <ToastProvider>
            <App />
          </ToastProvider>
        </ThemeProvider>
      </BrowserRouter>
    </Provider>
  </StrictMode>,
)
