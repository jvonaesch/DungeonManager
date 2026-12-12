import { defineLanguageFacet, Language } from '@codemirror/language';
import { GFM, parser as markdownParser } from '@lezer/markdown';

/** Markdown with tables, strikethrough and task lists. Not `@codemirror/lang-markdown`: it drags in the HTML, CSS and JavaScript languages (about 350 kB) for code blocks we do not highlight. */
export const markdownLanguage = new Language(defineLanguageFacet(), markdownParser.configure(GFM), [], 'markdown');
