/**
 * Markdown-lite renderer (Phase 4, M2) — decision D1.
 *
 * Renders the small subset of Markdown that is actually useful for study
 * notes, and nothing else:
 *
 *   # / ## / ###   headings
 *   **bold**       *italic*      `code`
 *   - item         1. item       lists
 *   > quote        ---           blockquote, horizontal rule
 *   https://…      bare links (http/https only)
 *
 * SECURITY MODEL — escape first, then build.
 * Every character of user input is HTML-escaped BEFORE a single tag is
 * emitted, so any markup a student types (or pastes) can only ever become
 * inert text. Tags in the output are produced exclusively by this module from
 * a fixed vocabulary; user text is never interpolated into an attribute other
 * than a link `href`, and that href is itself escaped and restricted to
 * http/https. Unsupported syntax renders literally.
 *
 * The module is DOM-free: it returns an HTML string. The caller decides where
 * to put it (the read-only preview pane in a later milestone).
 */

const ESCAPES = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
};

/** Escape every HTML-significant character. Always the first thing that runs. */
export const escapeHtml = (value) =>
  String(value ?? '').replace(/[&<>"']/g, (char) => ESCAPES[char]);

/* Code spans are pulled out before the other inline rules so that their
   contents stay literal: `**not bold**` inside backticks must remain text. */
const CODE_OPEN = '\u0000C';
const CODE_CLOSE = '\u0000';
const codeToken = (index) => `${CODE_OPEN}${index}${CODE_CLOSE}`;

/** Bare-URL linkifier. Runs on already-escaped text, so quotes cannot escape. */
function autolink(escapedText) {
  return escapedText.replace(/\bhttps?:\/\/[^\s<>"']+/g, (match) => {
    // Do not swallow sentence punctuation that follows a link.
    const trimmed = match.replace(/[.,;:!?)\]]+$/, '');
    const tail = match.slice(trimmed.length);
    return `<a href="${trimmed}" target="_blank" rel="noopener noreferrer">${trimmed}</a>${tail}`;
  });
}

/** Inline rules, applied to one already-escaped line. */
function inline(rawLine, codes) {
  let text = escapeHtml(rawLine);

  text = text.replace(/`([^`]+)`/g, (_, code) => {
    const index = codes.push(`<code>${code}</code>`) - 1;
    return codeToken(index);
  });

  text = text.replace(/\*\*(?=\S)([^*]+?)(?<=\S)\*\*/g, '<strong>$1</strong>');
  text = text.replace(/(^|[^*])\*(?=\S)([^*\n]+?)(?<=\S)\*(?!\*)/g, '$1<em>$2</em>');

  return autolink(text);
}

/**
 * Render Markdown-lite to an HTML string.
 * @param {string} source
 * @returns {string} safe HTML
 */
export function renderMarkdown(source) {
  const text = String(source ?? '').replace(/\r\n/g, '\n');
  if (!text.trim()) return '';

  const codes = [];
  const out = [];
  let paragraph = [];
  let list = null; // { type: 'ul'|'ol', items: [] }
  let quote = [];

  const flushParagraph = () => {
    if (!paragraph.length) return;
    out.push(`<p>${paragraph.join('<br>')}</p>`);
    paragraph = [];
  };

  const flushList = () => {
    if (!list) return;
    out.push(`<${list.type}>${list.items.map((i) => `<li>${i}</li>`).join('')}</${list.type}>`);
    list = null;
  };

  const flushQuote = () => {
    if (!quote.length) return;
    out.push(`<blockquote>${quote.join('<br>')}</blockquote>`);
    quote = [];
  };

  const flushAll = () => {
    flushParagraph();
    flushList();
    flushQuote();
  };

  for (const line of text.split('\n')) {
    const trimmed = line.trim();

    if (!trimmed) {
      flushAll();
      continue;
    }

    const heading = /^(#{1,3})\s+(.*)$/.exec(trimmed);
    if (heading) {
      flushAll();
      const level = heading[1].length;
      out.push(`<h${level}>${inline(heading[2], codes)}</h${level}>`);
      continue;
    }

    if (/^-{3,}$/.test(trimmed)) {
      flushAll();
      out.push('<hr>');
      continue;
    }

    const bullet = /^-\s+(.*)$/.exec(trimmed);
    if (bullet) {
      flushParagraph();
      flushQuote();
      if (!list || list.type !== 'ul') {
        flushList();
        list = { type: 'ul', items: [] };
      }
      list.items.push(inline(bullet[1], codes));
      continue;
    }

    const numbered = /^\d+\.\s+(.*)$/.exec(trimmed);
    if (numbered) {
      flushParagraph();
      flushQuote();
      if (!list || list.type !== 'ol') {
        flushList();
        list = { type: 'ol', items: [] };
      }
      list.items.push(inline(numbered[1], codes));
      continue;
    }

    const quoted = /^>\s?(.*)$/.exec(trimmed);
    if (quoted) {
      flushParagraph();
      flushList();
      quote.push(inline(quoted[1], codes));
      continue;
    }

    flushList();
    flushQuote();
    paragraph.push(inline(trimmed, codes));
  }

  flushAll();

  // Restore code spans last, so no other rule could have touched them.
  return out
    .join('')
    .replace(new RegExp(`${CODE_OPEN}(\\d+)${CODE_CLOSE}`, 'g'), (_, index) => codes[Number(index)]);
}

/** Plain-text flattening (used by search/snippets if ever needed). */
export const stripMarkdown = (source) =>
  String(source ?? '')
    .replace(/`([^`]*)`/g, '$1')
    .replace(/\*\*([^*]*)\*\*/g, '$1')
    .replace(/\*([^*]*)\*/g, '$1')
    .replace(/^#{1,3}\s+/gm, '')
    .replace(/^>\s?/gm, '')
    .replace(/^-{3,}$/gm, '')
    .replace(/^[-\d]+\.?\s+/gm, '')
    .trim();
