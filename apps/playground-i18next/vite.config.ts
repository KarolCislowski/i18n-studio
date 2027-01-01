import { defineConfig } from 'vite'
import { studioVite } from 'dev-i18n-studio/vite'

export default defineConfig({ plugins: [studioVite({ i18next: { defaultNS: 'shop' } })] })
