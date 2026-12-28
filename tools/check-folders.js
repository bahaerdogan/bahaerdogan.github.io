/**
 * Uses the homepage folders the way a visitor does, in headless Chrome: opening
 * and closing, the back button, links from other pages, the phone menu, the
 * keyboard, the stop button, reduced motion, Android, and no script at all.
 *
 *   node tools/check-folders.js
 *
 * Needs Google Chrome. Serves the repository itself and blocks every other host,
 * so a run sends nothing to analytics. Takes about twenty seconds.
 */

const fs = require('fs');
const http = require('http');
const os = require('os');
const path = require('path');
const { spawn } = require('child_process');

const ROOT = path.join(__dirname, '..');
const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const TYPES = { html: 'text/html', css: 'text/css', js: 'text/javascript', webp: 'image/webp', png: 'image/png', woff2: 'font/woff2' };
const DESKTOP = { width: 1280, height: 800 };
const PHONE = { width: 375, height: 812 };

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const same = (got, want, what) => {
  if (got !== want) throw new Error(`${what}: expected "${want}", got "${got}"`);
};

// "visible panels / folders that say open / marked menu items, address"
const STATE = `(() => {
  const ids = (sel, id) => [...document.querySelectorAll(sel)].filter((n) => n.offsetHeight || n.closest('.navbar')).map(id).join();
  return [ids('.folder-panel', (n) => n.id), ids('.folder[aria-expanded="true"]', (n) => n.hash.slice(1)),
    ids('#mainNav .js-scroll.active', (n) => n.hash.slice(1))].join(' / ') + ', ' + location.hash;
})()`;
const opened = (id) => `${id} / ${id} / ${id}, #${id}`;
const CLOSED = ' /  / home, ';
const TURNING = "document.getAnimations().filter((a) => a.effect.target.classList.contains('turn')).length";
const LABELS = "[...document.querySelectorAll('.logos-toggle')].map((b) => b.textContent).join()";

