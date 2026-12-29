/**
 * KAPAMETRE reklam videosu çekim düzeneği.
 *
 * Uygulamanın web derlemesi 1080×1920'lik bir "sahne" sayfasının içindeki
 * telefon çerçevesinde açılır. Tarayıcının saati sahteyle değiştirilir ve her
 * kare için tam 1/30 saniye ileri alınır; böylece kayıt hızından bağımsız,
 * takılmasız 30 kare/sn video çıkar. Kareler doğrudan ffmpeg'e akar.
 *
 * Ortam:
 *   KAPA_WEB_DIR  uygulamanın web dışa aktarımının klasörü (expo export)
 *   KAPA_WEB_URL  o klasörü sunan adres (varsayılan http://localhost:8123)
 *   KAPA_WORK     geçici dosyalar (durum, ses)
 */
const { chromium } = require('playwright');
const { spawn, execFileSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const FPS = 30;
const ROOT = path.resolve(__dirname, '../..');
const WEB_DIR = process.env.KAPA_WEB_DIR;
const WEB_URL = process.env.KAPA_WEB_URL || 'http://localhost:8123';
const WORK = process.env.KAPA_WORK || path.join(require('os').tmpdir(), 'kapa-video');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** Sahne sayfasını, yazı tiplerini ve logoları web klasörüne kopyalar. */
function prepareStage() {
  if (!WEB_DIR) throw new Error('KAPA_WEB_DIR tanımlı değil');
  const dst = path.join(WEB_DIR, '_stage');
  fs.mkdirSync(path.join(dst, 'fonts'), { recursive: true });
  fs.mkdirSync(path.join(dst, 'logo'), { recursive: true });
  fs.copyFileSync(path.join(__dirname, 'stage/index.html'), path.join(dst, 'index.html'));
  const fonts = [
    ['fraunces', '500Medium', 'Fraunces_500Medium.ttf'], ['fraunces', '600SemiBold', 'Fraunces_600SemiBold.ttf'],
    ['inter', '500Medium', 'Inter_500Medium.ttf'], ['inter', '600SemiBold', 'Inter_600SemiBold.ttf'], ['inter', '700Bold', 'Inter_700Bold.ttf'],
  ];
  for (const [fam, w, file] of fonts) {
    fs.copyFileSync(path.join(ROOT, 'node_modules/@expo-google-fonts', fam, w, file), path.join(dst, 'fonts', file));
  }
  for (const f of fs.readdirSync(path.join(ROOT, 'brand/logo'))) {
    fs.copyFileSync(path.join(ROOT, 'brand/logo', f), path.join(dst, 'logo', f));
  }
}

/**
 * Kayıtlı kullanıcı durumunu (localStorage) bir kez üretip saklar.
 * `premium`: demo mağazadan premium açık (altın fiyatı otomatik, reklam yok).
 */
async function baseState(kind) {
  fs.mkdirSync(WORK, { recursive: true });
  const file = path.join(WORK, `state-${kind}.json`);
  if (fs.existsSync(file)) return JSON.parse(fs.readFileSync(file, 'utf8'));
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 400, height: 590 } });
  const p = await ctx.newPage();
  p.on('dialog', (d) => d.accept());
  const tap = async (text, wait = 700) => { await p.getByText(text, { exact: true }).last().click({ timeout: 8000 }); await p.waitForTimeout(wait); };
  await p.goto(WEB_URL + '/');
  await p.waitForTimeout(2500);
  await tap('Boş ver, geç');
  await tap('Kayıt olalım');
  await p.getByPlaceholder('Mehmet').fill('Deniz');
  await p.getByPlaceholder('1990').fill('1994');
  const body = await p.evaluate(() => document.body.innerText);
  const m = body.match(/(\d+) \+ (\d+) kaç eder/);
  await p.getByPlaceholder('?').fill(String(Number(m[1]) + Number(m[2])));
  await tap('Listeden seç');
  await p.getByPlaceholder(/Meslek ara/).fill('grafik');
  await p.waitForTimeout(500);
  await p.getByText(/Grafik/).first().click();
  await p.waitForTimeout(500);
  await tap('Başlayalım', 1500);
  if (kind === 'premium') {
    await p.getByRole('tab', { name: 'Ayarlar' }).click();
    await p.waitForTimeout(900);
    await tap('Bedava sürümdesin', 1500);
    await tap('Premium’a geç', 2500);
  }
  const dump = await p.evaluate(() => Object.fromEntries(Object.keys(localStorage).map((k) => [k, localStorage.getItem(k)])));
  await b.close();
  fs.writeFileSync(file, JSON.stringify(dump));
  return dump;
}

