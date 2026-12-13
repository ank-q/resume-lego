import { contactRows } from './contacts.js';
import { normalizeExperience } from './experience.js';

// One page model, measured in PDF points, drives the preview and both exports.
export const PAGE = { width: 595.28, height: 841.89, margin: 48 };
const TEXT = '252A30', MUTED = '626A73', LINK = '245A96', RULE = 'C8CDD3';
export const fontChoice = value => ['Georgia', 'Times New Roman', 'Noto Serif'].includes(value) ? 'Noto Serif' : 'Arial';
const fontCache = new Map();
const fontStyle = value => value.bold ? (value.italic ? 'bolditalic' : 'bold') : (value.italic ? 'italic' : 'normal');
let lastData, lastPromise;

function base64(bytes) {
  let value = '';
  for (let i = 0; i < bytes.length; i += 8192) value += String.fromCharCode(...bytes.subarray(i, i + 8192));
  return btoa(value);
}
async function loadFonts(family) {
  if (!fontCache.has(family)) {
    const stem = family.replaceAll(' ', '');
    const promise = Promise.all(['Regular', 'Bold', 'Italic', 'BoldItalic'].map(async weight => {
      const response = await fetch(`/fonts/${stem}-${weight}.ttf`);
      if (!response.ok) throw new Error('Не удалось загрузить шрифт резюме');
      const bytes = new Uint8Array(await response.arrayBuffer());
      return { bytes, base64: base64(bytes), filename: `${stem}-${weight}.ttf` };
    }));
    fontCache.set(family, promise);
    promise.catch(() => fontCache.delete(family));
  }
  return fontCache.get(family);
}

function buildBlocks(data, titles) {
  const size = Number(data.fontSize) || 11;
  const spacing = Number(data.spacing) || 1.45;
  const blocks = [];
  const add = (kind, text, options = {}) => {
    if (!text?.trim() && !options.runs) return;
    blocks.push({ id: `block-${blocks.length}`, kind, text, size, lineHeight: size * spacing, color: TEXT, before: 0, after: 0, ...options });
  };
  add('name', data.name || 'Имя Фамилия', { size: 22, lineHeight: 28, bold: true, after: 3 });
  add('role', data.role, { size: 12, lineHeight: 18, color: MUTED, after: 7 });
  for (const row of contactRows(data)) {
    add('contact', row.map(run => run.text).join('  |  '), { size: 9, lineHeight: 13.5, color: MUTED, runs: row.flatMap((run, i) => [...(i ? [{ text: '  |  ' }] : []), run]) });
  }
  for (const key of data.order) {
    const value = data[key];
    if (!value?.length || (typeof value === 'string' && !value.trim())) continue;
    const section = { sectionKey: key, sectionTitle: titles[key] };
    add('heading', titles[key].toUpperCase(), { ...section, size: 10, lineHeight: 15, bold: true, before: 15, after: 7, border: true, keepNext: true });
    if (key === 'summary' || key === 'skills') {
      add('body', key === 'skills' ? value.split(',').map(s => s.trim()).filter(Boolean).join(' · ') : value, section);
      continue;
    }
    value.forEach((rawEntry, index) => {
      const entry = key === 'experience' ? normalizeExperience(rawEntry) : rawEntry;
      const hasDetails = key === 'experience' ? [entry.project,entry.stack,entry.achievements,entry.responsibilities].some(text=>text?.trim()) : Boolean(entry.description);
      const dates = [entry.start, entry.end].filter(Boolean).join(' — ');
      add('entry-title', entry.title || entry.company || 'Без названия', { ...section, bold: true, before: index ? 9 : 0, after: 2, rightText: dates, keepNext: Boolean(entry.company || hasDetails), entryId: entry.id });
      const company = [entry.title ? entry.company : '', entry.location].filter(Boolean).join(' · ');
      add('company', company, { ...section, size: size - 1, lineHeight: (size - 1) * spacing, color: MUTED, after: 4, keepNext: hasDetails, entryId: entry.id });
      if (key === 'experience') {
        const detail = { ...section, entryId: entry.id };
        if (entry.project.trim()) add('project', `Проект: ${entry.project.trim()}`, { ...detail, italic: true, before: 3, after: 7 });
        if (entry.stack.trim()) add('stack', `Используемый стек: ${entry.stack.trim()}`, { ...detail, runs: [{ text: 'Используемый стек: ', bold: true }, { text: entry.stack.trim(), bold: false }], after: 7 });
        for (const [field, label] of [['achievements', 'Достижения'], ['responsibilities', 'Обязанности']]) {
          const items = entry[field].split('\n').map(line=>line.trim().replace(/^(?:[•*\-]|\d+[.)])\s+/, '')).filter(Boolean);
          if (!items.length) continue;
          add('subheading', `${label}:`, { ...detail, bold: true, before: 5, after: 4, keepNext: true, detailKey: field });
          for (const line of items) add('body', line, { ...detail, bullet: true, after: 3, detailKey: field });
        }
      } else {
        for (const line of (entry.description || '').split('\n').filter(line => line.trim())) add('body', line, { ...section, after: 2, entryId: entry.id });
      }
    });
  }
  return blocks;
}

