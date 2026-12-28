/**
 * Blog surface renderer — the single place article cards are built.
 *
 * Everything here runs at build time and emits static HTML. That is deliberate:
 * the pasted React/framer-motion reference renders cards on the client, which on
 * this site would mean an empty grid until JS parses (bad LCP), layout shift as
 * cards land (bad CLS), and no article links for crawlers (bad SEO). The same
 * design — staggered reveal, hover lift, category badge, modal-free navigation —
 * is achievable with static markup plus CSS, so that is what this does. The only
 * JavaScript is progressive enhancement over already-present DOM.
 *
 * Counts are never written by hand. Every number on the blog index is derived
 * from this list, so publishing an article updates the statistics, the filter
 * bar and both grids at once.
 */

const fs = require('fs');
const glob = require('glob');
const { NOT_ARTICLES, CATEGORIES, categoryLabel, readMeta, groupKeyOf, langOf, gitDate } = require('./site-meta.js');

const esc = (s) => String(s == null ? '' : s)
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;').replace(/'/g, '&#39;');

/**
 * Intrinsic dimensions for every post image, so each card reserves its box
 * before the image arrives. Cards are a fixed 16:9 crop via aspect-ratio, but
 * the attributes still have to be right: a wrong ratio in width/height is worse
 * than none, because the browser reserves the wrong box and shifts twice.
 */
/** Widths generated for card/featured srcset. */
const SRCSET_WIDTHS = [480, 960, 1440];

// Metadata and variant state are cached for the life of the build. probeDims()
// is called once per language per surface — three times per run — and without
// this it re-read every source image's header each time.
const dimCache = new Map();

