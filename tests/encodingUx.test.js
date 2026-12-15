import assert from 'assert';
import fs from 'fs';
import { timeControls } from '../js/timeNavigation.js';
import { satelliteMenuLoader } from '../js/SatelliteMenuLoader.js';

const mojibakePatterns = [
  String.fromCharCode(0x00c3),
  String.fromCharCode(0x00c2),
  String.fromCharCode(0x00e2),
  String.fromCharCode(0xfffd),
  String.fromCharCode(0x00ef, 0x00bf, 0x00bd)
];

const filesToScan = [
  'index.html',
  'display_satellite.html',
  'css/style.css',
  'js/SatelliteMenuLoader.js',
  'js/timeNavigation.js',
  'js/utcCalendar.js',
  'js/modelToolbar.js',
  'js/spacecraftComparisonPanel.js',
  'js/ganttTimelineLoader.js',
  'js/reentryTimeline.js',
  'json/display_satellite_models.json',
  'markdown_viewer.html',
  'LICENSE.md',
  'README.md',
  'docs/TESTING.md'
];

function assertCleanText(label, text) {
  mojibakePatterns.forEach((pattern) => {
    assert(
      !text.includes(pattern),
      `${label} contains mojibake marker U+${pattern.charCodeAt(0).toString(16).toUpperCase()}`
    );
  });
}

function run() {
  filesToScan.forEach((file) => {
    assertCleanText(file, fs.readFileSync(file, 'utf8'));
  });
  assertCleanText('generated satellite menu markup', satelliteMenuLoader());

  assert.match(timeControls, /<input[^>]*id="timeWarpSlider"[^>]*aria-label="Simulation time rate"/,
    'time slider has a readable, ASCII-safe accessible name');
  assert(satelliteMenuLoader().includes('Tracked Objects - Matches'), 'the pinned menu has a readable heading');

  console.log('encodingUx tests passed');
}

run();