const TESTS = {
  'opens one folder at a time and closes it on the second click': [DESKTOP, async (p) => {
    await p.goto('index-tr.html');
    same(await p.run(STATE), CLOSED, 'at first');
    for (const id of ['work', 'blog', 'about', 'contact']) {
      await p.click(`.folder--${id}`);
      await p.until(STATE, opened(id));
    }
    await p.click('.folder--contact');
    await p.until(STATE, CLOSED);
  }],

  'the back button closes what was opened': [DESKTOP, async (p) => {
    await p.goto('index.html');
    await p.click('.folder--work');
    await p.until(STATE, opened('work'));
    await p.click('.folder--blog');
    await p.until(STATE, opened('blog'));
    await p.run('history.back()');
    await p.until(STATE, opened('work'));
    await p.run('history.back()');
    await p.until(STATE, CLOSED);
    await p.run('history.forward()');
    await p.until(STATE, opened('work'));
  }],

  'coming back from an article finds the articles open': [DESKTOP, async (p) => {
    await p.goto('index-tr.html');
    await p.click('.folder--blog');
    await p.until(STATE, opened('blog'));
    await p.click('#blog .post-card__link');
    await p.until("Boolean(document.querySelector('.article-title'))", true);
    await p.run('history.back()');
    await p.until(STATE, opened('blog'));
  }],

  'a menu link on another page arrives at the open folder': [DESKTOP, async (p) => {
    await p.goto('AI-DefenseTR.html');
    await p.click('#mainNav a[href="index-tr.html#contact"]');
    await p.until(STATE, opened('contact'));
    await p.arrives('contact');
  }],

  'the phone menu closes and the folder opens below it': [PHONE, async (p) => {
    await p.goto('index-tr.html');
    for (const id of ['about', 'work']) {
      await p.click('.navbar-toggler');
      await p.until("document.getElementById('navbarDefault').className.includes('show')", true);
      await wait(400);
      await p.click(`#mainNav a[href="#${id}"]`);
      await p.until("/show|collapsing/.test(document.getElementById('navbarDefault').className)", false);
      await p.until(STATE, opened(id));
      await p.arrives(id);
    }
  }],

  'the keyboard opens a folder and moves on into it': [DESKTOP, async (p) => {
    await p.goto('index-de.html');
    await p.run("document.querySelector('.home-head__links a:last-child').focus()");
    await p.key('Tab');
    same(await p.run('document.activeElement.className'), 'folder folder--work', 'first stop after the header');
    await p.key('Enter');
    await p.until(STATE, opened('work'));
    await p.key('Tab');
    same(await p.run("Boolean(document.activeElement.closest('#work'))"), true, 'next stop is inside the panel');
  }],

  'the stop button stops the logos until it is pressed again': [DESKTOP, async (p) => {
    await p.goto('index-tr.html');
    await p.until(`${TURNING} > 0`, true);
    await p.click('.folder-note .logos-toggle');
    same(await p.run(LABELS), 'Döndür,Logoları döndür', 'both buttons after stopping');
    await wait(1500);
    for (let i = 0; i < 14; i++) {
      same(await p.run(TURNING), 0, 'turning after the stop');
      await wait(500);
    }
    await p.click('.folder-note .logos-toggle');
    same(await p.run(LABELS), 'Durdur,Logoları durdur', 'both buttons after starting');
    await p.until(`${TURNING} > 0`, true);
  }],

  'the logos turn in the open list and wait behind another folder': [DESKTOP, async (p) => {
    await p.goto('index-tr.html#blog');
    same(await p.run("document.querySelector('.folder-note .logos-toggle').hidden"), true, 'button hidden');
    for (let i = 0; i < 17; i++) {
      same(await p.run(TURNING), 0, 'turning while the articles are open');
      await wait(500);
    }
    await p.click('.folder--work');
    await p.mouse(5, 5);
    await p.until("[...document.querySelectorAll('#work .turn')].some((n) => n.getAnimations().length)", true);
  }],

  'pointing at the logos holds them still': [DESKTOP, async (p) => {
    await p.goto('index-tr.html#work');
    await p.arrives('work');
    const box = await p.box('#work .works');
    await p.mouse(box.x, box.y);
    await wait(2500);
    for (let i = 0; i < 14; i++) {
      same(await p.run("[...document.querySelectorAll('#work .turn')].filter((n) => n.getAnimations().length).length"), 0, 'turning under the pointer');
      await wait(500);
    }
  }],

  'nothing turns for visitors who asked for less motion': [{ ...DESKTOP, calm: true }, async (p) => {
    await p.goto('index-tr.html#work');
    for (let i = 0; i < 9; i++) {
      same(await p.run(TURNING), 0, 'turning');
      await wait(1000);
    }
    same(await p.run("[...document.querySelectorAll('.logos-toggle')].every((b) => b.hidden)"), true, 'no stop button');
  }],

  'the logo opens Google Play on Android and the App Store elsewhere': [PHONE, async (p) => {
    const hosts = "[...document.querySelectorAll('.work__main')].map((a) => a.hostname).join()";
    const rest = 'bebejidesign.com,marismind.com,apps.apple.com,apps.apple.com,apps.apple.com';
    await p.goto('index-tr.html#work');
    same(await p.run(hosts), `apps.apple.com,apps.apple.com,${rest}`, 'iPhone');
    await p.android();
    await p.goto('index-tr.html?android#work');
    same(await p.run(hosts), `play.google.com,play.google.com,${rest}`, 'Android');
  }],

  'without scripts a folder still opens': [{ ...DESKTOP, plain: true }, async (p) => {
    const panels = "[...document.querySelectorAll('.folder-panel')].filter((n) => n.offsetHeight).map((n) => n.id).join()";
    await p.goto('index-tr.html');
    same(await p.run(panels), '', 'at first');
    for (const id of ['blog', 'work']) {
      await p.click(`.folder--${id}`);
      await p.until(panels, id);
    }
    same(await p.run("[...document.querySelectorAll('.logos-toggle')].filter((n) => n.offsetHeight).length"), 0, 'buttons that would do nothing');
  }],
};

const IN_VIEW = 'folder and panel in view';
const position = (id) => `(() => {
  const top = (sel) => Math.round(document.querySelector(sel).getBoundingClientRect().top);
  const nav = Math.round(document.getElementById('mainNav').getBoundingClientRect().bottom);
  return top('.folder--${id}') >= nav && top('#${id}') < innerHeight * .6 ? '${IN_VIEW}'
    : 'menu ends at ' + nav + ', folder at ' + top('.folder--${id}') + ', panel at ' + top('#${id}');
})()`;