export function createResumeDocument(data, titles) {
  if (data === lastData && lastPromise) return lastPromise;
  lastData = data;
  lastPromise = makeDocument(data, titles);
  lastPromise.catch(()=>{if(lastData===data){lastData=null;lastPromise=null}});
  return lastPromise;
}

async function makeDocument(data, titles) {
  const family = fontChoice(data.font);
  const [{ jsPDF }, fonts] = await Promise.all([import('jspdf'), loadFonts(family)]);
  if (typeof document !== 'undefined') {
    await Promise.all([document.fonts.load(`11px "${family}"`), document.fonts.load(`bold 11px "${family}"`), document.fonts.load(`italic 11px "${family}"`), document.fonts.load(`bold italic 11px "${family}"`)]);
  }
  const pdf = new jsPDF({ unit: 'pt', format: [PAGE.width, PAGE.height], compress: true });
  fonts.forEach((font, i) => {
    pdf.addFileToVFS(font.filename, font.base64);
    pdf.addFont(font.filename, family, ['normal', 'bold', 'italic', 'bolditalic'][i]);
  });
  const contentWidth = PAGE.width - PAGE.margin * 2;
  const photo = /^data:image\/jpeg;base64,/.test(data.photo || '') ? { src: data.photo, x: PAGE.width - PAGE.margin - 78, y: PAGE.margin, width: 78, height: 104 } : null;
  const pages = [{ lines: [], rules: [], images: photo ? [photo] : [] }];
  let page = pages[0], y = PAGE.margin;
  const newPage = () => { page = { lines: [], rules: [], images: [] }; pages.push(page); y = PAGE.margin; };
  const setFont = block => { pdf.setFont(family, fontStyle(block)); pdf.setFontSize(block.size); };
  const measure = (text, block) => { setFont(block); return pdf.getTextWidth(text); };

  function wrap(runs, width, block) {
    const result = [];
    let segments = [], used = 0;
    function finish() {
      while (segments.length && !segments.at(-1).text.trim()) segments.pop();
      if (segments.length) {
        const last = segments.at(-1);
        last.text = last.text.trimEnd();
        last.width = measure(last.text, { ...block, bold: last.bold, italic: last.italic });
      }
      result.push(segments);
      segments = []; used = 0;
    }
    for (const run of runs) {
      const style = { ...block, bold: run.bold ?? block.bold, italic: run.italic ?? block.italic };
      for (const token of run.text.replace(/\r/g, '').split(/(\n|[^\S\n]+)/).filter(Boolean)) {
        if (token === '\n') { finish(); continue; }
        const pieces = measure(token, style) > width ? pdf.splitTextToSize(token, width) : [token];
        for (const piece of pieces) {
          const tokenWidth = measure(piece, style);
          if (used + tokenWidth > width + .01 && segments.length) finish();
          if (!segments.length && !piece.trim()) continue;
          const previous = segments.at(-1);
          if (previous && previous.href === run.href && previous.color === run.color && previous.bold === style.bold && previous.italic === style.italic) {
            previous.text += piece;
            previous.width = measure(previous.text, style);
          } else segments.push({ text: piece, href: run.href, color: run.color, bold: style.bold, italic: style.italic, x: used, width: tokenWidth });
          used += tokenWidth;
        }
      }
    }
    if (segments.length) finish();
    return result.length ? result : [[]];
  }

  const blocks = buildBlocks(data, titles);
  const prepared = blocks.map(block => {
    const indent = block.bullet ? 12 : 0;
    const rightStyle = { ...block, size: Math.max(8, block.size - 2), bold: false, color: MUTED };
    const rightWidth = block.rightText ? Math.min(contentWidth * .46, measure(block.rightText, rightStyle)) : 0;
    const header = ['name', 'role', 'contact'].includes(block.kind);
    const availableWidth = contentWidth - indent - (rightWidth ? rightWidth + 12 : 0) - (photo && header ? photo.width + 18 : 0);
    const wrapped = wrap(block.runs || [{ text: block.text }], availableWidth, block);
    const rightLines = block.rightText ? wrap([{ text: block.rightText }], rightWidth, rightStyle) : [];
    return { block, indent, rightStyle, wrapped, rightLines, count: Math.max(wrapped.length, rightLines.length), ruleHeight: block.border ? 5 : 0 };
  });
  function requiredHeight(index) {
    const current = prepared[index];
    if (!current) return 0;
    const { block, count, ruleHeight } = current;
    return block.before + (block.keepNext ? count : 1) * block.lineHeight + ruleHeight + block.after + (block.keepNext ? requiredHeight(index + 1) : 0);
  }
  prepared.forEach(({ block, indent, rightStyle, wrapped, rightLines, count, ruleHeight }, blockIndex) => {
    const header = ['name', 'role', 'contact'].includes(block.kind);
    if (photo && !header && ['name', 'role', 'contact'].includes(prepared[blockIndex - 1]?.block.kind) && page === pages[0]) y = Math.max(y, photo.y + photo.height + 5);
    const minimumHeight = requiredHeight(blockIndex);
    if (y + minimumHeight > PAGE.height - PAGE.margin && page.lines.length) newPage();
    y += block.before;
    for (let i = 0; i < count; i++) {
      if (y + block.lineHeight > PAGE.height - PAGE.margin && page.lines.length) newPage();
      const top = y;
      const baseline = top + (block.lineHeight - block.size) / 2 + block.size * .8;
      const segments = (wrapped[i] || []).map(segment => ({ ...segment, x: PAGE.margin + indent + segment.x, size: block.size, bold: Boolean(segment.bold ?? block.bold), italic: Boolean(segment.italic ?? block.italic), color: segment.href ? LINK : block.color, baseline }));
      if (block.bullet && i === 0) segments.unshift({ text: '•', x: PAGE.margin, width: measure('•', block), size: block.size, color: block.color, baseline });
      if (rightLines[i]?.length) {
        const rightText = rightLines[i].map(segment => segment.text).join('');
        const width = measure(rightText, rightStyle);
        segments.push({ text: rightText, x: PAGE.width - PAGE.margin - width, width, size: rightStyle.size, color: MUTED, baseline, right: true });
      }
      page.lines.push({ id: `${block.id}-${i}`, blockId: block.id, kind: block.kind, sectionKey: block.sectionKey, sectionTitle: block.sectionTitle, entryId: block.entryId, detailKey: block.detailKey, top, baseline, height: block.lineHeight, size: block.size, bold: block.bold, indent, segments });
      y += block.lineHeight;
    }
    if (block.border) { page.rules.push({ y: y + 2, color: RULE }); y += ruleHeight; }
    y += block.after;
  });

  pages.forEach((page, index) => {
    if (index) pdf.addPage([PAGE.width, PAGE.height]);
    for (const image of page.images) pdf.addImage(image.src, 'JPEG', image.x, image.y, image.width, image.height);
    for (const line of page.lines) {
      for (const segment of line.segments) {
        pdf.setFont(family, fontStyle(segment));
        pdf.setFontSize(segment.size);
        pdf.setTextColor(`#${segment.color}`);
        pdf.text(segment.text, segment.x, segment.baseline);
        if (segment.href) {
          pdf.link(segment.x, line.top, segment.width, line.height, { url: segment.href });
          pdf.setDrawColor(`#${LINK}`); pdf.setLineWidth(.3);
          pdf.line(segment.x, segment.baseline + 1.5, segment.x + segment.width, segment.baseline + 1.5);
        }
      }
    }
    pdf.setLineWidth(.5);
    for (const rule of page.rules) { pdf.setDrawColor(`#${rule.color}`); pdf.line(PAGE.margin, rule.y, PAGE.width - PAGE.margin, rule.y); }
    pdf.setFont(family, 'normal'); pdf.setFontSize(8); pdf.setTextColor('#999999');
    pdf.text(String(index + 1), PAGE.width / 2, PAGE.height - 22, { align: 'center' });
  });
  pdf.setProperties({ title: data.name ? `Резюме — ${data.name}` : 'Резюме', author: data.name || '', creator: 'Лист' });
  return { pdf, pages, family, fonts, blocks, data };
}

