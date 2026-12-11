import { createDemo } from '@/functions/createDemo'
import { Explorer } from './Explorer'

export const DemoExplorer = createDemo(import.meta.url, Explorer, {
  name: 'Plurals, gender and a language, live',
  slug: 'explorer',
})