async function main() {
  const server = http.createServer((req, res) => {
    const file = path.join(ROOT, path.normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname)).replace(/\/$/, '/index.html'));
    fs.readFile(file, (err, body) => {
      res.writeHead(err ? 404 : 200, { 'content-type': TYPES[path.extname(file).slice(1)] || 'application/octet-stream' });
      res.end(err ? '' : body);
    });
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${server.address().port}/`;

  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'folders-'));
  const chrome = spawn(CHROME, ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${profile}`,
    '--no-first-run', '--disable-backgrounding-occluded-windows', '--disable-background-timer-throttling',
    '--host-resolver-rules=MAP * ~NOTFOUND , EXCLUDE 127.0.0.1', 'about:blank'], { stdio: 'ignore' });
  const chromeGone = new Promise((r) => chrome.once('exit', r));

  try {
    const portFile = path.join(profile, 'DevToolsActivePort');
    for (let i = 0; i < 100 && !(fs.existsSync(portFile) && fs.readFileSync(portFile, 'utf8').includes('\n')); i++) await wait(100);
    const [port, wsPath] = fs.readFileSync(portFile, 'utf8').split('\n');
    const ws = new WebSocket(`ws://127.0.0.1:${port}${wsPath}`);
    await new Promise((resolve, reject) => { ws.onopen = resolve; ws.onerror = () => reject(new Error('Chrome did not answer')); });

    let lastId = 0;
    const calls = new Map();
    ws.onmessage = ({ data }) => {
      const { id, result, error } = JSON.parse(data);
      if (!calls.has(id)) return;
      const { resolve, reject } = calls.get(id);
      calls.delete(id);
      if (error) reject(new Error(error.message)); else resolve(result);
    };
    const send = (method, params = {}, sessionId) => new Promise((resolve, reject) => {
      calls.set(++lastId, { resolve, reject });
      ws.send(JSON.stringify({ id: lastId, method, params, sessionId }));
    });

    // Every test gets a window of its own, so that none is a hidden tab.
    const newPage = async ({ width, height, calm, plain }) => {
      const { browserContextId } = await send('Target.createBrowserContext');
      const { targetId } = await send('Target.createTarget', { url: 'about:blank', browserContextId, newWindow: true, width, height });
      const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });
      const page = (method, params) => send(method, params, sessionId);
      await page('Page.enable');
      await page('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: width < 600 });
      // The consent banner has its own place; here it would only be in the way.
      await page('Page.addScriptToEvaluateOnNewDocument', { source: "try { localStorage.setItem('cookie-consent', '{\"analytics\":false}') } catch (e) {}" });
      if (calm) await page('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
      if (plain) await page('Emulation.setScriptExecutionDisabled', { value: true });

      const p = {
        run: async (expression) => {
          const { result, exceptionDetails } = await page('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
          if (exceptionDetails) throw new Error(exceptionDetails.exception.description);
          return result.value;
        },
        until: async (expression, want) => {
          let got;
          for (const end = Date.now() + 6000; Date.now() < end;) {
            got = await p.run(expression).catch((e) => e.message); // the page may be changing
            if (got === want) return;
            await wait(50);
          }
          throw new Error(`waited for "${want}", got "${got}"`);
        },
        goto: async (url) => {
          await page('Page.navigate', { url: base + url });
          await p.until(`location.href === ${JSON.stringify(base + url)}.replace(/index\\.html/, '') || location.href === ${JSON.stringify(base + url)}`, true);
          await p.until('document.readyState', 'complete');
        },
        /** Until the page has stopped scrolling. */
        still: async () => {
          for (let last = NaN, y; (y = await p.run('scrollY')) !== last; last = y) await wait(120);
        },
        // Passing the right place on the way to another one does not count.
        arrives: async (id) => {
          await p.until(position(id), IN_VIEW);
          await p.still();
          same(await p.run(position(id)), IN_VIEW, `after scrolling to ${id}`);
        },
        box: (sel) => p.run(`(() => { const r = document.querySelector(${JSON.stringify(sel)}).getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; })()`),
        mouse: (x, y) => page('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y }),
        click: async (sel) => {
          await p.still();
          await p.run(`(() => { const n = document.querySelector(${JSON.stringify(sel)}), r = n.getBoundingClientRect();
            if (r.top < 90 || r.bottom > innerHeight) n.scrollIntoView({ block: 'center', behavior: 'instant' }); })()`);
          const { x, y } = await p.box(sel);
          await p.mouse(x, y);
          const press = { x, y, button: 'left', clickCount: 1 };
          await page('Input.dispatchMouseEvent', { type: 'mousePressed', ...press });
          await page('Input.dispatchMouseEvent', { type: 'mouseReleased', ...press });
        },
        key: async (key) => {
          const code = { Tab: 9, Enter: 13 }[key];
          const event = { key, code: key, windowsVirtualKeyCode: code, text: key === 'Enter' ? '\r' : undefined };
          await page('Input.dispatchKeyEvent', { type: 'keyDown', ...event });
          await page('Input.dispatchKeyEvent', { type: 'keyUp', ...event, text: undefined });
        },
        android: () => page('Emulation.setUserAgentOverride', { userAgent: 'Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Mobile Safari/537.36' }),
      };
      return p;
    };

    // Six windows at a time: more of them slow each other down.
    const queue = Object.entries(TESTS);
    const total = queue.length;
    let failed = 0;
    await Promise.all(Array.from({ length: 6 }, async () => {
      for (let next; (next = queue.shift());) {
        const [name, [options, test]] = next;
        try {
          await test(await newPage(options));
          console.log(`  ✓ ${name}`);
        } catch (e) {
          failed++;
          console.log(`  ✗ ${name}\n      ${e.message}`);
        }
      }
    }));
    console.log(`\n  ${total - failed} passed, ${failed} failed`);
    process.exitCode = failed ? 1 : 0;
    ws.close();
  } finally {
    chrome.kill();
    await chromeGone;
    server.close();
    fs.rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
  }
}

main().catch((e) => { console.error(e); process.exitCode = 1; });
