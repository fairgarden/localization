import { createDemo } from '@/functions/createDemo'
import { Gender } from './Gender'

export const DemoGender = createDemo(import.meta.url, Gender, {
  name: 'A variable only one language needs',
  slug: 'gender',
})
