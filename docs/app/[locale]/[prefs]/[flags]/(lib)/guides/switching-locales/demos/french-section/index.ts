import { createDemo } from '@/functions/createDemo'
import { FrenchSection } from './FrenchSection'

export const DemoFrenchSection = createDemo(import.meta.url, FrenchSection, {
  name: 'A section in French',
  slug: 'french-section',
})