class Studio {
  /**
   * @param opts.id      video numarası (Y-02)
   * @param opts.out     çıkış mp4 yolu
   * @param opts.theme   'ivory' | 'ink'
   * @param opts.state   'fresh' (kayıtsız) | 'free' | 'premium'
   * @param opts.capture false ise kare alınmaz (rakamları öğrenmek için prova)
   */
  static async open(opts) {
    const s = new Studio();
    Object.assign(s, { id: opts.id, out: opts.out, capture: opts.capture !== false, f: 0, events: [], clockMs: 0 });
    prepareStage();
    const seed = opts.state && opts.state !== 'fresh' ? await baseState(opts.state) : null;
    s.browser = await chromium.launch();
    s.ctx = await s.browser.newContext({ viewport: { width: 1080, height: 1920 }, deviceScaleFactor: 1, locale: 'tr-TR' });
    await s.ctx.clock.install();
    if (seed) {
      await s.ctx.addInitScript((data) => {
        try {
          if (!localStorage.getItem('__seeded')) {
            for (const k of Object.keys(data)) localStorage.setItem(k, data[k]);
            localStorage.setItem('__seeded', '1');
          }
        } catch {}
      }, seed);
    }
    s.page = await s.ctx.newPage();
    s.page.on('dialog', (d) => d.accept());
    await s.page.goto(WEB_URL + '/_stage/index.html');
    await s.page.evaluate((theme) => window.S.theme(theme), opts.theme || 'ivory');
    await s.page.evaluate(() => { document.getElementById('app').src = '/'; });
    s.app = s.page.frameLocator('#app');
    await s.app.locator('#root').waitFor({ timeout: 20000 });
    await s.page.waitForTimeout(3000);
    await s.page.evaluate(() => window.fontsReady);
    if (s.capture) s.startEncoder();
    return s;
  }

  startEncoder() {
    fs.mkdirSync(path.dirname(this.out), { recursive: true });
    this.silent = path.join(WORK, `${this.id}-silent.mp4`);
    this.ff = spawn('ffmpeg', [
      '-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'mjpeg', '-i', '-',
      '-vf', 'scale=in_color_matrix=bt601:out_color_matrix=bt709:in_range=pc:out_range=tv,format=yuv420p',
      '-c:v', 'libx264', '-preset', 'slow', '-crf', '19', '-r', String(FPS),
      '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv',
      '-movflags', '+faststart', this.silent,
    ], { stdio: ['pipe', 'inherit', 'inherit'] });
    this.ffDone = new Promise((res, rej) => this.ff.on('close', (code) => (code === 0 ? res() : rej(new Error('ffmpeg ' + code)))));
  }

  /** Saati durdurur; bundan sonra zaman yalnızca `frame()` ile ilerler. */
  async freeze() {
    const now = await this.page.evaluate(() => Date.now());
    await this.page.clock.pauseAt(now + 40);
    this.frozen = true;
  }

  get t() { return this.f / FPS; }

