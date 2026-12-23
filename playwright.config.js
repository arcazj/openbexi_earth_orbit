import { defineConfig, devices } from '@playwright/test';

const port = Number(process.env.OPENBEXI_TEST_PORT || 4173);
const externalTestServer = process.env.OPENBEXI_EXTERNAL_TEST_SERVER === '1';
// Linux CI has no physical GPU. Keep software WebGL confined to its virtual display.
const firefoxSoftwareWebgl = process.env.OPENBEXI_FIREFOX_SOFTWARE_WEBGL === '1';

function quoteShellArgument(value) {
  const text = String(value);
  if (process.platform === 'win32') {
    const escaped = text
      .replace(/(\\*)"/g, '$1$1\\"')
      .replace(/(\\+)$/g, '$1$1');
    return `"${escaped}"`;
  }
  return `'${text.replace(/'/g, `'\\''`)}'`;
}

const webServerCommand = [
  process.execPath,
  'scripts/python.mjs',
  'server.py',
  '--host',
  '127.0.0.1',
  '--port',
  String(port),
  '--no-data-update', '--no-selection-refresh', '--runtime-dir', 'runtime/browser-tests-direct'
].map(quoteShellArgument).join(' ');

export default defineConfig({
  testDir: './tests_browser',
  fullyParallel: false,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  workers: 1,
  reporter: process.env.CI
    ? [['line'], ['html', { open: 'never' }]]
    : [['list'], ['html', { open: 'never' }]],
  timeout: 90_000,
  expect: { timeout: 15_000 },
  use: {
    baseURL: `http://127.0.0.1:${port}`,
    screenshot: 'only-on-failure',
    // Recording every WebGL frame materially distorts the catalog-screening test.
    // CI retries once, so retain full diagnostics on that retry instead.
    trace: 'on-first-retry',
    video: 'on-first-retry'
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] }
    },
    {
      name: 'mobile-chromium',
      testMatch: ['**/learning.spec.js', '**/publicLearning.spec.js', '**/conjunction.spec.js', '**/timelines.spec.js', '**/satelliteFilters.spec.js', '**/spacecraftComparison.spec.js', '**/v25Core.spec.js', '**/liveTime.spec.js', '**/documentation.spec.js'],
      use: { ...devices['Pixel 7'] }
    },
    {
      name: 'firefox',
      testMatch: ['**/learning.spec.js', '**/publicLearning.spec.js', '**/v25Core.spec.js', '**/solarSystemTime.spec.js', '**/liveTime.spec.js', '**/documentation.spec.js'],
      use: {
        ...devices['Desktop Firefox'],
        ...(firefoxSoftwareWebgl ? {
          headless: false,
          launchOptions: { firefoxUserPrefs: { 'webgl.force-enabled': true } }
        } : {})
      }
    },
    {
      name: 'webkit',
      testMatch: ['**/learning.spec.js', '**/publicLearning.spec.js', '**/v25Core.spec.js', '**/solarSystemTime.spec.js', '**/liveTime.spec.js', '**/documentation.spec.js'],
      use: { ...devices['Desktop Safari'] }
    }
  ],
  webServer: externalTestServer ? undefined : {
    command: webServerCommand,
    url: `http://127.0.0.1:${port}/api/health`,
    reuseExistingServer: false,
    timeout: 120_000
  }
});
