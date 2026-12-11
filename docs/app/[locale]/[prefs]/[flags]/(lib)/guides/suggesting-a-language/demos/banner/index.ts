import { createDemo } from '@/functions/createDemo'
import { BannerPreview } from './BannerPreview'

export const DemoBanner = createDemo(import.meta.url, BannerPreview, {
  name: 'The banner, as a browser in the other language sees it',
  slug: 'banner',
})
