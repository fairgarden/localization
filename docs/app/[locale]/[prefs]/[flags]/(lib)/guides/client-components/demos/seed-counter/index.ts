import { createDemo } from '@/functions/createDemo'
import { SeedCounter } from './SeedCounter'

export const DemoSeedCounter = createDemo(import.meta.url, SeedCounter, {
  name: 'In a client component',
  slug: 'seed-counter',
})
