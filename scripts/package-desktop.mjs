// Packages the built web app (dist/) with Electron into a portable desktop app and an archive in release/.
// Run through `npm run desktop:dist` (which builds first). See docs/setup/Desktop App.md#Building
//   node scripts/package-desktop.mjs [--platform=win32|linux|darwin] [--arch=x64|arm64]
// Defaults to the current platform and architecture. Building for another platform works for Windows and
// Linux from any system; macOS apps should be built on macOS (the GitHub workflow does this).
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { copyFile, readFile, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { packager } from '@electron/packager';

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const pkg = JSON.parse(readFileSync(path.join(root, 'package.json'), 'utf8'));
const arg = (name) => process.argv.find((a) => a.startsWith(`--${name}=`))?.split('=')[1];
const platform = arg('platform') ?? process.platform;
const arch = arg('arch') ?? process.arch;
const out = path.join(root, 'release');
// Windows version resources (and macOS's build number) only hold numbers: 0.2.0-beta.1 → 0.2.0 there (names and texts
// keep the full version). Builds that are not releases are called `unstable` (desktop.yml): 0.0.0 there.
const numericVersion = /^\d+\.\d+\.\d+/.exec(pkg.version)?.[0] ?? '0.0.0';

if (!existsSync(path.join(root, 'dist', 'index.html'))) {
  console.error('dist/ is missing: run `npm run build` first (or use `npm run desktop:dist`).');
  process.exit(1);
}

// Only the Electron main process and the built app go into the package. All runtime libraries are
// bundled into dist/ by Vite, so no node_modules are needed.
const KEEP = /^\/(package\.json|dist(\/|$)|desktop(\/|$))/;
// The installer scripts and icons are only used while packaging, see below.
const SKIP = /^\/desktop\/(installer|icons)(\/|$)|\.test\.[cm]?js$/;
const ignore = (file) => file !== '' && (!KEEP.test(file) || SKIP.test(file));

const [appDir] = await packager({
  dir: root,
  out,
  overwrite: true,
  platform,
  arch,
  name: 'Dungeon Manager',
  executableName: platform === 'linux' ? 'dungeon-manager' : 'Dungeon Manager',
  // The executable's product version must be a version number; the app itself reports package.json's (`unstable`).
  appVersion: /^\d/.test(pkg.version) ? pkg.version : numericVersion,
  buildVersion: numericVersion,
  appBundleId: 'app.dungeonmanager.desktop',
  appCategoryType: 'public.app-category.entertainment',
  icon: path.join(root, 'desktop', 'icons', platform === 'darwin' ? 'icon.icns' : 'icon.ico'),
  asar: true,
  prune: false,
  ignore,
  win32metadata: { CompanyName: 'Dungeon Manager', FileDescription: 'Dungeon Manager', ProductName: 'Dungeon Manager' },
});

// Install / update / uninstall scripts next to the app (docs/setup/Desktop App.md#Installing). The app also
// runs straight from the unpacked folder, so the archive serves as portable app and installer at once.
const installers = {
  win32: ['windows/Install.cmd', 'windows/install.ps1', 'windows/Uninstall.cmd', 'windows/uninstall.ps1'],
  linux: ['unix/install.sh', 'unix/uninstall.sh'],
  darwin: ['unix/install.sh', 'unix/uninstall.sh', 'unix/Install.command', 'unix/Uninstall.command'],
}[platform];
for (const file of installers) {
  let text = (await readFile(path.join(root, 'desktop', 'installer', file), 'utf8')).replaceAll(
    '@VERSION@',
    pkg.version,
  );
  // cmd.exe needs CRLF line endings; Windows PowerShell 5 reads them fine too.
  if (platform === 'win32') text = text.replace(/\r?\n/g, '\r\n');
  await writeFile(path.join(appDir, path.basename(file)), text, { mode: 0o755 });
}
if (platform === 'linux')
  await copyFile(path.join(root, 'desktop', 'icons', 'icon.png'), path.join(appDir, 'dungeon-manager.png'));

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

// Windows setup wizard (Inno Setup), see docs/setup/Desktop App.md#Setup wizard. Needs the Inno Setup
// compiler, a Windows tool outside npm: found via the ISCC environment variable, its default install
// folders or PATH. Without it only the zip is built; the Desktop workflow always has it.
let setup = null;
if (platform === 'win32') {
  const iscc = findIscc();
  if (iscc) {
    setup = `${base}-setup.exe`;
    await rm(path.join(out, setup), { force: true });
    run(iscc, [
      '/Q',
      `/DAppVersion=${pkg.version}`,
      `/DFileVersion=${numericVersion}`,
      `/DSourceDir=${appDir}`,
      `/DOutputDir=${out}`,
      `/DOutputName=${setup.replace(/\.exe$/, '')}`,
      `/DIconFile=${path.join(root, 'desktop', 'icons', 'icon.ico')}`,
      path.join(root, 'desktop', 'installer', 'windows', 'DungeonManager.iss'),
    ]);
  } else {
    console.warn(
      '\nInno Setup (ISCC.exe) not found: skipping the setup wizard. Install it from https://jrsoftware.org.',
    );
  }
}

console.log(
  `\nApp folder: release/${dirName}\nArchive:    release/${archive}${setup ? `\nSetup:      release/${setup}` : ''}`,
);

function findIscc() {
  if (process.platform !== 'win32') return null;
  const candidates = [
    process.env.ISCC,
    ...['Inno Setup 7', 'Inno Setup 6'].flatMap((dir) =>
      [
        process.env.ProgramFiles,
        process.env['ProgramFiles(x86)'],
        process.env.LOCALAPPDATA && path.join(process.env.LOCALAPPDATA, 'Programs'),
      ]
        .filter(Boolean)
        .map((base) => path.join(base, dir, 'ISCC.exe')),
    ),
  ].filter(Boolean);
  const found = candidates.find((file) => existsSync(file));
  if (found) return found;
  const where = spawnSync('where', ['ISCC.exe'], { encoding: 'utf8' });
  return where.status === 0 ? where.stdout.split(/\r?\n/)[0].trim() : null;
}
