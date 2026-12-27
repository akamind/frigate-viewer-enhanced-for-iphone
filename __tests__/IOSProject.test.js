/* eslint-env jest */
const fs = require('fs');
const path = require('path');
const root = path.resolve(__dirname, '../ios');
const project = fs.readFileSync(
  path.join(root, 'FrigateViewer.xcodeproj/project.pbxproj'),
  'utf8',
);

test('native view and resource references have distinct Xcode object IDs', () => {
  // Xcode can silently ignore a source if it shares a UUID with a resource.
  const definitions = [
    ...project.matchAll(/^\t\t([A-F\d]{24})(?: \/\* .*? \*\/)? = \{/gm),
  ].map(m => m[1]);
  expect(definitions.length).toBeGreaterThan(30);
  expect(new Set(definitions).size).toBe(definitions.length);
});

test.each([
  'FVRTSPView.m',
  'FVWebRTCView.m',
  'FVPiPView.m',
  'FVDatePicker.m',
  'FVWebRTC.html',
])('%s ships in the app target', file => {
  const phase = file.endsWith('.m') ? 'Sources' : 'Resources';
  const label = file + ' in ' + phase;
  const definition = project
    .split('\n')
    .find(l => l.includes(label) && l.includes('isa = PBXBuildFile'));
  expect(definition).toBeDefined();
  const buildId = definition.trim().slice(0, 24);
  const ref = definition.match(/fileRef = ([A-F0-9]{24})/)[1];
  expect(project).toContain(
    ref + ' /* ' + file + ' */ = {isa = PBXFileReference',
  );
  expect(project).toContain(buildId + ' /* ' + label + ' */,');
  expect(fs.existsSync(path.join(root, 'FrigateViewer', file))).toBe(true);
});

test('the Author page points to this fork and its current iPhone release', () => {
  const {fork} = require('../views/author/fork');
  expect(fork.repository).toBe(
    'https://github.com/akamind/frigate-viewer-enhanced-for-iphone',
  );
  expect(project.match(/MARKETING_VERSION = [^;]+;/g)).toEqual([
    'MARKETING_VERSION = ' + fork.version + ';',
    'MARKETING_VERSION = ' + fork.version + ';',
  ]);
});
