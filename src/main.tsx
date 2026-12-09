import './presentation/bootstrapPresentation'
import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App'
import { AppErrorBoundary } from './components/ui/AppErrorBoundary'
import { installNativeDragGuard } from './utils/nativeDragGuard'
import './index.css'
import './ui-system/tokens.css'

installNativeDragGuard()

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <AppErrorBoundary><App /></AppErrorBoundary>
  </React.StrictMode>
)
