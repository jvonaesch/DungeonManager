import { generateKeyPairSync, sign } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import {
  LIMITS,
  compareVersions,
  installScript,
  scriptLauncher,
  updateFailure,
  installCommand,
  installKind,
  newestManifestRelease,
  parseManifest,
  pickAsset,
  verifyManifest,
} from './updateCore.cjs';

const sha = 'a'.repeat(64);
const manifestText = JSON.stringify({
  version: '0.3.0',
  files: { 'linux-x64': { name: 'x.tar.gz', url: 'https://example.com/x.tar.gz', sha256: sha, size: 10 } },
});

describe('compareVersions', () => {
  it('orders numbers and pre-releases like semver', () => {
    expect(compareVersions('0.2.4', '0.2.3')).toBeGreaterThan(0);
    expect(compareVersions('v0.10.0', '0.9.9')).toBeGreaterThan(0);
    expect(compareVersions('0.2.3-alpha', '0.2.3')).toBeLessThan(0);
    expect(compareVersions('0.2.4-alpha', '0.2.3-alpha')).toBeGreaterThan(0);
    expect(compareVersions('1.0.0-beta.2', '1.0.0-beta.10')).toBeLessThan(0);
    expect(compareVersions('1.0.0-alpha', '1.0.0-beta')).toBeLessThan(0);
    expect(compareVersions('v1.2.3', '1.2.3')).toBe(0);
    expect(compareVersions('nightly', '0.0.1')).toBeLessThan(0);
    // Builds that are not releases are called `unstable` (desktop.yml) and are older than every release.
    expect(compareVersions('v0.5.1-beta', 'unstable')).toBeGreaterThan(0);
  });
});

describe('verifyManifest', () => {
  const { publicKey, privateKey } = generateKeyPairSync('ed25519');
  const pem = publicKey.export({ type: 'spki', format: 'pem' });
  const signature = sign(null, Buffer.from(manifestText), privateKey).toString('base64');

  it('accepts the signed bytes and nothing else', () => {
    expect(verifyManifest(manifestText, signature, pem)).toBe(true);
    expect(verifyManifest(manifestText.replace('0.3.0', '0.3.1'), signature, pem)).toBe(false);
    const other = generateKeyPairSync('ed25519').publicKey.export({ type: 'spki', format: 'pem' });
    expect(verifyManifest(manifestText, signature, other)).toBe(false);
    expect(verifyManifest(manifestText, 'garbage', 'not a key')).toBe(false);
  });
});

describe('parseManifest and pickAsset', () => {
  it('reads the entry for this system', () => {
    const manifest = parseManifest(manifestText);
    expect(pickAsset(manifest, 'linux', 'x64')?.name).toBe('x.tar.gz');
    expect(pickAsset(manifest, 'win32', 'x64')).toBeNull();
  });

  it('refuses incomplete or non-https entries', () => {
    const bad = (file) => JSON.stringify({ version: '1.0.0', files: { 'linux-x64': file } });
    expect(() => parseManifest(bad({ name: 'x', url: 'http://x', sha256: sha, size: 1 }))).toThrow();
    expect(() => parseManifest(bad({ name: 'x', url: 'https://x', sha256: 'short', size: 1 }))).toThrow();
    expect(() => parseManifest(JSON.stringify({ version: 'latest', files: {} }))).toThrow();
  });
});

describe('newestManifestRelease', () => {
  const asset = (tag, name) => ({ name, browser_download_url: `https://dl/${tag}/${name}` });
  const release = (tag, extra = {}) => ({
    tag_name: tag,
    draft: false,
    html_url: `https://gh/${tag}`,
    assets: [asset(tag, 'update-manifest.json'), asset(tag, 'update-manifest.json.sig')],
    ...extra,
  });

  it('picks the highest version with a manifest, skipping drafts', () => {
    const found = newestManifestRelease([
      release('v0.5.0', { draft: true }),
      release('v0.4.0', { assets: [] }),
      release('v0.3.0-alpha'),
      release('v0.3.1-alpha'),
      release('v0.2.0'),
    ]);
    expect(found?.tag).toBe('v0.3.1-alpha');
    expect(found?.signatureUrl).toBe('https://dl/v0.3.1-alpha/update-manifest.json.sig');
  });

  it('copes with an unexpected API answer', () => {
    expect(newestManifestRelease({ message: 'rate limited' })).toBeNull();
  });
});

describe('installKind', () => {
  const has =
    (...files) =>
    (file) =>
      files.includes(file);

  it('recognises Windows setup, script and portable copies', () => {
    const exe = 'C:\\Users\\a\\AppData\\Local\\Programs\\DungeonManager\\Dungeon Manager.exe';
    const dir = 'C:\\Users\\a\\AppData\\Local\\Programs\\DungeonManager';
    expect(installKind({ platform: 'win32', execPath: exe, exists: has(`${dir}\\unins000.exe`) })).toEqual({
      kind: 'setup',
      dir,
    });
    expect(installKind({ platform: 'win32', execPath: exe, exists: has(`${dir}\\version.txt`) }).kind).toBe('setup');
    expect(installKind({ platform: 'win32', execPath: exe, exists: has() }).kind).toBe('portable');
  });

  it('finds the install folder on Linux and macOS', () => {
    expect(
      installKind({
        platform: 'linux',
        execPath: '/home/a/.local/share/DungeonManager/dungeon-manager',
        exists: has('/home/a/.local/share/DungeonManager/version.txt'),
      }),
    ).toEqual({ kind: 'script', dir: '/home/a/.local/share/DungeonManager' });
    const mac = '/Applications/DungeonManager/Dungeon Manager.app/Contents/MacOS/Dungeon Manager';
    expect(
      installKind({ platform: 'darwin', execPath: mac, exists: has('/Applications/DungeonManager/version.txt') }),
    ).toEqual({
      kind: 'script',
      dir: '/Applications/DungeonManager',
    });
    expect(installKind({ platform: 'darwin', execPath: mac, exists: has() }).kind).toBe('portable');
  });
});

