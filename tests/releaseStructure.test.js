import assert from 'assert';
import fs from 'fs';
import path from 'path';

const LIVE_DEMO_URL = 'https://arcazj.github.io/openbexi_earth_orbit/index.html';
const GUIDE_IMAGE_PATHS = [
  'images/openbexi_earth_orbit_ex1.png',
  'images/openbexi_earth_orbit_STARLINK.PNG',
  'images/openbexi_earth_orbit_ONEWEB.PNG'
];

function read(filePath) {
  return fs.readFileSync(filePath, 'utf8');
}

function normalized(relativePath) {
  return relativePath.replaceAll('\\', '/');
}

function filesUnder(root, excludedDirectories = new Set()) {
  const files = [];
  for (const entry of fs.readdirSync(root, { withFileTypes: true })) {
    if (entry.isDirectory() && excludedDirectories.has(entry.name)) continue;
    const target = path.join(root, entry.name);
    if (entry.isDirectory()) files.push(...filesUnder(target, excludedDirectories));
    if (entry.isFile()) files.push(normalized(path.relative('.', target)));
  }
  return files;
}

function markdownSections(markdown) {
  const sections = [];
  let current = null;
  let fenceMarker = null;

  for (const line of markdown.split(/\r?\n/)) {
    const fence = line.match(/^\s*(`{3,}|~{3,})/);
    if (fence) {
      const marker = fence[1][0];
      fenceMarker = fenceMarker === marker ? null : (fenceMarker ?? marker);
      if (current) current.lines.push(line);
      continue;
    }

    const heading = fenceMarker === null ? line.match(/^##\s+(.+?)\s*$/) : null;
    if (heading) {
      current = { heading: heading[1], lines: [] };
      sections.push(current);
      continue;
    }
    if (current) current.lines.push(line);
  }

  return sections.map(section => ({
    heading: section.heading,
    content: section.lines.join('\n')
  }));
}

function markdownOutsideFences(markdown) {
  const lines = [];
  let fenceMarker = null;
  for (const line of markdown.split(/\r?\n/)) {
    const fence = line.match(/^\s*(`{3,}|~{3,})/);
    if (fence) {
      const marker = fence[1][0];
      fenceMarker = fenceMarker === marker ? null : (fenceMarker ?? marker);
      continue;
    }
    if (fenceMarker === null) lines.push(line);
  }
  return lines.join('\n');
}

