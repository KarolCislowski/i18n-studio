import { createRoot } from 'react-dom/client'
import SetupWizard from '../features/setup-wizard'
const root = document.getElementById('root')
const report = document.getElementById('project-report')?.textContent
if (!root || !report) throw new Error('Start the setup wizard with dev-i18n-studio init.')
createRoot(root).render(<SetupWizard report={JSON.parse(report)} />)
