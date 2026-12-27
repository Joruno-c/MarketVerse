import './validation'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/inter/index.css'
import '@fontsource-variable/space-grotesk/index.css'
import './style.css'
import './live.css'
import App from './App'
import { prepareLiteCity, prepareStockMarks } from '@marketverse/city-engine'
import { phoneBuild } from './phone/runtime'

if (phoneBuild) performance.mark('city-modules')
const ready = phoneBuild
  ? Promise.all([prepareStockMarks(), prepareLiteCity()])
  : prepareStockMarks()
void ready.then(() => {
  if (phoneBuild) performance.mark('city-assets')
  createRoot(document.getElementById('root')!).render(<App />)
})
