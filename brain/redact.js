// Redaction (DESIGN.md §4.2): runs on every piece of context before it reaches a model or a hand-off.
// Pure regex + checksums, never a model. Patterns follow gitleaks / Presidio-style recognizers.

function luhnValid(digits) {
  let sum = 0;
  for (let i = 0; i < digits.length; i++) {
    let d = Number(digits[digits.length - 1 - i]);
    if (i % 2 === 1) {
      d *= 2;
      if (d > 9) d -= 9;
    }
    sum += d;
  }
  return sum % 10 === 0;
}

function ibanValid(iban) {
  const compact = iban.replace(/\s+/g, '').toUpperCase();
  const rearranged = compact.slice(4) + compact.slice(0, 4);
  const numeric = rearranged.replace(/[A-Z]/g, (c) => String(c.charCodeAt(0) - 55));
  let remainder = 0;
  for (const digit of numeric) remainder = (remainder * 10 + Number(digit)) % 97;
  return remainder === 1;
}

// Order matters: specific secrets first so a key is never half-eaten by a generic rule.
const RULES = [
  { kind: 'private-key', re: /-----BEGIN [A-Z ]*PRIVATE KEY-----[\s\S]*?-----END [A-Z ]*PRIVATE KEY-----/g },
  { kind: 'api-key', re: /\b(?:sk|pk|rk)-(?:proj-|ant-|live_|test_)?[A-Za-z0-9_-]{20,}\b/g },
  { kind: 'api-key', re: /\b(?:sk|pk|rk)_(?:live|test)_[A-Za-z0-9]{16,}\b/g },
  { kind: 'api-key', re: /\bnpm_[A-Za-z0-9]{36}\b/g },
  { kind: 'api-key', re: /\b(?:AKIA|ASIA)[0-9A-Z]{16}\b/g },
  { kind: 'api-key', re: /\bgh[pousr]_[A-Za-z0-9]{36,}\b/g },
  { kind: 'api-key', re: /\bgithub_pat_[A-Za-z0-9_]{50,}\b/g },
  { kind: 'api-key', re: /\bxox[abprs]-[A-Za-z0-9-]{10,}\b/g },
  { kind: 'api-key', re: /\bAIza[0-9A-Za-z_-]{35}\b/g },
  { kind: 'api-key', re: /\bglpat-[A-Za-z0-9_-]{20,}/g },
  { kind: 'api-key', re: /\bhf_[A-Za-z0-9]{30,}\b/g },
  { kind: 'api-key', re: /\bSG\.[A-Za-z0-9_-]{16,}\.[A-Za-z0-9_-]{30,}/g },
  { kind: 'api-key', re: /\bya29\.[A-Za-z0-9_-]{20,}/g },
  { kind: 'api-key', re: /\bpypi-[A-Za-z0-9_-]{40,}/g },
  { kind: 'api-key', re: /\bshp(?:at|ca|pa|ss)_[a-f0-9]{32}\b/g },
  { kind: 'api-key', re: /\bhttps:\/\/hooks\.slack\.com\/services\/T\w+\/B\w+\/\w{16,}/g },
  { kind: 'token', re: /\beyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\b/g },
  { kind: 'token', re: /\bBearer\s+[A-Za-z0-9._~+\/=-]{16,}/gi },
  { kind: 'connection-string', re: /\b[a-z][a-z0-9+.-]*:\/\/[^\s:/@]+:[^\s@/]+@[^\s]+/gi },
  {
    kind: 'secret',
    re: /\b(passphrase|wi-?fi\s+(?:password|pass|pw))(\s*[:=]\s*|\s+is\s*:?\s*)(?!\[redacted)([^\n.!?]{3,})/gi,
    // a phrase is several words, so the one-word rule below would leave the rest of it showing
    // "is correct horse battery" is a phrase, but "is correct" alone is a message
    valid: (m) => !/\sis\s+(?:(?:too|not|a|an|the|required|used|stored|hashed|encrypted)\b|(?:incorrect|invalid|wrong|missing|empty|expired|weak|strong|correct|valid|blank|mandatory|optional|changed|updated|reset|saved|set|hidden)\s*$)/i.test(m),
    replace: (m, name, sep) => `${name}${sep}[redacted:secret]`,
  },
  {
    kind: 'secret',
    re: /\b([\w.-]*(?:password|passwd|pwd|secret|token|api[_-]?key|access[_-]?key|account[_-]?key|client[_-]?secret|private[_-]?key|session[_-]?id|sessid)[\w-]*)(["']?\s*[:=：]\s*)(?:(["'])([^"'\n]{4,})\3|([^\s"',;]{4,}))/gi,
    replace: (m, name, sep, quote) => `${name}${sep}${quote || ''}[redacted:secret]${quote || ''}`,
  },
  {
    kind: 'secret',
    re: /(\s(?:-u|--user)\s+["']?[^\s:"']+:)(?!\[redacted)([^\s"']{3,})/g,
    replace: (m, head) => `${head}[redacted:secret]`,
  },
  {
    kind: 'secret',
    re: /((?:^|\s)--(?:password|passwd|token|secret|api-?key|access-?token|auth-?token)\s+)(?!\[redacted|-)(?:(["'])[^"'\n]{4,}\2|[^\s"']{4,})/gi,
    replace: (m, head, quote) => `${head}${quote || ''}[redacted:secret]${quote || ''}`,
  },
  {
    kind: 'secret',
    re: /(\b(?:mysql|mysqldump|mysqladmin|mariadb)\b[^\n]*?\s-p)(?!\[redacted)([^\s"']{3,})/g,
    replace: (m, head) => `${head}[redacted:secret]`,
  },
  {
    kind: 'secret',
    re: /(\b(?:(?:docker|podman) login|sshpass)\b[^\n]*?\s-p\s+)(?!\[redacted|-)(?:(["'])[^"'\n]{3,}\2|[^\s"']{3,})/g,
    replace: (m, head, quote) => `${head}${quote || ''}[redacted:secret]${quote || ''}`,
  },
  {
    kind: 'token',
    re: /(\bauthorization\s*:\s*(?:(?:token|bearer|basic|apikey|api-key|digest|negotiate|ntlm|hmac)\s+)?)(?!\[redacted)[^\s"']{12,}/gi,
    replace: (m, head) => `${head}[redacted:token]`,
  },
  { kind: 'token', re: /\bBasic\s+[A-Za-z0-9+\/]{12,}={0,2}/g },
  {
    kind: 'secret',
    re: /\b((?:password|passwd|pwd|passcode|passphrase|mot de passe|mdp|contraseña|clave|passwort|kennwort|pw|pin|cvv|cvc)(?:\s*\([^)\n]{1,40}\))?)(\s+(?:is|est|es|ist)\s*[:=：]?\s*|\s*[:=：]\s*)(?:(["'])(?!\[redacted)([^"'\n]{3,})\3|(?!\[redacted)([^\s"',;]{3,}))/gi,
    // "password is incorrect" is an error message, not a password
    valid: (m) => !/\s(?:is|est|es|ist)\s+(?:incorrect|invalid|required|wrong|missing|empty|expired|too|not|weak|strong|correct|valid|blank|mandatory|optional|changed|updated|reset|saved|set|case|hidden)$/i.test(m),
    replace: (m, name, sep, quote) => `${name}${sep}${quote || ''}[redacted:secret]${quote || ''}`,
  },
  {
    kind: 'secret',
    re: /\b(passwords?|passcodes?|pw|passwort)(\s+(?:for|to|für)\s+(?:the\s+|my\s+)?[\w.-]+(?:\s+[\w.-]+)?)?(\s+[-–—]\s+|\s*:\s+|\s+is\s+)(?!\[redacted)(?=[^\s"',;]*\d)([^\s"',;]{4,})/gi,
    // needs a digit in the value so "password - a quick guide" stays readable
    replace: (m, name, forWhat, sep) => `${name}${forWhat || ''}${sep}[redacted:secret]`,
  },
  {
    kind: 'secret',
    re: /\b((?:pin|passcode|password|passwd|pass)(?:\s+(?:number|code))?(?:\s+(?:was|to|is)|['\u2019]s)\s+)(?!\[redacted)(?=[^\s"',;]*\d)([^\s"',;]{4,})/gi,
    // needs a digit in the value so "password to log in" stays readable
    replace: (m, head) => `${head}[redacted:secret]`,
  },
  {
    kind: 'secret',
    re: /(?<![\w-])(?!\[redacted)(?=[^\s"',;]*\d)[^\s"',;]{4,}(\s+as\s+(?:the\s+|my\s+|your\s+)?(?:password|passwd|passcode|passphrase)\b)/gi,
    // "login with hunter2 as password"; needs a digit so "use Chrome as password manager" stays readable
    replace: (m, tail) => `[redacted:secret]${tail}`,
  },
  {
    kind: 'secret',
    re: /\b((?:secret )?(?:recovery|seed|backup) phrase|mnemonic|seed words)(\s*(?:is\s*)?[:=-]?\s*)(?!\[redacted)(?:[a-z]{3,8}\s+){11,23}[a-z]{3,8}\b/gi,
    replace: (m, name, sep) => `${name}${sep}[redacted:secret]`,
  },
  {
    kind: 'secret',
    re: /(?:\bpass|密码|密碼)(\s*[:=：]\s*)(?!\[redacted)([^\s"',;]{3,})/gi,
    replace: (m) => m.replace(/(?<=[:=：]\s*)[^\s"',;]{3,}$/, '[redacted:secret]'),
  },
  { kind: 'secret', re: /\b(pin|passcode|cvv|cvc)(\s+)\d{3,8}\b/gi, replace: (m, name, sep) => `${name}${sep}[redacted:secret]` },
  { kind: 'secret', re: /\b(security code|cvv|cvc)(\s*[:=]\s*|\s+(?:is\s+)?)\d{3,4}\b/gi, replace: (m, name, sep) => `${name}${sep}[redacted:secret]` },
  // codes shown as two groups of three ("118 442") are too short for the generic code rule below
  { kind: 'secret', re: /\b((?:verification|security|confirmation|one-time|login|2fa|auth(?:entication)?|reset) code|otp)(\s*(?:is\s*|[:#=]\s*)?)\d{3}[ -]\d{3}\b/gi, replace: (m, name, sep) => `${name}${sep}[redacted:secret]` },
  {
    kind: 'secret',
    re: /\b(password|passwd|passcode|passphrase)(\s+)(?!\[redacted)(?=[^\s"',;]*\d)(?=[^\s"',;]*[A-Za-z])([^\s"',;]{6,})/gi,
    // needs letters and a digit so "password 2024 update" and "password reset" stay readable
    replace: (m, name, sep) => `${name}${sep}[redacted:secret]`,
  },
  {
    kind: 'secret',
    re: /\b((?:set-)?cookie\s*:\s*)([^\r\n]+)/gi,
    valid: (m) => /=(?!\[redacted)[^\s;]{4,}/.test(m),
    replace: (m, head, pairs) => head + pairs.replace(/([\w.-]+=)(?!\[redacted)[^\s;]{4,}/g, '$1[redacted:secret]'),
  },
  {
    kind: 'secret',
    re: /\b(api[ -]key|secret key|access token)(\s+is\s*[:=]?\s*|\s*[:=]\s*|\s+(?=[A-Za-z0-9._~+\/=-]*\d))(?!\[redacted)([A-Za-z0-9._~+\/=-]{12,})/gi,
    // the bare-space form needs a digit so "api key management" stays readable
    replace: (m, name, sep) => `${name}${sep}[redacted:secret]`,
  },
  {
    kind: 'secret',
    re: /\b(secret(?: access)?(?: key)?)(\s+is\s*[:=]?\s*|\s*[:=]\s*|\s+)(?!\[redacted)(?=[A-Za-z0-9\/+]*\d)(?=[A-Za-z0-9\/+]*[a-z])(?=[A-Za-z0-9\/+]*[A-Z])([A-Za-z0-9\/+]{40})\b/g,
    // an AWS secret is 40 mixed characters; the length keeps "secret recipe" and short words readable
    replace: (m, name, sep) => `${name}${sep}[redacted:secret]`,
  },
  {
    kind: 'secret',
    re: /(\buser(?:name)?\s+[^\s"',;]+\s+(?:and\s+|with\s+)?(?:pass(?:word)?|pw)\s+(?:is\s+)?)(?!\[redacted)([^\s"',;]{3,})/gi,
    replace: (m, head) => `${head}[redacted:secret]`,
  },
  {
    kind: 'account',
    re: /\b((?:bank )?account(?: number| no\.?| #)?|acct(?: no\.?| #)?|routing(?: number| no\.?)?|aba(?: number)?|sort code|passport(?: number| no\.?)?|(?:verification|security|confirmation|one-time|login|2fa|auth(?:entication)?|backup|recovery|reset) codes?|wi-?fi key|otp)(\s*(?:is\s*|[:#=]\s*)?|\s+)(?=[A-Z0-9-]*\d)([A-Z0-9-]{4,}(?: \d{3})?(?:[ \t,]+(?=[A-Z0-9-]*\d)[A-Z0-9-]{4,})*)\b/gi,
    // backup codes come as a list, each with a digit so "recovery codes are stored safely" stays readable
    replace: (m, name, sep) => `${name}${sep}[redacted:account]`,
  },
  {
    kind: 'account',
    re: /\b((?:backup|recovery|reset) codes?)(\s*(?:is\s*|[:#=]\s*))(?!\[redacted)[a-z]{3,8}(?:-[a-z]{3,8}){2,}\b/gi,
    // letters-only codes in hyphen groups ("abcd-efgh-ijkl") have no digit for the rule above to key on
    replace: (m, name, sep) => `${name}${sep}[redacted:account]`,
  },
  {
    kind: 'ssn',
    re: /\b(ssn|social security(?: number)?)(\s*(?:is\s*|[:#]\s*)?)\d{3}[ \u00a0\u2011-]?\d{2}[ \u00a0\u2011-]?\d{4}\b/gi,
    replace: (m, name, sep) => `${name}${sep}[redacted:ssn]`,
  },
  {
    kind: 'ssn',
    re: /\b(sin|social insurance(?: number)?|ni(?: number)?|national insurance(?: number)?)(\s*(?:is\s*|[:#]\s*)?)(?:\d{3}[ -]\d{3}[ -]\d{3}|[A-CEGHJ-PR-TW-Z]{2}\s?\d{2}\s?\d{2}\s?\d{2}\s?[A-D])\b/gi,
    replace: (m, name, sep) => `${name}${sep}[redacted:ssn]`,
  },
  { kind: 'iban', re: /\b[A-Z]{2}\d{2}(?: ?[A-Z0-9]{4}){3,7}(?: ?[A-Z0-9]{1,3})?\b/g, valid: ibanValid },
  // web pages often use a no-break space or a non-breaking hyphen between the groups
  { kind: 'card', re: /\b(?:\d[ \u00a0\u202f\u2011-]?){12,18}\d\b/g, valid: (m) => luhnValid(m.replace(/\D/g, '')) },
  { kind: 'ssn', re: /\b(?!000|666|9\d\d)\d{3}[-\u2011](?!00)\d{2}[-\u2011](?!0000)\d{4}\b/g },
];

// Returns { text, count, kinds } — count is shown in the bubble footer ("2 redacted").
function redact(input) {
  if (!input) return { text: input || '', count: 0, kinds: [] };
  let text = input;
  let count = 0;
  const kinds = new Set();
  for (const rule of RULES) {
    text = text.replace(rule.re, (...args) => {
      const match = args[0];
      if (rule.valid && !rule.valid(match)) return match;
      count++;
      kinds.add(rule.kind);
      return rule.replace ? rule.replace(...args) : `[redacted:${rule.kind}]`;
    });
  }
  return { text, count, kinds: [...kinds] };
}

module.exports = { redact, luhnValid, ibanValid };
