import { createDemo } from '@/functions/createDemo'
import { Inputs } from './Inputs'

export const DemoInputs = createDemo(import.meta.url, Inputs, {
  name: 'A weight, a price and a time, in each locale',
  slug: 'inputs',
})
