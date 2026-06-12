/**
 * Script pipeline utilities — ported from
 * `backend/src/services/script/utils.py` (89 lines).
 */

/**
 * Strip markdown code fences from a JSON string.
 */
export function cleanJsonString(text: string): string {
  let t = text.trim();
  if (t.startsWith('```json')) t = t.slice(7);
  else if (t.startsWith('```')) t = t.slice(3);
  if (t.endsWith('```')) t = t.slice(0, -3);
  return t.trim();
}

/**
 * Build context instruction string for extraction prompts.
 */
export function buildContext(opts: {
  globalSummary?: string | null;
  knownCharacters?: Record<string, unknown>[] | null;
  knownScenes?: Record<string, unknown>[] | null;
  knownProps?: Record<string, unknown>[] | null;
}): string {
  const parts: string[] = [];

  if (opts.globalSummary) {
    parts.push(`Global Summary Context:\n${opts.globalSummary}`);
  }
  if (opts.knownCharacters?.length) {
    parts.push(`Known Characters (Global Context):\n${JSON.stringify(opts.knownCharacters, null, 2)}`);
  }
  if (opts.knownScenes?.length) {
    parts.push(`Known Scenes (Global Context):\n${JSON.stringify(opts.knownScenes, null, 2)}`);
  }
  if (opts.knownProps?.length) {
    parts.push(`Known Props (Global Context):\n${JSON.stringify(opts.knownProps, null, 2)}`);
  }

  return parts.join('\n\n');
}

/**
 * Regex-based chapter splitting (default, reliable for long texts).
 * Supports "第x章", "Chapter x", "第x节", "第x回", etc.
 */
export function splitChaptersRegex(
  novelText: string,
  regexPattern?: string | null,
): Array<{ title: string; content: string; word_count: number }> {
  if (!novelText) return [];

  const defaultPattern =
    '(^\\s*(?:第\\s*[0-9一二三四五六七八九十百千万]+\\s*[章回节卷集]|Chapter\\s*\\d+).*$)';
  const pattern = regexPattern || defaultPattern;

  try {
    const regex = new RegExp(pattern, 'mi');
    const parts = novelText.split(regex);

    if (parts.length === 1) {
      const content = parts[0].trim();
      return content ? [{ title: 'Full Text', content, word_count: content.length }] : [];
    }

    const chapters: Array<{ title: string; content: string; word_count: number }> = [];

    // parts[0] is preamble
    const preamble = parts[0].trim();
    if (preamble) {
      chapters.push({ title: 'Introduction', content: preamble, word_count: preamble.length });
    }

    // Subsequent parts: [Title, Content, Title, Content, ...]
    for (let i = 1; i < parts.length; i += 2) {
      const title = (parts[i] ?? '').trim();
      const content = (i + 1 < parts.length ? parts[i + 1] : '').trim();
      if (title || content) {
        chapters.push({ title, content, word_count: content.length });
      }
    }

    return chapters;
  } catch {
    // Fallback: return full text as one chapter
    return [{ title: 'Full Text', content: novelText.trim(), word_count: novelText.trim().length }];
  }
}

/**
 * Format a list of strings as quoted, comma-separated options for prompts.
 */
export function formatOptions(items: string[]): string {
  return items.map((s) => `"${s}"`).join(', ');
}
