const fs = require('fs');
const path = require('path');
const CleanCSS = require('clean-css');
const Terser = require('terser');
const glob = require('glob');
const { minify: minifyHTML } = require('html-minifier-terser');
const { promisify } = require('util');
const stat = promisify(fs.stat);
const readFileAsync = promisify(fs.readFile);
const writeFileAsync = promisify(fs.writeFile);

const {
    BASE_URL, EXCLUDED, NOT_ARTICLES, HOME, isHomePage, urlOf, BLOG_INDEX, PERSON,
    groupKeyOf, langOf, readMeta,
} = require('./tools/site-meta');
const { MD_DIR, mdPathOf, mdUrlOf, hasMarkdown, renderMarkdown } = require('./tools/markdown-render');

const GA_ID = 'G-ZGTWHSMVV7';

/**
 * The inline analytics bootstrap, with Consent Mode v2 established before the
 * first `config` call.
 *
 * Order matters and is the whole point of this block:
 *   1. define gtag/dataLayer
 *   2. `consent default` — everything non-essential denied
 *   3. replay a previously stored grant, so a returning visitor who opted in is
 *      not re-gated while the deferred banner script is still loading
 *   4. only then `config`, which is what emits page_view
 *
 * `wait_for_update` gives the banner a window to call `consent update` before
 * GA decides how to handle the hit.
 */
const GA_BOOTSTRAP = '<script>window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments)}'
    + "gtag('consent','default',{ad_storage:'denied',ad_user_data:'denied',ad_personalization:'denied',"
    + "analytics_storage:'denied',personalization_storage:'denied',functionality_storage:'granted',"
    + "security_storage:'granted',wait_for_update:500});"
    + "try{var c=JSON.parse(localStorage.getItem('cookie-consent'));"
    + "if(c&&c.analytics){gtag('consent','update',{analytics_storage:'granted'})}}catch(e){}"
    + `gtag('js',new Date);gtag('config','${GA_ID}')</script>`;

/** Matches the existing inline bootstrap in whatever form the last build left it. */
const GA_BOOTSTRAP_RE = new RegExp(
    `<script>(?:(?!<\\/script>)[\\s\\S])*?gtag\\((?:"|')config(?:"|'),\\s*(?:"|')${GA_ID}(?:"|')\\)[\\s\\S]*?<\\/script>`,
    'g'
);

/** Load every page's real metadata once per build. */
function collectPages() {
    const pages = new Map();
    for (const file of glob.sync('*.html')) {
        try {
            pages.set(file, readMeta(file, fs.readFileSync(file, 'utf8')));
        } catch (e) {
            console.error(`Could not read metadata for ${file}:`, e.message);
        }
    }
    return pages;
}

// Basic XML escape for text and attribute values
function xmlEscape(value) {
    if (value == null) return '';
    return String(value)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&apos;');
}

// Minify CSS files
async function minifyCSS() {
    const cssFiles = glob.sync('css/*.css', { ignore: ['css/*.min.css'] });
    const cssMinifier = new CleanCSS({
        level: 2,
        format: 'keep-breaks'
    });

    const results = await Promise.all(cssFiles.map(async (file) => {
        try {
            const css = await readFileAsync(file, 'utf8');
            const minified = cssMinifier.minify(css);
            
            if (minified.errors && minified.errors.length > 0) {
                console.error(`CSS minification errors in ${file}:`, minified.errors);
                return { file, success: false };
            }
            
            const outputPath = file.replace('.css', '.min.css');
            await writeFileAsync(outputPath, minified.styles, 'utf8');
            console.log(`Minified ${file} to ${outputPath}`);
            return { file, success: true };
        } catch (error) {
            console.error(`Failed to minify ${file}:`, error.message);
            return { file, success: false, error };
        }
    }));
    
    const failed = results.filter(r => !r.success);
    if (failed.length > 0) {
        throw new Error(`CSS minification failed for: ${failed.map(f => f.file).join(', ')}`);
    }
}

// Minify JavaScript files
async function minifyJS() {
    const jsFiles = glob.sync('js/*.js', { ignore: ['js/*.min.js'] });
    
    const results = await Promise.all(jsFiles.map(async (file) => {
        try {
            const js = await readFileAsync(file, 'utf8');
            const minified = await Terser.minify(js, {
                compress: true,
                mangle: true
            });
            
            if (minified.error) {
                console.error(`JS minification error in ${file}:`, minified.error);
                return { file, success: false };
            }
            
            const outputPath = file.replace('.js', '.min.js');
            await writeFileAsync(outputPath, minified.code, 'utf8');
            console.log(`Minified ${file} to ${outputPath}`);
            return { file, success: true };
        } catch (error) {
            console.error(`Failed to minify ${file}:`, error.message);
            return { file, success: false, error };
        }
    }));
    
    const failed = results.filter(r => !r.success);
    if (failed.length > 0) {
        // Previously this only warned, so the build continued and shipped the
        // previous .min.js — stale code reaching production with no signal.
        throw new Error(`JS minification failed for: ${failed.map(f => f.file).join(', ')}`);
    }
}

// Convert images to WebP
async function convertToWebP() {
    const sharp = require('sharp');
    // Originals live in img/_originals/ and are not deployed: they were ~55 MB of
    // multi-megabyte PNGs sitting next to the WebP versions actually being served.
    const imageFiles = glob.sync('img/{,_originals/}*.{png,jpg,jpeg}');

    const results = await Promise.all(imageFiles.map(async (file) => {
        try {
            const outputPath = file
                .replace('img/_originals/', 'img/')
                .replace(/\.(png|jpg|jpeg)$/, '.webp');
            
            // Check if WebP already exists and is newer than source
            try {
                const [sourceStat, webpStat] = await Promise.all([
                    stat(file),
                    stat(outputPath)
                ]);
                
                if (webpStat.mtime >= sourceStat.mtime) {
                    // WebP is up to date, skip conversion
                    return { file, success: true, skipped: true };
                }
            } catch (err) {
                // WebP doesn't exist or stat failed, proceed with conversion
            }
            
            await sharp(file)
                .webp({ quality: 80 })
                .toFile(outputPath);
            console.log(`Converted ${file} to ${outputPath}`);
            return { file, success: true, skipped: false };
        } catch (error) {
            console.error(`Failed to convert ${file}:`, error.message);
            return { file, success: false, error };
        }
    }));
    
    const failed = results.filter(r => !r.success);
    const skipped = results.filter(r => r.skipped);
    if (skipped.length > 0) {
        console.log(`Skipped ${skipped.length} up-to-date WebP images`);
    }
    if (failed.length > 0) {
        console.warn(`WebP conversion completed with ${failed.length} failures`);
    }
}

// Icon fonts are gone. Font Awesome and Ionicons were together costing ~81 KB of
// render-blocking CSS and ~1.3 MB of font files to draw 23 glyphs; both are now
// inline SVG (see tools/replace-fontawesome.js and tools/replace-ionicons.js), so
// there is no @font-face left to patch font-display onto.

/**
 * Render the blog surfaces: the home page grid, and the blog index's featured
 * article, statistics, filter bar and card grid.
 *
 * Why this runs at build time rather than in the browser:
 *
 * BlogPosts.html was authored as a client-rendered page — `#blogGrid` (empty),
 * `#loadingSpinner` ("Loading articles…"), `#noResults`, `.filter-btn`
 * elements and four `.stat-number` divs hardcoded to 0 — but the script that was
 * meant to fill them was never written. Nothing in the repo referenced
 * `#blogGrid`, `#totalPosts` or `data-category`, so the page shipped a permanent
 * spinner and four zeros. That is the "0 posts" bug: not a broken pipeline, an
 * absent one.
 *
 * Rebuilding it client-side would have reintroduced the same class of failure
 * plus an empty grid until JS parses. Rendering here means the articles are in
 * the HTML for crawlers, the LCP image is discoverable by the preload scanner,
 * and every count comes from the file listing.
 */
async function renderBlogSurfaces() {
    const B = require('./tools/blog-render.js');
    const { parse } = require('node-html-parser');
    const { CATEGORIES, categoryLabel } = require('./tools/site-meta.js');

    const INDEXES = Object.fromEntries(Object.entries(BLOG_INDEX).map(([lang, file]) => [file, lang]));

    // --- Home page: newest six, in the existing #blog section ---
    for (const [lang, file] of Object.entries(HOME)) {
        if (!fs.existsSync(file)) continue;
        const html = await readFileAsync(file, 'utf8');
        const root = parse(html);
        const section = root.querySelector('#blog');
        if (!section) continue;

        const posts = B.collectPosts(lang);
        const dims = await B.probeDims(posts);

        // Keep the section's own title box; replace only the cards.
        //
        // The already-rendered `.post-grid` has to be matched first. Anchoring
        // solely on the legacy `.row` of `.card-blog` markup worked once and then
        // silently stopped: after the first build there was no such row left, so
        // the home grid froze at whatever six articles existed that day and never
        // picked up a new post again.
        const target = section.querySelector('.post-grid')
            || section.querySelectorAll('.container > .row').find((r) => r.querySelectorAll('article, .card-blog').length > 0);
        if (!target) continue;

        target.replaceWith(parse(B.renderHomeGrid(posts, lang, dims, 6)));

        await writeFileAsync(file, root.toString(), 'utf8');
        console.log(`  ${file}: home grid → ${Math.min(6, posts.length)} cards`);
    }

    // --- Blog index: featured + stats + toolbar + grid ---
    for (const [file, lang] of Object.entries(INDEXES)) {
        if (!fs.existsSync(file)) continue;
        const html = await readFileAsync(file, 'utf8');
        const root = parse(html);

        const posts = B.collectPosts(lang);
        if (!posts.length) continue;
        const dims = await B.probeDims(posts);
        const stats = B.statsFor(posts);

        // The four-tile post-count strip is gone: "20 Total Posts" answered a
        // question no reader asks. The filter buttons still carry live counts.
        root.querySelectorAll('.stats-container').forEach((n) => n.remove());
        root.querySelectorAll('.blog-hero [style]').forEach((n) => n.removeAttribute('style'));

        // The hero's hand-written search box and category buttons are replaced by
        // the generated toolbar, whose labels carry live counts and whose
        // categories match the taxonomy rather than a stale guess.
        const searchContainer = root.querySelector('.blog-hero .search-container');
        if (searchContainer) searchContainer.remove();

        const grid = root.querySelector('.blog-grid .container');
        if (!grid) continue;

        const featured = posts[0];
        const rest = posts.slice(1);

        grid.set_content(
            B.renderFeatured(featured, lang, dims) +
            `<div class="blog-toolbar js-only"><div class="blog-toolbar__inner">` +
                B.renderFilters(posts, lang) +
                `<div class="blog-search">` +
                    `<svg class="icon blog-search__icon" viewBox="0 0 24 24" width="1em" height="1em" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>` +
                    `<label class="sr-only" for="blogFilterInput">${B.esc(B.t(lang, 'search'))}</label>` +
                    `<input id="blogFilterInput" class="blog-search__input" type="search" autocomplete="off" placeholder="${B.esc(B.t(lang, 'search'))}…">` +
                `</div>` +
            `</div></div>` +
            `<h2 class="sr-only">${B.esc(B.t(lang, 'latest'))}</h2>` +
            `<div class="post-grid" id="blogGrid">` +
                rest.map((p) => B.renderCard(p, lang, { dims })).join('') +
            `</div>` +
            `<p class="blog-empty" id="blogEmpty" hidden>${B.esc(B.t(lang, 'none'))}</p>` +
            `<div class="blog-loadmore js-only"><button type="button" class="blog-loadmore__btn" id="blogLoadMore">${B.esc(B.t(lang, 'more'))}</button></div>`
        );

        // Filter/search/load-more enhancement. Deferred, and purely additive:
        // every card is already in the DOM above.
        let out = root.toString();
        if (!/js\/blog-index\.min\.js/.test(out)) {
            out = out.replace(/<\/body>/i, '<script defer="defer" src="js/blog-index.min.js"></script></body>');
        }

        await writeFileAsync(file, out, 'utf8');
        console.log(`  ${file}: ${stats.total} posts (AI ${stats.AI}, Tech ${stats.Technology}, History ${stats.History}, Finance ${stats.Finance})`);
    }
}

/**
 * The Turkish and German article lists.
 *
 * Only an English list existed, so "Blog" on a Turkish or German page led to
 * English articles, and "Türkçe" / "Deutsch" on the homepage opened one
 * arbitrary article. The two pages start as a copy of the English one; the
 * text below is applied to all three on every build, and the cards, navigation,
 * footer and hreflang links come from the later steps.
 */
async function ensureBlogIndexes() {
    const { parse } = require('node-html-parser');
    const TEXT = {
        en: {
            title: 'Articles on AI, technology and history | Baha Erdoğan',
            description: 'Everything Baha Erdoğan has written, newest first: AI and machine learning, technology, Turkish history and economics.',
            lede: 'Everything I have written, newest first. AI, technology, history and economics.',
            skip: 'Skip to main content',
        },
        tr: {
            title: 'Yapay zekâ, teknoloji ve tarih yazıları | Baha Erdoğan',
            description: 'Baha Erdoğan\'ın bütün yazıları, en yenisi üstte: yapay zekâ ve makine öğrenmesi, teknoloji, Türk tarihi ve ekonomi.',
            lede: 'Yazdığım her şey, en yenisi üstte. Yapay zekâ, teknoloji, tarih ve ekonomi.',
            skip: 'Ana içeriğe atla',
        },
        de: {
            title: 'Artikel über KI, Technologie und Geschichte | Baha Erdoğan',
            description: 'Alles, was Baha Erdoğan geschrieben hat, das Neueste zuerst: KI und maschinelles Lernen, Technologie, türkische Geschichte und Wirtschaft.',
            lede: 'Alles, was ich geschrieben habe, das Neueste zuerst. KI, Technologie, Geschichte und Wirtschaft.',
            skip: 'Zum Hauptinhalt springen',
        },
    };

    for (const [lang, file] of Object.entries(BLOG_INDEX)) {
        const source = fs.existsSync(file) ? file : BLOG_INDEX.en;
        const root = parse(await readFileAsync(source, 'utf8'));
        const t = TEXT[lang];
        root.querySelector('html').setAttribute('lang', lang);
        root.querySelector('title').set_content(t.title);
        root.querySelector('meta[name="description"]').setAttribute('content', t.description);
        root.querySelector('meta[name="keywords"]')?.remove();
        root.querySelector('.skip-nav a')?.set_content(t.skip);
        root.querySelector('.blog-hero .subtitle-a').set_content(t.lede);
        await writeFileAsync(file, root.toString(), 'utf8');
    }
}

/** Names for the icon-only controls, in the language of the page. */
async function labelIconControls() {
    const L = {
        en: { menu: 'Toggle navigation', top: 'Back to top' },
        tr: { menu: 'Menüyü aç veya kapat', top: 'Başa dön' },
        de: { menu: 'Menü öffnen oder schließen', top: 'Nach oben' },
    };
    for (const file of glob.sync('*.html')) {
        const html = await readFileAsync(file, 'utf8');
        const l = L[langOf(file)];
        const label = (tag, text) => tag.replace(/\s+aria-label="[^"]*"/, '').replace(/>$/, ` aria-label="${text}">`);
        const out = html
            .replace(/<button\b(?=[^>]*\bnavbar-toggler\b)[^>]*>/g, (m) => label(m, l.menu))
            .replace(/<a\b(?=[^>]*class="back-to-top")[^>]*>/g, (m) => label(m, l.top));
        if (out !== html) await writeFileAsync(file, out, 'utf8');
    }
}

/**
 * Unify all blog post pages onto a single canonical detail layout, header
 * banner (.intro-single with subtle eyebrow badge + breadcrumb), featured image
 * (.post-thumb), .post-meta with sole <h1>, and 2-column .row (.col-md-8 +
 * .col-md-4).
 */
