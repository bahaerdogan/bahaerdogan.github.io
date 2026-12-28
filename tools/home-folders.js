/**
 * The four folders on the homepages: work, writing, about, contact.
 *
 * index.html holds the skeleton (a link and the section it opens, four times).
 * This file fills in what differs by language or changes over time: the labels,
 * the counts, the pictures that peek out, and the list of works. build.js runs
 * it for all three homepages.
 *
 * To add a work: save its logo as img/works/<slug>.webp (288 x 288) and add a
 * line to WORKS. The folder itself shows the first seven logos.
 */

const { esc } = require('./blog-render.js');

const ios = (id) => `https://apps.apple.com/app/id${id}`;
const play = (id) => `https://play.google.com/store/apps/details?id=${id}`;

/** Published works, in the order they are shown. The first link is the main one. */
const WORKS = [
  { slug: 'dikey', name: 'diKey', links: [['App Store', ios(6753873918)], ['Google Play', play('com.dikey.discounturkey')]] },
  { slug: 'bumerang', name: 'Bumerang', links: [['App Store', ios(6763122787)], ['Google Play', play('com.bumeranglobal.app')]] },
  { slug: 'bebeji', name: 'Bebeji Design', links: [['bebejidesign.com', 'https://bebejidesign.com/']] },
  { slug: 'marisai', name: 'MarisAI', links: [['marismind.com', 'https://marismind.com/']] },
  // Not in the App Store yet, so not listed: Wise Ibex.
  { slug: 'wolf-and-ibex', name: 'Wolf and Ibex', links: [['App Store', ios(6846742804)]] },
  { slug: 'ibex-tower', name: 'Ibex Tower', links: [['App Store', ios(6851803457)]] },
  { slug: 'baahem', name: 'Baahem', links: [['App Store', ios(6851780260)]] },
];

const TEXT = {
  en: {
    folders: { work: ['Work', (n) => `${n} projects`], blog: ['Writing', (n) => `${n} articles`], about: ['About me', () => 'A short bio'], contact: ['Contact', () => 'Email and form'] },
    open: 'Open', close: 'Close', stop: 'Stop', start: 'Start', stopAll: 'Stop the logos', startAll: 'Start the logos',
  },
  tr: {
    folders: { work: ['İşlerim', (n) => `${n} iş`], blog: ['Yazılarım', (n) => `${n} yazı`], about: ['Hakkımda', () => 'Kısa özgeçmiş'], contact: ['İletişim', () => 'E-posta ve form'] },
    open: 'Aç', close: 'Kapat', stop: 'Durdur', start: 'Döndür', stopAll: 'Logoları durdur', startAll: 'Logoları döndür',
  },
  de: {
    folders: { work: ['Projekte', (n) => `${n} Apps &amp; Websites`], blog: ['Blog', (n) => `${n} Artikel`], about: ['Über mich', () => 'Kurz vorgestellt'], contact: ['Kontakt', () => 'E-Mail &amp; Formular'] },
    open: 'Öffnen', close: 'Schließen', stop: 'Anhalten', start: 'Starten', stopAll: 'Logos anhalten', startAll: 'Logos starten',
  },
};

// Outlines in the folder's own units.
const BACK = { height: 186, path: 'M0 42A17 17 0 0 1 17 25L110 25C129 25 131 0 151 0L243 0A17 17 0 0 1 260 17L260 169A17 17 0 0 1 243 186L17 186A17 17 0 0 1 0 169Z' };
const FRONT = { height: 104, path: 'M0 16A16 16 0 0 1 16 0L90 0C108 0 110 18 128 18L244 18A16 16 0 0 1 260 34L260 88A16 16 0 0 1 244 104L16 104A16 16 0 0 1 0 88Z' };

const svg = (cls, box, inner) =>
  `<svg class="${cls}" viewBox="${box}" aria-hidden="true" focusable="false">${inner}</svg>`;
const logo = (work, cls) =>
  `<img class="${cls}" src="img/works/${work.slug}.webp" alt="" width="288" height="288">`;
const EXTERNAL = 'target="_blank" rel="noopener noreferrer"';

