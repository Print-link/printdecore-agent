import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
// Open Sans for text; Source Sans 3 (a free stand-in for Whitney) for headings,
// buttons, prices and plan cards
import '@fontsource-variable/open-sans'
import '@fontsource-variable/source-sans-3'
import './index.css'
import App from './App.tsx'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
