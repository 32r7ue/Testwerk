import { createRoot } from 'react-dom/client'
import { PageCanvasStory } from '@testwerk/editor'
import './style.css'

const root = document.getElementById('root')
if (root) createRoot(root).render(<PageCanvasStory />)
