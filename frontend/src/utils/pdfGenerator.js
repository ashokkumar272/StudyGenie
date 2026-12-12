import { jsPDF } from 'jspdf';

/**
 * Color palette harmonized with StudyGenie's Indigo/Slate brand theme
 */
const THEME = {
  brand: [79, 70, 229], // Indigo-600 (#4F46E5)
  brandDark: [55, 48, 163], // Indigo-800 (#3730A3)
  brandLightBg: [238, 242, 255], // Indigo-50 (#EEF2FF)
  brandLightBorder: [199, 210, 254], // Indigo-200 (#C7D2FE)

  accentPurple: [124, 58, 237], // Purple-600 (#7C3AED)

  doubtAccent: [217, 119, 6], // Amber-600 (#D97706)
  doubtText: [146, 64, 14], // Amber-800 (#92400E)
  doubtBg: [255, 251, 235], // Amber-50 (#FFFBEB)
  doubtBorder: [253, 230, 138], // Amber-200 (#FDE68A)

  takeawayAccent: [5, 150, 105], // Emerald-600 (#059669)
  takeawayText: [6, 95, 70], // Emerald-800 (#065F46)
  takeawayBg: [236, 253, 245], // Emerald-50 (#ECFDF5)
  takeawayBorder: [167, 243, 208], // Emerald-200 (#A7F3D0)

  inkPrimary: [15, 23, 42], // Slate-900 (#0F172A)
  inkHeading: [30, 41, 59], // Slate-800 (#1E293B)
  inkBody: [51, 65, 85], // Slate-700 (#334155)
  inkMuted: [100, 116, 139], // Slate-500 (#64748B)
  inkSubtle: [148, 163, 184], // Slate-400 (#94A3B8)

  surfaceSubtle: [248, 250, 252], // Slate-50 (#F8FAFC)
  surfaceMuted: [241, 245, 249], // Slate-100 (#F1F5F9)
  borderLight: [226, 232, 240], // Slate-200 (#E2E8F0)
  borderMedium: [203, 213, 225], // Slate-300 (#CBD5E1)

  codeHeaderBg: [226, 232, 240], // Slate-200
  codeBg: [248, 250, 252], // Slate-50
  codeText: [30, 41, 59], // Slate-800
  inlineCodeBg: [241, 245, 249], // Slate-100
  inlineCodeText: [67, 56, 202], // Indigo-700

  link: [79, 70, 229], // Indigo-600
  white: [255, 255, 255],
};

const ptToMm = (pt) => pt * 0.352778;

const getBaselineY = (topY, fontSizePt, lineHeightMm) =>
  topY + (lineHeightMm - ptToMm(fontSizePt)) / 2 + ptToMm(fontSizePt) * 0.78;

/**
 * Normalize Unicode punctuation, math symbols, arrows, and strip unsupported
 * glyphs (such as emojis) so jsPDF standard Type-1 fonts never render Mojibake.
 */
export const sanitizeForPdfFont = (input) => {
  if (!input) return '';
  return (
    String(input)
      // Zero-width & BOM characters
      .replace(/[\u200B-\u200D\uFEFF]/g, '')
      // Spaces
      .replace(/[\u00A0\u2000-\u200A\u202F\u205F]/g, ' ')
      // Smart quotes & primes
      .replace(/[\u2018\u2019\u201A\u201B\u2032]/g, "'")
      .replace(/[\u201C\u201D\u201E\u201F\u2033]/g, '"')
      // Dashes & minus
      .replace(/[\u2013\u2012\u2212]/g, '-')
      .replace(/[\u2014\u2015]/g, ' -- ')
      // Ellipsis
      .replace(/\u2026/g, '...')
      // Arrows
      .replace(/[\u2192\u27F6\u2794\u279C\u27A4\u21B3\u21AA]/g, '->')
      .replace(/[\u2190\u27F5]/g, '<-')
      .replace(/[\u2194\u27F7]/g, '<->')
      .replace(/[\u21D2\u27F9]/g, '=>')
      .replace(/[\u21D0\u27F8]/g, '<=')
      // Bullets & checkmarks when appearing inline
      .replace(/[\u2022\u2023\u25CF\u25AA\u25B8\u25E6]/g, '*')
      .replace(/[\u2713\u2714\u2705]/g, '[x]')
      .replace(/[\u2717\u2718\u274C]/g, '[ ]')
      // Common math & Greek symbols outside Latin-1
      .replace(/\u2264/g, '<=')
      .replace(/\u2265/g, '>=')
      .replace(/\u2260/g, '!=')
      .replace(/\u2248/g, '~=')
      .replace(/\u221E/g, 'infinity')
      .replace(/\u221A/g, 'sqrt')
      .replace(/\u2211/g, 'sum')
      .replace(/[\u2206\u0394]/g, 'Delta')
      .replace(/\u03C0/g, 'pi')
      .replace(/\u03B8/g, 'theta')
      .replace(/\u03BB/g, 'lambda')
      .replace(/\u03B1/g, 'alpha')
      .replace(/\u03B2/g, 'beta')
      .replace(/\u03B3/g, 'gamma')
      // Strip remaining characters outside printable ASCII + Latin-1 supplement
      .replace(/[^\t\n\r\u0020-\u007E\u00A1-\u00FF]/g, '')
  );
};

/**
 * Unwrap an outer ```markdown ... ``` fence if the AI wrapped the whole summary.
 */
const unwrapOuterMarkdownFence = (raw) => {
  const trimmed = String(raw || '').trim();
  const openMatch = trimmed.match(/^```(?:markdown|md)\s*\r?\n([\s\S]*?)\r?\n```$/i);
  if (!openMatch) return trimmed;
  // Only unwrap if there isn't an earlier closing fence inside the body
  const inner = openMatch[1];
  if (/^```\s*$/m.test(inner)) return trimmed;
  return inner.trim();
};

const cleanCalloutHeading = (text) =>
  sanitizeForPdfFont(text)
    .replace(/^#{1,6}\s*/, '')
    .replace(/[*_:`]/g, '')
    .replace(/^->\s*/, '')
    .trim();

const isDoubtsLabelText = (text) => {
  const cleaned = cleanCalloutHeading(text);
  return /^(?:(?:user\s+)?doubts?\s*(?:&|and)\s*clarifications?|side[\s-]*chat\s+queries(?:\s*(?:&|and)\s*clarifications?)?|side[\s-]*threads?(?:\s+queries)?(?:\s*(?:&|and)\s*clarifications?)?)$/i.test(
    cleaned
  );
};

const isTakeawaysLabelText = (text) => {
  const cleaned = cleanCalloutHeading(text);
  return /^(?:key\s+takeaways?|quick\s+revision(?:\s+checklist|\s+notes)?|final\s+takeaways?)$/i.test(
    cleaned
  );
};

/**
 * Auto-bold bare Q&A labels like "Side Chat Query: ...", "Question: ...", or "Clarification: ..."
 */
const promoteQaLabel = (line) =>
  line.replace(
    /^(\s*)(Side[\s-]*Chat\s+Query|Side\s+Query|Highlighted\s+(?:Text|Context)|Selected\s+(?:Text|Context)|Question|Clarification|Doubt|Answer)\s*:\s+/i,
    '$1**$2:** '
  );

/**
 * Extract side-chat Q&A items from `summaryData.rawConversation` as a guaranteed fallback
 * in case a cached or AI-generated summary omitted explicit side-chat query sections.
 */
