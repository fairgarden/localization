import { indicators } from '@/lib/indicators'

// The French pages in French, and a not-found page in any other locale: the
// layouts above prerender this folder in every locale, and only French ever
// reaches it.
export default indicators.translated('fr')