export async function createDocx(document) {
  const { Document, Packer, Paragraph, TextRun, ExternalHyperlink, Footer, AlignmentType, TabStopType, LineRuleType, PageNumber, ImageRun, TextWrappingType, HorizontalPositionRelativeFrom, VerticalPositionRelativeFrom } = await import('docx');
  const { pages, family, fonts } = document;
  const twips = pt => Math.round(pt * 20);
  const contentWidth = PAGE.width - PAGE.margin * 2;
  const children = [];
  pages.forEach((page, pageIndex) => {
    let previousBottom = PAGE.margin;
    page.lines.forEach((line, index) => {
      const right = line.segments.find(segment => segment.right);
      const normal = line.segments.filter(segment => !segment.right);
      const textRuns = normal.map(segment => {
        const options = { text: segment.text === '•' && line.indent ? '•\t' : segment.text, font: family, size: segment.size * 2, bold: Boolean(segment.bold), italics: Boolean(segment.italic), color: segment.color, ...(segment.href ? { underline: { type: 'single' } } : {}) };
        return segment.href ? new ExternalHyperlink({ link: segment.href, children: [new TextRun(options)] }) : new TextRun(options);
      });
      if (index === 0) for (const photo of page.images) {
        const bytes = Uint8Array.from(atob(photo.src.split(',')[1]), character => character.charCodeAt(0));
        textRuns.unshift(new ImageRun({ type: 'jpg', data: bytes, transformation: { width: photo.width * 4 / 3, height: photo.height * 4 / 3 }, altText: { title: 'Фото для резюме', description: 'Фото для резюме', name: 'Фото' }, floating: { horizontalPosition: { relative: HorizontalPositionRelativeFrom.PAGE, offset: Math.round(photo.x * 12700) }, verticalPosition: { relative: VerticalPositionRelativeFrom.PAGE, offset: Math.round(photo.y * 12700) }, wrap: { type: TextWrappingType.NONE }, allowOverlap: true, behindDocument: false } }));
      }
      if (right) textRuns.push(new TextRun({ text: `\t${right.text}`, font: family, size: right.size * 2, color: right.color }));
      const next = page.lines[index + 1];
      const blockEnd = !next || line.blockId !== next.blockId;
      const hasRule = line.kind === 'heading' && blockEnd;
      const paragraphIndent = line.indent && normal[0]?.text !== '•' ? line.indent : 0;
      // Explicit line breaks share the same wrapping and page boundaries as the PDF.
      children.push(new Paragraph({
        pageBreakBefore: pageIndex > 0 && index === 0,
        spacing: { before: twips(Math.max(0, line.top - previousBottom)), after: 0, line: twips(line.height), lineRule: LineRuleType.EXACT },
        indent: { left: twips(paragraphIndent) },
        tabStops: [...(line.indent&&normal[0]?.text==='•'?[{type:TabStopType.LEFT,position:twips(line.indent)}]:[]),...(right?[{type:TabStopType.RIGHT,position:twips(contentWidth-paragraphIndent)}]:[])],
        contextualSpacing: false, widowControl: false,
        border: hasRule ? { bottom: { color: RULE, style: 'single', size: 4, space: 3 } } : undefined,
        children: textRuns,
      }));
      previousBottom = line.top + line.height;
    });
  });
  const doc = new Document({
    title: `Резюме — ${document.data.name || 'Имя Фамилия'}`,
    creator: 'Лист',
    fonts: [{ name: family, data: fonts[0].bytes, bold: fonts[1].bytes, italic: fonts[2].bytes, boldItalic: fonts[3].bytes }],
    styles: { default: { document: { run: { font: family, size: document.data.fontSize * 2 }, paragraph: { spacing: { after: 0, before: 0 }, widowControl: false } } } },
    sections: [{ properties: { page: { size: { width: twips(PAGE.width), height: twips(PAGE.height) }, margin: { top: twips(PAGE.margin), bottom: twips(PAGE.margin), left: twips(PAGE.margin), right: twips(PAGE.margin), footer: twips(18) } } },
      footers: { default: new Footer({ children: [new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ children: [PageNumber.CURRENT], size: 16, color: '999999' })] })] }) },
      children,
    }],
  });
  return Packer.toBlob(doc);
}
