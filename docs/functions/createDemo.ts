import 'server-only'

import { createDemoFactory } from '@fairgarden/design/utils/docs/createDemo'

/**
 * Creates a demo: the component rendered above its highlighted source. A
 * server component renders on the server, as it would in an app, so a demo
 * shows the library doing what it does there.
 * @param url `import.meta.url` of the demo's index.ts.
 * @param component The component to render.
 * @param meta Optional `name`, `slug` and display options.
 */
export const createDemo = createDemoFactory({})
