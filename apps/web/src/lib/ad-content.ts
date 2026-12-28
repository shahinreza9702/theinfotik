/**
 * Rendering-layer helper for ARTICLE_INLINE advertisements.
 *
 * Splits stored article HTML at a top-level block boundary only, so ads are
 * never injected inside paragraphs, lists, quotes or headings. The stored HTML
 * is never modified; both segments are rendered as-is around the ad slot.
 */

const VOID_TAGS = new Set([
  "area",
  "base",
  "br",
  "col",
  "embed",
  "hr",
  "img",
  "input",
  "link",
  "meta",
  "param",
  "source",
  "track",
  "wbr",
]);

const PREFERRED_BLOCK_END = /<\/(p|ul|ol|blockquote|figure|pre|table)>$/i;
const HEADING_START = /^<h[1-6][\s>]/i;

/** Splits HTML into top-level elements/text chunks without breaking nested markup. */
export function splitTopLevelHtml(html: string): string[] {
  const chunks: string[] = [];
  const source = html ?? "";
  const length = source.length;
  let depth = 0;
  let chunkStart = 0;
  let index = 0;

  while (index < length) {
    if (source.startsWith("<!--", index)) {
      const end = source.indexOf("-->", index + 4);
      index = end === -1 ? length : end + 3;
      continue;
    }

    if (source[index] === "<") {
      // Find the tag end while respecting quoted attribute values.
      let cursor = index + 1;
      let quote: string | null = null;
      while (cursor < length) {
        const char = source[cursor];
        if (quote) {
          if (char === quote) quote = null;
        } else if (char === '"' || char === "'") {
          quote = char;
        } else if (char === ">") {
          break;
        }
        cursor += 1;
      }
      if (cursor >= length) break;

      const rawTag = source.slice(index + 1, cursor);
      const closing = rawTag.startsWith("/");
      const selfClosing = rawTag.endsWith("/");
      const declaration = rawTag.startsWith("!") || rawTag.startsWith("?");
      const nameMatch = /^\/?\s*([a-zA-Z0-9:-]+)/.exec(rawTag);
      const tagName = nameMatch?.[1]?.toLowerCase() ?? "";

      if (declaration) {
        index = cursor + 1;
        continue;
      }

      if (closing) {
        if (depth > 0) {
          depth -= 1;
          if (depth === 0) {
            const chunk = source.slice(chunkStart, cursor + 1).trim();
            if (chunk) chunks.push(chunk);
            chunkStart = cursor + 1;
          }
        }
        index = cursor + 1;
        continue;
      }

      if (!selfClosing && !VOID_TAGS.has(tagName)) {
        if (depth === 0) {
          const leadingText = source.slice(chunkStart, index).trim();
          if (leadingText) chunks.push(leadingText);
          chunkStart = index;
        }
        depth += 1;
        index = cursor + 1;
        continue;
      }

      // Void or self-closing tag.
      if (depth === 0) {
        const leadingText = source.slice(chunkStart, index).trim();
        if (leadingText) chunks.push(leadingText);
        const standalone = source.slice(index, cursor + 1).trim();
        if (standalone) chunks.push(standalone);
        chunkStart = cursor + 1;
      }
      index = cursor + 1;
      continue;
    }

    index += 1;
  }

  const tail = source.slice(chunkStart).trim();
  if (tail) chunks.push(tail);
  return chunks;
}

export interface ArticleInlineSplit {
  before: string;
  after: string;
}

/**
 * Chooses the top-level boundary closest to the middle of the article, preferring
 * boundaries after paragraph/list/quote/media blocks and never splitting a heading
 * from the content that follows it. Short articles place the ad after the content.
 */
export function splitArticleForInlineAd(html: string): ArticleInlineSplit | null {
  const blocks = splitTopLevelHtml(html);
  if (blocks.length === 0) return null;

  const join = (parts: string[]) => parts.join("\n");
  if (blocks.length === 1) {
    return { before: join(blocks), after: "" };
  }

  const prefixLengths: number[] = [];
  let running = 0;
  for (const block of blocks) {
    running += block.length;
    prefixLengths.push(running);
  }
  const total = running;

  const chooseClosest = (indices: number[]): number | null => {
    let best: number | null = null;
    let bestDistance = Number.POSITIVE_INFINITY;
    for (const boundary of indices) {
      const distance = Math.abs(prefixLengths[boundary - 1] - total / 2);
      if (distance < bestDistance) {
        best = boundary;
        bestDistance = distance;
      }
    }
    return best;
  };

  const preferred: number[] = [];
  for (let i = 0; i < blocks.length - 1; i += 1) {
    if (PREFERRED_BLOCK_END.test(blocks[i])) preferred.push(i + 1);
  }

  let boundary = chooseClosest(preferred);

  if (boundary === null) {
    const fallback: number[] = [];
    for (let i = 0; i < blocks.length - 1; i += 1) {
      if (!HEADING_START.test(blocks[i])) fallback.push(i + 1);
    }
    boundary = chooseClosest(fallback);
  }

  if (boundary === null) {
    return { before: join(blocks), after: "" };
  }

  return {
    before: join(blocks.slice(0, boundary)),
    after: join(blocks.slice(boundary)),
  };
}