export const extractSideThreadsFromRawConversation = (rawConversation) => {
  if (!rawConversation || typeof rawConversation !== 'string') return [];

  const lines = rawConversation.split(/\r?\n/);
  const sideEntries = [];
  let currentSide = null;

  const sideHeaderRegex =
    /^(?:\u21B3|->)?\s*\[Side Thread(?:\s*\(on\s+"([\s\S]*?)"\))?\s*-\s*(user|assistant)\]\s*:\s*(.*)$/i;
  const mainHeaderRegex = /^(?:User|Assistant)\s*:\s*/;

  lines.forEach((line) => {
    const sideMatch = line.match(sideHeaderRegex);
    if (sideMatch) {
      currentSide = {
        selectedText: sideMatch[1] ? sideMatch[1].trim() : null,
        role: sideMatch[2].toLowerCase(),
        lines: [sideMatch[3]],
      };
      sideEntries.push(currentSide);
      return;
    }

    if (mainHeaderRegex.test(line)) {
      currentSide = null;
      return;
    }

    if (currentSide) {
      currentSide.lines.push(line);
    }
  });

  const items = [];
  for (let idx = 0; idx < sideEntries.length; idx += 1) {
    const entry = sideEntries[idx];
    if (entry.role !== 'user') continue;

    const queryText = entry.lines.join(' ').replace(/\s+/g, ' ').trim();
    if (!queryText) continue;

    let answerText = '';
    if (idx + 1 < sideEntries.length && sideEntries[idx + 1].role === 'assistant') {
      answerText = sideEntries[idx + 1].lines
        .join(' ')
        .replace(/\s+/g, ' ')
        .trim();
      idx += 1;
    }

    const itemLines = [];
    if (entry.selectedText) {
      itemLines.push(`**Highlighted Text:** "${entry.selectedText}"`);
    }
    itemLines.push(`**Side Chat Query:** ${queryText}`);
    if (answerText) {
      itemLines.push(`**Clarification:** ${answerText}`);
    }

    items.push({
      type: 'list-item',
      ordered: false,
      marker: null,
      taskState: null,
      depth: 0,
      lines: itemLines,
    });
  }

  return items;
};

/**
 * Split a table row into cells while respecting inline backticks and escaped pipes.
 */
const splitTableRow = (line) => {
  let trimmed = line.trim();
  if (trimmed.startsWith('|')) trimmed = trimmed.slice(1);
  if (trimmed.endsWith('|') && !trimmed.endsWith('\\|')) trimmed = trimmed.slice(0, -1);

  const cells = [];
  let current = '';
  let inTicks = false;

  for (let i = 0; i < trimmed.length; i += 1) {
    const ch = trimmed[i];
    if (ch === '`' && trimmed[i - 1] !== '\\') {
      inTicks = !inTicks;
      current += ch;
    } else if (ch === '|' && !inTicks && trimmed[i - 1] !== '\\') {
      cells.push(current.trim().replace(/\\\|/g, '|'));
      current = '';
    } else {
      current += ch;
    }
  }
  cells.push(current.trim().replace(/\\\|/g, '|'));
  return cells;
};

const isTableSeparatorLine = (line) =>
  /^\s*\|?(?:\s*:?-{3,}:?\s*\|)+\s*:?-{3,}:?\s*\|?\s*$/.test(line);

/**
 * Parse Markdown text into structured layout blocks.
 */
export const parseMarkdownBlocks = (rawMarkdown) => {
  const cleaned = unwrapOuterMarkdownFence(rawMarkdown);
  const rawLines = cleaned.split(/\r?\n/);
  const blocks = [];
  let extractedTitle = null;

  let i = 0;
  let seenContent = false;

  while (i < rawLines.length) {
    const line = rawLines[i];
    const trimmed = line.trim();

    // Skip blank lines
    if (!trimmed) {
      i += 1;
      continue;
    }

    // 1. Fenced code block (``` or ~~~)
    const fenceMatch = trimmed.match(/^(`{3,}|~{3,})\s*([^\s`~]*)\s*$/);
    if (fenceMatch) {
      const fenceMarker = fenceMatch[1][0];
      const fenceLen = fenceMatch[1].length;
      const language = sanitizeForPdfFont(fenceMatch[2] || '').trim();
      const codeLines = [];
      i += 1;
      const closeRegex = new RegExp(`^\\s*${fenceMarker}{${fenceLen},}\\s*$`);
      while (i < rawLines.length && !closeRegex.test(rawLines[i])) {
        codeLines.push(rawLines[i].replace(/\t/g, '  '));
        i += 1;
      }
      if (i < rawLines.length) i += 1; // skip closing fence
      blocks.push({ type: 'code', language, lines: codeLines });
      seenContent = true;
      continue;
    }

    // 2. Horizontal rule (---, ***, ___)
    if (/^(?:-{3,}|\*{3,}|_{3,})$/.test(trimmed)) {
      blocks.push({ type: 'hr' });
      i += 1;
      continue;
    }

    // 3. GFM Table
    if (
      trimmed.includes('|') &&
      i + 1 < rawLines.length &&
      isTableSeparatorLine(rawLines[i + 1])
    ) {
      const headers = splitTableRow(line);
      const alignments = splitTableRow(rawLines[i + 1]).map((sep) => {
        const s = sep.trim();
        if (s.startsWith(':') && s.endsWith(':')) return 'center';
        if (s.endsWith(':')) return 'right';
        return 'left';
      });
      i += 2;
      const rows = [];
      while (
        i < rawLines.length &&
        rawLines[i].trim() !== '' &&
        rawLines[i].includes('|') &&
        !/^(`{3,}|~{3,})/.test(rawLines[i].trim())
      ) {
        rows.push(splitTableRow(rawLines[i]));
        i += 1;
      }
      blocks.push({ type: 'table', headers, alignments, rows });
      seenContent = true;
      continue;
    }

    // 4. Standalone Doubts / Side Chat Queries or Key Takeaways callout header
    if (isDoubtsLabelText(trimmed)) {
      blocks.push({
        type: 'callout-header',
        variant: 'doubts',
        text: cleanCalloutHeading(trimmed) || 'Side Chat Queries & Clarifications',
      });
      seenContent = true;
      i += 1;
      continue;
    }

    // 5. ATX Headings (# .. ######)
    const headingMatch = line.match(/^\s*(#{1,6})\s+(.+?)\s*#*\s*$/);
    if (headingMatch) {
      const level = headingMatch[1].length;
      const headingText = headingMatch[2].trim();

      if (!seenContent && level === 1 && !extractedTitle) {
        extractedTitle = sanitizeForPdfFont(
          headingText.replace(/[*_`]/g, '')
        ).trim();
        seenContent = true;
        i += 1;
        continue;
      }

      if (isDoubtsLabelText(headingText)) {
        blocks.push({
          type: 'callout-header',
          variant: 'doubts',
          text:
            cleanCalloutHeading(headingText) ||
            'Side Chat Queries & Clarifications',
        });
      } else if (isTakeawaysLabelText(headingText)) {
        blocks.push({
          type: 'callout-header',
          variant: 'takeaways',
          text: sanitizeForPdfFont(headingText.replace(/[*_`]/g, '')).trim() || 'Key Takeaways',
        });
      } else {
        blocks.push({ type: 'heading', level, text: headingText });
      }
      seenContent = true;
      i += 1;
      continue;
    }

    if (isTakeawaysLabelText(trimmed)) {
      blocks.push({
        type: 'callout-header',
        variant: 'takeaways',
        text: 'Key Takeaways',
      });
      seenContent = true;
      i += 1;
      continue;
    }

    // 6. Blockquote (> ...)
    if (/^\s*>\s?/.test(line)) {
      const quoteLines = [];
      while (i < rawLines.length && /^\s*>\s?/.test(rawLines[i])) {
        quoteLines.push(rawLines[i].replace(/^\s*>\s?/, '').trim());
        i += 1;
      }
      blocks.push({ type: 'blockquote', lines: quoteLines });
      seenContent = true;
      continue;
    }

    // 7. Unordered or Ordered List Item (+ indented continuation lines)
    const ulMatch = line.match(/^(\s*)([-*+])\s+(.*)$/);
    const olMatch = !ulMatch ? line.match(/^(\s*)(\d+|[a-zA-Z])[.)]\s+(.*)$/) : null;
    if (ulMatch || olMatch) {
      const indentSpaces = (ulMatch ? ulMatch[1] : olMatch[1]).replace(/\t/g, '  ').length;
      const depth = Math.min(Math.floor(indentSpaces / 2), 3);
      let itemText = (ulMatch ? ulMatch[3] : olMatch[3]).trim();
      let taskState = null;

      if (ulMatch) {
        const taskMatch = itemText.match(/^\[([ xX])\]\s+(.*)$/);
        if (taskMatch) {
          taskState = taskMatch[1].toLowerCase() === 'x' ? 'checked' : 'unchecked';
          itemText = taskMatch[2];
        }
      }

      const subLines = [itemText];
      i += 1;

      // Collect non-list indented continuation lines (e.g. "  Clarification: ...")
      while (i < rawLines.length) {
        const nextLine = rawLines[i];
        const nextTrimmed = nextLine.trim();
        if (!nextTrimmed) break;
        if (/^(\s*)([-*+])\s+/.test(nextLine)) break;
        if (/^(\s*)(\d+|[a-zA-Z])[.)]\s+/.test(nextLine)) break;
        if (/^\s*(?:#{1,6}\s+|>\s?|(`{3,}|~{3,})|(?:-{3,}|\*{3,}|_{3,})$)/.test(nextLine)) break;
        if (isDoubtsLabelText(nextTrimmed) || isTakeawaysLabelText(nextTrimmed)) break;

        if (/^(?:\s{2,}|\t+)\S/.test(nextLine)) {
          subLines.push(nextTrimmed);
          i += 1;
        } else {
          break;
        }
      }

      blocks.push({
        type: 'list-item',
        ordered: Boolean(olMatch),
        marker: olMatch ? `${olMatch[2]}.` : null,
        taskState,
        depth,
        lines: subLines,
      });
      seenContent = true;
      continue;
    }

    // 8. Standard Paragraph (merge consecutive plain lines unless hard-break)
    const paraSegments = [];
    let currentSegment = trimmed;
    let hardBreak = /\s{2,}$/.test(line);
    i += 1;

    while (i < rawLines.length) {
      const nextLine = rawLines[i];
      const nextTrimmed = nextLine.trim();
      if (!nextTrimmed) break;
      if (
        /^\s*(?:#{1,6}\s+|[-*+]\s+|(?:\d+|[a-zA-Z])[.)]\s+|>\s?|(`{3,}|~{3,})|(?:-{3,}|\*{3,}|_{3,})$)/.test(
          nextLine
        )
      ) {
        break;
      }
      if (isDoubtsLabelText(nextTrimmed) || isTakeawaysLabelText(nextTrimmed)) break;
      if (
        nextTrimmed.includes('|') &&
        i + 1 < rawLines.length &&
        isTableSeparatorLine(rawLines[i + 1])
      ) {
        break;
      }

      if (hardBreak) {
        paraSegments.push(currentSegment);
        currentSegment = nextTrimmed;
      } else {
        currentSegment += ` ${nextTrimmed}`;
      }
      hardBreak = /\s{2,}$/.test(nextLine);
      i += 1;
    }
    paraSegments.push(currentSegment);

    blocks.push({ type: 'paragraph', lines: paraSegments });
    seenContent = true;
  }

  return { blocks, extractedTitle };
};

