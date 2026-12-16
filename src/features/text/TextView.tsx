import { Fragment, lazy, Suspense, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { displayName } from '../campaign/fs/paths';
import { isImagePath } from '../campaign/fs/paths';
import { TitleField } from '../documents/TitleField';
import { useNameField } from '../documents/namedFiles';
import { usePortraitUrl } from '../stat-sheet/portrait';
import { openLibraryEntry } from '../library/libraryCardStore';
import {
  isLibraryTarget,
  libraryLinkLabel,
  parseLibraryTarget,
  resolveLibraryTarget,
  useLibraryVersion,
} from '../library/libraryRef';
import { classifyHref, resolvePathTarget, resolveWikiTarget } from './links';
import { embedOf } from './embeds';
import { EmbedPreview } from './EmbedPreview';
import { previewAttributes } from './hoverPreview';
import { asksTab, useLinkActions, type LinkActions } from './linkActions';
import { calloutOf, headingsOf, parseInline, parseMarkdown, sameHeading, type Block, type Inline } from './markdown';
import { useTextUi } from './textUi';
import { RollButton } from './RollButton';
import type { SheetMode } from '../settings/settingsStore';
import '../../styles/text.css';

// CodeMirror is loaded when the first writable text opens, not with the app.
const LiveEditor = lazy(() => import('./LiveEditor'));

/**
 * The tab view of a markdown file. A text opens in edit mode (unless switched in the tile's Edit/View toggle): a
 * live editor (CodeMirror, see `LiveEditor.tsx`) draws the markdown styled while you type, with the symbols hidden
 * on the lines the cursor is not on. View mode and read-only campaigns show the rendered text, which cannot be edited. The file name is the title. Links
 * are resolved against the campaign folder, `[[Name]]` links by file name anywhere in it. The rendered text is made
 * of React elements, never HTML, so file content cannot run script. See docs/ui/Text View.md
 */
export function TextView({
  path,
  text,
  writable,
  mode = 'edit',
  onChange,
  onBlur,
}: {
  path: string;
  text: string;
  writable: boolean;
  /** Edit (the default: the live editor) or view (the rendered text, nothing can be changed). */
  mode?: SheetMode;
  onChange: (text: string) => void;
  onBlur?: () => void;
}) {
  const name = displayName(path);
  const nameField = useNameField(path);
  // The title is the file name: typed into a local copy, the file is renamed when editing ends.
  const [typed, setTyped] = useState({ name, title: name });
  const title = typed.name === name ? typed.title : name;
  const setTitle = (value: string) => setTyped({ name, title: value });
  const editing = writable && mode === 'edit';
  const actions = useLinkActions(path, editing);

  return (
    <div className="text">
      <div className="text__top">
        <TitleField
          label="Document name"
          value={title}
          fallback="Unnamed"
          editable={editing}
          {...nameField}
          onChange={setTitle}
          onCommit={(value, before) => {
            nameField.onCommit(value, before);
            setTitle(name);
          }}
          className="text__title"
        />
      </div>
      {editing ? (
        <Suspense fallback={<div className="text__editor text__editor--loading" aria-busy="true" />}>
          <LiveEditor path={path} text={text} actions={actions} onChange={onChange} onBlur={onBlur} />
        </Suspense>
      ) : (
        <Rendered path={path} text={text} actions={actions} />
      )}
    </div>
  );
}

type Ctx = LinkActions;

export function Rendered({
  path,
  text,
  actions: ctx,
  scroll = true,
}: {
  path: string;
  text: string;
  actions: LinkActions;
  /** Scrolls to the heading a link asked for; off in embedded tiles, which must not take it from the open text. */
  scroll?: boolean;
}) {
  const blocks = useMemo(() => parseMarkdown(text), [text]);
  const root = useRef<HTMLDivElement>(null);
  const anchor = useTextUi((s) => s.anchor);

  // Scroll to the heading a link asked for, once this file's text is shown.
  useEffect(() => {
    if (!scroll || !anchor || anchor.path !== path) return;
    const heading = headingsOf(blocks).find((h) => sameHeading(h.text, anchor.heading));
    if (heading)
      root.current
        ?.querySelector(`[data-heading-id="${CSS.escape(heading.id)}"]`)
        ?.scrollIntoView?.({ block: 'start', behavior: 'smooth' });
    useTextUi.getState().clear();
  }, [anchor, path, blocks, scroll]);

  return (
    <div className="text__body" ref={root}>
      {blocks.length ? <BlockList blocks={blocks} ctx={ctx} /> : <p className="text-muted">Empty note.</p>}
    </div>
  );
}

function BlockList({ blocks, ctx }: { blocks: Block[]; ctx: Ctx }) {
  return (
    <>
      {blocks.map((block, i) => (
        <BlockView key={i} block={block} ctx={ctx} />
      ))}
    </>
  );
}

function BlockView({ block, ctx }: { block: Block; ctx: Ctx }) {
  switch (block.type) {
    case 'heading': {
      const Tag = `h${block.level}` as 'h1';
      return (
        <Tag className="text__heading" data-heading-id={block.id}>
          <Inlines nodes={block.children} ctx={ctx} />
        </Tag>
      );
    }
    case 'paragraph':
      return (
        <p>
          <Inlines nodes={block.children} ctx={ctx} />
        </p>
      );
    case 'code':
      return (
        <pre className="text__code">
          <code>{block.text}</code>
        </pre>
      );
    case 'quote': {
      const callout = calloutOf(block);
      if (callout) {
        const head = (
          <div className="text__callout-title">
            {callout.title.length ? <Inlines nodes={callout.title} ctx={ctx} /> : callout.label}
          </div>
        );
        const body = callout.body.length > 0 && <BlockList blocks={callout.body} ctx={ctx} />;
        const cls = `text__callout text__callout--${callout.family}`;
        // `[!note]-` and `[!note]+` fold, like in Obsidian.
        return callout.fold ? (
          <details className={`${cls} text__callout--foldable`} open={callout.fold === '+'}>
            <summary className="text__callout-title">
              {callout.title.length ? <Inlines nodes={callout.title} ctx={ctx} /> : callout.label}
            </summary>
            {body}
          </details>
        ) : (
          <aside className={cls}>
            {head}
            {body}
          </aside>
        );
      }
      return (
        <blockquote>
          <BlockList blocks={block.children} ctx={ctx} />
        </blockquote>
      );
    }
    case 'rule':
      return <hr />;
    case 'list': {
      const Tag = block.ordered ? 'ol' : 'ul';
      return (
        <Tag
          start={block.ordered ? block.start : undefined}
          className={block.items.some((i) => i.checked !== null) ? 'text__tasks' : undefined}
        >
          {block.items.map((item, i) => (
            <li key={i}>
              {item.checked !== null && (
                <input type="checkbox" checked={item.checked} readOnly disabled aria-label="Task" />
              )}
              <BlockList blocks={item.children} ctx={ctx} />
            </li>
          ))}
        </Tag>
      );
    }
    case 'table':
      return (
        <div className="text__table">
          <table>
            <thead>
              <tr>
                {block.head.map((cell, i) => (
                  <th key={i} style={{ textAlign: block.align[i] ?? undefined }}>
                    <Inlines nodes={cell} ctx={ctx} />
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {block.rows.map((row, r) => (
                <tr key={r}>
                  {block.head.map((_, i) => (
                    <td key={i} style={{ textAlign: block.align[i] ?? undefined }}>
                      <Inlines nodes={row[i] ?? []} ctx={ctx} />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
  }
}

/**
 * One line of markdown (bold, italic, links, `[[wiki links]]`) rendered inline, for short names such as equipment
 * items. Links work like in the rest of the app. See docs/ui/Markdown Fields.md#Inline fields
 */
export function InlineMarkdown({ path, text }: { path: string; text: string }) {
  const actions = useLinkActions(path, false);
  const nodes = useMemo(() => parseInline(text), [text]);
  return <Inlines nodes={nodes} ctx={actions} />;
}

function Inlines({ nodes, ctx }: { nodes: Inline[]; ctx: Ctx }): ReactNode {
  return (
    <>
      {nodes.map((node, i) => (
        <Fragment key={i}>
          <InlineView node={node} ctx={ctx} />
        </Fragment>
      ))}
    </>
  );
}

function InlineView({ node, ctx }: { node: Inline; ctx: Ctx }): ReactNode {
  switch (node.type) {
    case 'text':
      return node.text;
    case 'code':
      return <code>{node.text}</code>;
    case 'roll':
      return <RollButton node={node} />;
    case 'bold':
      return (
        <strong>
          <Inlines nodes={node.children} ctx={ctx} />
        </strong>
      );
    case 'italic':
      return (
        <em>
          <Inlines nodes={node.children} ctx={ctx} />
        </em>
      );
    case 'strike':
      return (
        <del>
          <Inlines nodes={node.children} ctx={ctx} />
        </del>
      );
    case 'mark':
      return (
        <mark>
          <Inlines nodes={node.children} ctx={ctx} />
        </mark>
      );
    case 'break':
      return <br />;
    case 'link':
      return (
        <MarkdownLink
          href={node.href}
          ctx={ctx}
          label={node.children.length ? <Inlines nodes={node.children} ctx={ctx} /> : undefined}
        />
      );
    case 'wikilink': {
      const label =
        node.alias ||
        (isLibraryTarget(node.target)
          ? libraryLinkLabel(node.target)
          : [node.target, node.heading].filter(Boolean).join(' > '));
      return <FileLink target={node.target} heading={node.heading} label={label} ctx={ctx} wiki />;
    }
    case 'image':
      return <VaultImage src={node.src} alt={node.alt} ctx={ctx} />;
    case 'embed':
      return <Embed raw={node.target} ctx={ctx} />;
  }
}

/** `![[Doc#Heading]]`: a scrollable tile with the file (or table); pictures and files that are not found are drawn as before. */
function Embed({ raw, ctx }: { raw: string; ctx: Ctx }) {
  const target = embedOf(raw, ctx.files, ctx.path);
  if (!target && isLibraryTarget(raw.split('|')[0]))
    return <LibraryLink target={raw.split('|')[0]} label={raw.split('|')[1]} />;
  if (!target) return <VaultImage src={raw.split('#')[0]} alt={raw} ctx={ctx} wiki />;
  return (
    <span className="text__embed embed">
      <EmbedPreview target={target} open={(t, newTab) => ctx.open(t.file, t.heading, newTab)} />
    </span>
  );
}

function MarkdownLink({ href, label, ctx }: { href: string; label?: ReactNode; ctx: Ctx }) {
  const kind = classifyHref(href);
  if (kind.kind === 'unsafe')
    return (
      <span className="text__link text__link--unsafe" title="This kind of link is not opened">
        {label}
      </span>
    );
  if (kind.kind === 'library') return <LibraryLink target={kind.target} label={label} />;
  if (kind.kind === 'external')
    return (
      <a className="text__link text__link--external" href={kind.url} target="_blank" rel="noopener noreferrer">
        {label}
      </a>
    );
  if (kind.kind === 'anchor')
    return (
      <a
        className="text__link"
        href={`#${kind.heading}`}
        onClick={(e) => {
          e.preventDefault();
          ctx.open('', kind.heading);
        }}
      >
        {label}
      </a>
    );
  return <FileLink target={kind.path} heading={kind.heading} label={label} ctx={ctx} />;
}

/** A link to a file of the campaign: opens it, or (missing) offers to create the note. */
function FileLink({
  target,
  heading,
  label,
  ctx,
  wiki = false,
}: {
  target: string;
  heading: string;
  label: ReactNode;
  ctx: Ctx;
  /** `[[Name]]` link: found by name; otherwise a path from the campaign folder. */
  wiki?: boolean;
}) {
  if (wiki && !target) {
    return (
      <a
        className="text__link"
        href={`#${heading}`}
        onClick={(e) => {
          e.preventDefault();
          ctx.open('', heading);
        }}
      >
        {label || heading}
      </a>
    );
  }
  if (wiki && isLibraryTarget(target)) return <LibraryLink target={target} label={label} />;
  const found = wiki ? resolveWikiTarget(target, ctx.files, ctx.path) : resolvePathTarget(target, ctx.files, ctx.path);
  if (found)
    return (
      <a
        className="text__link"
        href={`#${found}`}
        {...previewAttributes({ file: found, heading })}
        onClick={(e) => {
          e.preventDefault();
          ctx.open(found, heading, asksTab(e));
        }}
      >
        {label || displayName(found)}
      </a>
    );
  return (
    <a
      className="text__link text__link--missing"
      href="#"
      title={ctx.writable ? `No note "${target}" yet. Click to create it.` : `No file "${target}" in this campaign.`}
      onClick={(e) => {
        e.preventDefault();
        if (ctx.writable) ctx.create(target);
      }}
    >
      {label || target}
    </a>
  );
}

/** `[[library:Fireball]]`: opens the library entry as a maximised card, or is marked missing. See docs/ui/Library Links.md#Links in text */
function LibraryLink({ target, label }: { target: string; label?: ReactNode }) {
  // Subscribe to the libraries so the link updates when they are read or edited.
  useLibraryVersion();
  const hit = resolveLibraryTarget(target);
  const ref = parseLibraryTarget(target);
  const text = label || ref?.name || target;
  if (!hit)
    return (
      <span className="text__link text__link--missing" title={`No library entry "${ref?.name ?? target}"`}>
        {text}
      </span>
    );
  return (
    <a
      className="text__link text__link--library"
      href="#"
      {...previewAttributes({ library: target })}
      title={`Open ${hit.name} from the ${hit.scope} library`}
      onClick={(e) => {
        e.preventDefault();
        openLibraryEntry(hit);
      }}
    >
      {text}
    </a>
  );
}

/** An image from the campaign folder; other pictures (web addresses) are not loaded and shown as text. */
function VaultImage({ src, alt, ctx, wiki = false }: { src: string; alt: string; ctx: Ctx; wiki?: boolean }) {
  const kind = wiki ? ({ kind: 'file', path: src, heading: '' } as const) : classifyHref(src);
  const found =
    kind.kind === 'file'
      ? wiki
        ? resolveWikiTarget(kind.path, ctx.files, ctx.path)
        : resolvePathTarget(kind.path, ctx.files, ctx.path)
      : null;
  const url = usePortraitUrl(found && isImagePath(found) ? found : undefined);
  if (found && isImagePath(found))
    return url ? (
      <img className="text__image" src={url} alt={alt} />
    ) : (
      <span className="text-muted">Loading image…</span>
    );
  if (found) return <FileLink target={found} heading="" label={alt || displayName(found)} ctx={ctx} />;
  return (
    <span className="text__link text__link--missing" title={`Picture "${src}" not found in this campaign`}>
      {alt || src}
    </span>
  );
}