  /**
   * `n` kare kadar zaman ilerletir. `speed` > 1 iken hızlandırılmış kayıt
   * yapılır: uygulama aynı süreyi yaşar ama karelerin yalnızca 1/speed'i alınır.
   */
  async frame(n = 1) {
    for (let i = 0; i < n; i += 1) {
      if (this.muted) { await this.page.clock.runFor(33); await sleep(4); continue; }
      this.clockF = (this.clockF || 0) + 1000 / FPS;
      const target = Math.round(this.clockF);
      await this.page.clock.runFor(target - this.clockMs);
      this.clockMs = target;
      this.carry = (this.carry || 0) + 1 / (this.speed || 1);
      if (this.carry < 1 - 1e-9) continue;
      this.carry -= 1;
      this.f += 1;
      if (this.capture) {
        const buf = await this.page.screenshot({ type: 'jpeg', quality: 95, caret: 'initial' });
        if (!this.ff.stdin.write(buf)) await new Promise((r) => this.ff.stdin.once('drain', r));
      }
    }
  }

  sec(s) { return this.frame(Math.round(s * FPS)); }

  /** Kare almadan zamanı ilerletir (kurgu kesmesi). */
  async skip(ms, step = 50) {
    for (let x = 0; x < ms; x += step) { await this.page.clock.runFor(step); await sleep(15); }
  }

  /** İçindeki her şey kayda girmeden oynar (kurgu kesmesi, ön hazırlık). */
  async off(fn) {
    const was = this.muted; this.muted = true;
    try { return await fn(); } finally { this.muted = was; await sleep(80); }
  }

  sfx(type, offset = 0, gain = 1) { if (!this.muted) this.events.push({ t: Math.max(0, this.t + offset), type, gain }); }
  S(fn, ...args) { return this.page.evaluate(([f, a]) => window.S[f](...a), [fn, args]); }

  async hook(lines, sub, seconds = 2.7) {
    await this.S('hook', lines, sub || '');
    this.sfx('whoosh', 0.05);
    await this.sec(seconds);
    await this.S('hookOut');
    this.sfx('whoosh');
    await this.frame(13);
  }

  /** Uygulamadaki bir öğenin çevresine altın çerçeve çizer. */
  async spot(loc, frames = 10, { minH = 0 } = {}) {
    let b = await loc.boundingBox();
    // İstenen yüksekliğe ulaşana kadar kapsayan kutuya (kart, satır) çık.
    for (let i = 0; i < 6 && b && b.height < minH; i += 1) { loc = loc.locator('xpath=..'); b = await loc.boundingBox(); }
    if (b) await this.S('spot', b.x, b.y, b.width, b.height);
    this.sfx('pop', 0.05, 0.7);
    await this.frame(frames);
  }

  async caption(html, frames = 8) { await this.S('caption', html); if (frames) await this.frame(frames); }
  async pulse(text) { await this.S('stripPulse', text || null); this.sfx('pop', 0.05); }

  async end(line, seconds = 3) {
    await this.S('end', line || '');
    this.sfx('ding', 0.15);
    await this.sec(seconds);
  }

  // ---- uygulama içi hareketler ----
  text(t, exact = true) { return this.app.getByText(t, { exact }).last(); }
  label(t) { return this.app.getByLabel(t).last(); }

  async center(loc) {
    const b = await loc.boundingBox();
    if (!b) throw new Error('öğe görünmüyor');
    return { x: b.x + b.width / 2, y: b.y + b.height / 2 };
  }

  async tap(loc, { before = 5, after = 10, sound = 'tap' } = {}) {
    if (typeof loc === 'string') loc = this.text(loc);
    await loc.waitFor({ state: 'attached', timeout: 8000 });
    const c = await this.center(loc);
    if (!this.muted) await this.S('touch', c.x, c.y);
    if (sound) this.sfx(sound, 0.12);
    await this.frame(before);
    await this.press(c);
    await this.frame(after);
  }