/** Outlines that css/style.css cuts the folders with. Once per page. */
function renderShapes() {
  const clip = (id, { height, path }) => `<clipPath id="${id}" clipPathUnits="objectBoundingBox">` +
    `<path transform="scale(${1 / 260} ${1 / height})" d="${path}"/></clipPath>`;
  return `<defs>${clip('folder-back', BACK)}${clip('folder-front', FRONT)}</defs>`;
}

/** The light line along an outline. */
const edge = ({ height, path }) => svg('folder__edge', `0 0 260 ${height}`, `<path d="${path}"/>`);

/** What sticks out of a folder. */
const FILES = {
  // Every other logo goes to the back row, so neighbours in the list stay apart.
  work: () => {
    const shown = WORKS.slice(0, 7);
    return [0, 2, 4, 6, 1, 3, 5].map((i) => shown[i]).filter(Boolean)
      .map((work) => `<span class="file file--logo">${logo(work, 'turn')}</span>`).join('');
  },
  // The three newest articles, the newest on top.
  blog: ({ posts, dims }) => [posts[1], posts[2], posts[0]].map((post) => {
    const { width, height, srcset } = dims[post.file];
    const src = (srcset.match(/(\S+) 480w/) || [])[1] || post.image.replace(/^https?:\/\/[^/]+\//, '');
    return `<span class="file file--print"><img src="${esc(src)}" alt="" width="480" height="${Math.round((480 * height) / width)}"></span>`;
  }).join(''),
  about: () => '<span class="file file--photo"><img src="img/testimonial-2-160.webp" alt="" width="160" height="160"></span>',
  contact: () => `<span class="file file--letter">${svg('letter', '0 0 132 84', '<path d="M.5 .5H131.500V83.500H.5Z"/><path d="M.5 .5L66 47L131.500 .5"/>')}</span>`,
};

/** The inside of one folder link. The artwork behind the glass is in css/style.css. */
function renderFolder(id, lang, { posts, dims }) {
  const t = TEXT[lang];
  const [name, meta] = t.folders[id];
  const count = { work: WORKS.length, blog: posts.length }[id];
  return '<span class="folder__stage">' +
    `<span class="folder__back">${edge(BACK)}</span>` +
    `<span class="folder__files" aria-hidden="true">${FILES[id]({ posts, dims })}</span>` +
    `<span class="folder__front">${edge(FRONT)}` +
      `<span class="folder__label"><span class="folder__name">${name}</span> <span class="folder__meta">${meta(count)}</span></span>` +
      `<span class="folder__act" aria-hidden="true"><span class="folder__open">${t.open}</span><span class="folder__close">${t.close}</span></span>` +
    '</span></span>';
}

/** A button that stops and restarts the turning logos. js/folders.js shows it. */
const toggle = (cls, stop, start) =>
  `<button type="button" class="${cls}logos-toggle" data-stop="${stop}" data-start="${start}" hidden>${stop}</button>`;

/** The stop button under the closed folders, where the logos turn as well. */
const renderNote = (lang) => toggle('', TEXT[lang].stopAll, TEXT[lang].startAll);

/** The #work section: logo, name and where it leads. */
function renderWorks(lang) {
  const t = TEXT[lang];
  const items = WORKS.map((work) => {
    const [[label, url], ...more] = work.links;
    const android = work.links.find(([, u]) => u.startsWith('https://play.google.com/'));
    return '<li class="work">' +
      `<a class="work__main" href="${url}"${android ? ` data-android="${android[1]}"` : ''} ${EXTERNAL}>` +
        logo(work, 'work__logo turn') +
        `<h3 class="work__name">${work.name}</h3>` +
        (more.length ? '' : `<span class="work__to">${label}</span>`) +
      '</a>' +
      (more.length
        ? `<span class="work__stores">${work.links.map(([l, u]) => `<a class="work__to" href="${u}" ${EXTERNAL}><span class="sr-only">${work.name}: </span>${l}</a>`).join('')}</span>`
        : '') +
    '</li>';
  });
  return `<div class="section-head"><h2 class="title-a">${t.folders.work[0]}</h2>${toggle('section-head__more ', t.stop, t.start)}</div>` +
    `<ul class="works">${items.join('')}</ul>`;
}

module.exports = { WORKS, FOLDERS: Object.keys(FILES), renderShapes, renderFolder, renderNote, renderWorks };
