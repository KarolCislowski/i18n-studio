import { createRoot } from 'react-dom/client'
import { Shop } from '../features/shop'

const url = new URL(location.href)
const slug = url.pathname.match(/^\/shop\/([^/]+)\/?$/)?.[1] ?? ''
const empty = slug === 'cart' && url.searchParams.get('cart') === 'empty'
createRoot(document.getElementById('root')!).render(<Shop slug={slug} empty={empty} />)