async function probeDims(posts) {
  const sharp = require('sharp');
  const path = require('path');
  const out = {};

  await Promise.all(posts.map(async (p) => {
    const rel = String(p.image).replace(/^https?:\/\/[^/]+\//, '').replace(/^\.?\//, '');

    if (dimCache.has(rel)) { out[p.file] = dimCache.get(rel); return; }

    let meta = null;
    try {
      meta = await sharp(rel).metadata();
    } catch {
      // Image missing locally. 16:9 matches the CSS crop, so the box is still
      // reserved at the right size and nothing shifts.
      out[p.file] = { width: 1600, height: 900, srcset: '' };
      return;
    }

    const { width, height } = meta;
    const dir = path.dirname(rel);
    const base = path.basename(rel).replace(/\.[^.]+$/, '');

    // Only downscale. Upscaling a 1536px source to 1440 is free bytes for no
    // extra detail, and emitting a descriptor wider than the source makes the
    // browser pick a file that is not actually sharper.
    const widths = SRCSET_WIDTHS.filter((w) => w < width);
    const parts = [];

    await Promise.all(widths.map(async (w) => {
      const outRel = `${dir}/${base}-${w}.webp`;

      // Regenerate when the variant is missing OR older than its source.
      // Existence alone was not enough: replacing the artwork behind a post left
      // every -480/-960/-1440 file showing the previous image forever, which is
      // invisible on a desktop check and wrong for every phone.
      let stale = true;
      try {
        stale = fs.statSync(rel).mtimeMs > fs.statSync(outRel).mtimeMs;
      } catch {
        stale = true; // variant absent
      }

      if (stale) {
        try {
          await sharp(rel).resize({ width: w }).webp({ quality: 78 }).toFile(outRel);
        } catch { return; }
      }
      parts.push(`${outRel} ${w}w`);
    }));

    parts.push(`${rel} ${width}w`);
    parts.sort((a, b) => parseInt(a.match(/(\d+)w$/)[1], 10) - parseInt(b.match(/(\d+)w$/)[1], 10));

    const entry = { width, height, srcset: parts.join(', ') };
    dimCache.set(rel, entry);
    out[p.file] = entry;
  }));

  return out;
}

/**
 * `sizes` measured from the list layout: a 208px thumbnail, and below 768px a
 * quarter of the row, never under 84px.
 * It used to describe the old three-column grid, so every thumbnail was
 * downloaded at two to four times the size it is drawn at.
 */
const CARD_SIZES = '(min-width: 768px) 208px, (min-width: 576px) 122px, 84px';
const FEATURED_SIZES = '(min-width: 1200px) 572px, (min-width: 992px) 476px, (min-width: 861px) 348px, ' +
  '(min-width: 768px) 690px, (min-width: 576px) 510px, calc(100vw - 30px)';

const DATE_LOCALE = { en: 'en-GB', tr: 'tr-TR', de: 'de-DE' };
const fmtDate = (iso, lang) => {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString(DATE_LOCALE[lang] || 'en-GB', { year: 'numeric', month: 'short', day: 'numeric' });
};

const T = {
  en: { read: 'Read article', min: 'min read', featured: 'Featured', all: 'All', more: 'Load more articles', latest: 'Latest articles', none: 'No articles match that filter.', search: 'Search articles', total: 'Total Posts' },
  tr: { read: 'Yazıyı oku', min: 'dk okuma', featured: 'Öne çıkan', all: 'Tümü', more: 'Daha fazla yazı', latest: 'Son yazılar', none: 'Bu filtreye uyan yazı yok.', search: 'Yazılarda ara', total: 'Toplam Yazı' },
  de: { read: 'Artikel lesen', min: 'Min.', featured: 'Empfohlen', all: 'Alle', more: 'Mehr Artikel laden', latest: 'Neueste Artikel', none: 'Keine Artikel entsprechen diesem Filter.', search: 'Artikel suchen', total: 'Beiträge' },
};
const t = (lang, k) => (T[lang] || T.en)[k];

/**
 * Indexable articles for one language, newest first.
 *
 * Most German translations went up on the same day, so the day alone put them in
 * alphabetical order with a 2024 legend on top. Ties follow the date of the
 * English original.
 */
function collectPosts(lang) {
  const originals = new Map(glob.sync('*.html')
    .filter((f) => langOf(f) === 'en' && !NOT_ARTICLES.has(f))
    .map((f) => [groupKeyOf(f), gitDate(f, 'published')]));
  const original = (p) => Date.parse(originals.get(groupKeyOf(p.file)) || p.datePublished);

  return glob.sync('*.html')
    .filter((f) => !NOT_ARTICLES.has(f))
    .map((f) => readMeta(f, fs.readFileSync(f, 'utf8')))
    .filter((m) => !m.noindex && m.lang === lang && m.category)
    .sort((a, b) => (a.datePublished < b.datePublished ? 1 : a.datePublished > b.datePublished ? -1
      : original(b) - original(a) || a.title.localeCompare(b.title)));
}

/** Counts per category, plus the total. Derived, never written by hand. */
function statsFor(posts) {
  const by = Object.fromEntries(CATEGORIES.map((c) => [c, 0]));
  posts.forEach((p) => { if (by[p.category] != null) by[p.category]++; });
  return { total: posts.length, ...by };
}

/**
 * Card headline. `readMeta` keeps the full <title> because sitemap and schema
 * want it, but "Anomaly Detection in Machine Learning | Technical Guide &
 * Examples" is a search-results title, not a card headline. Everything from the
 * first pipe is a keyword tail, so it is dropped for display only.
 */
function displayTitle(post) {
  const cut = post.title.split('|')[0].trim();
  return cut.length >= 12 ? cut : post.title.trim();
}

/**
 * Card excerpt. `readMeta` already produces a 140–180 character, sentence-boundary
 * excerpt; this only falls back to the description when a page has none.
 */
function excerptOf(post) {
  return post.excerpt || (post.description || '').replace(/\s+/g, ' ').trim();
}

/**
 * Related articles, ranked rather than "first three in the same category".
 *
 * Shared tags dominate the score because they are the closest thing the site
 * has to a topic signal — two Agentic AI pieces share four or five tags, while
 * an Agentic AI piece and a macOS shortcuts guide share none. Category is worth
 * less on its own (nine articles sit in AI, so it barely discriminates), and
 * publication proximity is only a tiebreak so results stay stable rather than
 * arbitrary.
 */
function relatedTo(post, posts, limit = 3) {
  const tagsOf = (p) => new Set((p.tags || []).map((t) => t.toLowerCase()));
  const mine = tagsOf(post);

  return posts
    .filter((p) => p.file !== post.file)
    .map((p) => {
      const theirs = tagsOf(p);
      let shared = 0;
      mine.forEach((t) => { if (theirs.has(t)) shared++; });
      const union = new Set([...mine, ...theirs]).size || 1;
      const jaccard = shared / union;
      const sameCategory = p.category === post.category ? 1 : 0;
      // Days apart, damped — only ever separates otherwise-equal candidates.
      const gap = Math.abs(new Date(p.datePublished) - new Date(post.datePublished)) / 86400000;
      const recency = 1 / (1 + gap / 365);
      // Relevance gate. Recency alone must never qualify an article: it is
      // always > 0, so the old `score > 0` filter matched everything and
      // `ErgenekonEpic` recommended `MacShortcuts`. An article is related only
      // if it shares a tag or a category; recency then orders what survives.
      const relevant = shared > 0 || sameCategory === 1;
      return { p, relevant, score: shared * 3 + jaccard * 2 + sameCategory * 1.5 + recency * 0.25 };
    })
    .filter((x) => x.relevant)
    .sort((a, b) => b.score - a.score || a.p.title.localeCompare(b.p.title))
    .slice(0, limit)
    .map((x) => x.p);
}

/**
 * One article card. The whole card is a single <a>, so the click target matches
 * the visual target and keyboard users get exactly one stop per article rather
 * than three competing ones (image, title, CTA).
 */
function renderCard(post, lang, { dims, eager = false } = {}) {
  const d = dims[post.file] || { width: 1600, height: 900, srcset: '' };
  const src = String(post.image).replace(/^https?:\/\/[^/]+\//, '');
  const loading = eager ? '' : ' loading="lazy"';
  const priority = eager ? ' fetchpriority="high"' : '';
  const responsive = d.srcset ? ` srcset="${esc(d.srcset)}" sizes="${esc(CARD_SIZES)}"` : '';
  // data-tags feeds the client-side search haystack. Tags live in the sidebar
  // widget, not in the card, so without this a query for a tag term like
  // "orchestration" matched nothing. data-cat feeds the category filter; it
  // used to ride on a badge, but a badge that says "AI" on nine cards in a row
  // tells the reader nothing, so the category is plain text in the meta line.
  const tagAttr = (post.tags && post.tags.length) ? ` data-tags="${esc(post.tags.join(' '))}"` : '';
  return `<article class="post-card" data-cat="${esc(post.category)}"${tagAttr}>` +
    `<a class="post-card__link" href="${esc(post.file)}">` +
      `<span class="post-card__body">` +
        renderMeta(post, lang) +
        `<h3 class="post-card__title">${esc(displayTitle(post))}</h3>` +
        `<span class="post-card__excerpt">${esc(excerptOf(post))}</span>` +
      `</span>` +
      `<span class="post-card__media">` +
        `<img class="post-card__img" src="${esc(src)}" alt="" width="${d.width}" height="${d.height}"${responsive}${loading}${priority} decoding="async">` +
      `</span>` +
    `</a>` +
  `</article>`;
}

/** Date · category · reading time, as one plain line. */
function renderMeta(post, lang) {
  return `<span class="post-card__meta">` +
    `<time datetime="${esc(post.datePublished)}">${esc(fmtDate(post.datePublished, lang))}</time>` +
    `<span class="post-card__dot" aria-hidden="true">·</span>` +
    `<span>${esc(categoryLabel(post.category, lang))}</span>` +
    `<span class="post-card__dot" aria-hidden="true">·</span>` +
    `<span>${post.readingTime} ${esc(t(lang, 'min'))}</span>` +
  `</span>`;
}

/** The newest N articles, for the home page (below the fold, so lazy-loaded). */
function renderHomeGrid(posts, lang, dims, limit = 6) {
  return `<div class="post-grid">` +
    posts.slice(0, limit).map((p) => renderCard(p, lang, { dims, eager: false })).join('') +
  `</div>`;
}

/** The newest article on the blog index, set larger than the rest. */
function renderFeatured(post, lang, dims) {
  const d = dims[post.file] || { width: 1600, height: 900, srcset: '' };
  const src = String(post.image).replace(/^https?:\/\/[^/]+\//, '');
  const responsive = d.srcset ? ` srcset="${esc(d.srcset)}" sizes="${esc(FEATURED_SIZES)}"` : '';
  const tagAttr = (post.tags && post.tags.length) ? ` data-tags="${esc(post.tags.join(' '))}"` : '';
  return `<article class="post-featured" data-cat="${esc(post.category)}"${tagAttr}>` +
    `<a class="post-featured__link" href="${esc(post.file)}">` +
      `<span class="post-featured__media">` +
        `<img class="post-featured__img" src="${esc(src)}" alt="" width="${d.width}" height="${d.height}"${responsive} fetchpriority="high" decoding="async">` +
      `</span>` +
      `<span class="post-featured__body">` +
        renderMeta(post, lang) +
        `<h2 class="post-featured__title">${esc(displayTitle(post))}</h2>` +
        `<span class="post-featured__excerpt">${esc(excerptOf(post))}</span>` +
      `</span>` +
    `</a>` +
  `</article>`;
}

/** Category filter buttons, labelled with live counts. */
function renderFilters(posts, lang) {
  const s = statsFor(posts);
  const btn = (cat, label, count, active) =>
    `<button type="button" class="blog-filter__btn${active ? ' is-active' : ''}" data-filter="${esc(cat)}" aria-pressed="${active}">` +
      `<span class="blog-filter__label">${esc(label)}</span><span class="blog-filter__count">${count}</span>` +
    `</button>`;
  const present = CATEGORIES.filter((c) => s[c] > 0);
  return `<div class="blog-filter" role="group" aria-label="${esc(t(lang, 'latest'))}">` +
    btn('all', t(lang, 'all'), s.total, true) +
    present.map((c) => btn(c, categoryLabel(c, lang), s[c], false)).join('') +
  `</div>`;
}

module.exports = { collectPosts, statsFor, probeDims, displayTitle, relatedTo, renderCard, renderHomeGrid, renderFeatured, renderFilters, excerptOf, fmtDate, t, esc };
