import { createDemo } from '@/functions/createDemo'
import { Greeting } from './Greeting'

export const DemoGreeting = createDemo(import.meta.url, Greeting, {
  name: 'In a server component',
  slug: 'greeting',
})
