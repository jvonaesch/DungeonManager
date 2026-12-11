/** Which commit and branch a "latest" preview build was made from. See docs/setup/PWA and Release.md#Latest preview */
export interface BuildInfo {
  branch: string;
  commit: string;
}

/** Reads the build info from the Vite env (VITE_BUILD_BRANCH, VITE_BUILD_COMMIT); null for normal builds. */
export function readBuildInfo(env: Record<string, unknown> = import.meta.env): BuildInfo | null {
  const branch = typeof env.VITE_BUILD_BRANCH === 'string' ? env.VITE_BUILD_BRANCH.trim() : '';
  const commit = typeof env.VITE_BUILD_COMMIT === 'string' ? env.VITE_BUILD_COMMIT.trim() : '';
  if (!branch || !commit) return null;
  return { branch, commit: commit.slice(0, 7) };
}
