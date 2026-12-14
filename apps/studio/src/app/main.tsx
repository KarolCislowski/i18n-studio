import { createRoot } from 'react-dom/client'
import Workspace from './Workspace'
import './globals.css'

const root = document.getElementById('root')
if (!root) throw new Error('Missing Studio root element')
createRoot(root).render(<Workspace />)
