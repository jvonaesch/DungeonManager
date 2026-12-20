import { z } from 'zod';

/**
 * The file an imported extension comes in: a `.dmext` file, which is JSON. The extension repository builds it from the
 * extension's script (an IIFE bundle), its styles and its example campaigns, so one download carries everything.
 * See docs/concepts/External Extensions.md#Package format
 */

/** The version of the host API (`hostApi.ts`) this app offers; a package built for another one is refused. */
export const HOST_API_VERSION = 1;

export const PACKAGE_FORMAT = 'dungeon-manager-extension';

/** Largest package accepted (bytes of the file); the Draw Steel one is below 200 KB. */
export const MAX_PACKAGE_BYTES = 8 * 1024 * 1024;

const examplePackageSchema = z.object({
  id: z.string().min(1),
  label: z.string().min(1),
  folder: z.string().min(1),
  /** The example campaign's files by path inside the campaign. */
  files: z.record(z.string(), z.string()),
});

export const extensionPackageSchema = z.looseObject({
  format: z.literal(PACKAGE_FORMAT),
  /** Host API version the script was built for. */
  apiVersion: z.number().int().min(1),
  /** The id of the extension the script registers (must match `Extension.id`). */
  id: z.string().regex(/^[a-z][a-z0-9-]*$/, 'lowercase letters, digits and dashes'),
  name: z.string().min(1),
  version: z.string().min(1),
  description: z.string().default(''),
  /** Where it comes from, shown in the settings (a repository URL). */
  homepage: z.string().optional(),
  /** The bundle: an IIFE that assigns `DungeonManagerExtension` (`{ default: Extension }`). */
  script: z.string().min(1),
  styles: z.string().optional(),
  examples: z.array(examplePackageSchema).default([]),
});
export type ExtensionPackage = z.infer<typeof extensionPackageSchema>;

export type PackageResult = { ok: true; package: ExtensionPackage } | { ok: false; error: string };

/** Reads and checks the text of a `.dmext` file. */
export function parsePackage(text: string): PackageResult {
  if (text.length > MAX_PACKAGE_BYTES) return { ok: false, error: 'The file is too large for an extension package.' };
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    return { ok: false, error: 'This is not an extension package (the file is not JSON).' };
  }
  const result = extensionPackageSchema.safeParse(json);
  if (!result.success) {
    const issue = result.error.issues[0];
    return {
      ok: false,
      error: `This is not an extension package: ${issue.path.join('.') || 'file'} ${issue.message}.`,
    };
  }
  const pkg = result.data;
  if (pkg.apiVersion !== HOST_API_VERSION)
    return {
      ok: false,
      error: `“${pkg.name}” was built for extension API ${pkg.apiVersion}, but this app offers ${HOST_API_VERSION}. ${
        pkg.apiVersion > HOST_API_VERSION ? 'Update Dungeon Manager' : 'Get a newer version of the extension'
      }.`,
    };
  if (pkg.id === 'core' || pkg.id === 'dnd5e')
    return { ok: false, error: `“${pkg.id}” is the id of a built-in extension.` };
  return { ok: true, package: pkg };
}

/** Compares dotted version numbers (`1.2.10` > `1.2.9`); non-numeric parts count as 0. */
export function compareVersions(a: string, b: string): number {
  const parts = (v: string) =>
    v
      .replace(/^v/, '')
      .split(/[.-]/)
      .map((p) => parseInt(p, 10) || 0);
  const x = parts(a);
  const y = parts(b);
  for (let i = 0; i < Math.max(x.length, y.length); i++) {
    const d = (x[i] ?? 0) - (y[i] ?? 0);
    if (d) return d < 0 ? -1 : 1;
  }
  return 0;
}
