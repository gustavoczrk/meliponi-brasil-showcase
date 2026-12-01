import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'
import ErrorBoundary from './components/ErrorBoundary.jsx'
import UpdateNotice from './components/UpdateNotice.jsx'
import { startUpdates } from './pwa/updates'

startUpdates(() => createRoot(document.getElementById('root')).render(
  <StrictMode>
    <ErrorBoundary>
      <UpdateNotice />
      <div id="meliponi-application"><App /></div>
    </ErrorBoundary>
  </StrictMode>,
))