  /**
   * Basma. Uygulamanın dokunma algısı zamanlayıcıyla çalışıyor; saat durukken
   * anlık tıklama "basıldı" sayılmıyor. O yüzden basılı tutup iki kare
   * ilerletiyor, sonra bırakıyoruz.
   */
  async press(c) {
    await this.page.mouse.move(c.x, c.y);
    await this.page.mouse.down();
    await sleep(30);
    await this.frame(3);
    await this.page.mouse.up();
    await sleep(70);
  }

  async type(loc, value, { per = 2, after = 6 } = {}) {
    if (typeof loc === 'string') loc = this.label(loc);
    const c = await this.center(loc);
    await this.S('touch', c.x, c.y);
    await this.frame(4);
    await this.press(c);
    await loc.focus();
    await loc.fill('');
    for (const ch of String(value)) {
      await loc.pressSequentially(ch);
      this.sfx('key');
      await sleep(15);
      await this.frame(per);
    }
    await this.frame(after);
  }

  /** Öğeyi kaydırma alanında yumuşakça görünür kılar. `align` 0 üst, 1 alt. */
  async scrollTo(loc, { frames = 12, align = 0.45 } = {}) {
    if (typeof loc === 'string') loc = this.text(loc);
    const info = await loc.evaluate((el, a) => {
      let p = el.parentElement;
      while (p && !(p.scrollHeight > p.clientHeight + 4 && /(auto|scroll)/.test(getComputedStyle(p).overflowY))) p = p.parentElement;
      if (!p) return null;
      const r = el.getBoundingClientRect(); const pr = p.getBoundingClientRect();
      const target = p.scrollTop + (r.top - pr.top) - (p.clientHeight * a - r.height / 2);
      window.__sc = p;
      return { from: p.scrollTop, to: Math.max(0, Math.min(target, p.scrollHeight - p.clientHeight)) };
    }, align);
    if (!info || Math.abs(info.to - info.from) < 2) return;
    for (let i = 1; i <= frames; i += 1) {
      const t = i / frames; const e = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
      await loc.evaluate((el, y) => { window.__sc.scrollTop = y; }, info.from + (info.to - info.from) * e);
      await this.frame(1);
    }
  }

  /** Reklam arası çıktıysa kare almadan kapatır (ücretsiz sürüm). */
  async dismissAd() {
    const skip = this.app.getByText('Şimdilik geç');
    for (let i = 0; i < 12; i += 1) {
      await this.skip(300);
      if (await skip.count()) {
        // Geri sayım bitene kadar zamanı ilerlet.
        for (let k = 0; k < 40; k += 1) {
          await this.skip(400);
          try { const c = await this.center(skip.last()); await this.page.mouse.move(c.x, c.y); await this.page.mouse.down(); await this.skip(120, 40); await this.page.mouse.up(); } catch {}
          await this.skip(300);
          if (!(await skip.count())) return true;
        }
      }
    }
    return false;
  }

  async innerText() { return this.app.locator('body').innerText(); }

  async finish() {
    if (!this.capture) { await this.browser.close(); return null; }
    this.ff.stdin.end();
    await this.ffDone;
    await this.browser.close();
    const ev = path.join(WORK, `${this.id}-events.json`);
    const wav = path.join(WORK, `${this.id}.wav`);
    fs.writeFileSync(ev, JSON.stringify({ duration: this.t, events: this.events }));
    execFileSync('python3', [path.join(__dirname, 'sfx.py'), ev, wav], { stdio: 'inherit' });
    execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', this.silent, '-i', wav, '-c:v', 'copy', '-c:a', 'aac', '-b:a', '160k', '-shortest', '-movflags', '+faststart', this.out]);
    const cover = this.out.replace(/\.mp4$/, '-kapak.jpg');
    execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-ss', '1.6', '-i', this.out, '-frames:v', '1', '-q:v', '3', cover]);
    return { out: this.out, seconds: this.t };
  }
}

module.exports = { Studio, FPS, sleep, WORK, ROOT, baseState, prepareStage };
