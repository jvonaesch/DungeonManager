// Packages the built web app (dist/) with Electron into a portable desktop app and an archive in release/.
// Run through `npm run desktop:dist` (which builds first). See docs/setup/Desktop App.md#Building
//   node scripts/package-desktop.mjs [--platform=win32|linux|darwin] [--arch=x64|arm64]
// Defaults to the current platform and architecture. Building for another platform works for Windows and
// Linux from any system; macOS apps should be built on macOS (the GitHub workflow does this).
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { rm } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { packager } from '@electron/packager';

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const pkg = JSON.parse(readFileSync(path.join(root, 'package.json'), 'utf8'));
const arg = (name) => process.argv.find((a) => a.startsWith(`--${name}=`))?.split('=')[1];
const platform = arg('platform') ?? process.platform;
const arch = arg('arch') ?? process.arch;
const out = path.join(root, 'release');

if (!existsSync(path.join(root, 'dist', 'index.html'))) {
  console.error('dist/ is missing: run `npm run build` first (or use `npm run desktop:dist`).');
  process.exit(1);
}

// Only the Electron main process and the built app go into the package. All runtime libraries are
// bundled into dist/ by Vite, so no node_modules are needed.
const KEEP = /^\/(package\.json|dist(\/|$)|desktop(\/|$))/;
const ignore = (file) => file !== '' && (!KEEP.test(file) || /\.test\.[cm]?js$/.test(file));

const [appDir] = await packager({
  dir: root,
  out,
  overwrite: true,
  platform,
  arch,
  name: 'Dungeon Manager',
  executableName: platform === 'linux' ? 'dungeon-manager' : 'Dungeon Manager',
  appVersion: pkg.version,
  appBundleId: 'app.dungeonmanager.desktop',
  appCategoryType: 'public.app-category.entertainment',
  icon: path.join(root, 'desktop', 'icons', platform === 'darwin' ? 'icon.icns' : 'icon.ico'),
  asar: true,
  prune: false,
  ignore,
  win32metadata: { CompanyName: 'Dungeon Manager', FileDescription: 'Dungeon Manager', ProductName: 'Dungeon Manager' },
});

// Archive: .zip for Windows and macOS, .tar.gz for Linux (keeps the executable bit).
const base = `DungeonManager-${pkg.version}-${platform}-${arch}`;
const dirName = path.basename(appDir);
const run = (cmd, args) => {
  const result = spawnSync(cmd, args, { cwd: out, stdio: 'inherit' });
  if (result.status !== 0) throw new Error(`${cmd} failed (${result.error?.message ?? `exit ${result.status}`})`);
};
let archive;
if (platform === 'linux') {
  archive = `${base}.tar.gz`;
  await rm(path.join(out, archive), { force: true });
  run('tar', ['-czf', archive, dirName]);
} else {
  archive = `${base}.zip`;
  await rm(path.join(out, archive), { force: true });
  if (process.platform === 'win32')
    run('tar', ['-a', '-cf', archive, dirName]); // bsdtar, built into Windows 10+
  else if (process.platform === 'darwin')
    run('ditto', ['-c', '-k', '--keepParent', dirName, archive]); // keeps the app's symlinks
  else run('zip', ['-qry', archive, dirName]);
}

console.log(`\nApp folder: release/${dirName}\nArchive:    release/${archive}`);
