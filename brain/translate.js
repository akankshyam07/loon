// Offline translation (DESIGN.md §2.10, tier T2): franc detects the language, Bergamot translates.
// Returns null when the pair isn't supported so the caller can fall back to the local LLM.
const path = require('path');

// franc returns ISO 639-3; Bergamot models use ISO 639-1.
const ISO3_TO_1 = {
  eng: 'en', spa: 'es', fra: 'fr', deu: 'de', ita: 'it', por: 'pt', nld: 'nl', pol: 'pl', ces: 'cs', est: 'et', bul: 'bg',
  rus: 'ru', ukr: 'uk', isl: 'is', nno: 'nn', nob: 'nb', fas: 'fa', pes: 'fa', ell: 'el', hun: 'hu', ron: 'ro', slk: 'sk',
  slv: 'sl', hrv: 'hr', srp: 'sr', dan: 'da', swe: 'sv', fin: 'fi', lit: 'lt', lav: 'lv', tur: 'tr', cat: 'ca', mlt: 'mt',
  jpn: 'ja', kor: 'ko', cmn: 'zh', zho: 'zh', arb: 'ar', ara: 'ar', heb: 'he', hin: 'hi', vie: 'vi', ind: 'id',
};
const MIN_LATIN_CHARS = 30;
const LANGUAGE_NAMES = new Intl.DisplayNames(['en'], { type: 'language' });
const languageName = (code) => LANGUAGE_NAMES.of(code) || code;

class Translator {
  constructor({ cacheDir }) {
    this.cacheDir = cacheDir;
    this.child = null;
    this.pending = new Map();
    this.nextId = 1;
  }

  async detect(text) {
    // franc guesses wildly on a few Latin words ("Guten Morgen" is Swedish, "Hello world" is Dutch), and a wrong source
    // language gives a wrong translation. Other scripts name their language even in a word or two.
    if (text.trim().length < MIN_LATIN_CHARS && /^[\p{Script=Latin}\P{L}]*$/u.test(text)) return null;
    const { franc } = await import('franc-min');
    const code3 = franc(text, { minLength: 3 });
    return ISO3_TO_1[code3] || null;
  }

  start() {
    if (this.child) return;
    const script = path.join(__dirname, 'translator-host.mjs');
    const env = { ...process.env, LOON_TRANSLATION_CACHE: this.cacheDir };
    let electron = null;
    try { electron = require('electron'); } catch { /* plain Node (tests) */ }
    if (electron?.utilityProcess) {
      this.child = electron.utilityProcess.fork(script, [], { env, serviceName: 'loon-translator' });
      this.child.on('message', (m) => this.onMessage(m));
    } else {
      this.child = require('child_process').fork(script, [], { env, stdio: 'ignore' });
      this.child.on('message', (m) => this.onMessage(m));
    }
    this.child.on('exit', () => {
      for (const { reject } of this.pending.values()) reject(new Error('Translator stopped'));
      this.pending.clear();
      this.child = null;
    });
  }

  onMessage(message) {
    const waiter = this.pending.get(message.id);
    if (!waiter) return;
    this.pending.delete(message.id);
    if (message.error) waiter.reject(new Error(message.error));
    else waiter.resolve(message);
  }

  call(payload, timeoutMs = 60000) {
    this.start();
    const id = this.nextId++;
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => { this.pending.delete(id); reject(new Error('Translation timed out')); }, timeoutMs);
      this.pending.set(id, { resolve: (v) => { clearTimeout(timer); resolve(v); }, reject: (e) => { clearTimeout(timer); reject(e); } });
      if (this.child.send) this.child.send({ id, ...payload }); // child_process
      else this.child.postMessage({ id, ...payload }); // Electron utilityProcess
    });
  }

  async supports(from, to) {
    if (!this.pairs) {
      const lookup = this.call({ type: 'pairs' }).then((r) => new Set(r.pairs));
      this.pairs = lookup;
      // Keep a good answer for the life of the process, never a failed one. The worker can fail its first call while it
      // starts up, and a remembered failure would switch translation off until Loon restarts.
      lookup.catch(() => { if (this.pairs === lookup) this.pairs = null; });
    }
    let pairs;
    try { pairs = await this.pairs; } catch { return false; }
    // Bergamot pivots through English when there is no direct model.
    return pairs.has(`${from}-${to}`) || (pairs.has(`${from}-en`) && pairs.has(`en-${to}`));
  }

  // → { text, from, to, fromName, toName } | { sameLanguage, from } | null (unsupported)
  async translate(text, { to = 'en', fallbackTo = 'es' } = {}) {
    const from = await this.detect(text);
    if (!from) return null;
    const target = from === to ? fallbackTo : to;
    if (from === target) return { sameLanguage: true, from };
    if (!(await this.supports(from, target))) return null;
    const { text: translated } = await this.call({ from, to: target, text });
    return { text: translated, from, to: target, fromName: languageName(from), toName: languageName(target) };
  }

  stop() {
    this.child?.kill();
    this.child = null;
  }
}

module.exports = { Translator, languageName };
