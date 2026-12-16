import './validation'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/inter/index.css'
import '@fontsource-variable/space-grotesk/index.css'
import './style.css'
import './live.css'
import App from './App'
import { prepareStockMarks } from '@marketverse/city-engine'

void prepareStockMarks().then(() => createRoot(document.getElementById('root')!).render(<App />))