function markdownDestinations(markdown) {
  return [...markdownOutsideFences(markdown).matchAll(/\]\(([^)\r\n]+)\)/g)]
    .map(match => match[1].trim())
    .map(destination => {
      if (destination.startsWith('<')) {
        const end = destination.indexOf('>');
        return end === -1 ? destination : destination.slice(1, end);
      }
      return destination.split(/\s+["']/)[0];
    });
}

function localPathFromDestination(destination) {
  if (!destination || destination.startsWith('#') || destination.startsWith('//') ||
      /^[a-z][a-z0-9+.-]*:/i.test(destination) || destination.startsWith('/')) {
    return null;
  }

  const withoutQuery = destination.split(/[?#]/, 1)[0];
  let decoded;
  try {
    decoded = decodeURIComponent(withoutQuery);
  } catch {
    assert.fail(`README link has invalid URI encoding: ${destination}`);
  }
  assert(!decoded.includes('\\'), `README relative link uses forward slashes: ${destination}`);
  const relativePath = path.posix.normalize(decoded.replace(/^\.\//, ''));
  assert(
    relativePath !== '..' && !relativePath.startsWith('../') && !path.posix.isAbsolute(relativePath),
    `README relative link stays inside the repository: ${destination}`
  );
  return relativePath;
}

function dependencyVersion(packageJson, name) {
  assert(packageJson.dependencies?.[name], `package.json declares ${name}`);
  return packageJson.dependencies[name];
}

function assertThreeVendoredFirstWithCdnFallback(html, fileName) {
  assert(html.includes('./js/dependencyBootstrap.js'), `${fileName} loads the dependency bootstrap`);
  assert(html.includes('./vendor/three/0.187.0/build/three.module.js'), `${fileName} declares the vendored Three.js core`);
  assert(html.includes('./vendor/three/0.187.0/examples/jsm/'), `${fileName} declares the vendored Three.js addons`);
  assert(html.includes('https://unpkg.com/three@0.187.0/build/three.module.js'), `${fileName} declares an exact Three.js CDN fallback`);
  assert(html.includes('https://unpkg.com/three@0.187.0/examples/jsm/'), `${fileName} declares matching CDN addons`);
  assert(!html.includes('node_modules/three'), `${fileName} does not depend on generated Three.js files`);
  assert(html.includes('openbexiBootFromTemplate'), `${fileName} boots after dependency resolution`);
  assert(html.includes('type="text/openbexi-module"'), `${fileName} defers the main module until the import map is selected`);
  assert(html.includes('content="packaged-first-with-cdn-fallback"'), `${fileName} explicitly declares packaged dependencies first`);
}

function run() {
  const promptHistory = read('PROMPT_History.md').replace(/^\uFEFF/, '');
  const indexHtml = read('index.html');
  const displaySatelliteHtml = read('display_satellite.html');
  const readme = read('README.md');
  const packageJson = JSON.parse(read('package.json'));
  const packageLock = JSON.parse(read('package-lock.json'));
  const release = JSON.parse(read('release/version.json'));
  const archivedSbom = JSON.parse(read('release/evidence/openbexi-node-sbom-2.0.0.cdx.json'));
  const releaseSbom = JSON.parse(read(`release/evidence/openbexi-node-sbom-${release.version}.cdx.json`));
  const releaseModule = read('js/releaseVersion.js');

  assert(promptHistory.startsWith('# Prompt History'), 'PROMPT_History.md starts with Prompt History');

  assert.strictEqual(release.version, '2.7.5');
  assert.strictEqual(release.channel, 'stable');
  assert.strictEqual(release.publicationState, 'released');
  assert.equal(release.releasedAt, '2026-12-23');
  assert.match(release.candidateAt, /^\d{4}-\d{2}-\d{2}$/);
  const publication = JSON.parse(read(`release/publication-v${release.version}.json`));
  assert.equal(publication.tag, `v${release.version}`);
  assert.equal(publication.releasedAt, release.releasedAt);
  assert.equal(publication.previousTag, 'v2.7.4');
  for (const extension of ['zip', 'tar.gz']) {
    assert(publication.downloads.includes(`https://github.com/${publication.repository}/releases/download/${publication.tag}/openbexi-earth-orbit-${release.version}.${extension}`));
  }
  assert.strictEqual(release.maturity, 'experimental', 'scientific maturity remains experimental');
  assert.strictEqual(release.safetyClass, 'non-operational', 'release remains non-operational');
  assert.strictEqual(packageJson.version, release.version, 'package version matches release metadata');
  assert.strictEqual(packageLock.version, release.version, 'lockfile version matches release metadata');
  assert.strictEqual(
    packageJson.scripts['serve:update'],
    'node scripts/python.mjs server.py --host 127.0.0.1 --port 8000 --update-data-on-schedule --gp-update-interval-hours 24 --tle-update-interval-hours 24 --satcat-update-interval-hours 24 --tracked-update-interval-hours 24 --reconciliation-interval-hours 24',
    'serve:update retains the daily maintenance compatibility command'
  );
  const playwrightConfig = read('playwright.config.js');
  assert.match(
    playwrightConfig,
    /process\.execPath,\s*['"]scripts\/python\.mjs['"]/,
    'Playwright starts its loopback server through shared Python discovery'
  );
  assert.match(
    archivedSbom.serialNumber,
    /^urn:uuid:[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i,
    'archived CycloneDX SBOM has a standards-compliant UUID serial number'
  );
  assert.match(
    releaseSbom.serialNumber,
    /^urn:uuid:[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i,
    'release CycloneDX SBOM has a standards-compliant UUID serial number'
  );
  assert.strictEqual(
    releaseSbom.metadata?.component?.version,
    release.version,
    'release SBOM matches authoritative version metadata'
  );
  assert(indexHtml.includes('const versionNumber = APP_VERSION;'), 'index.html uses the imported version');
  assert(releaseModule.includes("export const APP_VERSION = RELEASE_METADATA.version"), 'browser version derives from generated release metadata');
  assert(promptHistory.includes('Version 1.7.6'), 'historical release prompts remain available without controlling runtime version');

  assertThreeVendoredFirstWithCdnFallback(indexHtml, 'index.html');
  assert(
    indexHtml.includes('<meta name="openbexi-dependency-policy" content="packaged-first-with-cdn-fallback">'),
    'source index explicitly selects packaged dependencies before the CDN fallback'
  );
  assertThreeVendoredFirstWithCdnFallback(displaySatelliteHtml, 'display_satellite.html');
  assert.strictEqual(dependencyVersion(packageJson, 'three'), '0.187.0', 'package.json pins verified Three.js 0.187.0');
  assert.strictEqual(dependencyVersion(packageJson, 'satellite.js'), '7.1.0', 'package.json pins satellite.js 7.1.0');
  assert(indexHtml.includes('./vendor/satellite.js/7.1.0/satellite.es.js'), 'index.html declares vendored satellite.js');
  assert(indexHtml.includes('https://cdn.jsdelivr.net/npm/satellite.js@7.1.0/+esm'), 'index.html declares an exact satellite.js CDN fallback');
  assert(!indexHtml.includes('node_modules/satellite.js'), 'index.html does not depend on generated satellite.js files');
  assert(fs.existsSync('js/dependencyBootstrap.js'), 'dependency bootstrap file exists');

  assert.match(readme, /^# OpenBEXI Earth Orbit\s*$/m, 'README has the project title');
  const sections = markdownSections(readme);
  const screenshots = sections.find(s => s.heading === 'Explore OpenBEXI Earth Orbit');
  assert(screenshots, 'README has a version-independent gallery');
  assert(!sections.some(s => /unreleased|release notes|changelog/i.test(s.heading)));
  assert.equal(sections.at(-1).heading, 'Licenses');
  const quickStart = sections.find(s => s.heading === 'Quick Start');
  for (const step of ['npm ci', 'npm run serve', 'Ctrl+C']) assert(quickStart.content.includes(step), step);
  const demos = [...screenshots.content.matchAll(/\[!\[[^\]]+\]\(([^)]+)\)\]\(([^)]+)\)/g)];
  assert(demos.length > 0 && demos.length === screenshots.content.split('![').length - 1,
    'Each screenshot links to a live scene');
  for (const [, source, target] of demos) {
    assert(source.startsWith('images/' + publication.tag + '/thumbs/'), source);
    assert(fs.existsSync(source) && fs.existsSync(source.replace('/thumbs/', '/')), source);
    assert(target.startsWith(new URL('.', LIVE_DEMO_URL).href) && new URL(target).search, target);
  }
  const destinations = markdownDestinations(readme);
  for (const target of [
    LIVE_DEMO_URL, 'docs/USER_GUIDE.md', 'docs/README.md', 'docs/RELEASE_NOTES.md'
  ]) {
    assert(destinations.includes(target), `README links to ${target}`);
  }
  const licenseLinks = markdownDestinations(sections.at(-1).content);
  for (const target of ['LICENSE.md', 'licenses/LEGACY_MIT.txt', 'docs/THIRD_PARTY_NOTICES.md', 'docs/governance/DATA_SOURCES.md']) {
    assert(licenseLinks.includes(target), `Licenses links to ${target}`);
  }
  const guideSections = new Map(markdownSections(read('docs/USER_GUIDE.md')).map(({ heading, content }) => [heading, content]));

  const clickableImages = [...guideSections.get('Images').matchAll(
    /\[!\[([^\]]+)\]\(([^)\r\n]+)\)\]\(([^)\r\n]+)\)/g
  )].map(match => ({
    alt: match[1].trim(),
    source: match[2].trim(),
    target: match[3].trim()
  }));
  assert.strictEqual(clickableImages.length, 3, 'User guide has exactly three clickable project images');
  assert.deepStrictEqual(
    clickableImages.map(image => image.source),
    GUIDE_IMAGE_PATHS.map(imagePath => `../${imagePath}`),
    'User guide image sources use the packaged images in the required order'
  );
  assert.deepStrictEqual(
    clickableImages.map(image => image.target),
    GUIDE_IMAGE_PATHS.map(imagePath => `../${imagePath}`),
    'User guide images link to their full-resolution files'
  );
  clickableImages.forEach((image, index) => {
    assert(image.alt.length > 0, `User guide image ${index + 1} has nonempty alternative text`);
  });

  const repositoryFiles = filesUnder('.', new Set([
    '.git',
    '.venv',
    '.idea',
    'runtime',
    'artifacts',
    'coverage',
    'dist',
    'node_modules',
    'playwright-report',
    'test-results',
    'vendor'
  ]));
  const repositoryFileSet = new Set(repositoryFiles);
  const staticFiles = JSON.parse(read('release/static-artifact.json')).files;
  for (const imagePath of GUIDE_IMAGE_PATHS) {
    assert(repositoryFileSet.has(imagePath), `User guide image exists with the correct case: ${imagePath}`);
    assert(fs.statSync(imagePath).size > 0, `User guide image is nonempty: ${imagePath}`);
    assert(staticFiles.includes(imagePath), `Static app includes ${imagePath}`);
  }

  for (const destination of destinations) {
    const relativePath = localPathFromDestination(destination);
    if (relativePath === null) continue;
    assert(
      repositoryFileSet.has(relativePath),
      `README relative link resolves with exact case: ${destination}`
    );
  }

  const apiSection = guideSections.get('API');
  assert.match(
    apiSection,
    /^\|\s*Endpoint\s*\|\s*Purpose\s*\|\s*Authentication\s*\|\s*$/m,
    'User guide API table declares endpoint, purpose, and authentication columns'
  );
  for (const route of [
    '/api/health',
    '/api/version',
    '/api/gp',
    '/api/gp-metadata',
    '/api/satellites',
    '/api/tle',
    '/api/launches',
    '/api/decayed',
    '/api/satellite-metadata',
    '/api/display-satellite-models',
    '/api/data-update-status',
    '/api/v1/health/live',
    '/health/ready',
    '/capabilities',
    '/api/v1/catalog-revisions',
    '/screening-jobs',
    '/conjunction-events',
    '/api/v1/screening-jobs/{job_id}/stream'
  ]) {
    assert(apiSection.includes(route), `User guide API table covers ${route}`);
  }
  for (const documentationTarget of ['../swagger.html', '(SWAGGER.md)', '../markdown_viewer.html', '/docs', '/openapi.json']) {
    assert(apiSection.includes(documentationTarget), `User guide API section links ${documentationTarget}`);
  }

  const toolsSection = guideSections.get('Tools');
  for (const supportedTool of [
    'tools/satellite_data_tools.py',
    'server.py',
    'npm run serve:update',
    'npm run benchmark:full-catalog',
    'npm run benchmark:v21-service',
    'tools/preprocess_star_catalog.py',
    'tools/generate_jpl_ephemeris.py'
  ]) {
    assert(toolsSection.includes(supportedTool), `User guide Tools section documents ${supportedTool}`);
  }
  const dataToolSource = read('tools/satellite_data_tools.py');
  const dataToolSubcommands = [...dataToolSource.matchAll(
    /subparsers\.add_parser\(\s*["']([^"']+)["']/g
  )].map(match => match[1]);
  assert.deepStrictEqual(
    dataToolSubcommands,
    [
      'export-gp',
      'export-tle',
      'build-decayed-db',
      'refresh-satcat',
      'build-launches',
      'build-tracked',
      'maybe-update',
      'stage-update',
      'plan',
      'resume-provider',
      'import-candidate',
      'validate-candidate',
      'promote-candidate'
    ],
    'satellite data tool exposes the expected maintained subcommands'
  );
  dataToolSubcommands.forEach(command => {
    assert(toolsSection.includes(`\`${command}\``), `User guide Tools section documents satellite data subcommand ${command}`);
  });

  console.log('releaseStructure tests passed');
}

run();
