/**
 * Markdown copies of the articles, for coding agents and other tools that ask
 * for text instead of a page.
 *
 * The HTML pages stay the source. The build rewrites every file in md/ from the
 * finished page, so the two cannot say different things; never edit md/ by hand.
 *
 * The copies live in their own folder because GitHub Pages runs Jekyll, which
 * by default renders on-device-ai.md to on-device-ai.html. Next to the pages
 * that would replace the article itself. _config.yml switches that behaviour
 * off, and the folder keeps the articles safe if it ever comes back. For the
 * same reason a copy must not start with a `---` block: Jekyll reads that as
 * front matter and renders the file.
 */

const { parse } = require('node-html-parser');
const { BASE_URL, NOT_ARTICLES, urlOf } = require('./site-meta.js');

const MD_DIR = 'md';
const mdPathOf = (file) => `${MD_DIR}/${file.replace(/\.html$/, '.md')}`;
const mdUrlOf = (file) => `${BASE_URL}/${mdPathOf(file)}`;
const hasMarkdown = (meta) => !NOT_ARTICLES.has(meta.file) && !meta.noindex;

const BLOCK = new Set(['p', 'h2', 'h3', 'h4', 'h5', 'h6', 'ul', 'ol', 'blockquote', 'pre', 'table', 'figure',
  'figcaption', 'div', 'section', 'hr']);

const tagOf = (n) => (n.nodeType === 1 ? n.rawTagName.toLowerCase() : '');
const hasClass = (n, c) => (n.getAttribute('class') || '').split(/\s+/).includes(c);
const escapeText = (s) => s.replace(/([\\`*_[\]<])/g, '\\$1');

// node-html-parser leaves the inside of <pre> as unparsed text unless told
// otherwise, so a formula would keep its <sub> tags.
const PARSE_OPTIONS = { blockTextElements: { script: true, style: true } };

// x_k, x_{k+1}: how a reader of plain text expects a formula.
const script = (mark, s) => (/^([\p{L}\p{N}]|\d+)$/u.test(s) ? mark + s : `${mark}{${s}}`);

/** Text of a <pre> or <code>, where Markdown escapes and emphasis do not apply. */
function literal(node) {
  return node.childNodes.map((c) => {
    if (c.nodeType === 3) return c.text;
    const tag = tagOf(c);
    if (tag === 'br') return '\n';
    if (tag === 'sub') return script('_', literal(c));
    if (tag === 'sup') return script('^', literal(c));
    return literal(c);
  }).join('');
}

/** Wrap in emphasis marks, which only work with no space just inside them. */
function wrap(mark, s) {
  const [, before, body, after] = s.match(/^(\s*)([\s\S]*?)(\s*)$/);
  return body ? before + mark + body + mark + after : s;
}

function inline(nodes) {
  return nodes.map((n) => {
    if (n.nodeType === 3) return escapeText(n.text);
    const tag = tagOf(n);
    if (!tag) return '';
    if (tag === 'br') return '  \n';
    if (tag === 'code') {
      const s = literal(n);
      return s.includes('`') ? `\`\` ${s} \`\`` : `\`${s}\``;
    }
    if (tag === 'sub') return escapeText(script('_', literal(n)));
    if (tag === 'sup') return escapeText(script('^', literal(n)));
    if (tag === 'strong' || tag === 'b') return wrap('**', inline(n.childNodes));
    if (tag === 'em' || tag === 'i') return wrap('*', inline(n.childNodes));
    if (tag === 'img') return `![${escapeText(n.getAttribute('alt') || '')}](${new URL(n.getAttribute('src'), `${BASE_URL}/`)})`;
    if (tag === 'a') return `[${inline(n.childNodes)}](${new URL(n.getAttribute('href'), `${BASE_URL}/`)})`;
    // The diagrams separate these with layout, which plain text does not have.
    if (hasClass(n, 'dg-kicker')) return `${inline(n.childNodes)}:`;
    if (hasClass(n, 'dg-note')) return `(${inline(n.childNodes)})`;
    if (hasClass(n, 'dg-chips')) return n.childNodes.map((c) => inline([c]).trim()).filter(Boolean).join(', ');
    return inline(n.childNodes);
  }).join('');
}

