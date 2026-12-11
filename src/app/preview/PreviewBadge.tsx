import { readBuildInfo } from './buildInfo';

const info = readBuildInfo();

/** Small label on the "latest" preview site: the branch and commit it was built from. Nothing on normal builds. */
export function PreviewBadge() {
  if (!info) return null;
  return (
    <div className="preview-badge" role="note" title="This is the always-latest preview, not the stable version.">
      Latest preview · {info.branch} @ {info.commit}
    </div>
  );
}
