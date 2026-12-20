import { useRef, useState } from 'react';
import { Icon } from '../../icons/Icon';
import type { CreatureSource } from '../../systems/types';
import {
  cancelDownload,
  clearImports,
  downloadSource,
  importFiles,
  sourceOptionsNow,
  useSourceInfo,
  useSourcePrefs,
} from './creatureSources';

/**
 * Where a creature source's data comes from: its standard download or files imported by hand, stored on this device.
 * The first-use choice and the controls are shared by the creature search and Settings → Extensions.
 * See docs/concepts/Creature Sources.md#Getting the data
 */

function useImport(source: CreatureSource) {
  const input = useRef<HTMLInputElement>(null);
  const [report, setReport] = useState('');
  const readFiles = async (files: FileList | null) => {
    if (!files?.length) return;
    const texts = await Promise.all([...files].map(async (f) => ({ name: f.name, text: await f.text() })));
    const result = await importFiles(source, texts, sourceOptionsNow(source));
    if (result.added > 0) useSourcePrefs.getState().setSetup(source.id, 'manual');
    const failed = result.failed.map((f) => `${f.name}: ${f.error}`).join(' ');
    setReport(
      `${result.added} creature${result.added === 1 ? '' : 's'} imported.${failed ? ` Not read: ${failed}` : ''}`,
    );
  };
  const element = (
    <input
      ref={input}
      type="file"
      multiple
      accept={source.fileAccept}
      hidden
      aria-label={`${source.name} files`}
      onChange={(e) => {
        void readFiles(e.target.files);
        e.target.value = '';
      }}
    />
  );
  return { open: () => input.current?.click(), element, report, setReport };
}

/** A download in progress (with *Cancel*) or the error of the last one. */
export function SourceProgress({ source }: { source: CreatureSource }) {
  const { progress, error } = useSourceInfo(source.id);
  return (
    <>
      {progress && (
        <p className="text-muted source-data__progress" role="status">
          {progress.total ? `Downloading ${progress.done} of ${progress.total}…` : 'Looking up the files…'}{' '}
          <button type="button" className="text-button" onClick={() => cancelDownload(source.id)}>
            Cancel
          </button>
        </p>
      )}
      {error && (
        <p className="feature-library__error" role="alert">
          Could not download {source.name}: {error}
        </p>
      )}
    </>
  );
}

/** Shown in the search while nothing is stored: download the standard data, or import files by hand. */
export function SourceSetupChoice({ source }: { source: CreatureSource }) {
  const download = source.download!;
  const { progress } = useSourceInfo(source.id);
  const files = useImport(source);
  return (
    <div className="source-setup" role="group" aria-label={`Get the ${source.name} creatures`}>
      <p className="source-setup__question">How do you want to get the {source.name} creatures?</p>
      <div className="source-setup__option">
        <button type="button" className="mana-button" disabled={!!progress} onClick={() => void downloadSource(source)}>
          <Icon name="download" size={14} />
          Use the standard {source.name}
        </button>
        <p className="text-muted">
          Downloads every creature once from{' '}
          {download.url ? (
            <a href={download.url} target="_blank" rel="noreferrer">
              {download.from}
            </a>
          ) : (
            download.from
          )}{' '}
          and keeps them on this device. {download.note} Update or remove them later under Settings → Extensions.
        </p>
      </div>
      <div className="source-setup__option">
        {source.parseFile && (
          <button
            type="button"
            className="secondary-button"
            onClick={() => {
              useSourcePrefs.getState().setSetup(source.id, 'manual');
              files.open();
            }}
          >
            <Icon name="file-plus" size={14} />
            Import files myself…
          </button>
        )}
        <p className="text-muted">Pick {source.name} files you downloaded yourself; they stay on this device.</p>
      </div>
      {files.element}
      {files.report && (
        <p className="text-muted" role="status">
          {files.report}
        </p>
      )}
      <SourceProgress source={source} />
    </div>
  );
}

/** What is stored for a source, and buttons to download (or update) its standard data, import files and remove. */
export function SourceDataControls({
  source,
  progress = true,
  settings = false,
}: {
  source: CreatureSource;
  /** Show the download progress here (off where the surrounding view shows it). */
  progress?: boolean;
  /** In the Settings: the buttons are the segmented buttons of the other settings, in one group. */
  settings?: boolean;
}) {
  const info = useSourceInfo(source.id);
  const files = useImport(source);
  const count = info.count ?? 0;
  const status =
    info.count === undefined
      ? ''
      : count === 0
        ? 'No creatures on this device yet.'
        : `${count} creature${count === 1 ? '' : 's'} on this device${
            info.downloadedAt
              ? ` (standard data downloaded ${new Date(info.downloadedAt).toLocaleDateString()})`
              : ' (imported files)'
          }.`;
  return (
    <div className="source-data">
      {status && <p className="text-muted">{status}</p>}
      <div className={settings ? 'segmented source-data__buttons' : 'srd-search__actions'}>
        {source.download && (
          <button
            type="button"
            className={settings ? 'segmented__button' : 'secondary-button'}
            disabled={!!info.progress}
            onClick={() => void downloadSource(source)}
          >
            <Icon name={info.downloadedAt ? 'refresh' : 'download'} size={14} />
            {info.downloadedAt ? 'Update standard data' : `Download the standard ${source.name}`}
          </button>
        )}
        {source.parseFile && (
          <button type="button" className={settings ? 'segmented__button' : 'secondary-button'} onClick={files.open}>
            <Icon name="file-plus" size={14} />
            Import files…
          </button>
        )}
        {count > 0 && (
          <button
            type="button"
            className={`${settings ? 'segmented__button' : 'text-button'} source-data__remove`}
            onClick={() => void clearImports(source.id).then(() => files.setReport('Stored creatures removed.'))}
          >
            <Icon name="trash" size={14} />
            Remove {count} stored
          </button>
        )}
      </div>
      {source.download && (
        <p className="text-muted">
          Standard data: {source.download.from}. {source.download.note}
        </p>
      )}
      {files.element}
      {files.report && (
        <p className="text-muted" role="status">
          {files.report}
        </p>
      )}
      {progress && <SourceProgress source={source} />}
    </div>
  );
}