/**
 * Tokenize inline Markdown (`code`, [link](url), ***bolditalic***, **bold**, *italic*, ~~strike~~)
 * recursively so nested formatting like **Important `useState` hook** renders accurately.
 */
const INLINE_TOKEN_REGEX =
  /`([^`\n]+)`|\[([^\]]+)\]\(([^)\s]+)\)|\*\*\*(?=\S)([\s\S]*?\S)\*\*\*|___(?=\S)([\s\S]*?\S)___|\*\*(?=\S)([\s\S]*?\S)\*\*|__(?=\S)([\s\S]*?\S)__|~~(?=\S)([\s\S]*?\S)~~|(?<!\*)\*(?!\s|\*)([^*\n]+?)(?<!\s|\*)\*(?!\*)|(?<![a-zA-Z0-9_])_(?!\s|_)([^_\n]+?)(?<!\s|_)_(?![a-zA-Z0-9_])|(https?:\/\/[^\s<>()]+[^\s<>().,;:!?"'])/g;

const unescapeMarkdown = (str) =>
  str.replace(/\\([\\`*_{}[\]()#+\-.!|])/g, '$1');

export const tokenizeInline = (rawText, inherited = {}) => {
  if (!rawText) return [];
  const runs = [];
  let lastIndex = 0;
  const regex = new RegExp(INLINE_TOKEN_REGEX.source, 'g');
  let match;

  while ((match = regex.exec(rawText)) !== null) {
    if (match.index > lastIndex) {
      const plain = sanitizeForPdfFont(
        unescapeMarkdown(rawText.slice(lastIndex, match.index))
      );
      if (plain) runs.push({ ...inherited, text: plain });
    }

    if (match[1] !== undefined) {
      // Inline code
      const codeText = sanitizeForPdfFont(match[1]);
      if (codeText) {
        runs.push({ ...inherited, isCode: true, text: codeText });
      }
    } else if (match[2] !== undefined && match[3] !== undefined) {
      // Markdown link [label](url) - attach clickable URL when absolute external/mailto link
      const rawUrl = match[3].trim();
      const isExternal = /^(?:https?:\/\/|mailto:)/i.test(rawUrl);
      const nested = tokenizeInline(
        match[2],
        isExternal ? { ...inherited, linkUrl: rawUrl } : inherited
      );
      runs.push(...nested);
    } else if (match[4] !== undefined || match[5] !== undefined) {
      // ***bolditalic***
      runs.push(
        ...tokenizeInline(match[4] ?? match[5], {
          ...inherited,
          bold: true,
          italic: true,
        })
      );
    } else if (match[6] !== undefined || match[7] !== undefined) {
      // **bold**
      runs.push(
        ...tokenizeInline(match[6] ?? match[7], {
          ...inherited,
          bold: true,
        })
      );
    } else if (match[8] !== undefined) {
      // ~~strike~~
      runs.push(
        ...tokenizeInline(match[8], {
          ...inherited,
          strike: true,
        })
      );
    } else if (match[9] !== undefined || match[10] !== undefined) {
      // *italic* or _italic_
      runs.push(
        ...tokenizeInline(match[9] ?? match[10], {
          ...inherited,
          italic: true,
        })
      );
    } else if (match[11] !== undefined) {
      // Bare URL
      const cleanUrl = sanitizeForPdfFont(match[11]);
      if (cleanUrl) {
        runs.push({ ...inherited, linkUrl: match[11], text: cleanUrl });
      }
    }

    lastIndex = regex.lastIndex;
  }

  if (lastIndex < rawText.length) {
    const tail = sanitizeForPdfFont(unescapeMarkdown(rawText.slice(lastIndex)));
    if (tail) runs.push({ ...inherited, text: tail });
  }

  return runs;
};

/**
 * Configure jsPDF font state for a specific styled run.
 */
const applyRunFont = (pdf, run, baseFontSize, forceBold = false) => {
  const bold = Boolean(forceBold || run.bold);
  const italic = Boolean(run.italic);
  let fontStyle = 'normal';
  if (bold && italic) fontStyle = 'bolditalic';
  else if (bold) fontStyle = 'bold';
  else if (italic) fontStyle = 'italic';

  if (run.isCode) {
    pdf.setFont('courier', bold ? 'bold' : 'normal');
    pdf.setFontSize(Math.max(baseFontSize - 1, 8.2));
  } else {
    pdf.setFont('helvetica', fontStyle);
    pdf.setFontSize(baseFontSize);
  }
};

/**
 * Break an oversized single word into chunks that each fit within maxWidth.
 */
const breakLongWord = (pdf, wordFrag, maxWidth, baseFontSize, forceBold) => {
  applyRunFont(pdf, wordFrag, baseFontSize, forceBold);
  const padExtra = wordFrag.isCode ? 2.0 : 0;
  const available = Math.max(maxWidth - padExtra, 8);
  const chunks = [];
  let buffer = '';

  for (let i = 0; i < wordFrag.text.length; i += 1) {
    const candidate = buffer + wordFrag.text[i];
    if (buffer && pdf.getTextWidth(candidate) > available) {
      chunks.push({ ...wordFrag, text: buffer });
      buffer = wordFrag.text[i];
    } else {
      buffer = candidate;
    }
  }
  if (buffer) chunks.push({ ...wordFrag, text: buffer });
  return chunks;
};

/**
 * Wrap tokenized inline runs into measured lines that never exceed maxWidth.
 */