async function unifyBlogTemplates() {
    const B = require('./tools/blog-render.js');
    const { parse } = require('node-html-parser');
    const sharp = require('sharp');
    const pages = collectPages();

    const HOME_LBL = { en: 'Home', tr: 'Ana Sayfa', de: 'Startseite' };
    const SEARCH_LBL = {
        en: { title: 'Search', placeholder: 'Search for...' },
        tr: { title: 'Ara', placeholder: 'Blogda ara...' },
        de: { title: 'Suche', placeholder: 'Suchen...' },
    };
    const RECENT_LBL = { en: 'Recent Posts', tr: 'Son Yazılar', de: 'Neueste Beiträge' };
    const TAGS_LBL = { en: 'Tags', tr: 'Etiketler', de: 'Schlagwörter' };

    const dimCache = new Map();
    const getDim = async (relPath) => {
        if (dimCache.has(relPath)) return dimCache.get(relPath);
        try {
            const m = await sharp(relPath).metadata();
            const d = { width: m.width || 1536, height: m.height || 1024 };
            dimCache.set(relPath, d);
            return d;
        } catch {
            return { width: 1536, height: 1024 };
        }
    };

    let unified = 0;
    for (const [file, meta] of pages) {
        if (NOT_ARTICLES.has(file)) continue;
        const html = await readFileAsync(file, 'utf8');
        const root = parse(html);

        const htmlEl = root.querySelector('html');
        if (htmlEl) htmlEl.setAttribute('lang', meta.lang);

        const bodyEl = root.querySelector('body');
        if (bodyEl && !bodyEl.getAttribute('id')) bodyEl.setAttribute('id', 'page-top');

        const head = root.querySelector('head');
        if (head) {
            // Remove legacy inline <style> tags on blog post pages so all blog
            // pages rely on the unified stylesheet.
            head.querySelectorAll('style').forEach((s) => s.remove());
            if (!head.querySelector('link[href*="bootstrap.min.css"]')) {
                const styleLink = head.querySelector('link[href*="style.min.css"]');
                const bootTag = '<link href="lib/bootstrap/css/bootstrap.min.css" rel="stylesheet">';
                if (styleLink) styleLink.insertAdjacentHTML('beforebegin', bootTag);
                else head.insertAdjacentHTML('beforeend', bootTag);
            }
        }

        // Ensure #mainNav has the collapsible menu container and hamburger button
        // so normaliseNavigation, updateI18nHeadsAndToggle and applyThemeSystem
        // can populate every article's navbar.
        const navContainer = root.querySelector('#mainNav .container');
        if (navContainer && !navContainer.querySelector('#navbarDefault')) {
            navContainer.insertAdjacentHTML('beforeend',
                '<button class="collapsed navbar-toggler" type="button" aria-label="Toggle navigation" aria-controls="navbarDefault" aria-expanded="false" data-target="#navbarDefault" data-toggle="collapse"><span></span> <span></span> <span></span></button>' +
                '<div class="collapse justify-content-end navbar-collapse" id="navbarDefault"><ul class="navbar-nav"></ul></div>'
            );
        } else if (navContainer && !navContainer.querySelector('.navbar-toggler')) {
            const collapse = navContainer.querySelector('#navbarDefault');
            const togglerHtml = '<button class="collapsed navbar-toggler" type="button" aria-label="Toggle navigation" aria-controls="navbarDefault" aria-expanded="false" data-target="#navbarDefault" data-toggle="collapse"><span></span> <span></span> <span></span></button>';
            if (collapse) collapse.insertAdjacentHTML('beforebegin', togglerHtml);
            else navContainer.insertAdjacentHTML('beforeend', togglerHtml);
        }

        // .intro-single used to be a 280px photo banner (the same artwork on
        // every article) with a "Blog · AI" badge, and on phones it filled the
        // whole first screen without the article title. It is now a one-line
        // breadcrumb, so the <h1> is the first thing a reader sees.
        const introSingle = root.querySelector('.intro-single');
        const homeLabel = HOME_LBL[meta.lang] || HOME_LBL.en;
        const introInner =
            `<div class="container">` +
                `<ol class="breadcrumb">` +
                    `<li class="breadcrumb-item"><a href="${HOME[meta.lang]}">${B.esc(homeLabel)}</a></li>` +
                    `<li class="breadcrumb-item"><a href="${BLOG_INDEX[meta.lang]}">Blog</a></li>` +
                    `<li class="breadcrumb-item active" aria-current="page">${B.esc(meta.title)}</li>` +
                `</ol>` +
            `</div>`;

        if (introSingle) {
            introSingle.setAttribute('class', 'intro-single');
            introSingle.removeAttribute('style');
            introSingle.set_content(introInner);
        }

        // Normalize .blog-wrapper columns (.col-lg-8.col-md-12 -> .col-md-8, .col-md-12.col-lg-4 -> .col-md-4)
        const blogWrapper = root.querySelector('.blog-wrapper');
        if (blogWrapper) {
            const box = blogWrapper.querySelector('.post-box');
            if (box && box.parentNode) {
                box.parentNode.setAttribute('class', 'col-md-8');
            }
            const legacySide = blogWrapper.querySelector('.col-lg-4');
            if (legacySide) {
                legacySide.setAttribute('class', 'col-md-4');
            }

            // Ensure .post-box has .post-meta with <h1 class="article-title"> and .post-thumb
            if (box) {
                let postMeta = box.querySelector('.post-meta');
                if (!postMeta) {
                    const metaHtml =
                        `<div class="post-meta">` +
                            `<h1 class="article-title">${B.esc(meta.title)}</h1>` +
                            `<ul>` +
                                `<li><svg aria-hidden="true" class="icon" fill="none" focusable="false" height="1em" viewBox="0 0 24 24" width="1em" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="2" xmlns="http://www.w3.org/2000/svg"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"></path><circle cx="12" cy="7" r="4"></circle></svg> <span class="tag">Baha Erdoğan</span></li>` +
                                `<li><svg aria-hidden="true" class="icon" fill="none" focusable="false" height="1em" viewBox="0 0 24 24" width="1em" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="2" xmlns="http://www.w3.org/2000/svg"><path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z"></path><line x1="7" x2="7.01" y1="7" y2="7"></line></svg> <span class="tag">${B.esc(meta.categoryLabel || 'Technology')}</span></li>` +
                            `</ul>` +
                        `</div>`;
                    box.insertAdjacentHTML('afterbegin', metaHtml);
                } else {
                    const titleEl = postMeta.querySelector('.article-title, h1, h2');
                    if (titleEl && titleEl.tagName.toLowerCase() !== 'h1') {
                        titleEl.replaceWith(parse(`<h1 class="article-title">${titleEl.innerHTML}</h1>`));
                    }
                }

                let postThumb = box.querySelector('.post-thumb');
                const relImg = (meta.image || '').replace(`${BASE_URL}/`, '');
                const imgFile = relImg && fs.existsSync(relImg) ? relImg : 'img/AgenticAi1.webp';
                const dim = await getDim(imgFile);
                if (!postThumb) {
                    const thumbHtml =
                        `<div class="post-thumb">` +
                            `<img alt="${B.esc(meta.title)}" class="img-fluid" decoding="async" fetchpriority="high" data-no-lazy height="${dim.height}" src="${B.esc(imgFile)}" width="${dim.width}">` +
                        `</div>`;
                    box.insertAdjacentHTML('afterbegin', thumbHtml);
                } else {
                    const img = postThumb.querySelector('img');
                    if (img) {
                        if (!(img.getAttribute('alt') || '').trim()) img.setAttribute('alt', meta.title);
                        img.setAttribute('decoding', 'async');
                        img.setAttribute('fetchpriority', 'high');
                        img.setAttribute('data-no-lazy', '');
                        img.removeAttribute('loading');
                        if (!img.getAttribute('width') || !img.getAttribute('height')) {
                            img.setAttribute('width', String(dim.width));
                            img.setAttribute('height', String(dim.height));
                        }
                    }
                }

                // Title first, picture second: the reader should know what the
                // page is before scrolling past a 1536px illustration.
                const metaNode = box.querySelector('.post-meta');
                const thumbNode = box.querySelector('.post-thumb');
                if (metaNode && thumbNode) {
                    const kids = box.childNodes;
                    if (kids.indexOf(thumbNode) < kids.indexOf(metaNode)) {
                        const thumbHtml = thumbNode.toString();
                        thumbNode.remove();
                        metaNode.insertAdjacentHTML('afterend', thumbHtml);
                    }
                }
            }

            // Ensure .blog-wrapper .row has a .col-md-4 sidebar with Search, Recent Posts, and Tags
            const row = blogWrapper.querySelector('.container > .row');
            const S = SEARCH_LBL[meta.lang] || SEARCH_LBL.en;
            const R = RECENT_LBL[meta.lang] || RECENT_LBL.en;
            const T = TAGS_LBL[meta.lang] || TAGS_LBL.en;
            const defaultTags = meta.lang === 'tr'
                ? ['Yapay Zekâ', 'Makine Öğrenimi', 'Teknoloji', 'Veri Bilimi', 'İnovasyon']
                : meta.lang === 'de'
                    ? ['Künstliche Intelligenz', 'Machine Learning', 'Technologie']
                    : ['Artificial Intelligence', 'Machine Learning', 'Technology', 'Data Science', 'AI'];
            const tagItems = (meta.tags && meta.tags.length ? meta.tags : defaultTags)
                .map((t) => `<li><span class="tag">${B.esc(t)}</span></li>`).join('');
            const searchWidgetHtml =
                `<div class="widget-sidebar sidebar-search">` +
                    `<h3 class="sidebar-title">${B.esc(S.title)}</h3>` +
                    `<div class="sidebar-content"><form id="search-form"><div class="input-group">` +
                        `<input class="form-control" id="search-input" aria-label="${B.esc(S.placeholder)}" placeholder="${B.esc(S.placeholder)}">` +
                        `<span class="input-group-btn"><button class="btn btn-search btn-secondary" type="submit" aria-label="${B.esc(S.title)}"><svg aria-hidden="true" class="icon" fill="none" focusable="false" height="1em" viewBox="0 0 24 24" width="1em" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="2" xmlns="http://www.w3.org/2000/svg"><circle cx="11" cy="11" r="8"></circle><line x1="21" x2="16.65" y1="21" y2="16.65"></line></svg></button></span>` +
                    `</div></form></div>` +
                `</div>`;
            const tagsWidgetHtml =
                `<div class="widget-sidebar widget-tags"><h3 class="sidebar-title">${B.esc(T)}</h3><div class="sidebar-content"><ul>${tagItems}</ul></div></div>`;

            if (row && !row.querySelector('.col-md-4')) {
                const sidebarHtml =
                    `<div class="col-md-4">` +
                        searchWidgetHtml +
                        `<div class="widget-sidebar"><h3 class="sidebar-title">${B.esc(R)}</h3><div class="sidebar-content"><ul class="list-sidebar"></ul></div></div>` +
                        tagsWidgetHtml +
                    `</div>`;
                row.insertAdjacentHTML('beforeend', sidebarHtml);
            } else if (row) {
                const sideCol = row.querySelector('.col-md-4');
                if (sideCol && !sideCol.querySelector('.sidebar-search')) {
                    sideCol.insertAdjacentHTML('afterbegin', searchWidgetHtml);
                }
                if (sideCol && !sideCol.querySelector('.widget-tags')) {
                    const toc = sideCol.querySelector('.widget-toc');
                    if (toc) toc.insertAdjacentHTML('beforebegin', tagsWidgetHtml);
                    else sideCol.insertAdjacentHTML('beforeend', tagsWidgetHtml);
                }
            }
        }

        // Remove legacy template contact form / fake phone number inside article footers
        const footerParalax = root.querySelector('.footer-paralax');
        if (footerParalax) {
            const legacyContact = footerParalax.querySelector('.contact-mf');
            if (legacyContact) {
                const parentContainer = legacyContact.closest('.container');
                if (parentContainer && !parentContainer.querySelector('footer')) parentContainer.remove();
                else legacyContact.remove();
            }
            const credits = footerParalax.querySelector('.credits');
            if (credits) credits.remove();
        }

        // Normalize Leave a Reply & Comments wrapper column classes outside .blog-wrapper
        root.querySelectorAll('.col-md-8.offset-md-2').forEach((el) => {
            el.setAttribute('class', 'col-lg-8 col-md-10 mx-auto');
        });

        await writeFileAsync(file, root.toString(), 'utf8');
        unified++;
    }
    console.log(`  unified blog template structure across ${unified} article pages`);
}

/**
 * Put every string around the article into the article's language.
 *
 * These widgets were hand-copied between pages, so each page carried whatever
 * its donor had: Turkish articles with "Leave a Reply" and "Submit Comment",
 * German ones with "Search" and "Tags", and the Agentic AI series box on the
 * Turkish pages linking to the English articles under English titles. The
 * post-meta was the same story — "Technology" on AI articles, "Economy" on a
 * Turkish page, and a comment count hardcoded to 0 that nothing ever updated.
 */
// The Agentic AI series, in reading order, as translation-group keys.
const SERIES = ['agenticaiexplained', 'agenticaivsgenai', 'agenticaitechdepth', 'typesofagenticai'];

