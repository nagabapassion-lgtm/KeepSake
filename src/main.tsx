import React from 'react'
import ReactDOM from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'

import '@fontsource/inter/400.css'
import '@fontsource/inter/500.css'
import '@fontsource/inter/600.css'
import '@fontsource/inter/700.css'
import '@fontsource/jetbrains-mono/400.css'
import '@fontsource/jetbrains-mono/500.css'
import '@fontsource/jetbrains-mono/700.css'

import './index.css'
import App from './App'
import { RepoProvider, RequireSupabase } from './lib/repository'
import { ToastProvider } from './components/shared/Toast'

ReactDOM.createRoot(document.getElementById('root') as HTMLElement).render(
  <React.StrictMode>
    <RequireSupabase>
      <BrowserRouter>
        <RepoProvider>
          <ToastProvider>
            <App />
          </ToastProvider>
        </RepoProvider>
      </BrowserRouter>
    </RequireSupabase>
  </React.StrictMode>,
)
