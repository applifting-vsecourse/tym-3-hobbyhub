// Playwright's web server: the production build of the frontend, served the
// way `vite preview` does. Built outside apps/frontend/build and away from the
// development server.
import { environment, FRONTEND_BUILD, FRONTEND_ROOT } from './config.ts';
import { MAPBOX_TEST_TOKEN } from './mapbox.ts';
import { run } from './run.ts';

const env = {
  ...process.env,
  VITE_API_URL: `${environment.backend.url}/api`,
  VITE_BETTER_AUTH_URL: environment.backend.url,
  VITE_MAPBOX_TOKEN: MAPBOX_TEST_TOKEN,
};

await run(
  'pnpm',
  ['exec', 'vite', 'build', '--outDir', FRONTEND_BUILD, '--emptyOutDir'],
  { cwd: FRONTEND_ROOT, env },
);
await run(
  'pnpm',
  [
    'exec',
    'vite',
    'preview',
    '--outDir',
    FRONTEND_BUILD,
    '--port',
    String(environment.frontend.port),
    '--strictPort',
  ],
  { cwd: FRONTEND_ROOT, env },
);