describe('installCommand', () => {
  it('runs the Windows setup silently into the same folder', () => {
    const user = installCommand({
      platform: 'win32',
      kind: 'setup',
      dir: 'C:\\Users\\a\\DM',
      file: 'C:\\t\\setup.exe',
      programFiles: 'C:\\Program Files',
    });
    expect(user).toEqual({
      command: 'C:\\t\\setup.exe',
      args: ['/SILENT', '/SUPPRESSMSGBOXES', '/NORESTART', '/DIR=C:\\Users\\a\\DM', '/CURRENTUSER', '/Relaunch=1'],
    });
    const all = installCommand({
      platform: 'win32',
      kind: 'setup',
      dir: 'C:\\Program Files\\DungeonManager',
      file: 'x',
      programFiles: 'C:\\Program Files',
    });
    expect(all.args).toContain('/ALLUSERS');
  });

  it('runs install.sh from the unpacked update on Linux and macOS', () => {
    expect(installCommand({ platform: 'linux', kind: 'script', dir: '/opt/DM', unpackedDir: '/tmp/u/DM' })).toEqual({
      command: '/bin/sh',
      args: ['/tmp/u/DM/install.sh', '--quiet', '--launch', '--dir', '/opt/DM'],
    });
  });

  it('has nothing to run for portable copies', () => {
    expect(installCommand({ platform: 'linux', kind: 'portable', dir: '/x' })).toBeNull();
  });
});

describe('installScript', () => {
  it('Windows: waits for the app, runs Setup with a time limit and reports failures by restarting the app', () => {
    const inner = { command: 'C:\\t\\setup.exe', args: ['/SILENT', '/DIR=C:\\Users\\a b\\DM', '/Relaunch=1'] };
    const script = installScript({
      platform: 'win32',
      inner,
      pid: 42,
      appExe: "C:\\Users\\o'neil\\DM\\Dungeon Manager.exe",
      logFile: 'C:\\t\\install.log',
    });
    expect(script).toContain(`Wait-Process -Id 42 -Timeout ${LIMITS.exitWaitS}`);
    expect(script.split('\r\n')[1]).toContain('Update helper started');
    // Also waits for Electron's helper processes from the install folder.
    expect(script).toContain("$dir = 'C:\\Users\\o''neil\\DM\\'");
    expect(script).toContain('while ((Get-AppProcesses).Count -gt 0');
    expect(script).toContain(`-ArgumentList '/SILENT /DIR="C:\\Users\\a b\\DM" /Relaunch=1 /LOG=C:\\t\\install.log'`);
    expect(script).toContain('WaitForExit(600000)');
    expect(script).toContain("'C:\\Users\\o''neil\\DM\\Dungeon Manager.exe'");
    expect(script).toContain('--update-failed=');
  });

  it('Linux / macOS: the same with sh, quoting every argument', () => {
    const script = installScript({
      platform: 'linux',
      inner: { command: '/bin/sh', args: ["/tmp/it's/install.sh", '--quiet'] },
      pid: 7,
      appExe: '/opt/DM/dungeon-manager',
      logFile: '/tmp/log',
    });
    expect(script).toContain("'/bin/sh' '/tmp/it'\\''s/install.sh' '--quiet' >>'/tmp/log' 2>&1 &");
    expect(script.split('\n')[2]).toContain('Update helper started');
    expect(script).toContain("pgrep -f -- '/opt/DM/dungeon-manager'");
    expect(script).toContain('kill -0 7');
    expect(script).toContain(`[ $i -lt ${LIMITS.installS} ]`);
    expect(script).toContain('"--update-failed=$reason"');
  });
});

describe('scriptLauncher and updateFailure', () => {
  it('starts the script hidden and reads the failure back', () => {
    // Windows: an inline launcher asks WMI to start the inline helper, so the helper does not belong to the app.
    const win = scriptLauncher('win32', 'C:\\t\\run.ps1', "Write-Output 'ü'");
    expect(win.waitForExit).toBe(true);
    expect(win.args).not.toContain('-File');
    expect(win.args).toEqual(expect.arrayContaining(['-WindowStyle', 'Hidden', '-EncodedCommand']));
    const launcher = Buffer.from(win.args.at(-1), 'base64').toString('utf16le');
    expect(launcher).toContain('Invoke-CimMethod -ClassName Win32_Process -MethodName Create');
    const inner = /-EncodedCommand ([A-Za-z0-9+/=]+)/.exec(launcher)[1];
    expect(Buffer.from(inner, 'base64').toString('utf16le')).toBe("Write-Output 'ü'");
    expect(scriptLauncher('linux', '/t/run.sh')).toEqual({
      command: '/bin/sh',
      args: ['/t/run.sh'],
      waitForExit: false,
    });
    expect(updateFailure(['app', '--update-failed=The installer stopped with exit code 3.'])).toBe(
      'The installer stopped with exit code 3.',
    );
    expect(updateFailure(['app'])).toBeNull();
  });
});