const wrapInlineRuns = (pdf, runs, maxWidth, baseFontSize, forceBold = false) => {
  if (!runs || runs.length === 0) return [];

  // Split runs into word & whitespace fragments
  const rawFragments = [];
  runs.forEach((run) => {
    if (run.isCode && run.text.length <= 36) {
      // Keep short inline code spans together as one pill
      rawFragments.push({ ...run, isSpace: false });
      return;
    }
    const parts = run.text.split(/(\s+)/);
    parts.forEach((part) => {
      if (!part) return;
      const isSpace = /^\s+$/.test(part);
      rawFragments.push({
        ...run,
        text: isSpace ? ' ' : part,
        isSpace,
      });
    });
  });

  const lines = [];
  let currentLine = [];
  let currentWidth = 0;

  const pushFragment = (frag) => {
    applyRunFont(pdf, frag, baseFontSize, forceBold);
    const isCodePill = Boolean(frag.isCode && !frag.isSpace);
    const codeInnerPad = isCodePill ? 1.7 : 0;
    const codeOuterMargin = isCodePill ? 0.6 : 0;
    const width = pdf.getTextWidth(frag.text) + codeInnerPad + codeOuterMargin;

    if (frag.isSpace && currentLine.length === 0) {
      return; // drop leading spaces on new wrapped lines
    }

    if (!frag.isSpace && width > maxWidth) {
      if (currentLine.length > 0) {
        lines.push(currentLine);
        currentLine = [];
        currentWidth = 0;
      }
      const subChunks = breakLongWord(pdf, frag, maxWidth, baseFontSize, forceBold);
      subChunks.forEach((chunk, idx) => {
        applyRunFont(pdf, chunk, baseFontSize, forceBold);
        const chunkIsCode = Boolean(chunk.isCode);
        const w = pdf.getTextWidth(chunk.text) + (chunkIsCode ? 2.3 : 0);
        const decorated = {
          ...chunk,
          width: w,
          codePad: chunkIsCode ? 0.85 : 0,
          codeMargin: chunkIsCode ? 0.3 : 0,
        };
        if (idx < subChunks.length - 1) {
          lines.push([decorated]);
        } else {
          currentLine.push(decorated);
          currentWidth = w;
        }
      });
      return;
    }

    const decoratedFrag = {
      ...frag,
      width,
      codePad: codeInnerPad / 2,
      codeMargin: codeOuterMargin / 2,
    };

    if (currentLine.length > 0 && currentWidth + width > maxWidth) {
      if (!frag.isSpace) {
        lines.push(currentLine);
        currentLine = [decoratedFrag];
        currentWidth = width;
      }
      return;
    }

    currentLine.push(decoratedFrag);
    currentWidth += width;
  };

  rawFragments.forEach(pushFragment);
  if (currentLine.length > 0) lines.push(currentLine);

  // Trim trailing whitespace fragment on each line
  return lines.map((lineFrags) => {
    const copy = [...lineFrags];
    while (copy.length > 0 && copy[copy.length - 1].isSpace) {
      copy.pop();
    }
    return copy;
  });
};

/**
 * Vector icons drawn directly in PDF graphics primitives (crisp at all zoom levels)
 */
const drawOpenBookIcon = (pdf, x, y, size, strokeColor = THEME.white) => {
  pdf.setDrawColor(...strokeColor);
  pdf.setLineWidth(0.55);
  const cx = x + size / 2;
  const top = y + size * 0.22;
  const bottom = y + size * 0.78;
  const left = x + size * 0.16;
  const right = x + size * 0.84;

  // Spine
  pdf.line(cx, top + 0.4, cx, bottom + 0.3);
  // Left cover
  pdf.line(left, top, cx, top + 0.45);
  pdf.line(left, top, left, bottom);
  pdf.line(left, bottom, cx, bottom + 0.35);
  // Right cover
  pdf.line(right, top, cx, top + 0.45);
  pdf.line(right, top, right, bottom);
  pdf.line(right, bottom, cx, bottom + 0.35);
};

const drawMagnifierIcon = (pdf, cx, cy, r, strokeColor) => {
  pdf.setDrawColor(...strokeColor);
  pdf.setLineWidth(0.5);
  pdf.circle(cx - 0.3, cy - 0.3, r, 'S');
  pdf.line(cx + r * 0.45, cy + r * 0.45, cx + r * 1.45, cy + r * 1.45);
};

const drawCheckBadgeIcon = (pdf, cx, cy, r, strokeColor) => {
  pdf.setDrawColor(...strokeColor);
  pdf.setLineWidth(0.5);
  pdf.circle(cx, cy, r, 'S');
  pdf.line(cx - r * 0.45, cy + 0.05, cx - r * 0.1, cy + r * 0.42);
  pdf.line(cx - r * 0.1, cy + r * 0.42, cx + r * 0.52, cy - r * 0.35);
};

/**
 * Derive a meaningful document title from the summary content or session metadata.
 */