async function localiseArticleChrome() {
    const B = require('./tools/blog-render.js');
    const { parse } = require('node-html-parser');
    const pages = collectPages();

    const L = {
        en: {
            search: 'Search', placeholder: 'Search for...', recent: 'Recent Posts', tags: 'Tags',
            series: 'Follow the Series', part: 'Part', current: 'Current',
            leave: 'Leave a comment', comments: 'Comments', name: 'Name *', email: 'Email *', comment: 'Comment *',
            submit: 'Post comment', ok: 'Your comment has been submitted. Thank you!',
            fail: 'There was an error submitting your comment. Please try again.',
        },
        tr: {
            search: 'Ara', placeholder: 'Blogda ara...', recent: 'Son Yazılar', tags: 'Etiketler',
            series: 'Seriyi Takip Et', part: 'Bölüm', current: 'Bu yazı',
            leave: 'Yorum Yapın', comments: 'Yorumlar', name: 'Ad *', email: 'E-posta *', comment: 'Yorum *',
            submit: 'Yorumu Gönder', ok: 'Yorumunuz gönderildi. Teşekkürler!',
            fail: 'Yorum gönderilirken bir hata oluştu. Lütfen tekrar deneyin.',
        },
        de: {
            search: 'Suche', placeholder: 'Suchen...', recent: 'Neueste Beiträge', tags: 'Schlagwörter',
            series: 'Zur Serie', part: 'Teil', current: 'Aktuell',
            leave: 'Kommentar hinterlassen', comments: 'Kommentare', name: 'Name *', email: 'E-Mail *', comment: 'Kommentar *',
            submit: 'Kommentar senden', ok: 'Dein Kommentar wurde gesendet. Danke!',
            fail: 'Beim Senden deines Kommentars ist ein Fehler aufgetreten. Bitte versuche es erneut.',
        },
    };

    const SERIES_TITLES = new Set(Object.values(L).map((l) => l.series.toLowerCase()));

    const byGroup = new Map();
    for (const [file, meta] of pages) {
        if (NOT_ARTICLES.has(file)) continue;
        byGroup.set(`${groupKeyOf(file)}:${meta.lang}`, meta);
    }


    let touched = 0;
    for (const [file, meta] of pages) {
        if (NOT_ARTICLES.has(file)) continue;
        const l = L[meta.lang] || L.en;
        const root = parse(await readFileAsync(file, 'utf8'));
        const set = (sel, text) => root.querySelectorAll(sel).forEach((n) => n.set_content(B.esc(text)));

        // Byline as one line of text: author, date, reading time. It used to be
        // a person icon and a tag icon around "Baha Erdoğan" and "AI", with no
        // date at all.
        const postMeta = root.querySelector('.post-meta');
        if (postMeta) {
            postMeta.querySelectorAll('ul, .post-meta__line').forEach((n) => n.remove());
            const parts = [`<a href="${HOME[meta.lang]}#about">Baha Erdoğan</a>`];
            if (meta.datePublished) {
                parts.push(`<time datetime="${B.esc(meta.datePublished)}">${B.esc(B.fmtDate(meta.datePublished, meta.lang))}</time>`);
            }
            if (meta.readingTime) parts.push(`<span>${meta.readingTime} ${B.esc(B.t(meta.lang, 'min'))}</span>`);
            postMeta.insertAdjacentHTML('beforeend',
                `<p class="post-meta__line">${parts.join('<span class="post-card__dot" aria-hidden="true">·</span>')}</p>`);
        }

        // A plain GET form to the article list, which filters by ?q=. The script
        // it replaces jumped to the first match, or opened an alert() box.
        const search = root.querySelector('#search-form');
        if (search) {
            search.setAttribute('action', BLOG_INDEX[meta.lang]);
            search.setAttribute('method', 'get');
            search.setAttribute('role', 'search');
        }
        root.querySelectorAll('#search-input').forEach((n) => {
            n.setAttribute('name', 'q');
            n.setAttribute('type', 'search');
            n.setAttribute('required', '');
        });
        set('.sidebar-search .sidebar-title', l.search);
        root.querySelectorAll('#search-input').forEach((n) => {
            n.setAttribute('placeholder', l.placeholder);
            n.setAttribute('aria-label', l.placeholder);
        });
        root.querySelectorAll('.sidebar-search .btn-search').forEach((n) => n.setAttribute('aria-label', l.search));
        set('.widget-tags .sidebar-title', l.tags);
        root.querySelectorAll('.widget-sidebar').forEach((w) => {
            const title = w.querySelector('.sidebar-title');
            if (title && w.querySelector('.list-sidebar') && !SERIES_TITLES.has(title.text.trim().toLowerCase())
                && /recent|son yaz|neueste/i.test(title.text)) title.set_content(B.esc(l.recent));
        });

        // Series box: regenerated from the series list, in this page's language.
        const seriesBox = root.querySelectorAll('.widget-sidebar')
            .find((w) => SERIES_TITLES.has((w.querySelector('.sidebar-title')?.text || '').trim().toLowerCase()));
        const pos = SERIES.indexOf(groupKeyOf(file));
        if (pos >= 0) {
            const items = SERIES.map((key, i) => {
                const m = byGroup.get(`${key}:${meta.lang}`);
                const label = `<strong>${B.esc(l.part)} ${i + 1}:</strong>`;
                if (!m) return `<li>${label}</li>`;
                const badge = i === pos ? ` <span class="badge badge-primary">${B.esc(l.current)}</span>` : '';
                return `<li>${label} <a href="${B.esc(m.file)}">${B.esc(B.displayTitle(m))}</a>${badge}</li>`;
            }).join('');
            const html = `<div class="widget-sidebar"><h3 class="sidebar-title">${B.esc(l.series)}</h3>` +
                `<div class="sidebar-content"><ul class="list-sidebar">${items}</ul></div></div>`;
            if (seriesBox) seriesBox.replaceWith(parse(html));
            else root.querySelector('.widget-tags')?.insertAdjacentHTML('beforebegin', html);
        } else if (seriesBox) {
            seriesBox.remove();
        }

        // "Next in the series: Part 2 compares..." named the part without linking it.
        const nextPart = pos >= 0 && byGroup.get(`${SERIES[pos + 1]}:${meta.lang}`);
        if (nextPart) {
            root.querySelectorAll('.article-content p').forEach((p) => {
                if (!/^(Next in the series|Nächster Teil der Serie|Serinin devamı):/.test(p.text.trim()) || p.querySelector('a')) return;
                p.set_content(p.innerHTML.replace(/(Part|Teil) \d|\d\. bölüm(de)?/, (m) => `<a href="${B.esc(nextPart.file)}">${m}</a>`));
            });
        }

        const form = root.querySelector('#comment-form');
        if (form) {
            const h = form.parentNode.querySelector('h3');
            if (h) h.set_content(B.esc(l.leave));
            set('#comment-success', l.ok);
            set('#comment-error', l.fail);
            set('label[for="comment-name"]', l.name);
            set('label[for="comment-email"]', l.email);
            set('label[for="comment-text"]', l.comment);
            form.querySelectorAll('button[type="submit"]').forEach((b) => b.set_content(B.esc(l.submit)));
        }
        const list = root.querySelector('#comments-container');
        // Read the thread first, then answer it: the form used to sit on top.
        const formWrap = form && form.closest('.container');
        const listWrap = list && list.closest('.container');
        if (formWrap && listWrap && formWrap.parentNode === listWrap.parentNode) {
            const kids = formWrap.parentNode.childNodes;
            if (kids.indexOf(formWrap) < kids.indexOf(listWrap)) {
                formWrap.setAttribute('class', 'container mt-5 mb-5');
                listWrap.setAttribute('class', 'container mt-5');
                const formHtml = formWrap.toString();
                formWrap.remove();
                listWrap.insertAdjacentHTML('afterend', formHtml);
            }
        }
        const listHeading = root.querySelector('#comments-container')?.parentNode.querySelector('h3');
        if (listHeading) listHeading.set_content(B.esc(l.comments));

        await writeFileAsync(file, root.toString(), 'utf8');
        touched++;
    }
    console.log(`  localised sidebar, series box, comment form and post-meta on ${touched} article pages`);
}

/**
 * Article page furniture: table of contents, share links, previous/next and
 * related articles.
 *
 * All four are generated here rather than in the browser, for the same reason
 * the card grids are: they are navigation, so they need to exist for crawlers
 * and for readers whose JS has not run. The only client-side part is the TOC's
 * active-section highlight and the copy-link button, both of which degrade to
 * a plain anchor list and a visible URL if the script never loads.
 */
async function enhanceArticlePages() {
    // Who wrote this, in the author's own words, at the end of every article.
    const AUTHOR = {
        en: { label: 'About the author', more: 'More about me', text: "I'm a computer engineer and AI consultant, and I've been building applied AI systems since 2021. If you spot a mistake here, write to me at <a href=\"mailto:baha@bahaerdogan.com\">baha@bahaerdogan.com</a>." },
        tr: { label: 'Yazar hakkında', more: 'Hakkımda daha fazlası', text: "Bilgisayar mühendisi ve yapay zekâ danışmanıyım, 2021'den beri uygulamalı yapay zekâ sistemleri geliştiriyorum. Yazıda bir hata görürseniz <a href=\"mailto:baha@bahaerdogan.com\">baha@bahaerdogan.com</a> adresine yazın." },
        de: { label: 'Über den Autor', more: 'Mehr über mich', text: 'Ich bin Computeringenieur und KI-Berater und entwickle seit 2021 angewandte KI-Systeme. Wenn dir hier ein Fehler auffällt, schreib mir an <a href="mailto:baha@bahaerdogan.com">baha@bahaerdogan.com</a>.' },
    };
    // Drawn at 64px; the original is a 731px photo.
    const photo = 'img/testimonial-2-160.webp';
    if (!fs.existsSync(photo)) await require('sharp')('img/testimonial-2.webp').resize(160, 160).webp({ quality: 80 }).toFile(photo);

    const B = require('./tools/blog-render.js');
    const { parse } = require('node-html-parser');
    const { categoryLabel } = require('./tools/site-meta.js');

    const LBL = {
        en: { toc: 'On this page', share: 'Share', copy: 'Copy link', copied: 'Link copied', prev: 'Previous', next: 'Next', related: 'Related articles', recent: 'Recent Posts' },
        tr: { toc: 'Bu sayfada', share: 'Paylaş', copy: 'Bağlantıyı kopyala', copied: 'Bağlantı kopyalandı', prev: 'Önceki', next: 'Sonraki', related: 'İlgili yazılar', recent: 'Son Yazılar' },
        de: { toc: 'Auf dieser Seite', share: 'Teilen', copy: 'Link kopieren', copied: 'Link kopiert', prev: 'Zurück', next: 'Weiter', related: 'Verwandte Artikel', recent: 'Neueste Beiträge' },
    };

    // Turkish letters must be mapped before NFD. `ı` (U+0131) has no canonical
    // decomposition, so stripping combining marks leaves it intact, and the
    // ASCII filter then deletes it outright: "Ağırlık ve Ölçüm" became
    // "ag-rl-k-ve-olcum". `İ` decomposes to "I" + a dot above, which is worse —
    // the dot survives as a separator. Both are pre-mapped here.
    const TR_MAP = { 'ı': 'i', 'İ': 'i', 'ğ': 'g', 'Ğ': 'g', 'ş': 's', 'Ş': 's',
                     'ç': 'c', 'Ç': 'c', 'ö': 'o', 'Ö': 'o', 'ü': 'u', 'Ü': 'u',
                     'ä': 'a', 'Ä': 'a', 'ß': 'ss' };
    const slug = (s) => s
        .replace(/[ıİğĞşŞçÇöÖüÜäÄß]/g, (c) => TR_MAP[c] || c)
        .toLowerCase()
        .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60);

    let touched = 0;

    for (const lang of ['en', 'tr', 'de']) {
        const posts = B.collectPosts(lang);
        if (posts.length < 2) continue;
        const dims = await B.probeDims(posts);
        const recentPosts = posts.slice(0, 6);

        // Also include noindexed articles of this language for sidebar/recent-post cleanup
        const allLangFiles = glob.sync('*.html').filter((f) => !NOT_ARTICLES.has(f) && langOf(f) === lang);

        for (const file of allLangFiles) {
            const idx = posts.findIndex((p) => p.file === file);
            const post = idx >= 0 ? posts[idx] : readMeta(file, await readFileAsync(file, 'utf8'));
            const html = await readFileAsync(file, 'utf8');
            const root = parse(html);

            const box = root.querySelector('.post-box');
            if (!box) continue;

            // Some legacy DE pages shipped a second .col-md-4 with a duplicate
            // search/archive sidebar. Keep the first column (TOC lands here) and
            // drop any extras so the layout does not stack two sidebars.
            const articleRow = box.parentNode?.parentNode;
            if (articleRow) {
                const sideCols = articleRow.querySelectorAll(':scope > .col-md-4');
                for (let j = 1; j < sideCols.length; j++) sideCols[j].remove();
            }

            const sidebar = root.querySelector('.col-md-4');
            const L = LBL[lang] || LBL.en;
            const A = AUTHOR[lang];

            if (sidebar) {
                // Remove duplicate "Archives" widget and trim "Recent Post" to 5 newest items
                const widgets = sidebar.querySelectorAll('.widget-sidebar');
                for (const w of widgets) {
                    const titleEl = w.querySelector('.sidebar-title, .w-title');
                    const tText = (titleEl?.text || '').trim().toLowerCase();
                    if (tText === 'archives' || tText === 'arşiv' || tText === 'archiv') {
                        w.remove();
                    } else if (
                        tText === 'recent post' ||
                        tText === 'recent posts' ||
                        tText === 'son yazılar' ||
                        tText === 'neueste beiträge'
                    ) {
                        if (titleEl) titleEl.set_content(B.esc(L.recent));
                        const ul = w.querySelector('.list-sidebar');
                        if (ul) {
                            ul.set_content(
                                recentPosts.filter((rp) => rp.file !== file).slice(0, 5)
                                    .map((rp) => `<li><a href="${B.esc(rp.file)}">${B.esc(B.displayTitle(rp))}</a></li>`)
                                    .join('')
                            );
                        }
                    }
                }
            }

            // --- Stable heading ids, then the TOC built from them ---
            let heads = box.querySelectorAll('h2, h3');
            if (heads.length < 3) heads = box.querySelectorAll('h2, h3, h4');
            const seen = new Set();
            const items = [];
            for (const h of heads) {
                const text = h.text.replace(/\s+/g, ' ').trim();
                if (!text) continue;
                let id = h.getAttribute('id') || slug(text);
                while (seen.has(id)) id += '-x';
                seen.add(id);
                h.setAttribute('id', id);
                items.push({ id, text, level: h.tagName.toLowerCase() === 'h4' ? 'h3' : h.tagName.toLowerCase() });
            }

            if (sidebar) {
                const existing = sidebar.querySelector('.widget-toc');
                if (existing) existing.remove();
                if (items.length >= 2) {
                    const toc = `<div class="widget-sidebar widget-toc">` +
                        `<h3 class="w-title">${B.esc(L.toc)}</h3>` +
                        `<nav aria-label="${B.esc(L.toc)}"><ul class="toc-list">` +
                        items.map((it) => `<li class="toc-item toc-item--${it.level}"><a href="#${B.esc(it.id)}">${B.esc(it.text)}</a></li>`).join('') +
                        `</ul></nav></div>`;
                    // Place TOC as the last widget in .col-md-4 so static widgets
                    // above it scroll naturally and never collide with the sticky TOC.
                    sidebar.insertAdjacentHTML('beforeend', toc);
                }
            }

            // On a phone the sidebar lands after the article, so the sidebar TOC
            // is hidden there (css/style.css). The same list goes above the text
            // as a closed <details>, shown only below 768px.
            box.querySelectorAll('.toc-inline').forEach((n) => n.remove());
            const content = box.querySelector('.article-content');
            if (content && items.length >= 2) {
                content.insertAdjacentHTML('beforebegin',
                    `<details class="toc-inline"><summary>${B.esc(L.toc)}</summary>` +
                    `<nav aria-label="${B.esc(L.toc)}"><ul class="toc-list">` +
                    items.map((it) => `<li class="toc-item toc-item--${it.level}"><a href="#${B.esc(it.id)}">${B.esc(it.text)}</a></li>`).join('') +
                    `</ul></nav></details>`);
            }

            // --- Share links. No tracking scripts, just URLs. ---
            const shareUrl = encodeURIComponent(post.url);
            const shareText = encodeURIComponent(B.displayTitle(post));
            const shareBlock = `<div class="post-share">` +
                `<span class="post-share__label">${B.esc(L.share)}</span>` +
                `<a class="post-share__btn" href="https://www.linkedin.com/sharing/share-offsite/?url=${shareUrl}" target="_blank" rel="noopener noreferrer" aria-label="LinkedIn">` +
                    `<svg class="icon" viewBox="0 0 24 24" width="1em" height="1em" fill="currentColor" aria-hidden="true" focusable="false"><path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433a2.062 2.062 0 0 1-2.063-2.065 2.064 2.064 0 1 1 2.063 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z"/></svg>` +
                `</a>` +
                `<a class="post-share__btn" href="https://twitter.com/intent/tweet?url=${shareUrl}&amp;text=${shareText}" target="_blank" rel="noopener noreferrer" aria-label="X">` +
                    `<svg class="icon" viewBox="0 0 24 24" width="1em" height="1em" fill="currentColor" aria-hidden="true" focusable="false"><path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/></svg>` +
                `</a>` +
                `<button type="button" class="post-share__btn post-share__copy" data-url="${B.esc(post.url)}" data-copied="${B.esc(L.copied)}" aria-label="${B.esc(L.copy)}">` +
                    `<svg class="icon" viewBox="0 0 24 24" width="1em" height="1em" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>` +
                `</button>` +
            `</div>`;

            const oldShare = box.querySelector('.post-share');
            if (oldShare) oldShare.replaceWith(parse(shareBlock));
            else box.insertAdjacentHTML('beforeend', shareBlock);

            root.querySelectorAll('.post-author, .post-nav, .post-related').forEach((n) => n.remove());
            box.insertAdjacentHTML('beforeend',
                `<aside class="post-author" aria-label="${B.esc(A.label)}">` +
                    `<img class="post-author__photo" src="img/testimonial-2-160.webp" alt="" width="160" height="160" loading="lazy" decoding="async">` +
                    `<p><strong>Baha Erdoğan</strong><br>${A.text} ` +
                    `<a href="${HOME[lang]}#about">${A.more}</a></p>` +
                `</aside>`);

            if (idx >= 0) {
                // --- Previous / next in time: "next" is the newer article ---
                // It used to follow the newest-first list, so Part 1 of the
                // agentic AI series named Part 2 as the previous article. The
                // series keeps its own order whatever the dates say.
                const at = SERIES.indexOf(groupKeyOf(file));
                const part = (i) => posts.find((p) => SERIES[i] && groupKeyOf(p.file) === SERIES[i]);
                const prev = (at > 0 && part(at - 1)) || posts[idx + 1];
                const next = (at >= 0 && part(at + 1)) || posts[idx - 1];
                const navLink = (p, dir, label) => p
                    ? `<a class="post-nav__link post-nav__link--${dir}" href="${B.esc(p.file)}" rel="${dir}">` +
                          `<span class="post-nav__dir">${B.esc(label)}</span>` +
                          `<span class="post-nav__title">${B.esc(B.displayTitle(p))}</span>` +
                      `</a>`
                    : `<span class="post-nav__link post-nav__link--empty"></span>`;
                const navBlock = `<nav class="post-nav" aria-label="${B.esc(L.prev)} / ${B.esc(L.next)}">` +
                    navLink(prev, 'prev', L.prev) + navLink(next, 'next', L.next) + `</nav>`;

                // --- Related: ranked by shared tags, then category, then recency ---
                const related = B.relatedTo(post, posts, 3);
                const relatedBlock = related.length
                    ? `<section class="post-related" aria-labelledby="related-h">` +
                          `<h2 class="post-related__title" id="related-h">${B.esc(L.related)}</h2>` +
                          `<div class="post-grid post-grid--related">` +
                          related.map((p) => B.renderCard(p, lang, { dims })).join('') +
                          `</div></section>`
                    : '';

                const col = box.parentNode;
                col.insertAdjacentHTML('beforeend', navBlock);
                // Place Related Articles outside the 2-column .row so the right
                // sidebar stops at the end of the article text and Related Articles
                // spans the full container width in a 3-column grid.
                const row = col.parentNode;
                if (relatedBlock && row) {
                    row.insertAdjacentHTML('afterend', relatedBlock);
                }
            }

            let out = root.toString();
            if (!/js\/article-extras\.min\.js/.test(out)) {
                out = out.replace(/<\/body>/i, '<script defer="defer" src="js/article-extras.min.js"></script></body>');
            }
            await writeFileAsync(file, out, 'utf8');
            touched++;
        }
    }

    console.log(`  enhanced ${touched} article pages (TOC, share, prev/next, related)`);
}