const words = (nodes) => inline(nodes)
  .split('  \n').map((s) => s.replace(/\s+/g, ' ').trim()).join('  \n')
  .trim();

const line = (nodes) => words(nodes)
  // A paragraph that opens like a heading, a list or a quote is still a paragraph.
  .replace(/^(#{1,6} |[-+>] ?)/, '\\$1')
  .replace(/^(\d+)([.)] )/, '$1\\$2');

const indent = (s, pad) => s.replace(/\n(?=[^\n])/g, `\n${pad}`);

function table(node) {
  const rows = node.querySelectorAll('tr').map((tr) => tr.childNodes
    .filter((c) => ['td', 'th'].includes(tagOf(c)))
    .map((c) => line(c.childNodes).replace(/\s*\n/g, ' ').replace(/\|/g, '\\|')));
  if (!rows.length) return '';
  const row = (cells) => `| ${cells.join(' | ')} |`;
  return [row(rows[0]), row(rows[0].map(() => '---')), ...rows.slice(1).map(row)].join('\n');
}

function block(n) {
  const tag = tagOf(n);
  if (/^h[2-6]$/.test(tag)) return `${'#'.repeat(Number(tag[1]))} ${words(n.childNodes)}`;
  if (tag === 'hr') return '---';
  if (tag === 'pre') return `\`\`\`text\n${literal(n).replace(/^\n|\s+$/g, '')}\n\`\`\``;
  if (tag === 'table') return table(n);
  if (tag === 'figcaption') return wrap('*', line(n.childNodes));
  if (tag === 'blockquote') return blocks(n).join('\n\n').replace(/^/gm, '> ').replace(/^> $/gm, '>');
  if (tag === 'ul' || tag === 'ol') {
    return n.childNodes.filter((c) => tagOf(c) === 'li').map((li, i) => {
      const mark = tag === 'ol' ? `${i + 1}. ` : '- ';
      return mark + indent(blocks(li).join('\n'), ' '.repeat(mark.length));
    }).join('\n');
  }
  if (tag === 'p') return line(n.childNodes);
  return blocks(n).join('\n\n');
}

/** Children as a list of blocks; loose text between blocks becomes a paragraph. */
function blocks(node) {
  const out = [];
  let loose = [];
  const flush = () => {
    const s = line(loose);
    if (s) out.push(s);
    loose = [];
  };
  for (const c of node.childNodes) {
    if (BLOCK.has(tagOf(c))) {
      flush();
      const s = block(c);
      if (s) out.push(s);
    } else {
      loose.push(c);
    }
  }
  flush();
  return out;
}

const LABELS = {
  en: { author: 'Author', published: 'Published', updated: 'Updated', source: 'Web page' },
  tr: { author: 'Yazar', published: 'Yayın tarihi', updated: 'Güncelleme', source: 'Web sayfası' },
  de: { author: 'Autor', published: 'Veröffentlicht', updated: 'Aktualisiert', source: 'Webseite' },
};

/** One article as Markdown. `html` is the finished page, `meta` its readMeta(). */
function renderMarkdown(html, meta) {
  const root = parse(html, PARSE_OPTIONS);
  const content = root.querySelector('.article-content');
  const h1 = root.querySelector('h1');
  if (!content || !h1) throw new Error(`${meta.file}: no article body or <h1> to turn into Markdown`);
  const l = LABELS[meta.lang] || LABELS.en;
  return [
    `# ${words(h1.childNodes)}`,
    `> ${escapeText(meta.description)}`,
    [
      `- ${l.author}: Baha Erdoğan`,
      `- ${l.published}: ${meta.datePublished}`,
      ...(meta.dateModified && meta.dateModified !== meta.datePublished ? [`- ${l.updated}: ${meta.dateModified}`] : []),
      `- ${l.source}: ${urlOf(meta.file)}`,
    ].join('\n'),
    ...blocks(content),
  ].join('\n\n') + '\n';
}

module.exports = { PARSE_OPTIONS, MD_DIR, mdPathOf, mdUrlOf, hasMarkdown, renderMarkdown };