const deriveDocumentTitle = (summaryData, extractedTitle, blocks) => {
  if (extractedTitle && extractedTitle.length >= 3) {
    return extractedTitle;
  }
  if (summaryData.sessionTitle) {
    const clean = sanitizeForPdfFont(summaryData.sessionTitle).trim();
    if (clean) return clean.length > 72 ? `${clean.slice(0, 69)}...` : clean;
  }
  // Look for the first topic heading in blocks
  const firstHeading = blocks.find((b) => b.type === 'heading');
  if (firstHeading) {
    const clean = sanitizeForPdfFont(firstHeading.text)
      .replace(/[*_`]/g, '')
      .replace(/^\d+[.)]\s*/, '')
      .trim();
    const topicCount = blocks.filter((b) => b.type === 'heading' && b.level <= 3).length;
    if (clean) {
      if (topicCount > 1) {
        return `Study Notes: ${clean} & More`;
      }
      return `Study Notes: ${clean}`;
    }
  }
  return 'Study Session Summary';
};

const formatDisplayDate = (isoDate) => {
  const dateObj = isoDate ? new Date(isoDate) : new Date();
  const validDate = Number.isNaN(dateObj.getTime()) ? new Date() : dateObj;
  return validDate.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
};

/**
 * Build the complete styled jsPDF document from summaryData.
 * Separated from `.save()` so callers and automated tests can inspect the PDF object.
 *
 * @param {Object} summaryData
 * @returns {{ pdf: jsPDF, filename: string, title: string }}
 */
export const buildSummaryPDF = (summaryData) => {
  if (!summaryData) {
    throw new Error('No summary data provided');
  }

  const pdf = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
    compress: true,
  });

  const pageWidth = pdf.internal.pageSize.getWidth(); // 210mm
  const pageHeight = pdf.internal.pageSize.getHeight(); // 297mm
  const marginX = 18;
  const contentWidth = pageWidth - marginX * 2; // 174mm
  const bottomLimit = pageHeight - 19; // reserve bottom 19mm for footer

  const rawSummary = summaryData.summary || 'No summary available.';
  const { blocks, extractedTitle } = parseMarkdownBlocks(rawSummary);

  // Guarantee side-chat queries are never lost even if an AI/cached summary omitted them
  const hasExplicitSideSection =
    blocks.some((b) => b.type === 'callout-header' && b.variant === 'doubts') ||
    /\b(?:Side[\s-]*Chat\s+Quer(?:y|ies)|User\s+Doubts?\s*(?:&|and)\s*Clarifications?)\b/i.test(
      rawSummary
    );
  if (!hasExplicitSideSection && summaryData.rawConversation) {
    const fallbackSideItems = extractSideThreadsFromRawConversation(
      summaryData.rawConversation
    );
    if (fallbackSideItems.length > 0) {
      const injectedBlocks = [
        {
          type: 'callout-header',
          variant: 'doubts',
          text: 'Side Chat Queries & Clarifications',
        },
        ...fallbackSideItems,
      ];
      const takeawaysIdx = blocks.findIndex(
        (b) => b.type === 'callout-header' && b.variant === 'takeaways'
      );
      if (takeawaysIdx >= 0) {
        blocks.splice(takeawaysIdx, 0, ...injectedBlocks);
      } else {
        blocks.push(...injectedBlocks);
      }
    }
  }

  const docTitle = deriveDocumentTitle(summaryData, extractedTitle, blocks);
  const formattedDate = formatDisplayDate(summaryData.generatedAt);
  const shortSessionId = summaryData.sessionId
    ? sanitizeForPdfFont(String(summaryData.sessionId)).slice(0, 10)
    : 'N/A';

  pdf.setDocumentProperties({
    title: `${docTitle} - StudyGenie`,
    subject: 'StudyGenie AI Study Session Summary',
    author: 'StudyGenie',
    creator: 'StudyGenie PDF Summary Engine',
  });

  let cursorY = 0;

  const drawRunningHeader = () => {
    // Top thin brand bar on continuation pages
    pdf.setFillColor(...THEME.brand);
    pdf.rect(0, 0, pageWidth, 1.6, 'F');

    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(8.5);
    pdf.setTextColor(...THEME.brand);
    pdf.text('StudyGenie', marginX, 11);

    pdf.setFont('helvetica', 'normal');
    pdf.setTextColor(...THEME.inkMuted);
    const truncatedTitle =
      docTitle.length > 62 ? `${docTitle.slice(0, 59)}...` : docTitle;
    pdf.text(truncatedTitle, pageWidth - marginX, 11, { align: 'right' });

    pdf.setDrawColor(...THEME.borderLight);
    pdf.setLineWidth(0.25);
    pdf.line(marginX, 14, pageWidth - marginX, 14);

    cursorY = 20;
  };

  const addContinuationPage = () => {
    pdf.addPage();
    drawRunningHeader();
  };

  const ensureSpace = (neededHeight) => {
    if (cursorY + neededHeight > bottomLimit) {
      addContinuationPage();
      return true;
    }
    return false;
  };

  /**
   * Page 1 Hero Header + Session Metrics Strip
   */
  const drawFirstPageHero = () => {
    // Top decorative brand accent bar
    pdf.setFillColor(...THEME.brand);
    pdf.rect(0, 0, pageWidth * 0.68, 3, 'F');
    pdf.setFillColor(...THEME.accentPurple);
    pdf.rect(pageWidth * 0.68, 0, pageWidth * 0.32, 3, 'F');

    let y = 13;

    // Brand logo badge + brand name + pill badge
    pdf.setFillColor(...THEME.brand);
    pdf.roundedRect(marginX, y, 8.5, 8.5, 1.8, 1.8, 'F');
    drawOpenBookIcon(pdf, marginX, y, 8.5, THEME.white);

    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(12);
    pdf.setTextColor(...THEME.inkPrimary);
    pdf.text('StudyGenie', marginX + 11, y + 5.7);

    // "STUDY SUMMARY" badge pill on the right
    const badgeLabel = 'STUDY SUMMARY';
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(7.5);
    const badgeW = pdf.getTextWidth(badgeLabel) + 6;
    pdf.setFillColor(...THEME.brandLightBg);
    pdf.setDrawColor(...THEME.brandLightBorder);
    pdf.setLineWidth(0.25);
    pdf.roundedRect(pageWidth - marginX - badgeW, y + 1, badgeW, 6.2, 3, 3, 'FD');
    pdf.setTextColor(...THEME.brand);
    pdf.text(badgeLabel, pageWidth - marginX - badgeW / 2, y + 5.1, { align: 'center' });

    y += 13.5;

    // Document Title (wrapped cleanly if multi-line)
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(18);
    pdf.setTextColor(...THEME.inkPrimary);
    const titleLines = pdf.splitTextToSize(docTitle, contentWidth);
    const titleLineH = 7.6;
    titleLines.slice(0, 3).forEach((tLine) => {
      pdf.text(tLine, marginX, getBaselineY(y, 18, titleLineH));
      y += titleLineH;
    });

    y += 1.5;

    // Metadata subtitle row (Date + Session ID)
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(8.8);
    pdf.setTextColor(...THEME.inkMuted);
    pdf.text(
      `Generated ${formattedDate}   |   Session #${shortSessionId}`,
      marginX,
      getBaselineY(y, 8.8, 4.6)
    );
    y += 7;

    // Optional Metrics Cards Strip if session counts exist
    const hasStats =
      typeof summaryData.totalMainMessages === 'number' ||
      typeof summaryData.totalSideMessages === 'number' ||
      typeof summaryData.mainThreadsWithSideThreads === 'number';

    if (hasStats) {
      const cardH = 13.5;
      const gap = 3.5;
      const cardW = (contentWidth - gap * 2) / 3;
      const stats = [
        {
          label: 'MAIN MESSAGES',
          value: String(summaryData.totalMainMessages ?? 0),
          accent: THEME.brand,
          bg: THEME.surfaceSubtle,
        },
        {
          label: 'SIDE CHAT MESSAGES',
          value: String(summaryData.totalSideMessages ?? 0),
          accent: THEME.accentPurple,
          bg: THEME.surfaceSubtle,
        },
        {
          label: 'THREADS WITH SIDE CHATS',
          value: String(summaryData.mainThreadsWithSideThreads ?? 0),
          accent: THEME.doubtAccent,
          bg: THEME.surfaceSubtle,
        },
      ];

      stats.forEach((stat, idx) => {
        const cx = marginX + idx * (cardW + gap);
        pdf.setFillColor(...stat.bg);
        pdf.setDrawColor(...THEME.borderLight);
        pdf.setLineWidth(0.25);
        pdf.roundedRect(cx, y, cardW, cardH, 1.8, 1.8, 'FD');

        // Left vertical color bar inside card
        pdf.setFillColor(...stat.accent);
        pdf.roundedRect(cx + 2.2, y + 2.6, 1.1, cardH - 5.2, 0.5, 0.5, 'F');

        pdf.setFont('helvetica', 'bold');
        pdf.setFontSize(11.5);
        pdf.setTextColor(...THEME.inkPrimary);
        pdf.text(stat.value, cx + 5.5, y + 6.3);

        pdf.setFont('helvetica', 'bold');
        pdf.setFontSize(6.8);
        pdf.setTextColor(...THEME.inkMuted);
        pdf.text(stat.label, cx + 5.5, y + 10.6);
      });

      y += cardH + 5;
    }

    // Divider line under hero section
    pdf.setDrawColor(...THEME.borderLight);
    pdf.setLineWidth(0.35);
    pdf.line(marginX, y, pageWidth - marginX, y);

    cursorY = y + 6;
  };

  /**
   * Render wrapped rich inline lines at `x` within `maxWidth`, checking page breaks per line.
   */
  const renderRichTextLines = ({
    text,
    x,
    maxWidth,
    fontSize = 10,
    lineHeight = 5.3,
    textColor = THEME.inkBody,
    forceBold = false,
    onBeforeLine = null,
  }) => {
    // Support inline <br> tags emitted by LLMs
    const logicalLines = String(text || '').split(/<br\s*\/?>/i);

    logicalLines.forEach((logical) => {
      const runs = tokenizeInline(logical);
      const wrappedLines = wrapInlineRuns(pdf, runs, maxWidth, fontSize, forceBold);

      if (wrappedLines.length === 0) return;

      wrappedLines.forEach((lineFrags, lineIdx) => {
        ensureSpace(lineHeight);
        if (onBeforeLine) {
          onBeforeLine(cursorY, lineHeight, lineIdx);
        }

        const baselineY = getBaselineY(cursorY, fontSize, lineHeight);
        let penX = x;

        lineFrags.forEach((frag) => {
          applyRunFont(pdf, frag, fontSize, forceBold);

          if (frag.isCode && !frag.isSpace) {
            const outerM = frag.codeMargin || 0.3;
            const innerP = frag.codePad || 0.85;
            const pillW = Math.max(frag.width - outerM * 2, 1.5);
            const codeFontSize = Math.max(fontSize - 1, 8.2);
            const pillH = ptToMm(codeFontSize) + 1.3;
            const pillY = baselineY - ptToMm(codeFontSize) * 0.77 - 0.52;
            pdf.setFillColor(...THEME.inlineCodeBg);
            pdf.setDrawColor(...THEME.borderLight);
            pdf.setLineWidth(0.18);
            pdf.roundedRect(penX + outerM, pillY, pillW, pillH, 0.85, 0.85, 'FD');

            pdf.setTextColor(...THEME.inlineCodeText);
            pdf.text(frag.text, penX + outerM + innerP, baselineY);
          } else if (frag.linkUrl) {
            pdf.setTextColor(...THEME.link);
            pdf.text(frag.text, penX, baselineY);
            if (!frag.isSpace) {
              pdf.setDrawColor(...THEME.link);
              pdf.setLineWidth(0.2);
              pdf.line(penX, baselineY + 0.45, penX + frag.width, baselineY + 0.45);
              pdf.link(penX, cursorY, frag.width, lineHeight, { url: frag.linkUrl });
            }
          } else {
            const activeColor =
              forceBold || frag.bold ? THEME.inkPrimary : textColor;
            pdf.setTextColor(...activeColor);
            pdf.text(frag.text, penX, baselineY);
          }

          if (frag.strike && !frag.isSpace) {
            const strikeY = baselineY - ptToMm(fontSize) * 0.28;
            pdf.setDrawColor(...textColor);
            pdf.setLineWidth(0.22);
            pdf.line(penX, strikeY, penX + frag.width, strikeY);
          }

          penX += frag.width;
        });

        cursorY += lineHeight;
      });
    });
  };

  /**
   * Render a Heading block with orphan-heading prevention & structured styling.
   */
  const renderHeading = (block, isFirstBlock) => {
    const level = Math.min(Math.max(block.level, 1), 6);
    const styleByLevel = {
      1: { fontSize: 14.5, lineHeight: 6.8, spaceBefore: 6, spaceAfter: 3, showRule: true, card: false },
      2: { fontSize: 13, lineHeight: 6.2, spaceBefore: 5.5, spaceAfter: 2.6, showRule: true, card: false },
      3: { fontSize: 11.5, lineHeight: 5.8, spaceBefore: 5, spaceAfter: 2.4, showRule: false, card: true },
      4: { fontSize: 10.5, lineHeight: 5.4, spaceBefore: 3.5, spaceAfter: 1.6, showRule: false, card: false },
      5: { fontSize: 10, lineHeight: 5.2, spaceBefore: 3, spaceAfter: 1.4, showRule: false, card: false },
      6: { fontSize: 9.8, lineHeight: 5.0, spaceBefore: 2.5, spaceAfter: 1.2, showRule: false, card: false },
    }[level];

    if (!isFirstBlock) {
      cursorY += styleByLevel.spaceBefore;
    }

    const innerWidth = styleByLevel.card ? contentWidth - 7 : contentWidth - 3.5;
    const runs = tokenizeInline(block.text);
    const preWrapped = wrapInlineRuns(pdf, runs, innerWidth, styleByLevel.fontSize, true);
    const totalHeadingH =
      Math.max(preWrapped.length, 1) * styleByLevel.lineHeight +
      (styleByLevel.card ? 3 : 0);

    // Keep heading attached to at least ~14mm of following body content
    ensureSpace(totalHeadingH + 14);

    if (styleByLevel.card) {
      // Topic section header card (e.g., "### 1. Topic Name")
      const cardY = cursorY;
      pdf.setFillColor(...THEME.brandLightBg);
      pdf.roundedRect(marginX, cardY, contentWidth, totalHeadingH, 1.5, 1.5, 'F');
      pdf.setFillColor(...THEME.brand);
      pdf.roundedRect(marginX, cardY, 1.5, totalHeadingH, 0.7, 0.7, 'F');

      cursorY += 1.5;
      renderRichTextLines({
        text: block.text,
        x: marginX + 4.5,
        maxWidth: innerWidth,
        fontSize: styleByLevel.fontSize,
        lineHeight: styleByLevel.lineHeight,
        textColor: THEME.brandDark,
        forceBold: true,
      });
      cursorY += 1.5 + styleByLevel.spaceAfter;
      return;
    }

    const startY = cursorY;
    // Left vertical accent pill for H1/H2
    if (level <= 2) {
      pdf.setFillColor(...THEME.brand);
      pdf.roundedRect(marginX, startY + 0.8, 1.3, totalHeadingH - 1.6, 0.6, 0.6, 'F');
    }

    renderRichTextLines({
      text: block.text,
      x: level <= 2 ? marginX + 3.5 : marginX,
      maxWidth: level <= 2 ? contentWidth - 3.5 : contentWidth,
      fontSize: styleByLevel.fontSize,
      lineHeight: styleByLevel.lineHeight,
      textColor: THEME.inkPrimary,
      forceBold: true,
    });

    if (styleByLevel.showRule) {
      cursorY += 1.2;
      pdf.setDrawColor(...THEME.borderLight);
      pdf.setLineWidth(0.28);
      pdf.line(marginX, cursorY, pageWidth - marginX, cursorY);
    }

    cursorY += styleByLevel.spaceAfter;
  };

  /**
   * Render "User Doubts & Clarifications" or "Key Takeaways" banner header.
   */
  const renderCalloutHeader = (block, isFirstBlock) => {
    if (!isFirstBlock) cursorY += 3.5;
    const bannerH = 7.4;
    ensureSpace(bannerH + 12);

    const isDoubts = block.variant === 'doubts';
    const bg = isDoubts ? THEME.doubtBg : THEME.takeawayBg;
    const border = isDoubts ? THEME.doubtBorder : THEME.takeawayBorder;
    const accent = isDoubts ? THEME.doubtAccent : THEME.takeawayAccent;
    const labelColor = isDoubts ? THEME.doubtText : THEME.takeawayText;

    pdf.setFillColor(...bg);
    pdf.setDrawColor(...border);
    pdf.setLineWidth(0.25);
    pdf.roundedRect(marginX, cursorY, contentWidth, bannerH, 1.4, 1.4, 'FD');

    pdf.setFillColor(...accent);
    pdf.roundedRect(marginX, cursorY, 1.4, bannerH, 0.7, 0.7, 'F');

    // Vector icon
    const iconCenterX = marginX + 5.2;
    const iconCenterY = cursorY + bannerH / 2;
    if (isDoubts) {
      drawMagnifierIcon(pdf, iconCenterX, iconCenterY, 1.35, accent);
    } else {
      drawCheckBadgeIcon(pdf, iconCenterX, iconCenterY, 1.55, accent);
    }

    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(9.5);
    pdf.setTextColor(...labelColor);
    pdf.text(
      block.text.toUpperCase(),
      marginX + 9.2,
      getBaselineY(cursorY, 9.5, bannerH)
    );

    cursorY += bannerH + 1.6;
  };

  /**
   * Draw top padding cap when entering the first body block of an active callout.
   */
  const drawCalloutBodyTopCap = (calloutVariant) => {
    const bg = calloutVariant === 'doubts' ? THEME.doubtBg : THEME.takeawayBg;
    const accent =
      calloutVariant === 'doubts' ? THEME.doubtAccent : THEME.takeawayAccent;
    if (cursorY + 6 <= bottomLimit) {
      pdf.setFillColor(...bg);
      pdf.rect(marginX, cursorY, contentWidth, 1.3, 'F');
      pdf.setFillColor(...accent);
      pdf.rect(marginX, cursorY, 1.1, 1.3, 'F');
      cursorY += 1.3;
    }
  };

  /**
   * Render unordered, ordered, or checkbox list item (with optional callout tinting).
   */
  const renderListItem = (block, activeCallout) => {
    const baseFontSize = 10;
    const lineHeight = 5.2;
    const calloutInset = activeCallout ? 3.5 : 0;
    const indent = calloutInset + block.depth * 6;
    const markerOffset = block.ordered ? 6.2 : block.taskState ? 5.6 : 4.8;
    const markerX = marginX + indent;
    const textX = markerX + markerOffset;
    const textMaxW =
      contentWidth - indent - markerOffset - (activeCallout ? 2.5 : 0);

    const accentColor =
      activeCallout === 'doubts'
        ? THEME.doubtAccent
        : activeCallout === 'takeaways'
          ? THEME.takeawayAccent
          : THEME.brand;
    const tintBg =
      activeCallout === 'doubts'
        ? THEME.doubtBg
        : activeCallout === 'takeaways'
          ? THEME.takeawayBg
          : null;

    block.lines.forEach((rawLine, subIdx) => {
      const processedLine =
        activeCallout === 'doubts' ? promoteQaLabel(rawLine) : rawLine;

      renderRichTextLines({
        text: processedLine,
        x: textX,
        maxWidth: textMaxW,
        fontSize: baseFontSize,
        lineHeight,
        textColor: THEME.inkBody,
        onBeforeLine: (lineTopY, lh, wrappedIdx) => {
          // Draw soft callout left rail if inside Doubts or Takeaways section
          if (activeCallout && tintBg) {
            pdf.setFillColor(...tintBg);
            pdf.rect(marginX, lineTopY - 0.3, contentWidth, lh + 0.9, 'F');
            pdf.setFillColor(...accentColor);
            pdf.rect(marginX, lineTopY - 0.3, 1.1, lh + 0.9, 'F');
          }

          // Draw bullet / number / checkbox only on the first wrapped line of the primary item
          if (subIdx === 0 && wrappedIdx === 0) {
            const baselineY = getBaselineY(lineTopY, baseFontSize, lh);
            if (block.taskState) {
              const boxSize = 2.8;
              const boxY = baselineY - 2.35;
              pdf.setDrawColor(...accentColor);
              pdf.setLineWidth(0.32);
              if (block.taskState === 'checked') {
                pdf.setFillColor(...accentColor);
                pdf.roundedRect(markerX + 0.4, boxY, boxSize, boxSize, 0.5, 0.5, 'FD');
                pdf.setDrawColor(...THEME.white);
                pdf.setLineWidth(0.38);
                pdf.line(markerX + 1.0, boxY + 1.45, markerX + 1.55, boxY + 2.05);
                pdf.line(markerX + 1.55, boxY + 2.05, markerX + 2.6, boxY + 0.8);
              } else {
                pdf.roundedRect(markerX + 0.4, boxY, boxSize, boxSize, 0.5, 0.5, 'S');
              }
            } else if (block.ordered) {
              pdf.setFont('helvetica', 'bold');
              pdf.setFontSize(baseFontSize - 0.3);
              pdf.setTextColor(...accentColor);
              pdf.text(block.marker || '1.', markerX + 0.2, baselineY);
            } else {
              const cy = baselineY - ptToMm(baseFontSize) * 0.31;
              const cx = markerX + 1.6;
              if (block.depth === 0) {
                pdf.setFillColor(...accentColor);
                pdf.circle(cx, cy, 0.85, 'F');
              } else if (block.depth === 1) {
                pdf.setDrawColor(...accentColor);
                pdf.setLineWidth(0.32);
                pdf.circle(cx, cy, 0.75, 'S');
              } else {
                pdf.setFillColor(...THEME.inkMuted);
                pdf.rect(cx - 0.6, cy - 0.6, 1.2, 1.2, 'F');
              }
            }
          }
        },
      });
    });

    if (activeCallout && tintBg && cursorY + 1.4 <= bottomLimit) {
      pdf.setFillColor(...tintBg);
      pdf.rect(marginX, cursorY, contentWidth, 1.4, 'F');
      pdf.setFillColor(...accentColor);
      pdf.rect(marginX, cursorY, 1.1, 1.4, 'F');
    }
    cursorY += 1.4;
  };

  /**
   * Render a fenced code block with language header and page-break safe monospace lines.
   */
  const renderCodeBlock = (block) => {
    cursorY += 1.5;
    const codeFontSize = 8.8;
    const codeLineH = 4.6;
    const padX = 4;

    if (block.language) {
      ensureSpace(6 + codeLineH * 2);
      pdf.setFillColor(...THEME.codeHeaderBg);
      pdf.roundedRect(marginX, cursorY, contentWidth, 5.6, 1.2, 1.2, 'F');
      // Square off bottom corners of header strip
      pdf.rect(marginX, cursorY + 3.2, contentWidth, 2.4, 'F');
      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(7.2);
      pdf.setTextColor(...THEME.inkHeading);
      pdf.text(
        block.language.toUpperCase(),
        marginX + padX,
        getBaselineY(cursorY, 7.2, 5.6)
      );
      cursorY += 5.6;
    } else {
      ensureSpace(codeLineH + 3);
    }

    const linesToDraw = block.lines.length > 0 ? block.lines : [''];
    pdf.setFont('courier', 'normal');
    pdf.setFontSize(codeFontSize);

    // Pre-wrap all code lines so none overflow horizontally
    const wrappedCodeLines = [];
    linesToDraw.forEach((rawCodeLine) => {
      const cleanLine = sanitizeForPdfFont(rawCodeLine);
      if (!cleanLine) {
        wrappedCodeLines.push('');
        return;
      }
      const split = pdf.splitTextToSize(cleanLine, contentWidth - padX * 2 - 2);
      split.forEach((part, idx) => {
        wrappedCodeLines.push(idx === 0 ? part : `  ${part}`);
      });
    });

    // Top padding strip
    pdf.setFillColor(...THEME.codeBg);
    pdf.rect(marginX, cursorY, contentWidth, 1.8, 'F');
    pdf.setFillColor(...THEME.brand);
    pdf.rect(marginX, cursorY, 1.1, 1.8, 'F');
    cursorY += 1.8;

    wrappedCodeLines.forEach((cLine) => {
      const broke = ensureSpace(codeLineH);
      if (broke) {
        pdf.setFillColor(...THEME.codeBg);
        pdf.rect(marginX, cursorY, contentWidth, 1.5, 'F');
        pdf.setFillColor(...THEME.brand);
        pdf.rect(marginX, cursorY, 1.1, 1.5, 'F');
        cursorY += 1.5;
      }

      pdf.setFillColor(...THEME.codeBg);
      pdf.rect(marginX, cursorY, contentWidth, codeLineH, 'F');
      pdf.setFillColor(...THEME.brand);
      pdf.rect(marginX, cursorY, 1.1, codeLineH, 'F');

      pdf.setFont('courier', 'normal');
      pdf.setFontSize(codeFontSize);
      pdf.setTextColor(...THEME.codeText);
      if (cLine) {
        pdf.text(cLine, marginX + padX, getBaselineY(cursorY, codeFontSize, codeLineH));
      }
      cursorY += codeLineH;
    });

    // Bottom padding strip
    pdf.setFillColor(...THEME.codeBg);
    pdf.rect(marginX, cursorY, contentWidth, 1.8, 'F');
    pdf.setFillColor(...THEME.brand);
    pdf.rect(marginX, cursorY, 1.1, 1.8, 'F');
    cursorY += 1.8 + 2.6;
  };

  /**
   * Render a blockquote with tinted surface and indigo left accent bar.
   */
  const renderBlockquote = (block) => {
    cursorY += 1.2;
    const lineHeight = 5.2;

    block.lines.forEach((qLine) => {
      if (!qLine) {
        cursorY += 2.2;
        return;
      }
      renderRichTextLines({
        text: qLine,
        x: marginX + 5,
        maxWidth: contentWidth - 8,
        fontSize: 9.8,
        lineHeight,
        textColor: THEME.inkMuted,
        onBeforeLine: (topY, lh) => {
          pdf.setFillColor(...THEME.surfaceSubtle);
          pdf.rect(marginX, topY - 0.4, contentWidth, lh + 0.8, 'F');
          pdf.setFillColor(...THEME.brand);
          pdf.rect(marginX, topY - 0.4, 1.2, lh + 0.8, 'F');
        },
      });
    });

    cursorY += 2.4;
  };

  /**
   * Render a GFM Markdown table with proportional column widths, rich cell text,
   * zebra striping, and automatic header repetition across page breaks.
   */
  const renderTable = (block) => {
    const colCount = Math.max(
      block.headers.length,
      ...block.rows.map((r) => r.length),
      1
    );
    cursorY += 2;

    // Estimate proportional column weights based on natural text length
    const naturalWeights = new Array(colCount).fill(8);
    const sampleRows = [block.headers, ...block.rows];
    sampleRows.forEach((row) => {
      for (let c = 0; c < colCount; c += 1) {
        const cellLen = sanitizeForPdfFont(row[c] || '')
          .replace(/[*_`]/g, '')
          .trim().length;
        naturalWeights[c] = Math.max(naturalWeights[c], Math.min(cellLen, 55));
      }
    });
    // Dampen extreme differences with sqrt weighting so narrow columns remain readable
    const damped = naturalWeights.map((w) => Math.sqrt(w) + 2);
    const weightSum = damped.reduce((acc, v) => acc + v, 0);
    const colWidths = damped.map((w) => (w / weightSum) * contentWidth);

    const cellPadX = 2.6;
    const cellPadY = 2.0;
    const cellFontSize = 9.0;
    const cellLineH = 4.6;

    const layoutTableRow = (cells, isHeader) => {
      const cellLayouts = [];
      let maxLines = 1;
      for (let c = 0; c < colCount; c += 1) {
        const rawCell = String(cells[c] ?? '').replace(/<br\s*\/?>/gi, '\n');
        const subLines = rawCell.split('\n');
        const allWrapped = [];
        const maxCellW = Math.max(colWidths[c] - cellPadX * 2, 10);
        subLines.forEach((sub) => {
          const runs = tokenizeInline(sub);
          const wrapped = wrapInlineRuns(pdf, runs, maxCellW, cellFontSize, isHeader);
          if (wrapped.length === 0) allWrapped.push([]);
          else allWrapped.push(...wrapped);
        });
        maxLines = Math.max(maxLines, allWrapped.length);
        cellLayouts.push(allWrapped);
      }
      const rowHeight = maxLines * cellLineH + cellPadY * 2;
      return { cellLayouts, rowHeight };
    };

    const drawTableRow = (rowLayout, isHeader, rowIdx) => {
      const { cellLayouts, rowHeight } = rowLayout;
      if (isHeader) {
        pdf.setFillColor(...THEME.brandLightBg);
      } else if (rowIdx % 2 === 1) {
        pdf.setFillColor(...THEME.surfaceSubtle);
      } else {
        pdf.setFillColor(...THEME.white);
      }
      pdf.rect(marginX, cursorY, contentWidth, rowHeight, 'F');

      // Borders
      pdf.setDrawColor(...THEME.borderLight);
      pdf.setLineWidth(0.25);
      pdf.rect(marginX, cursorY, contentWidth, rowHeight, 'S');

      let colX = marginX;
      for (let c = 0; c < colCount; c += 1) {
        if (c > 0) {
          pdf.setDrawColor(...THEME.borderLight);
          pdf.line(colX, cursorY, colX, cursorY + rowHeight);
        }

        const lines = cellLayouts[c];
        lines.forEach((lineFrags, lIdx) => {
          const lineTopY = cursorY + cellPadY + lIdx * cellLineH;
          const baselineY = getBaselineY(lineTopY, cellFontSize, cellLineH);
          const totalLineW = lineFrags.reduce((sum, f) => sum + f.width, 0);
          const align = block.alignments[c] || 'left';
          let penX = colX + cellPadX;
          if (align === 'center') {
            penX = colX + Math.max((colWidths[c] - totalLineW) / 2, cellPadX);
          } else if (align === 'right') {
            penX = colX + Math.max(colWidths[c] - cellPadX - totalLineW, cellPadX);
          }

          lineFrags.forEach((frag) => {
            applyRunFont(pdf, frag, cellFontSize, isHeader);
            if (frag.isCode && !frag.isSpace) {
              pdf.setTextColor(...THEME.inlineCodeText);
              pdf.text(frag.text, penX + (frag.codePad || 0), baselineY);
            } else if (frag.linkUrl) {
              pdf.setTextColor(...THEME.link);
              pdf.text(frag.text, penX, baselineY);
              if (!frag.isSpace) {
                pdf.link(penX, lineTopY, frag.width, cellLineH, { url: frag.linkUrl });
              }
            } else {
              pdf.setTextColor(
                ...(isHeader
                  ? THEME.brandDark
                  : frag.bold
                    ? THEME.inkPrimary
                    : THEME.inkBody)
              );
              pdf.text(frag.text, penX, baselineY);
            }
            penX += frag.width;
          });
        });

        colX += colWidths[c];
      }

      cursorY += rowHeight;
    };

    const headerLayout = layoutTableRow(block.headers, true);
    const firstBodyLayout =
      block.rows.length > 0 ? layoutTableRow(block.rows[0], false) : null;
    ensureSpace(
      headerLayout.rowHeight + (firstBodyLayout ? firstBodyLayout.rowHeight : 6)
    );
    drawTableRow(headerLayout, true, 0);

    block.rows.forEach((row, rIdx) => {
      const rowLayout =
        rIdx === 0 && firstBodyLayout ? firstBodyLayout : layoutTableRow(row, false);
      if (cursorY + rowLayout.rowHeight > bottomLimit) {
        addContinuationPage();
        drawTableRow(headerLayout, true, 0);
      }
      drawTableRow(rowLayout, false, rIdx);
    });

    cursorY += 3;
  };

  // Start rendering Page 1
  drawFirstPageHero();

  let activeCallout = null; // null | 'doubts' | 'takeaways'
  let renderedBlockCount = 0;

  blocks.forEach((block, idx) => {
    const prevBlock = idx > 0 ? blocks[idx - 1] : null;
    const nextBlock = idx + 1 < blocks.length ? blocks[idx + 1] : null;

    if (block.type === 'hr') {
      activeCallout = null;
      // Suppress leading/trailing HRs or HRs directly adjacent to major headings (which already draw borders/cards)
      if (
        renderedBlockCount === 0 ||
        !nextBlock ||
        nextBlock.type === 'hr' ||
        (nextBlock.type === 'heading' && nextBlock.level <= 3) ||
        (prevBlock && prevBlock.type === 'heading' && prevBlock.level <= 2)
      ) {
        return;
      }
      ensureSpace(6);
      cursorY += 2.2;
      pdf.setDrawColor(...THEME.borderLight);
      pdf.setLineWidth(0.3);
      pdf.line(marginX, cursorY, pageWidth - marginX, cursorY);
      cursorY += 3.5;
      renderedBlockCount += 1;
      return;
    }

    if (block.type === 'heading') {
      activeCallout = null;
      renderHeading(block, renderedBlockCount === 0);
      renderedBlockCount += 1;
      return;
    }

    if (block.type === 'callout-header') {
      activeCallout = block.variant;
      renderCalloutHeader(block, renderedBlockCount === 0);
      if (
        nextBlock &&
        (nextBlock.type === 'list-item' || nextBlock.type === 'paragraph')
      ) {
        drawCalloutBodyTopCap(activeCallout);
      }
      renderedBlockCount += 1;
      return;
    }

    if (block.type === 'list-item') {
      renderListItem(block, activeCallout);
      renderedBlockCount += 1;
      return;
    }

    if (block.type === 'code') {
      renderCodeBlock(block);
      renderedBlockCount += 1;
      return;
    }

    if (block.type === 'blockquote') {
      renderBlockquote(block);
      renderedBlockCount += 1;
      return;
    }

    if (block.type === 'table') {
      renderTable(block);
      renderedBlockCount += 1;
      return;
    }

    if (block.type === 'paragraph') {
      block.lines.forEach((pLine) => {
        const processed =
          activeCallout === 'doubts' ? promoteQaLabel(pLine) : pLine;
        renderRichTextLines({
          text: processed,
          x: activeCallout ? marginX + 4 : marginX,
          maxWidth: activeCallout ? contentWidth - 6 : contentWidth,
          fontSize: 10,
          lineHeight: 5.3,
          textColor: THEME.inkBody,
          onBeforeLine: activeCallout
            ? (topY, lh) => {
                const bg =
                  activeCallout === 'doubts' ? THEME.doubtBg : THEME.takeawayBg;
                const accent =
                  activeCallout === 'doubts'
                    ? THEME.doubtAccent
                    : THEME.takeawayAccent;
                pdf.setFillColor(...bg);
                pdf.rect(marginX, topY - 0.3, contentWidth, lh + 0.9, 'F');
                pdf.setFillColor(...accent);
                pdf.rect(marginX, topY - 0.3, 1.1, lh + 0.9, 'F');
              }
            : null,
        });
      });
      if (activeCallout && cursorY + 2.0 <= bottomLimit) {
        const bg = activeCallout === 'doubts' ? THEME.doubtBg : THEME.takeawayBg;
        const accent =
          activeCallout === 'doubts' ? THEME.doubtAccent : THEME.takeawayAccent;
        pdf.setFillColor(...bg);
        pdf.rect(marginX, cursorY, contentWidth, 2.0, 'F');
        pdf.setFillColor(...accent);
        pdf.rect(marginX, cursorY, 1.1, 2.0, 'F');
      }
      cursorY += activeCallout ? 2.0 : 2.6;
      renderedBlockCount += 1;
    }
  });

  // Stamp running footer with Page X of Y across all pages
  const totalPages = pdf.getNumberOfPages();
  const footerLineY = pageHeight - 13.5;
  const footerTextY = pageHeight - 9.2;

  for (let pageNum = 1; pageNum <= totalPages; pageNum += 1) {
    pdf.setPage(pageNum);
    pdf.setDrawColor(...THEME.borderLight);
    pdf.setLineWidth(0.25);
    pdf.line(marginX, footerLineY, pageWidth - marginX, footerLineY);

    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(8);
    pdf.setTextColor(...THEME.inkMuted);
    pdf.text('StudyGenie  |  AI Study Session Summary', marginX, footerTextY);
    pdf.text(
      `Page ${pageNum} of ${totalPages}`,
      pageWidth - marginX,
      footerTextY,
      { align: 'right' }
    );
  }

  // Construct clean, descriptive filename
  const datePart = new Date().toISOString().split('T')[0];
  const titleSlug = docTitle
    .toLowerCase()
    .replace(/^study\s+(?:notes|session\s+summary)\s*:?\s*/i, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 36);
  const idSlug = summaryData.sessionId
    ? String(summaryData.sessionId).slice(0, 8)
    : 'session';
  const slug = titleSlug.length >= 3 ? titleSlug : idSlug;
  const filename = `StudyGenie-Summary-${slug}-${datePart}.pdf`;

  return { pdf, filename, title: docTitle };
};

/**
 * Generate and download a richly formatted StudyGenie PDF summary.
 * @param {Object} summaryData - The summary data object from /api/chat/summary/:sessionId
 * @returns {Promise<void>}
 */
export const generateSummaryPDF = async (summaryData) => {
  const { pdf, filename } = buildSummaryPDF(summaryData);
  pdf.save(filename);
  return new Promise((resolve) => setTimeout(resolve, 300));
};
