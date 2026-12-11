import { createDemo } from '@/functions/createDemo'
import { RequestZone } from './RequestZone'

export const DemoRequestZone = createDemo(import.meta.url, RequestZone, {
  name: 'The time zone, from the request',
  slug: 'request-zone',
})
