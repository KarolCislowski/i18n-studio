import { createBundler } from './instrumentation.js'
import { refreshLoader } from './refreshLoader.js'

export const turbopack = createBundler(refreshLoader)
