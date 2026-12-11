import { createDemo } from '@/functions/createDemo'
import { Variables } from './Variables'

export const DemoVariables = createDemo(import.meta.url, Variables, {
  name: 'Variables, terms and attributes',
  slug: 'variables',
})
