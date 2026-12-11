import { Fragment, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useCampaign } from '../campaign/campaignStore';
import { displayName } from '../campaign/fs/paths';
import { isImagePath } from '../campaign/fs/paths';
import { useWorkspace } from '../workspace/workspaceStore';
import { TitleField } from '../documents/TitleField';
import { useNameField } from '../documents/namedFiles';
import { usePortraitUrl } from '../stat-sheet/portrait';
import { classifyHref, listFiles, newNotePath, resolvePathTarget, resolveWikiTarget } from './links';
import { headingsOf, parseMarkdown, sameHeading, type Block, type Inline } from './markdown';
import { useTextUi } from './textUi';
import '../../styles/text.css';

/**
 * The tab view of a markdown file: the rendered text, edited like a document title. In a writable campaign a click
 * on the text (not on a link) swaps in an unframed text area in the same font that holds the markdown; leaving it
 * (or Escape) renders the text again. The file name is the title. Links are resolved against the campaign folder,
 * `[[Name]]` links by file name anywhere in it. Everything is rendered as React elements, never as HTML, so file
 * content cannot run script. See docs/ui/Text View.md
 */
export function TextView({
  path,
  text,
  writable,
  onChange,
  onBlur,
}: {
  path: string;
  text: string;
  writable: boolean;
  onChange: (text: string) => void;
  onBlur?: () => void;
}) {
  const name = displayName(path);
  const nameField = useNameField(path);
  // The title is the file name: typed into a local copy, the file is renamed when editing ends.
  const [typed, setTyped] = useState({ name, title: name });
  const title = typed.name === name ? typed.title : name;
  const setTitle = (value: string) => setTyped({ name, title: value });
  const [editing, setEditing] = useState(false);

  return (
    <div className="text">
      <div className="text__top">
        <TitleField
          label="Name"
          value={title}
          fallback="Unnamed"
          editable={writable}
          {...nameField}
          onChange={setTitle}
          onCommit={(value, before) => {
            nameField.onCommit(value, before);
            setTitle(name);
          }}
          className="text__title"
        />
        <span className="badge-experimental" title="This document type is experimental and may still change">
          Experimental
        </span>
      </div>
      {writable && editing ? (
        <Editor
          path={path}
          text={text}
          onChange={onChange}
          onDone={() => {
            setEditing(false);
            onBlur?.();
          }}
        />
      ) : (
        <Rendered path={path} text={text} writable={writable} onEdit={() => setEditing(true)} />
      )}
    </div>
  );
}

/** The markdown in an unframed text area that grows with its text, in the font of the rendered text. */
function Editor({
  path,
  text,
  onChange,
  onDone,
}: {
  path: string;
  text: string;
  onChange: (text: string) => void;
  onDone: () => void;
}) {
  const ref = useRef<HTMLTextAreaElement>(null);
  const grow = useCallback((el: HTMLTextAreaElement | null) => {
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${el.scrollHeight}px`;
  }, []);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.focus();
    el.setSelectionRange(el.value.length, el.value.length);
  }, []);
  useEffect(() => grow(ref.current), [text, grow]);
  return (
    <textarea
      ref={ref}
      className="text__editor"
      spellCheck
      value={text}
      aria-label={`Text of ${path}`}
      placeholder="Write markdown here. Link notes with [[Name]]."
      onChange={(e) => onChange(e.target.value)}
      onBlur={onDone}
      onKeyDown={(e) => {
        if (e.key === 'Escape') {
          e.preventDefault();
          e.stopPropagation();
          onDone();
        }
      }}
    />
  );
}

interface Ctx {
  path: string;
  files: string[];
  writable: boolean;
  open: (target: string, heading: string) => void;
  create: (target: string) => void;
}

function Rendered({
  path,
  text,
  writable,
  onEdit,
}: {
  path: string;
  text: string;
  writable: boolean;
  onEdit: () => void;
}) {
  const tree = useCampaign((s) => s.tree);
  const files = useMemo(() => listFiles(tree), [tree]);
  const blocks = useMemo(() => parseMarkdown(text), [text]);
  const root = useRef<HTMLDivElement>(null);
  const anchor = useTextUi((s) => s.anchor);

  // Scroll to the heading a link asked for, once this file's text is shown.
  useEffect(() => {
    if (!anchor || anchor.path !== path) return;
    const heading = headingsOf(blocks).find((h) => sameHeading(h.text, anchor.heading));
    if (heading)
      root.current
        ?.querySelector(`[data-heading-id="${CSS.escape(heading.id)}"]`)
        ?.scrollIntoView?.({ block: 'start', behavior: 'smooth' });
    useTextUi.getState().clear();
  }, [anchor, path, blocks]);

  const ctx: Ctx = {
    path,
    files,
    writable,
    open: (target, heading) => {
      if (!target) return useTextUi.getState().scrollTo(path, heading);
      useWorkspace.getState().openFile(target);
      if (/\.(md|markdown)$/i.test(target)) useTextUi.getState().scrollTo(target, heading);
    },
    create: (target) => {
      const note = newNotePath(target, path);
      if (!note) return;
      const slash = note.lastIndexOf('/');
      void useCampaign
        .getState()
        .createFile(slash < 0 ? '' : note.slice(0, slash), note.slice(slash + 1), 'text')
        .then((created) => created && useWorkspace.getState().openFile(created, { mode: 'edit' }));
    },
  };

  return (
    <div
      className={`text__body${writable ? ' text__body--editable' : ''}`}
      ref={root}
      // Like a title: a click on the text (not on a link) edits it in place, so does Enter after Tab.
      tabIndex={writable ? 0 : undefined}
      onClick={(e) => writable && !(e.target as Element).closest('a, input') && onEdit()}
      onKeyDown={(e) => writable && e.target === e.currentTarget && e.key === 'Enter' && onEdit()}
    >
      {blocks.length ? (
        <BlockList blocks={blocks} ctx={ctx} />
      ) : (
        <p className="text-muted">{writable ? 'This note is empty. Click here to write.' : 'Empty note.'}</p>
      )}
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
    case 'quote':
      return (
        <blockquote>
          <BlockList blocks={block.children} ctx={ctx} />
        </blockquote>
      );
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
      return <MarkdownLink href={node.href} ctx={ctx} label={<Inlines nodes={node.children} ctx={ctx} />} />;
    case 'wikilink': {
      const label = node.alias || [node.target, node.heading].filter(Boolean).join(' > ');
      return <FileLink target={node.target} heading={node.heading} label={label} ctx={ctx} wiki />;
    }
    case 'image':
      return <VaultImage src={node.src} alt={node.alt} ctx={ctx} />;
    case 'embed':
      return <VaultImage src={node.target} alt={node.target} ctx={ctx} wiki />;
  }
}

function MarkdownLink({ href, label, ctx }: { href: string; label: ReactNode; ctx: Ctx }) {
  const kind = classifyHref(href);
  if (kind.kind === 'unsafe')
    return (
      <span className="text__link text__link--unsafe" title="This kind of link is not opened">
        {label}
      </span>
    );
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
  const found = wiki ? resolveWikiTarget(target, ctx.files, ctx.path) : resolvePathTarget(target, ctx.files, ctx.path);
  if (found)
    return (
      <a
        className="text__link"
        href={`#${found}`}
        title={found}
        onClick={(e) => {
          e.preventDefault();
          ctx.open(found, heading);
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