/**
 * Theme system: font preload, the FOUC-free theme bootstrap, and the nav toggle.
 *
 * The bootstrap has to be inline and synchronous in <head>. Deferring it — or
 * moving it to an external file — means the browser paints the light theme,
 * then repaints dark once the script runs, which is a full-page flash on every
 * navigation for anyone using dark mode. It is deliberately the only inline
 * script added here; generateCSP() runs afterwards and hashes it automatically.
 */
async function applyThemeSystem() {
    const { parse } = require('node-html-parser');

    // Kept on one line: this string is hashed into the CSP, so any whitespace
    // change invalidates the hash. generateCSP() recomputes it each build.
    const BOOTSTRAP = `(function(){try{var t=localStorage.getItem('theme');`
        + `if(t==='dark'||t==='light'){document.documentElement.setAttribute('data-theme',t);}}catch(e){}})();`;

    const TOGGLE = '<button type="button" class="theme-toggle" aria-pressed="false" aria-label="Switch to dark theme">'
        + '<svg class="icon theme-toggle__moon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="1em" height="1em" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>'
        + '<svg class="icon theme-toggle__sun" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="1em" height="1em" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><circle cx="12" cy="12" r="5"/><path d="M12 1v2M12 21v2M4.22 4.22l1.42 1.42M18.36 18.36l1.42 1.42M1 12h2M21 12h2M4.22 19.78l1.42-1.42M18.36 5.64l1.42-1.42"/></svg>'
        + '</button>';

    let touched = 0;

    for (const file of glob.sync('*.html')) {
        const html = await readFileAsync(file, 'utf8');
        const root = parse(html);
        const head = root.querySelector('head');
        if (!head) continue;

        let changed = false;

        // Preload only the latin subset. latin-ext is Turkish-only and is
        // fetched on demand by unicode-range; preloading it would download
        // 74 KB that an English page never draws a glyph from.
        // Inter was replaced by Source Serif 4 (text) and IBM Plex Mono (dates
        // and labels). Only the serif's latin file is preloaded: it is the one
        // every page paints its first line with.
        root.querySelectorAll('link[rel="preload"][href*="lib/fonts/inter-"]').forEach((l) => {
            l.remove();
            changed = true;
        });
        if (!root.querySelector('link[href*="source-serif-4-latin-wght-normal"]')) {
            head.insertAdjacentHTML('afterbegin',
                '<link rel="preload" href="lib/fonts/source-serif-4-latin-wght-normal.woff2" as="font" type="font/woff2" crossorigin>');
            changed = true;
        }

        // Bootstrap must run before the stylesheet paints, so it goes first.
        //
        // Guarded by a marker attribute, never by the script's own source text.
        // The first version of this tested for `localStorage.getItem('theme')`,
        // but html-minifier rewrites the literal to double quotes, so the guard
        // stopped matching after the first build and a fresh copy was appended
        // every run — 2 bootstraps, then 4. Attributes survive minification.
        //
        // Existing copies are removed first, so a tree that already accumulated
        // duplicates is repaired by the next build rather than needing a manual
        // pass.
        // Matched two ways: by marker (current form) and by content (copies the
        // earlier, unmarked version left behind, in either quoting style).
        const priorInits = root.querySelectorAll('script').filter((n) =>
            n.hasAttribute('data-theme-init') ||
            (!n.getAttribute('src') && /localStorage\.getItem\(.theme.\)/.test(n.text)));

        priorInits.forEach((n) => n.remove());
        head.insertAdjacentHTML('afterbegin', `<script data-theme-init>${BOOTSTRAP}</script>`);
        if (priorInits.length !== 1) changed = true;

        // Browser chrome matches the page. Every page but the homepage still
        // carried the old template's bright blue.
        const THEME_COLOR = '<meta name="theme-color" content="#f7f5f0" media="(prefers-color-scheme: light)">'
            + '<meta name="theme-color" content="#151513" media="(prefers-color-scheme: dark)">';
        const colors = root.querySelectorAll('meta[name="theme-color"]');
        if (colors.length !== 2 || !colors.every((n) => n.getAttribute('media'))) {
            colors.forEach((n) => n.remove());
            root.querySelector('meta[name="viewport"]').insertAdjacentHTML('afterend', THEME_COLOR);
            changed = true;
        }

        // Toggle sits beside the hamburger rather than inside the collapse, so
        // it stays reachable on mobile without opening the menu.
        const toggler = root.querySelector('.navbar-toggler');
        if (toggler && !root.querySelector('.theme-toggle')) {
            toggler.insertAdjacentHTML('beforebegin', TOGGLE);
            changed = true;
        }

        // Per-page <style> blocks sit after the external stylesheet, so at equal
        // specificity they win — `section.blog-grid { background: #f5f5f5 }` was
        // painting a light slab behind the whole card grid in dark mode, and no
        // amount of extra rules in style.css could override it without an
        // !important arms race. The declarations are rewritten to tokens at the
        // source instead, so they follow the theme like everything else.
        const SURFACE_MAP = [
            [/background(-color)?:\s*#f5f5f5\b/gi, 'background$1: var(--surface-page)'],
            [/background(-color)?:\s*#f8f9fa\b/gi, 'background$1: var(--surface-sunken)'],
            [/background(-color)?:\s*(#fff(fff)?|white)\b/gi, 'background$1: var(--surface)'],
        ];

        for (const styleEl of root.querySelectorAll('style')) {
            let css = styleEl.text;
            if (!css || !/background/i.test(css)) continue;
            const before = css;
            // Skip gradients: their stops are brand colours, not surfaces.
            css = css.split(/(?=[^{}]*\{)/).map((rule) =>
                /gradient\(/i.test(rule) ? rule : SURFACE_MAP.reduce((acc, [re, to]) => acc.replace(re, to), rule)
            ).join('');
            if (css !== before) { styleEl.set_content(css); changed = true; }
        }

        let out = root.toString();
        if (!/js\/theme-toggle\.min\.js/.test(out)) {
            out = out.replace(/<\/body>/i, '<script defer="defer" src="js/theme-toggle.min.js"></script></body>');
            changed = true;
        }

        if (changed) { await writeFileAsync(file, out, 'utf8'); touched++; }
    }

    console.log(`  theme system applied to ${touched} pages`);
}

/**
 * Homepage header: name, one sentence, contact links, then the artwork as a
 * short band.
 *
 * The page used to open on a full-screen copy of the artwork with the name in
 * the middle and Typed.js cycling "Computer Engineer, AI/ML Engineer, Problem
 * Solver". On a phone that was a whole screen with no words on it. Now the
 * first thing on the page is text, and the latest posts follow it.
 *
 * Idempotent: once `.home-head` exists the step does nothing.
 */
/**
 * The Turkish and German homepages.
 *
 * The site introduced its author only in English, so a Turkish or German search
 * for the name had no page in that language to land on, and "Türkçe" on the
 * homepage opened the article list. Both pages are rebuilt from index.html on
 * every build, so the layout has one source; only the text below differs.
 * The English text lives in index.html itself.
 */
async function ensureHomePages() {
    const { parse } = require('node-html-parser');
    const MAIL = '<a href="mailto:baha@bahaerdogan.com">baha@bahaerdogan.com</a>';
    const TEXT = {
        tr: {
            title: 'Baha Erdoğan | Yapay Zekâ ve Bilgisayar Mühendisi',
            description: 'Baha Erdoğan, bilgisayarlı görüden dil modellerine uygulamalı yapay zekâ sistemleri geliştiren bir bilgisayar mühendisi. Yapay zekâ, teknoloji, tarih ve ekonomi yazıları.',
            skip: 'Ana içeriğe atla',
            lede: 'Bilgisayar mühendisiyim. Riga Teknik Üniversitesi\'nde Baxter robotu için derin öğrenme, Huawei\'nin yapay zekâ Ar-Ge ekibinde dil ve görü modelleri üzerine çalıştım. Uygulamalı yapay zekâ sistemleri, otomasyon çözümleri, robotik projeleri, nöron mimarisi üzerine çalışıyorum. Burada yapay zekâ, teknoloji, tarih ve ekonomi üzerine Türkçe, İngilizce ve Almanca yazıyorum.',
            latest: 'Son yazılar', all: 'Tüm yazılar',
            aboutTitle: 'Hakkımda',
            about: [
                "Bilgisayar mühendisiyim ve 2021'den beri uygulamalı yapay zekâ sistemleri geliştiriyorum. İlki, büyük dil modelleri yaygınlaşmadan önce tek başıma yaptığım metin özetleme sitesi Toolongtoread.com'du. Bahçeşehir Üniversitesi'nde Bilgisayar Mühendisliği okudum, İşletme yan dalı yaptım. Testinium, GroupM ve Halkbank'ta staj yaptım; 2023'te Riga Teknik Üniversitesi'nde Baxter robotu için derin öğrenme üzerine çalıştım.",
                "2024'ten 2025'e kadar Huawei'nin İstanbul'daki yapay zekâ Ar-Ge ekibinde bilgisayarlı görü ve dil modelleri üzerine çalıştım. Ekibin projeleri arasında bugün Birleşik Arap Emirlikleri hükûmetinin kullandığı bir kimlik kartı doğrulama sistemi ve Atina Limanı'nda trafik, yangın ve güvenlik takibi için bilgisayarlı görü vardı. 2025'ten beri AkademiSa'da yapay zekâ ve yazılım danışmanıyım; erken aşama girişimlerin fikirden çalışan bir ürüne ulaşmasına yardım ediyorum.",
                "Bu sitede yapay zekâ, teknoloji, tarih ve ekonomi üzerine Türkçe, İngilizce ve Almanca yazıyorum. İş dışında TOG ve TEMA'da gönüllüyüm, YouTube'da yazılım ve yapay zekâ videoları çekiyorum.",
            ],
            contactTitle: 'İletişim',
            contact: `Bana ${MAIL} adresinden veya formdan yazabilirsiniz. İstanbul ve Antalya'dayım.`,
            name: 'Ad *', email: 'E-posta *', subject: 'Konu *', message: 'Mesaj *', send: 'Mesajı gönder',
            sent: 'Mesajınız gönderildi. Teşekkürler!',
        },
        de: {
            title: 'Baha Erdoğan | KI- und Computeringenieur',
            description: 'Baha Erdoğan ist Computeringenieur und entwickelt angewandte KI-Systeme, von Computer Vision bis zu Sprachmodellen. Artikel über KI, Technologie, Geschichte und Wirtschaft.',
            skip: 'Zum Hauptinhalt springen',
            lede: 'Ich bin Computeringenieur. An der Technischen Universität Riga habe ich an Deep Learning für den Roboter Baxter gearbeitet, im KI-Forschungs- und Entwicklungsteam von Huawei an Sprach- und Bildmodellen. Ich arbeite an angewandten KI-Systemen, Automatisierungslösungen, Robotikprojekten und neuronalen Architekturen. Hier schreibe ich über KI, Technologie, Geschichte und Wirtschaft, auf Deutsch, Englisch und Türkisch.',
            latest: 'Neueste Artikel', all: 'Alle Artikel',
            aboutTitle: 'Über mich',
            about: [
                'Ich bin Computeringenieur und entwickle seit 2021 angewandte KI-Systeme. Angefangen hat es mit Toolongtoread.com, einer Website zum Zusammenfassen von Texten, die ich allein gebaut habe, bevor große Sprachmodelle in aller Munde waren. Studiert habe ich Computer Engineering an der Bahçeşehir-Universität, mit Betriebswirtschaft im Nebenfach. Praktika habe ich bei Testinium, GroupM und der Halkbank gemacht, und 2023 habe ich an der Technischen Universität Riga an Deep Learning für den Baxter-Roboter gearbeitet.',
                'Von 2024 bis 2025 war ich im KI-Forschungs- und Entwicklungsteam von Huawei in Istanbul und habe an Computer Vision und Sprachmodellen gearbeitet. Zu den Projekten des Teams gehörten ein System zur Prüfung von Ausweisen, das heute die Regierung der Vereinigten Arabischen Emirate einsetzt, und Computer Vision zur Überwachung von Verkehr, Bränden und Sicherheit im Hafen von Athen. Seit 2025 bin ich Berater für KI und Software bei AkademiSa und begleite junge Start-ups von der Idee bis zum funktionierenden Produkt.',
                'Auf dieser Website schreibe ich über KI, Technologie, Geschichte und Wirtschaft, auf Deutsch, Englisch und Türkisch. Neben der Arbeit engagiere ich mich ehrenamtlich bei TOG und TEMA und mache auf YouTube Videos über Software und KI.',
            ],
            contactTitle: 'Kontakt',
            contact: `Schreib mir an ${MAIL} oder über das Formular. Ich lebe in Istanbul und Antalya.`,
            name: 'Name *', email: 'E-Mail *', subject: 'Betreff *', message: 'Nachricht *', send: 'Nachricht senden',
            sent: 'Deine Nachricht wurde gesendet. Danke!',
        },
    };

    const source = await readFileAsync(HOME.en, 'utf8');
    for (const [lang, t] of Object.entries(TEXT)) {
        const root = parse(source);
        // A selector that stops matching must fail the build, not leave English
        // text on a Turkish page.
        const need = (sel) => {
            const n = root.querySelector(sel);
            if (!n) throw new Error(`${HOME[lang]}: "${sel}" not found in index.html`);
            return n;
        };
        need('html').setAttribute('lang', lang);
        need('title').set_content(t.title);
        need('meta[name="description"]').setAttribute('content', t.description);
        root.querySelector('meta[name="keywords"]')?.remove();
        need('.skip-nav a').set_content(t.skip);
        need('.home-head__lede').set_content(t.lede);
        need('#blog .title-a').set_content(t.latest);
        const more = need('#blog .section-head__more');
        more.set_content(t.all);
        more.setAttribute('href', BLOG_INDEX[lang]);
        need('.about-me').set_content(`<h2 class="title-left">${t.aboutTitle}</h2>` + t.about.map((p) => `<p>${p}</p>`).join(''));
        need('.contact-intro').set_content(`<h2 class="title-left">${t.contactTitle}</h2><p>${t.contact}</p>`);
        for (const f of ['name', 'email', 'subject', 'message']) need(`#contact-form label[for="${f}"]`).set_content(t[f]);
        need('#contact-form button[type="submit"]').set_content(t.send);
        need('#sendmessage').set_content(t.sent);
        await writeFileAsync(HOME[lang], root.toString(), 'utf8');
    }
}

const HOME_BAND_IMG = { src: 'img/hero-home.webp', width: 1536, height: 1024 };

async function renderHomeHeader() {
    const { parse } = require('node-html-parser');
    const file = 'index.html';
    if (!fs.existsSync(file)) return;

    const root = parse(await readFileAsync(file, 'utf8'));
    if (root.querySelector('.home-head')) return;
    const intro = root.querySelector('.intro');
    if (!intro) return;

    intro.replaceWith(parse(
        '<header class="home-head" id="home"><div class="container">' +
            '<h1 class="home-head__name">Baha Erdoğan</h1>' +
            "<p class=\"home-head__lede\">I'm a computer engineer. I worked on deep learning for the Baxter robot at Riga Technical University, and on language and vision models in Huawei's AI R&amp;D team. I work on applied AI systems, automation solutions, robotics projects and neural architectures. I write here about AI, technology, history and economics, in English, Turkish and German.</p>" +
            '<p class="home-head__links">' +
                '<a href="mailto:baha@bahaerdogan.com">baha@bahaerdogan.com</a>' +
                '<a href="https://www.linkedin.com/in/bahaerdogan/" rel="noopener noreferrer" target="_blank">LinkedIn</a>' +
                '<a href="https://github.com/bahaerdogan" rel="noopener noreferrer" target="_blank">GitHub</a>' +
                '<a href="https://www.youtube.com/@bahaerdogan" rel="noopener noreferrer" target="_blank">YouTube</a>' +
            '</p>' +
            '<div class="home-band">' +
                `<img src="${HOME_BAND_IMG.src}" alt="" width="${HOME_BAND_IMG.width}" height="${HOME_BAND_IMG.height}" fetchpriority="high" decoding="async">` +
            '</div>' +
        '</div></header>'
    ));

    // The full-screen hero needed its image preloaded; a band below the text
    // does not, and the mobile portrait crop is no longer used at all.
    root.querySelectorAll('link[rel="preload"][as="image"]')
        .filter((l) => /hero-home\.webp|mainphotomobile/.test(l.getAttribute('href') || ''))
        .forEach((l) => l.remove());

    // Latest writing comes straight after the header, before "About".
    const blog = root.querySelector('#blog');
    const about = root.querySelector('#about');
    if (blog && about) {
        const html = blog.toString();
        blog.remove();
        about.insertAdjacentHTML('beforebegin', html);
    }

    await writeFileAsync(file, root.toString(), 'utf8');
    console.log('  homepage header rendered');
}

/**
 * The homepage band is the LCP image, and it was the one picture on the site
 * served at a single size: the full 1536px, 449 KB file, even into a 345px-wide
 * strip on a phone. It gets the same -480/-960/-1440 variants as the post
 * images. Runs every build (renderHomeHeader only runs once), so a replaced
 * artwork regenerates its variants.
 */
// A little under the real widths (511 and 428px beside the text, 510 and 345px
// above it), so that sharp screens settle for the 960 file. The folders below
// use that same file (css/style.css), so it is downloaded once.
const HOME_BAND_SIZES = '(min-width: 992px) 480px, (min-width: 768px) 690px, (min-width: 576px) 480px, 320px';

async function responsiveHomeBand() {
    const { parse } = require('node-html-parser');
    const B = require('./tools/blog-render.js');
    const file = HOME.en; // the other homepages are copies of it
    if (!fs.existsSync(file)) return;

    const html = await readFileAsync(file, 'utf8');
    const root = parse(html);
    const img = root.querySelector('.home-band img');
    if (!img) return;

    const dims = (await B.probeDims([{ file: 'band', image: img.getAttribute('src') }])).band;
    if (!dims || !dims.srcset) return;

    img.setAttribute('srcset', dims.srcset.split(', ').filter((s) => /-(960|1440)\.webp /.test(s)).join(', '));
    img.setAttribute('sizes', HOME_BAND_SIZES);

    const out = root.toString();
    if (out !== html) {
        await writeFileAsync(file, out, 'utf8');
        console.log('  homepage band: srcset added');
    }
}

/**
 * Fill the four folders on the homepages. index.html holds the skeleton; the
 * labels, counts, pictures and the list of works come from tools/home-folders.js
 * in the language of the page.
 */
async function renderHomeFolders() {
    const { parse } = require('node-html-parser');
    const B = require('./tools/blog-render.js');
    const F = require('./tools/home-folders.js');

    for (const [lang, file] of Object.entries(HOME)) {
        const root = parse(await readFileAsync(file, 'utf8'));
        const fill = (sel, inner) => {
            const n = root.querySelector(sel);
            if (!n) throw new Error(`${file}: "${sel}" not found`);
            n.set_content(inner);
        };
        const posts = B.collectPosts(lang);
        const dims = await B.probeDims(posts);

        fill('.folder-shapes', F.renderShapes());
        for (const id of F.FOLDERS) fill(`.folder--${id}`, F.renderFolder(id, lang, { posts, dims }));
        fill('#work', F.renderWorks(lang));
        fill('.folder-note', F.renderNote(lang));
        await writeFileAsync(file, root.toString(), 'utf8');
    }
    console.log(`  homepage folders: ${F.WORKS.length} works`);
}

/**
 * Every article opens on its illustration, the page's LCP image, and it was
 * served at full size everywhere: 300-560 KB into a 345px column on a phone,
 * while the -480/-960/-1440 variants the blog cards use sat next to it unused.
 *
 * Column widths measured in the browser (Bootstrap container, .col-md-8):
 * 730px from 1200, 610px from 992, 450px from 768, 510px from 576, and the
 * viewport minus the 15px gutters below that.
 */
const ARTICLE_HERO_SIZES = '(min-width: 1200px) 730px, (min-width: 992px) 610px, ' +
    '(min-width: 768px) 450px, (min-width: 576px) 510px, calc(100vw - 30px)';

async function responsiveArticleHeroes() {
    const { parse } = require('node-html-parser');
    const B = require('./tools/blog-render.js');
    let changed = 0;

    for (const file of glob.sync('*.html')) {
        if (NOT_ARTICLES.has(file)) continue;
        const html = await readFileAsync(file, 'utf8');
        const root = parse(html);
        const img = root.querySelector('.post-thumb img');
        const src = img && img.getAttribute('src');
        if (!src || /^https?:/i.test(src)) continue;

        const dims = (await B.probeDims([{ file, image: src }]))[file];
        if (!dims || !dims.srcset) continue;

        img.setAttribute('srcset', dims.srcset);
        img.setAttribute('sizes', ARTICLE_HERO_SIZES);

        const out = root.toString();
        if (out !== html) {
            await writeFileAsync(file, out, 'utf8');
            changed++;
        }
    }
    if (changed) console.log(`  article heroes: srcset updated on ${changed} page(s)`);
}

// Optimize and minify HTML files
async function optimizeHTML() {
    const htmlFiles = glob.sync('*.html');
    
    const results = await Promise.all(htmlFiles.map(async (file) => {
        try {
            let html = await readFileAsync(file, 'utf8');

            // Site-wide: prefer WebP footer background
            html = html.replace(/background-image:\s*url\(['"]img\/overlay-bg\.jpg['"]\)/gi, "background-image: url('img/overlay-bg.webp')");

            // Remove unused heavy libs when not referenced by markup
            const usesCarousel = /class=["'][^"']*blog-carousel[^"']*["']/.test(html);
            if (!usesCarousel) {
                html = html.replace(/\n?\s*<script[^>]*src=["']lib\/owlcarousel\/owl\.carousel\.min\.js["'][^>]*><\/script>/gi, '');
            }
            const usesLightbox = /data-lightbox=|class=["'][^"']*lightbox[^"']*["']/.test(html);
            if (!usesLightbox) {
                html = html.replace(/\n?\s*<script[^>]*src=["']lib\/lightbox\/js\/lightbox\.min\.js["'][^>]*><\/script>/gi, '');
            }
            // Count-up animation for statistics. No page has a .counter any
            // more, so waypoints + counterup were loading for nothing.
            const usesCounter = /class=["'][^"']*\bcounter\b[^"']*["']/.test(html);
            if (!usesCounter) {
                html = html.replace(/\n?\s*<script[^>]*src=["']lib\/counterup\/(?:jquery\.waypoints|jquery\.counterup)(?:\.min)?\.js["'][^>]*><\/script>/gi, '');
            }
            const usesTyped = /class=["'][^"']*text-slider[^"']*["']/.test(html);
            if (!usesTyped) {
                html = html.replace(/\n?\s*<script[^>]*src=["']lib\/typed\/typed\.min\.js["'][^>]*><\/script>/gi, '');
            }
            // Blog listing script only needed on the article lists
            if (!Object.values(BLOG_INDEX).includes(file)) {
                html = html.replace(/\n?\s*<script[^>]*src=["']js\/blog\.min\.js["'][^>]*><\/script>/gi, '');
            }

            // The stylesheets for the libraries stripped above were still being
            // shipped in the critical path, along with animate.css (no animate__
            // classes exist anywhere in the markup).
            for (const dead of [
                'lib/animate/animate.min.css',
                'lib/owlcarousel/assets/owl.carousel.min.css',
                'lib/lightbox/css/lightbox.min.css',
            ]) {
                html = html.replace(new RegExp(`<link[^>]*href=["']${dead.replace(/[.*+?^${}()|[\\]\\\\]/g, '\\\\$&')}["'][^>]*>`, 'gi'), '');
            }

            // KaTeX (about 90 KB from a CDN, CSS render-blocking) stayed on two
            // pages after their formulas were rewritten as prose. Keep it only
            // where katex-init.js has a \( or \[ delimiter to render.
            if (/katex/i.test(html) && !/\\\(|\\\[/.test(html.replace(/<script[\s\S]*?<\/script>|<[^>]+>/g, ' '))) {
                html = html
                    .replace(/<link\b[^>]*katex[^>]*>/gi, '')
                    .replace(/<script\b[^>]*(?:katex|auto-render)[^>]*><\/script>/gi, '');
            }

            // Nothing is served from jsDelivr except KaTeX, on the pages that need it.
            if (!/katex/i.test(html)) {
                html = html.replace(/<link[^>]*rel=["']preconnect["'][^>]*cdn\.jsdelivr\.net[^>]*>|<link[^>]*cdn\.jsdelivr\.net[^>]*rel=["']preconnect["'][^>]*>/gi, '');
            }

            // Never re-introduce the full-screen preloader overlay: it gated first
            // paint on window.load and left a blank page whenever JS failed.
            html = html.replace(/<div\s+id=["']preloader["']\s*>\s*<\/div>/gi, '');

            // EmailJS has been removed - now using Cloudflare Workers

            // Add defer to non-async scripts (preserve order)
            html = html.replace(/<script(\s+[^>]*?)src=("|')(.*?)(\2)([^>]*)><\/script>/gi, (match, preAttrs = '', q, src, _q2, postAttrs = '') => {
                const tag = `<script${preAttrs || ''}src=${q}${src}${q}${postAttrs || ''}></script>`;
                const isGA = /googletagmanager\.com\/gtag\//i.test(src);
                const isAsync = /\basync\b/i.test(preAttrs + postAttrs);
                const hasDefer = /\bdefer\b/i.test(preAttrs + postAttrs);
                if (isGA || isAsync || hasDefer) return tag; // leave as-is
                return `<script defer${preAttrs || ''} src=${q}${src}${q}${postAttrs || ''}></script>`;
            });

            // Add lazy-loading to images lacking it
            html = html.replace(/<img(?![^>]*\bloading=)([^>]*?)>/gi, (m, attrs) => {
                // Skip if explicitly marked eager. `fetchpriority="high"` is the
                // LCP marker the card renderer emits: lazy-loading an image that
                // was just declared the highest-priority fetch is contradictory,
                // and it is exactly the H2 defect the audit raised.
                if (/\bdata-no-lazy\b/i.test(attrs)) return `<img${attrs}>`;
                if (/\bfetchpriority\s*=\s*["']?high\b/i.test(attrs)) return `<img${attrs}>`;
                // Add decoding async as well
                let updated = attrs;
                updated += ' loading="lazy" decoding="async"';
                return `<img${updated}>`;
            });

            // Minify HTML
            const minified = await minifyHTML(html, {
                collapseWhitespace: true,
                removeComments: true,
                removeRedundantAttributes: true,
                removeScriptTypeAttributes: true,
                removeStyleLinkTypeAttributes: true,
                minifyCSS: true,
                minifyJS: true,
                sortAttributes: true,
                sortClassName: true,
            });
            await writeFileAsync(file, minified, 'utf8');
            console.log(`Optimized ${file}`);
            return { file, success: true };
        } catch (err) {
            console.error(`HTML optimize failed for ${file}:`, err.message);
            return { file, success: false, error: err };
        }
    }));
    
    const failed = results.filter(r => !r.success);
    if (failed.length > 0) {
        console.warn(`HTML optimization completed with ${failed.length} failures`);
        throw new Error(`Failed to optimize ${failed.length} HTML files`);
    }
}

// Generate sitemap.xml and robots.txt
async function generateSitemapAndRobots() {
    const pages = collectPages();

    // Group translations. groupKeyOf handles both `XxxTR.html` and `xxx-tr.html`;
    // the old /TR\.html$/i test silently split the -tr pages into their own group.
    const groups = new Map();
    for (const [file, meta] of pages) {
        if (meta.noindex) continue;
        const key = groupKeyOf(file);
        if (!groups.has(key)) groups.set(key, {});
        groups.get(key)[meta.lang] = meta;
    }

    // The homepages lead the file.
    const entries = [];
    const homeKey = groupKeyOf(HOME.en);
    const ordered = [...groups.keys()].sort((a, b) => (b === homeKey) - (a === homeKey));

    for (const key of ordered) {
        const langs = groups.get(key);
        const alternates = [];
        for (const l of ['en', 'tr', 'de']) if (langs[l]) alternates.push({ hreflang: l, href: langs[l].url });
        const xDefault = (langs.en || langs.tr || langs.de);
        if (xDefault) alternates.push({ hreflang: 'x-default', href: xDefault.url });

        for (const l of ['en', 'tr', 'de']) {
            if (!langs[l]) continue;
            entries.push({ loc: langs[l].url, lastmod: langs[l].lastmod, priority: key === homeKey ? '1.0' : '0.7', alternates });
        }
    }

    const sitemap = [
        '<?xml version="1.0" encoding="UTF-8"?>',
        '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">',
        ...entries.map(u => {
            const alt = (u.alternates || []).map(a => `    <xhtml:link rel="alternate" hreflang="${xmlEscape(a.hreflang)}" href="${xmlEscape(a.href)}" />`).join('\n');
            return `  <url>\n    <loc>${xmlEscape(u.loc)}</loc>\n    <lastmod>${xmlEscape(u.lastmod)}</lastmod>\n${alt}\n    <priority>${u.priority}</priority>\n  </url>`;
        }),
        '</urlset>'
    ].join('\n');

    fs.writeFileSync('sitemap.xml', sitemap + '\n');

    const disallow = [...EXCLUDED].sort().map(f => `Disallow: /${f}`);
    const robots = [
        'User-agent: *',
        'Allow: /',
        ...disallow,
        '',
        `Sitemap: ${BASE_URL}/sitemap.xml`,
        ''
    ].join('\n');
    fs.writeFileSync('robots.txt', robots);

    const skipped = [...pages.values()].filter(m => m.noindex).length;
    console.log(`Generated sitemap.xml (${entries.length} urls, ${skipped} excluded) and robots.txt`);
}

// One RSS feed per language. Turkish and German pages used to announce the
// English feed as their own.
const FEED = { en: 'feed.xml', tr: 'feed-tr.xml', de: 'feed-de.xml' };

async function generateRSS() {
    const { collectPosts } = require('./tools/blog-render.js');
    const TEXT = {
        en: ['Baha Erdoğan: Articles', 'Articles on AI, technology, history and economics.'],
        tr: ['Baha Erdoğan: Yazılar', 'Yapay zekâ, teknoloji, tarih ve ekonomi yazıları.'],
        de: ['Baha Erdoğan: Artikel', 'Artikel über KI, Technologie, Geschichte und Wirtschaft.'],
    };
    const rfc822 = (iso) => new Date(iso).toUTCString();

    for (const [lang, file] of Object.entries(FEED)) {
        const items = collectPosts(lang);
        const [title, description] = TEXT[lang];
        const rss = [
            '<?xml version="1.0" encoding="UTF-8"?>',
            '<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">',
            '  <channel>',
            `    <title>${title}</title>`,
            `    <link>${urlOf(HOME[lang])}</link>`,
            `    <atom:link href="${BASE_URL}/${file}" rel="self" type="application/rss+xml" />`,
            `    <description>${description}</description>`,
            `    <language>${lang}</language>`,
            `    <lastBuildDate>${rfc822(items[0] ? items[0].dateModified : new Date())}</lastBuildDate>`,
            ...items.map(i => (
                `    <item>\n      <title><![CDATA[${i.title}]]></title>\n      <link>${xmlEscape(i.url)}</link>\n      <guid isPermaLink="true">${xmlEscape(i.url)}</guid>\n` +
                // pubDate is the real first-commit date, so subscribers stop seeing
                // the entire archive republished on every deploy.
                `      <pubDate>${rfc822(i.datePublished)}</pubDate>\n      <description><![CDATA[${i.description}]]></description>\n    </item>`
            )),
            '  </channel>',
            '</rss>'
        ].join('\n');

        fs.writeFileSync(file, rss + '\n');
        console.log(`Generated ${file} (${items.length} articles)`);
    }
}

// Inject hreflang, canonical, OG meta, and language toggle links
async function updateI18nHeadsAndToggle() {
    const baseUrl = 'https://bahaerdogan.com';
    const htmlFiles = glob.sync('*.html');

    // Group EN/TR/DE triplets using groupKeyOf & langOf (handles both XxxTR.html and xxx-tr.html)
    const groups = {};
    for (const file of htmlFiles) {
        const key = groupKeyOf(file);
        const lang = langOf(file);
        groups[key] = groups[key] || {};
        groups[key][lang] = file;
    }

    for (const [base, langs] of Object.entries(groups)) {
        const enFile = langs.en;
        const trFile = langs.tr;
        const deFile = langs.de;
        if (!enFile && !trFile && !deFile) continue;

        // Helper to safely inject into <head> with proper duplicate detection
        const injectHead = (html, inserts) => {
            if (!html.includes('<head')) return html;
            
            // Clean before inject: remove existing canonical and hreflang tags
            let cleaned = html.replace(/<link\s+[^>]*rel=["']canonical["'][^>]*>/gi, '');
            cleaned = cleaned.replace(/<link\s+[^>]*rel=["']alternate["'][^>]*hreflang=["'][^"']+["'][^>]*>/gi, '');

            // Now inject the new tags
            return cleaned.replace(/<head>([\s\S]*?)<\/head>/i, (m) => {
                // Place after opening <head>
                return m.replace('<head>', '<head>\n' + inserts.join('\n') + '\n');
            });
        };

        // Helper to inject language dropdown in navbar; idempotent with improved cleaning
        const injectLanguageLinks = (html, links, pageLang = 'en') => {
            const menuLabel = { en: 'Language', tr: 'Dil', de: 'Sprache' }[pageLang] || 'Language';
            if (!Array.isArray(links) || links.length === 0) return html;
            
            // Remove any existing language switcher elements more thoroughly
            let updated = html
                // Remove old single toggle links
                .replace(/\n?\s*<li\s+class=["']nav-item["']>\s*<a[^>]*id=["']language-toggle["'][^>]*>[\s\S]*?<\/a>\s*<\/li>\s*/gi, '')
                // Remove old language-link items
                .replace(/\n?\s*<li\s+class=["']nav-item\s+language-link["'][^>]*>[\s\S]*?<\/li>\s*/gi, '')
                // Remove existing language-switcher dropdowns (more flexible pattern)
                .replace(/\n?\s*<li\s+class=["'][^"']*language-switcher[^"']*["'][^>]*>[\s\S]*?<\/li>\s*(?=\s*<\/ul>|\s*<li)/gi, '');

            // Sort links in desired order: Deutsch, English, Türkçe
            const order = { 'Deutsch': 1, 'English': 2, 'Türkçe': 3 };
            const sorted = links.slice().sort((a, b) => (order[a.label] || 99) - (order[b.label] || 99));
            const items = sorted.map(l => `<a class="dropdown-item${l.active ? ' active' : ''}" href="${l.href}">${l.label}</a>`).join('\n      ');
            const dropdown = `  <li class="nav-item dropdown language-switcher">\n    <a class="nav-link dropdown-toggle" href="#" id="langDropdown" role="button" data-toggle="dropdown" aria-haspopup="true" aria-expanded="false">\n      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="1em" height="1em" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false" class="icon"><circle cx="12" cy="12" r="10"/><line x1="2" y1="12" x2="22" y2="12"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/></svg> ${menuLabel}\n    </a>\n    <div class="dropdown-menu dropdown-menu-right" aria-labelledby="langDropdown">\n      ${items}\n    </div>\n  </li>`;

            // Insert before closing </ul> in navbar-nav
            return updated.replace(/(<ul\s+class=["']navbar-nav["'][^>]*>[\s\S]*?)(<\/ul>)/i, (match, before, closing) => {
                if (before.includes('language-switcher')) return match;
                return before + '\n' + dropdown + '\n' + closing;
            });
        };

        const enHref = enFile || null;
        const buildDropdownLinks = (currentLang) => {
            if (!trFile && !deFile) {
                // Pages without translations (404.html): the other languages lead
                // to that language's homepage.
                return [
                    { href: enHref || HOME.en, label: 'English', active: currentLang === 'en' },
                    { href: HOME.tr, label: 'Türkçe', active: false },
                    { href: HOME.de, label: 'Deutsch', active: false },
                ];
            }
            return [
                ...(enHref ? [{ href: enHref, label: 'English', active: currentLang === 'en' }] : []),
                ...(trFile ? [{ href: trFile, label: 'Türkçe', active: currentLang === 'tr' }] : []),
                ...(deFile ? [{ href: deFile, label: 'Deutsch', active: currentLang === 'de' }] : []),
            ];
        };

        // Read EN/TR/DE files
        let enHtml = enFile ? await readFileAsync(enFile, 'utf8') : null;
        let trHtml = trFile ? await readFileAsync(trFile, 'utf8') : null;
        let deHtml = deFile ? await readFileAsync(deFile, 'utf8') : null;

        // Derive titles
        const extractTitle = (html) => {
            const m = html && html.match(/<title>([\s\S]*?)<\/title>/i);
            return m ? m[1].trim() : '';
        };
        const enTitle = enHtml ? extractTitle(enHtml) : '';
        const trTitle = trHtml ? extractTitle(trHtml) : '';
        const deTitle = deHtml ? extractTitle(deHtml) : '';

        // Build meta blocks
        const enUrl = enFile ? (enFile.toLowerCase() === 'index.html' ? `${baseUrl}/` : `${baseUrl}/${enFile}`) : null;
        const trUrl = trFile ? `${baseUrl}/${trFile}` : null;
        const deUrl = deFile ? `${baseUrl}/${deFile}` : null;
        const alternates = [];
        if (enUrl) alternates.push(`<link rel="alternate" hreflang="en" href="${enUrl}">`);
        if (trUrl) alternates.push(`<link rel="alternate" hreflang="tr" href="${trUrl}">`);
        if (deUrl) alternates.push(`<link rel="alternate" hreflang="de" href="${deUrl}">`);
        const xDefault = enUrl || trUrl || deUrl;
        if (xDefault) alternates.push(`<link rel="alternate" hreflang="x-default" href="${xDefault}">`);

        // Canonicals
        const enCanonical = enUrl ? `<link rel="canonical" href="${enUrl}">` : '';
        const trCanonical = trUrl ? `<link rel="canonical" href="${trUrl}">` : '';

        // OG meta for TR (simple CTR-friendly description)
        const buildTrDescription = (title) => {
            const clean = title.replace(/\s*\|\s*Türkçe/i, '').trim();
            return clean ? `Bu yazıda “${clean}” konusunu sade ve anlaşılır bir dille ele alıyorum. Örneklerle, pratik ipuçlarıyla ve net açıklamalarla hızlıca fikir sahibi olun.`
                         : 'Bu yazıda konuyu sade ve anlaşılır bir dille ele alıyorum. Örnekler ve pratik ipuçlarıyla hızlıca fikir sahibi olun.';
        };

        // Update EN
        if (enHtml && (trUrl || deUrl || enUrl)) {
            const enInserts = [enCanonical, ...alternates].filter(Boolean);
            enHtml = injectHead(enHtml, enInserts);
            enHtml = injectLanguageLinks(enHtml, buildDropdownLinks('en'), 'en');
            await writeFileAsync(enFile, enHtml, 'utf8');
        }

        // Update TR
        if (trHtml) {
            const trInserts = [trCanonical, ...alternates].filter(Boolean);
            if (!/name=["']description["']/i.test(trHtml)) {
                trInserts.push(`<meta name="description" content="${buildTrDescription(trTitle || enTitle)}">`);
            }
            trHtml = injectHead(trHtml, trInserts);
            trHtml = injectLanguageLinks(trHtml, buildDropdownLinks('tr'), 'tr');
            await writeFileAsync(trFile, trHtml, 'utf8');
        }

        // Update DE
        if (deHtml) {
            const deCanonical = deUrl ? `<link rel="canonical" href="${deUrl}">` : '';
            const deInserts = [deCanonical, ...alternates].filter(Boolean);
            const buildDeDescription = (title) => {
                const clean = (title || '').replace(/\s*\|\s*Deutsch/i, '').trim();
                return clean ? `In diesem Beitrag behandle ich „${clean}“ prägnant und verständlich. Mit Beispielen, praktischen Tipps und klaren Erklärungen.`
                             : 'In diesem Beitrag wird das Thema prägnant und verständlich erklärt – mit Beispielen und praktischen Tipps.';
            };
            if (!/name=["']description["']/i.test(deHtml)) {
                deInserts.push(`<meta name="description" content="${buildDeDescription(deTitle || enTitle || trTitle)}">`);
            }
            deHtml = injectHead(deHtml, deInserts);
            deHtml = injectLanguageLinks(deHtml, buildDropdownLinks('de'), 'de');
            await writeFileAsync(deFile, deHtml, 'utf8');
        }
    }

    console.log('Updated head tags and language links for EN↔TR↔DE pages');
}

// Enrich Blog SEO, BreadcrumbList & Article Schema, and normalize heading hierarchy across all articles
const CRUMB_HOME = { en: 'Home', tr: 'Ana Sayfa', de: 'Startseite' };

/** Pixel size of a local share image, from the file itself. */
const imageDimCache = new Map();
async function imageDims(url) {
    const rel = String(url || '').replace(`${BASE_URL}/`, '');
    if (imageDimCache.has(rel)) return imageDimCache.get(rel);
    let dims = { width: '', height: '' };
    try {
        const m = await require('sharp')(rel).metadata();
        dims = { width: String(m.width), height: String(m.height) };
    } catch (_) { /* remote or missing: the tags are omitted */ }
    imageDimCache.set(rel, dims);
    return dims;
}

/** Structured data of the three homepages: who the site is about. */
function homeGraph(meta) {
    return [
        {
            ...PERSON,
            "email": "baha@bahaerdogan.com",
            "alumniOf": [PERSON.alumniOf, { "@type": "CollegeOrUniversity", "name": "Riga Technical University" }],
        },
        {
            "@type": "WebSite",
            "@id": `${BASE_URL}/#website`,
            "url": `${BASE_URL}/`,
            "name": "Baha Erdoğan",
            "publisher": { "@id": `${BASE_URL}/#person` },
            "inLanguage": ["en", "tr", "de"],
        },
        {
            "@type": "ProfilePage",
            "@id": `${meta.url}#webpage`,
            "url": meta.url,
            "name": meta.title,
            "description": meta.description,
            "inLanguage": meta.lang,
            "dateModified": meta.dateModified,
            "isPartOf": { "@id": `${BASE_URL}/#website` },
            "mainEntity": { "@id": `${BASE_URL}/#person` },
        },
    ];
}

async function enrichBlogSEOAndSchema() {
    const pages = collectPages();

    // Each blog index lists its language's articles in the order it renders them.
    const postsIn = require('./tools/blog-render.js').collectPosts;

    for (const [file, meta] of pages) {
        // Every page gets a full share card. The home page and the blog index used
        // to be skipped entirely, so they carried og:image and nothing else and
        // LinkedIn and X had to guess a title and description.
        const isArticle = !NOT_ARTICLES.has(file);
        const isHome = isHomePage(file);
        const isBlogIndex = file === BLOG_INDEX[meta.lang];
        try {
            let html = await readFileAsync(file, 'utf8');

            // These two declare their share image by hand (the home band, the
            // blog's default card). Without this, twitter:image on the home page
            // pointed at a different picture than og:image.
            let image = meta.image;
            if (isHome || isBlogIndex) {
                const og = html.match(/<meta\b(?=[^>]*\bproperty=["']og:image["'])[^>]*\bcontent=["']([^"']+)["'][^>]*>/i);
                if (og) image = og[1];
            }

            const crumbHome = CRUMB_HOME[meta.lang] || CRUMB_HOME.en;
            const imgDims = await imageDims(image);

            const primary = isBlogIndex
                ? {
                    "@type": "CollectionPage",
                    "@id": `${meta.url}#webpage`,
                    "url": meta.url,
                    "name": meta.title,
                    "description": meta.description,
                    "inLanguage": meta.lang,
                    "isPartOf": { "@type": "WebSite", "@id": `${BASE_URL}/#website`, "url": `${BASE_URL}/`, "name": "Baha Erdoğan" },
                    "author": PERSON,
                    "mainEntity": {
                        "@type": "ItemList",
                        "itemListElement": postsIn(meta.lang).map((p, i) => ({
                            "@type": "ListItem", "position": i + 1, "url": p.url, "name": p.title
                        }))
                    }
                }
                : isArticle
                ? {
                    "@type": "BlogPosting",
                    "@id": `${meta.url}#article`,
                    "isPartOf": { "@type": "WebPage", "@id": meta.url },
                    "headline": meta.title,
                    "description": meta.description,
                    "image": meta.image,
                    "inLanguage": meta.lang,
                    "mainEntityOfPage": meta.url,
                    ...(meta.categoryLabel ? { "articleSection": meta.categoryLabel } : {}),
                    ...(meta.tags.length ? { "keywords": meta.tags } : {}),
                    "wordCount": meta.words,
                    // Real dates, from git history. Never hardcode these again.
                    "datePublished": meta.datePublished,
                    "dateModified": meta.dateModified,
                    // The full Person node is inlined, not referenced by @id from
                    // another page: Google parses each page independently, so a
                    // cross-page @id reference resolves to nothing.
                    "author": PERSON,
                    "publisher": PERSON
                }
                : {
                    "@type": "WebPage",
                    "@id": `${meta.url}#webpage`,
                    "name": meta.title,
                    "description": meta.description,
                    "inLanguage": meta.lang,
                    "url": meta.url,
                    "dateModified": meta.dateModified,
                    "publisher": PERSON
                };

            const graph = isHome ? homeGraph(meta) : [
                primary,
                {
                    "@type": "BreadcrumbList",
                    "@id": `${meta.url}#breadcrumb`,
                    "itemListElement": isArticle
                        ? [
                            { "@type": "ListItem", "position": 1, "name": crumbHome, "item": urlOf(HOME[meta.lang]) },
                            { "@type": "ListItem", "position": 2, "name": "Blog", "item": `${BASE_URL}/${BLOG_INDEX[meta.lang]}` },
                            { "@type": "ListItem", "position": 3, "name": meta.title, "item": meta.url }
                        ]
                        : [
                            { "@type": "ListItem", "position": 1, "name": crumbHome, "item": urlOf(HOME[meta.lang]) },
                            { "@type": "ListItem", "position": 2, "name": isBlogIndex ? 'Blog' : meta.title, "item": meta.url }
                        ]
                }
            ];

            const jsonLdTag = `<script type="application/ld+json">${JSON.stringify({ "@context": "https://schema.org", "@graph": graph })}</script>`;

            // OpenGraph and Twitter were previously limited to og:image, so every
            // share fell back to whatever the crawler could guess.
            const social = [
                ['property', 'og:type', isArticle ? 'article' : 'website'],
                ['property', 'og:title', meta.title],
                ['property', 'og:description', meta.description],
                ['property', 'og:url', meta.url],
                ['property', 'og:locale', meta.lang === 'tr' ? 'tr_TR' : meta.lang === 'de' ? 'de_DE' : 'en_US'],
                // Real pixel size of the share image. Every page used to claim
                // 1200x630 while the illustrations are 1536x1024 or 1024x682.
                ['property', 'og:image:width', imgDims.width],
                ['property', 'og:image:height', imgDims.height],
                // article:* is meaningless on a non-article and Facebook ignores it.
                ...(isArticle ? [
                    ['property', 'article:published_time', meta.datePublished],
                    ['property', 'article:modified_time', meta.dateModified],
                    ['property', 'article:author', 'https://www.linkedin.com/in/bahaerdogan/'],
                ] : []),
                ['name', 'twitter:card', 'summary_large_image'],
                ['name', 'twitter:title', meta.title],
                ['name', 'twitter:description', meta.description],
                ['name', 'twitter:image', image],
            ];
            // Strip every tag this function owns, then re-insert the whole block in
            // a fixed order. Replacing tags in place while also re-appending the
            // JSON-LD made the output order flip on alternate runs, so consecutive
            // builds produced different bytes for identical input.
            for (const [attr, key] of social) {
                html = html.replace(new RegExp(`<meta[^>]*${attr}=["']${key.replace(/:/g, '\\:')}["'][^>]*>`, 'gi'), '');
            }
            html = html.replace(/<script[^>]*type=["']application\/ld\+json["'][^>]*>[\s\S]*?<\/script>/gi, '');

            // RSS discovery: feed.xml existed but no page pointed to it.
            html = html.replace(/<link\b[^>]*application\/rss\+xml[^>]*>/gi, '');
            const feedLink = `<link href="${BASE_URL}/${FEED[meta.lang]}" rel="alternate" title="Baha Erdoğan" type="application/rss+xml">`;

            // The Markdown copy written by generateMarkdownCopies().
            html = html.replace(/<link\b[^>]*text\/markdown[^>]*>/gi, '');
            const markdownLink = hasMarkdown(meta)
                ? `<link href="${mdUrlOf(file)}" rel="alternate" type="text/markdown">`
                : '';

            const socialTags = social
                .filter(([, , value]) => value)
                .map(([attr, key, value]) => {
                    const esc = String(value).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
                    return `<meta content="${esc}" ${attr}="${key}">`;
                })
                .join('');

            html = html.replace('</head>', `${feedLink}${markdownLink}${socialTags}${jsonLdTag}</head>`);

            html = html.replace(/<h5([^>]*class=["'][^"']*sidebar-title[^"']*["'][^>]*)>([\s\S]*?)<\/h5>/gi, '<h3$1>$2</h3>');

            await writeFileAsync(file, html, 'utf8');
        } catch (e) {
            console.error(`Error enriching schema for ${file}:`, e.message);
        }
    }
    console.log(`Enriched schema, OpenGraph and Twitter cards for ${pages.size} pages (real dates, per-page images)`);
}

// Generate llms.txt (index) and llms-full.txt (actual full text) for AI search engines
async function generateLlmsTxt() {
    const pages = collectPages();
    const articles = [...pages.values()]
        .filter(m => !NOT_ARTICLES.has(m.file) && !m.noindex)
        .sort((a, b) => (a.datePublished < b.datePublished ? 1 : -1));

    const header = [
        '# Baha Erdoğan',
        '> AI/ML engineer building applied AI systems, from computer vision to LLM tooling. Writes about AI, technology, history and economics.',
        '',
        `- Website: ${BASE_URL}`,
        '- Author: Baha Erdoğan',
        '- Focus areas: Artificial Intelligence, Computer Vision, Machine Learning, C++, Python, Deep Learning, Software Architecture',
        '- GitHub: https://github.com/bahaerdogan',
        '- LinkedIn: https://www.linkedin.com/in/bahaerdogan/',
        '- Languages: English, Türkçe, Deutsch',
        ''
    ];

    // llms.txt: a link index.
    const index = [
        ...header,
        'The links below open Markdown copies. Each copy names its web page, which is the address to cite.',
        '',
        '## Publications & Engineering Notes',
        '',
        // "- [name](url): notes" is the list format the llms.txt proposal specifies.
        ...[['en', 'English'], ['tr', 'Türkçe'], ['de', 'Deutsch']].flatMap(([lang, name]) => [
            `### ${name}`,
            '',
            ...require('./tools/blog-render.js').collectPosts(lang)
                .map(a => `- [${a.title}](${mdUrlOf(a.file)}): ${a.description || 'No description available.'}`),
            '',
        ])
    ].join('\n');
    await writeFileAsync('llms.txt', index, 'utf8');

    // llms-full.txt: the actual article text. The previous build wrote the exact
    // same string to both files, which made llms-full.txt worthless.
    const full = [
        ...header,
        '## Full text of all publications',
        '',
        ...articles.map(a => [
            `---`,
            ``,
            `# ${a.title}`,
            ``,
            `URL: ${a.url}`,
            `Language: ${a.lang}`,
            `Published: ${a.datePublished}`,
            `Modified: ${a.dateModified}`,
            ``,
            a.text,
            ``
        ].join('\n')),
        ''
    ].join('\n');
    await writeFileAsync('llms-full.txt', full, 'utf8');

    const kb = (s) => `${Math.round(Buffer.byteLength(s) / 1024)} KB`;
    console.log(`Generated llms.txt (${articles.length} entries, ${kb(index)}) and llms-full.txt (${kb(full)} of article text)`);
}

/**
 * Write md/<page>.md for every published article, from the finished HTML.
 */
async function generateMarkdownCopies() {
    fs.mkdirSync(MD_DIR, { recursive: true });

    const wanted = new Set();
    for (const meta of collectPages().values()) {
        if (!hasMarkdown(meta)) continue;
        const out = mdPathOf(meta.file);
        wanted.add(out);
        await writeFileAsync(out, renderMarkdown(await readFileAsync(meta.file, 'utf8'), meta), 'utf8');
    }
    // A renamed or withdrawn article must not leave its old copy online.
    for (const f of glob.sync(`${MD_DIR}/*.md`)) {
        if (!wanted.has(f)) fs.unlinkSync(f);
    }
    console.log(`Generated ${wanted.size} Markdown copies in ${MD_DIR}/`);
}

/**
 * Replace the per-page inline search data and the per-page GA config with
 * references that are byte-identical across the site.
 */
async function externaliseInlineScripts() {
    for (const file of glob.sync('*.html')) {
        let html = await readFileAsync(file, 'utf8');
        const before = html;
        // Sidebar search is a plain form now (see localiseArticleChrome).
        html = html.replace(/<script(?![^>]*\ssrc=)[^>]*>\s*(?:const|var)\s+blogPosts\s*=[\s\S]*?<\/script>/gi, '');
        html = html.replace(/<script\b[^>]*js\/blog-search[^>]*><\/script>/gi, '');

        // GA4 already records document.title, so the hardcoded page_title/page_location
        // object only served to make every page's inline script unique.
        html = html.replace(/(gtag\("config","G-ZGTWHSMVV7")\s*,\s*\{[\s\S]*?\}(\))/g, '$1$2');

        // Inline event handlers cannot run under a CSP that carries script
        // hashes ('unsafe-inline' is ignored once a hash or nonce is present).
        // These are all bound from real script files instead:
        //   onsubmit="return handleSearch(event)"  -> js/blog-search*.js
        //   onclick="scrollToTop()"                -> js/main.js
        //   onload="renderMathInElement(...)"      -> js/katex-init.js
        html = html.replace(/\s+onsubmit="return handleSearch\(event\)"/g, '');
        html = html.replace(/\s+onclick="scrollToTop\(\)"/g, '');
        html = html.replace(
            /(<script[^>]*auto-render\.min\.js[^>]*?)\s+onload=(?:"[^"]*"|'[^']*')([^>]*><\/script>)/g,
            '$1$2<script defer="defer" src="js/katex-init.min.js"></script>'
        );

        // Consent Mode v2 must be established *before* the first `config` call.
        // The banner in main.js set `consent default` correctly but shipped with
        // `defer`, so it ran after this head snippet had already sent a page_view
        // — analytics fired ungated on every first visit. Rewriting the whole
        // bootstrap here keeps the ordering guarantee in one place, and the CSP
        // hash for it is regenerated further down the build.
        html = html.replace(GA_BOOTSTRAP_RE, GA_BOOTSTRAP);

        if (html !== before) await writeFileAsync(file, html, 'utf8');
    }
    console.log('Externalised inline search data and normalised the analytics snippet');
}

/**
 * Link the web app manifest from every page.
 *
 * The pages already declared `theme-color` and `apple-mobile-web-app-capable`
 * but there was no manifest for them to belong to — a half-configured PWA that
 * Lighthouse flags and that gives Android no icon to install with.
 */
async function linkManifest() {
    const tag = '<link href="manifest.webmanifest" rel="manifest">';
    let changed = 0;
    for (const file of glob.sync('*.html')) {
        const html = await readFileAsync(file, 'utf8');
        if (html.includes('rel="manifest"')) continue;
        const updated = html.replace(/(<link href="img\/favicon\.png" rel="icon">)/, `$1${tag}`);
        if (updated !== html) {
            await writeFileAsync(file, updated, 'utf8');
            changed++;
        }
    }
    console.log(`Linked the web app manifest from ${changed} pages`);
}

/**
 * Turn dead `href="#"` anchors into plain text.
 *
 * Every article page carried an anchor for its category and five for its tags,
 * none of which led anywhere. For a keyboard user that is six focusable
 * elements per page that do nothing except scroll the page back to the top.
 *
 * The Bootstrap dropdown toggle and the back-to-top control also use href="#",
 * but both are wired to real behaviour, so they are left alone.
 */
async function removeDeadAnchors() {
    const { parse } = require('node-html-parser');

    let changed = 0;
    let removed = 0;
    for (const file of glob.sync('*.html')) {
        const html = await readFileAsync(file, 'utf8');
        const root = parse(html);

        const dead = [
            ...root.querySelectorAll('.widget-tags ul li a'),
            ...root.querySelectorAll('.post-meta a'),
        ].filter((a) => (a.getAttribute('href') || '').trim() === '#');
        if (!dead.length) continue;

        let updated = html;
        for (const a of dead) {
            updated = updated.replace(a.outerHTML, `<span class="tag">${a.innerHTML}</span>`);
        }
        if (updated !== html) {
            await writeFileAsync(file, updated, 'utf8');
            changed++;
            removed += dead.length;
        }
    }
    console.log(`Replaced ${removed} dead href="#" anchors with text across ${changed} pages`);
}

/**
 * Give every page the same primary navigation.
 *
 * The site shipped nine different nav sets: the homepage had Experience but the
 * articles did not, the articles ordered Voluntary before Projects, BlogPosts
 * dropped Voluntary, and TypesOfAgenticAiDE had lost everything except "Blog".
 * That is a WCAG 2.2 SC 3.2.3 (Consistent Navigation) failure and it makes the
 * site feel like several sites.
 *
 * Labels stay localised — that is better for the reader — but the item set and
 * their order are now identical everywhere. The language-switcher <li> is owned
 * by updateI18nHeadsAndToggle and is carried across untouched.
 */
async function normaliseNavigation() {
    const LABELS = {
        en: ['Home', 'Work', 'About', 'Blog', 'Contact'],
        tr: ['Ana Sayfa', 'İşler', 'Hakkında', 'Blog', 'İletişim'],
        de: ['Startseite', 'Projekte', 'Über mich', 'Blog', 'Kontakt'],
    };
    // The CV sections (experience, projects, skills, education, voluntary) were
    // replaced by a career summary in #about, so they no longer get nav entries.
    const SECTIONS = ['home', 'work', 'about', 'blog', 'contact'];

    // Operated on the raw string, not a parsed tree: node-html-parser re-serialises
    // the switcher's inline SVG (`<circle/>` becomes `<circle></circle>`), so the
    // node's outerHTML never appears verbatim in the file and a replace() against
    // it silently matches nothing.
    const NAV_RE = /<ul class="navbar-nav">([\s\S]*?)<\/ul>/;
    const SWITCHER_RE = /<li class="nav-item dropdown language-switcher"[\s\S]*$/;

    let changed = 0;
    for (const file of glob.sync('*.html')) {
        const html = await readFileAsync(file, 'utf8');
        const m = html.match(NAV_RE);
        if (!m) continue;

        const isHome = isHomePage(file);
        const home = HOME[langOf(file)];
        const isBlogIndex = file === BLOG_INDEX[langOf(file)];
        // Articles sit under Blog; the privacy pages sit under nothing in the nav.
        const underBlog = !isHome && !/^(privacy|404)/.test(file);
        const labels = LABELS[langOf(file)] || LABELS.en;

        // The language switcher is always the final <li>; keep it byte-for-byte.
        const switcherMatch = m[1].match(SWITCHER_RE);
        const switcher = switcherMatch ? switcherMatch[0] : '';

        const items = SECTIONS.map((section, i) => {
            let href;
            if (section === 'blog') href = isHome ? '#blog' : BLOG_INDEX[langOf(file)];
            else if (isHome) href = `#${section}`;
            else href = section === 'home' ? home : `${home}#${section}`;

            const active = (isHome && section === 'home') || (underBlog && section === 'blog') ? ' active' : '';
            // aria-current only where the link points at the page itself.
            const current = (isHome && section === 'home') || (isBlogIndex && section === 'blog') ? ' aria-current="page"' : '';
            return `<li class="nav-item"><a href="${href}" class="js-scroll nav-link${active}"${current}>${labels[i]}</a></li>`;
        }).join('');

        const rebuilt = `<ul class="navbar-nav">${items}${switcher}</ul>`;
        let updated = html.replace(NAV_RE, () => rebuilt);

        // Use relative index.html / index.html#... links in markup so navigation
        // works across file://, subdirectory previews, and root servers alike
        // (js/main.js cleans /index.html in the address bar via history.replaceState on HTTP/S).
        if (!isHome) {
            updated = updated.replace(/(<a[^>]*class="[^"]*navbar-brand[^"]*"[^>]*href=")[^"]*(")/gi, `$1${home}$2`);
            updated = updated.replace(/(<a[^>]*href=")[^"]*("[^>]*class="[^"]*navbar-brand[^"]*")/gi, `$1${home}$2`);
        }
        updated = updated.replace(/href="\/#([^"]+)"/gi, 'href="index.html#$1"');
        updated = updated.replace(/href="\/"/gi, 'href="index.html"');

        // Ensure every page with #mainNav loads the full Bootstrap 4 + easing + main.js
        // dependency chain so mobile collapse, the Language dropdown (requires Popper.js),
        // and smooth-scroll / navbar-reduce work on every page.
        if (updated.includes('id="mainNav"')) {
            if (!updated.includes('lib/jquery/jquery.min.js')) {
                const navScripts =
                    '<script defer="defer" src="lib/jquery/jquery.min.js"></script>' +
                    '<script defer="defer" src="lib/popper/popper.min.js"></script>' +
                    '<script defer="defer" src="lib/bootstrap/js/bootstrap.min.js"></script>' +
                    '<script defer="defer" src="lib/easing/easing.min.js"></script>' +
                    '<script defer="defer" src="js/main.min.js"></script>';
                updated = updated.replace(/<\/body>/i, `${navScripts}</body>`);
            } else {
                if (updated.includes('lib/bootstrap/js/bootstrap.min.js') && !updated.includes('lib/popper/popper.min.js')) {
                    updated = updated.replace(
                        /(<script[^>]*src=["']lib\/bootstrap\/js\/bootstrap\.min\.js["'][^>]*>)/i,
                        '<script defer="defer" src="lib/popper/popper.min.js"></script>$1'
                    );
                }
                if (updated.includes('js/main.min.js') && !updated.includes('lib/easing/easing.min.js')) {
                    updated = updated.replace(
                        /(<script[^>]*src=["']js\/main\.min\.js["'][^>]*>)/i,
                        '<script defer="defer" src="lib/easing/easing.min.js"></script>$1'
                    );
                }
            }
        }

        // Clean up unminified or duplicate comment scripts on TR pages
        updated = updated.replace(/src=["']js\/comments-system-tr\.js["']/gi, 'src="js/comments-system-tr.min.js"');
        if (updated.includes('js/comments-system-tr.min.js') && updated.includes('js/comments-system.min.js')) {
            updated = updated.replace(/<script[^>]*src=["']js\/comments-system\.min\.js["'][^>]*><\/script>/gi, '');
        }

        if (updated === html) continue;
        await writeFileAsync(file, updated, 'utf8');
        changed++;
    }
    console.log(`Normalised primary navigation on ${changed} pages`);
}

/**
 * Use one spelling of the name everywhere.
 *
 * The site shipped three variants: "Bahaerdogan" in the navbar, the <title>
 * suffix, the footer and og:site_name, but "Baha Erdoğan" in JSON-LD and
 * llms.txt. The homepage — the page that anchors the entity for Google's
 * Knowledge Graph and for LLM retrieval — used the wrong one.
 *
 * Only the capitalised form is rewritten; the lowercase "bahaerdogan" inside
 * bahaerdogan.com, github.com/bahaerdogan and the LinkedIn URL is left intact.
 */
async function unifyBrandName() {
    let changed = 0;
    for (const file of glob.sync('*.html')) {
        const html = await readFileAsync(file, 'utf8');
        const updated = html.replace(/Bahaerdogan/g, 'Baha Erdoğan');
        if (updated !== html) {
            await writeFileAsync(file, updated, 'utf8');
            changed++;
        }
    }
    console.log(`Unified the brand name to "Baha Erdoğan" across ${changed} pages`);
}

/**
 * Repair visible breadcrumbs that describe a different article.
 *
 * Several pages carried a breadcrumb copy-pasted from whichever page they were
 * cloned from: the export-economics essay and the blog template both read
 * "Anomaly Detection in Machine Learning", and the macOS cheatsheet and the
 * earnings essay both read "Data". Google flags a visible/markup mismatch, and
 * the label is simply wrong for the reader.
 *
 * Only breadcrumbs that share *no* significant word with the page title are
 * rewritten. A deliberately shortened label ("The Role of AI in Defense
 * Technologies" for a longer headline) is good UX and is left alone.
 */
async function fixVisibleBreadcrumbs() {
    const { parse } = require('node-html-parser');
    const significant = (s) => new Set(
        s.toLowerCase()
            .normalize('NFD').replace(/[̀-ͯ]/g, '')
            .replace(/[^\p{L}\p{N}\s]/gu, ' ')
            .split(/\s+/)
            .filter((w) => w.length > 3)
    );

    let fixed = 0;
    for (const file of glob.sync('*.html')) {
        const html = await readFileAsync(file, 'utf8');
        const root = parse(html);
        const crumbs = root.querySelectorAll('.breadcrumb .breadcrumb-item');
        if (!crumbs.length) continue;

        const last = crumbs[crumbs.length - 1];
        const current = last.text.trim();
        const title = (root.querySelector('title')?.text || '').replace(/\s*\|.*$/, '').trim();
        if (!current || !title) continue;

        // A word counts as shared if either form starts with the other, so German
        // compounds match their base ("Verteidigung" / "Verteidigungstechnologien")
        // and a legitimately shortened label is not treated as a wrong one.
        const a = [...significant(current)];
        const b = [...significant(title)];
        const overlaps = a.some((w) => b.some((v) => v.startsWith(w) || w.startsWith(v)));
        if (overlaps) continue;

        const escaped = title.replace(/&/g, '&amp;').replace(/</g, '&lt;');
        const updated = html.replace(last.outerHTML, last.outerHTML.replace(current, escaped));
        if (updated !== html) {
            await writeFileAsync(file, updated, 'utf8');
            console.log(`  breadcrumb in ${file}: "${current}" -> "${title}"`);
            fixed++;
        }
    }
    console.log(`Corrected ${fixed} breadcrumbs that named a different article`);
}

/**
 * Guarantee every page has a footer, and link the privacy policy from it in the
 * page's own language.
 *
 * A policy nobody can reach is not a policy, and this is its only permanent
 * link, so the page stays discoverable to crawlers. Four pages (BlogPosts and
 * the three privacy pages cloned from it) had no <footer> element at all.
 */
async function ensureFooterAndLegalLink() {
    const LABEL = { en: 'Privacy Policy', tr: 'Gizlilik Politikası', de: 'Datenschutz' };
    const HREF = { en: 'privacy.html', tr: 'privacy-tr.html', de: 'privacy-de.html' };
    const COOKIES = { en: 'Cookie settings', tr: 'Çerez ayarları', de: 'Cookie-Einstellungen' };
    const COPYRIGHT = {
        en: '&copy; Copyright <strong>Baha Erdoğan</strong>. All Rights Reserved',
        tr: '&copy; <strong>Baha Erdoğan</strong>. Tüm hakları saklıdır.',
        de: '&copy; <strong>Baha Erdoğan</strong>. Alle Rechte vorbehalten.',
    };

    const footerFor = (inner) =>
        `<footer><div class="container"><div class="row"><div class="col-sm-12">`
        + `<div class="copyright-box">${inner}</div></div></div></div></footer>`;

    let linked = 0;
    let added = 0;

    for (const file of glob.sync('*.html')) {
        let html = await readFileAsync(file, 'utf8');
        const before = html;
        const lang = langOf(file);
        // Consent has to be as easy to withdraw as to give, so the dialog the
        // banner opens stays reachable after the banner is gone (js/main.js).
        const link = `<p class="legal-link"><a href="${HREF[lang]}">${LABEL[lang]}</a>`
            + `<button type="button" data-cookie-settings>${COOKIES[lang]}</button></p>`;
        const copyright = `<p class="copyright">${COPYRIGHT[lang]}</p>`;

        if (!/<footer[\s>]/i.test(html)) {
            // Footer belongs after the main landmark, not inside it.
            if (html.includes('</main>')) {
                html = html.replace('</main>', `</main>${footerFor(copyright + link)}`);
                added++;
            }
        } else {
            html = html.replace(/<p class="legal-link">[\s\S]*?<\/p>/g, '');
            html = html.replace(/(<p class="copyright">[\s\S]*?<\/p>)/, `$1${link}`);
            linked++;
        }
        // Turkish and German pages said "All Rights Reserved" in English.
        html = html.replace(/<p class="copyright">[\s\S]*?<\/p>/, copyright);

        if (html !== before) await writeFileAsync(file, html, 'utf8');
    }
    console.log(`Privacy policy linked from ${linked} footers; added ${added} missing footers`);
}

/**
 * Regenerate the Content-Security-Policy in _headers from the inline scripts
 * that are actually present.
 *
 * The hashes were previously maintained by hand, so any edit to any page
 * silently invalidated the policy. `<script type="application/ld+json">` is a
 * data block, not executable script, so it is deliberately excluded — hashing
 * per-page JSON-LD is what pushed the old policy to 90 hashes.
 */
async function generateCSP() {
    const crypto = require('crypto');
    const hashes = new Set();

    for (const file of glob.sync('*.html')) {
        const html = await readFileAsync(file, 'utf8');
        for (const m of html.matchAll(/<script(?![^>]*\ssrc=)([^>]*)>([\s\S]*?)<\/script>/gi)) {
            const [, attrs, body] = m;
            if (!body.trim() || /ld\+json/i.test(attrs)) continue;
            hashes.add(`'sha256-${crypto.createHash('sha256').update(body, 'utf8').digest('base64')}'`);
        }
    }

    const csp = [
        "default-src 'self'",
        "img-src 'self' data: https:",
        "style-src 'self' 'unsafe-inline' https://cdn.jsdelivr.net",
        "font-src 'self' data: https://cdn.jsdelivr.net",
        // Wildcards follow Google's GA4 CSP guide: hits may go to regional
        // endpoints such as region1.google-analytics.com. The cloudflareinsights
        // hosts are Cloudflare Web Analytics, which Cloudflare injects into every
        // page and which counts visitors without cookies or consent.
        `script-src 'self' https://*.googletagmanager.com https://www.google-analytics.com https://cdn.jsdelivr.net https://static.cloudflareinsights.com ${[...hashes].sort().join(' ')}`,
        "connect-src 'self' https://*.google-analytics.com https://*.analytics.google.com https://*.googletagmanager.com https://cloudflareinsights.com https://comment-handler.baha-erdogann.workers.dev",
        "frame-ancestors 'self'",
        "base-uri 'self'",
        "form-action 'self'",
    ].join('; ') + ';';

    const headersPath = '_headers';
    let headers = await readFileAsync(headersPath, 'utf8');
    headers = headers.replace(/^(\s*)Content-Security-Policy:.*$/m, `$1Content-Security-Policy: ${csp}`);
    await writeFileAsync(headersPath, headers, 'utf8');

    // The site is served by GitHub Pages, which reads neither `_headers`
    // (Cloudflare Pages / Netlify) nor `.htaccess` (Apache) — verified against
    // production, where no security header is present at all. Until the host
    // changes, the <meta> element is the only way any of this policy takes
    // effect, so it is emitted as well and kept byte-identical to the header.
    //
    // `frame-ancestors` is dropped: it is invalid in a meta policy and browsers
    // log a console error for it. Clickjacking therefore still needs a real
    // header (X-Frame-Options / frame-ancestors) from the host.
    const metaCsp = csp
        .split('; ')
        .filter((d) => !/^frame-ancestors\b/.test(d))
        .join('; ');
    const metaTag = `<meta http-equiv="Content-Security-Policy" content="${metaCsp.replace(/"/g, '&quot;')}">`;

    let injected = 0;
    for (const file of glob.sync('*.html')) {
        let html = await readFileAsync(file, 'utf8');
        const before = html;
        // Attribute-order-independent on purpose: html-minifier-terser runs with
        // sortAttributes, so after one pass the tag is
        // `<meta content="…" http-equiv="…">`. Anchoring on http-equiv being
        // first is what made an earlier version of this append a second policy
        // on every build — the same class of bug as the og:image regex that the
        // audit traced the fabricated schema back to.
        html = html.replace(/<meta[^>]*http-equiv=["']Content-Security-Policy["'][^>]*>/gi, '');
        // Must be the first thing in <head>: a meta policy only governs content
        // that appears after it.
        html = html.replace(/<head>/i, `<head>${metaTag}`);
        if (html !== before) {
            await writeFileAsync(file, html, 'utf8');
            injected++;
        }
    }

    console.log(`Regenerated CSP (${hashes.size} inline-script hashes) in _headers and ${injected} <meta> tags`);
}

/**
 * Fail the build on the defect classes that previously shipped to production
 * unnoticed. Each check corresponds to a real bug found in the audit.
 */
async function verify() {
    const problems = [];
    const files = glob.sync('*.html');

    for (const file of files) {
        const html = fs.readFileSync(file, 'utf8');

        if (!/<body/i.test(html)) problems.push(`${file}: no <body> element (page renders blank)`);
        if (!/<main/i.test(html)) problems.push(`${file}: no <main> landmark`);
        if (/user-scalable\s*=\s*no|maximum-scale\s*=\s*1/i.test(html)) problems.push(`${file}: viewport blocks pinch-zoom (WCAG 1.4.4)`);
        if (/id=["']preloader["']/.test(html)) problems.push(`${file}: preloader overlay reintroduced`);
        if (/class="[^"]*\bfa-[a-z]/.test(html)) problems.push(`${file}: Font Awesome class reintroduced but the stylesheet is gone`);

        const h1 = (html.match(/<h1\b/gi) || []).length;
        if (h1 !== 1) problems.push(`${file}: ${h1} <h1> elements, expected exactly 1`);

        // Duplicate script tags double-fired analytics and double-bound handlers.
        const srcs = [...html.matchAll(/<script[^>]*\bsrc=["']([^"']+)["']/gi)].map(m => m[1].split('?')[0]);
        const dupes = srcs.filter((s, i) => srcs.indexOf(s) !== i);
        if (dupes.length) problems.push(`${file}: duplicate script src ${[...new Set(dupes)].join(', ')}`);

        // Images without intrinsic size are the site's main layout-shift source.
        for (const tag of html.match(/<img\b[^>]*>/gi) || []) {
            if (!/\bwidth=/.test(tag) || !/\bheight=/.test(tag)) {
                problems.push(`${file}: <img> without width/height — ${tag.slice(0, 70)}…`);
                break;
            }
        }

        // Referenced local assets must exist.
        for (const m of html.matchAll(/(?:src|href)=["'](img\/[^"']+)["']/gi)) {
            if (!fs.existsSync(decodeURIComponent(m[1]))) problems.push(`${file}: missing asset ${m[1]}`);
        }

        // LaTeX with no math renderer renders as literal backslashes.
        if (/\\\(|\\\[/.test(html.replace(/<[^>]+>/g, ' ')) && !/katex|mathjax/i.test(html)) {
            problems.push(`${file}: contains LaTeX but loads no math renderer`);
        }

        for (const ld of html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/gi) || []) {
            const json = ld.replace(/^<script[^>]*>/, '').replace(/<\/script>$/, '');
            let parsed;
            try { parsed = JSON.parse(json); } catch (e) { problems.push(`${file}: invalid JSON-LD (${e.message})`); continue; }
            for (const node of parsed['@graph'] || [parsed]) {
                if (node['@type'] !== 'BlogPosting') continue;
                if (!node.description) problems.push(`${file}: BlogPosting schema has an empty description`);
                if (node.datePublished === '2024-03-20') problems.push(`${file}: hardcoded placeholder datePublished`);
            }
        }
    }

    if (problems.length) {
        console.error(`\nBuild verification found ${problems.length} problem(s):`);
        for (const p of problems.slice(0, 40)) console.error(`  ✗ ${p}`);
        if (problems.length > 40) console.error(`  … and ${problems.length - 40} more`);
        throw new Error('Build verification failed');
    }
    console.log(`Verification passed: ${files.length} pages clean`);
}

// Main build process
/**
 * Snapshot every file the build is about to mutate, so a validation failure can
 * be rolled back instead of leaving a half-written tree.
 *
 * A true src/ -> dist/ split is the right long-term answer, but this repo is
 * served from its own root by GitHub Pages: introducing dist/ changes the
 * deployment contract, not just the build. This gives the property that
 * actually matters in the meantime — validation gates the result, and a failing
 * build leaves the working tree exactly as it found it, rather than reporting
 * damage it has already done.
 */
async function withRollback(run) {
    const tracked = glob.sync('*.html')
        .concat(glob.sync('{sitemap.xml,feed*.xml,llms.txt,llms-full.txt,robots.txt}'))
        .concat(glob.sync(`${MD_DIR}/*.md`));

    const snapshot = new Map();
    for (const f of tracked) {
        try { snapshot.set(f, fs.readFileSync(f)); } catch { /* not yet present */ }
    }

    try {
        return await run();
    } catch (err) {
        let restored = 0;
        for (const [f, buf] of snapshot) {
            try {
                if (!fs.readFileSync(f).equals(buf)) { fs.writeFileSync(f, buf); restored++; }
            } catch { /* file vanished; nothing to restore onto */ }
        }
        console.error(`\n  Rolled back ${restored} file(s) — the working tree is unchanged.`);
        throw err;
    }
}

async function build() {
    try {
        console.log('Starting build process...');

        await withRollback(async () => {
        
        console.log('Minifying CSS files...');
        await minifyCSS();
        
        console.log('Minifying JavaScript files...');
        await minifyJS();
        
        console.log('Converting images to WebP...');
        await convertToWebP();

        console.log('Preparing the homepages and article lists (en, tr, de)...');
        await ensureHomePages();
        await ensureBlogIndexes();

        console.log('Unifying blog post templates...');
        await unifyBlogTemplates();

        console.log('Localising article chrome...');
        await localiseArticleChrome();

        console.log('Generating sitemap and robots.txt...');
        await generateSitemapAndRobots();

        console.log('Generating RSS feed...');
        await generateRSS();


        console.log('Generating llms.txt for AI search engines...');
        await generateLlmsTxt();

        console.log('Injecting i18n meta and toggles...');
        await updateI18nHeadsAndToggle();

        console.log('Enriching Blog SEO, Schema & Headings...');
        await enrichBlogSEOAndSchema();

        console.log('Rendering blog surfaces (home grid, featured, stats, cards)...');
        await renderBlogSurfaces();

        console.log('Enhancing article pages (TOC, share, prev/next, related)...');
        await enhanceArticlePages();

        console.log('Restoring photo hero...');
        await renderHomeHeader();
        await responsiveHomeBand();
        await renderHomeFolders();
        await responsiveArticleHeroes();

        console.log('Applying theme system (font preload, theme bootstrap, toggle)...');
        await applyThemeSystem();

        console.log('Externalising inline scripts...');
        await externaliseInlineScripts();

        // Icon-font replacement runs every build, not once by hand: a page
        // restored from git history came back carrying <span class="ion-…">
        // and a stylesheet link to a directory that no longer exists.
        console.log('Replacing any icon-font markup with inline SVG...');
        require('child_process').execFileSync(process.execPath, ['tools/replace-fontawesome.js'], { stdio: 'inherit' });
        require('child_process').execFileSync(process.execPath, ['tools/replace-ionicons.js'], { stdio: 'inherit' });

        console.log('Ensuring footers and privacy link...');
        await ensureFooterAndLegalLink();
        await labelIconControls();

        console.log('Normalising navigation, brand name, breadcrumbs and dead links...');
        await normaliseNavigation();
        await unifyBrandName();
        await fixVisibleBreadcrumbs();
        await removeDeadAnchors();
        await linkManifest();

        console.log('Optimizing and minifying HTML...');
        await optimizeHTML();

        console.log('Regenerating Content-Security-Policy...');
        await generateCSP();

        console.log('Generating Markdown copies...');
        await generateMarkdownCopies();

        console.log('Verifying output...');
        await verify();

        console.log('Validating articles...');
        require('./tools/validate-articles.js').validateArticles();
        });

        console.log('Build completed successfully!');
    } catch (error) {
        console.error('Build failed:', error);
        process.exit(1);
    }
}

build(); 