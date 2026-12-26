// Page-kind detection (DESIGN.md §2.4): local heuristics in the page. Only the resulting *kind* is sent to Loon,
// never the page's content. "sensitive" wins over everything: Loon then reads nothing unless asked.
(function (root) {
  const SENSITIVE_DOMAINS = [
    'chase.com', 'bankofamerica.com', 'wellsfargo.com', 'citi.com', 'capitalone.com', 'usbank.com', 'pnc.com',
    'americanexpress.com', 'discover.com', 'schwab.com', 'fidelity.com', 'vanguard.com', 'robinhood.com', 'etrade.com',
    'paypal.com', 'venmo.com', 'wise.com', 'revolut.com', 'coinbase.com', 'kraken.com', 'binance.com',
    '1password.com', 'lastpass.com', 'bitwarden.com', 'dashlane.com', 'keepersecurity.com',
    'accounts.google.com', 'login.microsoftonline.com', 'login.live.com', 'appleid.apple.com', 'id.apple.com',
    'mychart.com', 'healthcare.gov', 'irs.gov', 'ssa.gov', 'login.gov', 'hsbc.com', 'tdbank.com', 'ally.com',
    'sofi.com', 'okta.com', 'anthem.com', 'kp.org', 'myuhc.com',
    'citibank.com', 'chime.com', 'monzo.com', 'barclays.co.uk', 'lloydsbank.com', 'natwest.com',
    'medicare.gov', 'commbank.com.au', 'rabobank.nl', 'hdfcbank.com', 'icicibank.com', 'login.gov.uk',
    'myaccount.google.com', 'signin.aws.amazon.com',
    'tiaa.org', 'ameriprise.com', 'merrilledge.com', 'edwardjones.com', 'login.yahoo.com', 'account.proton.me',
    'accounts.intuit.com', 'turbotax.intuit.com', 'dashboard.stripe.com', 'cash.app',
    'td.com', 'rbc.com', 'santander.co.uk', 'sbi.co.in', 'sparkasse.de', 'axisbank.com', 'web.whatsapp.com', 'web.telegram.org', 'app.signal.org', 'app.slack.com', 'teams.microsoft.com', 'teams.live.com', 'web.skype.com', 'onlinesbi.sbi', 'zerodha.com', 'hmrc.gov.uk', 'tax.service.gov.uk',
    'ing.com', 'ing.nl', 'ing.de', 'ing.com.au', 'ing.be', 'ing.pl', 'ing.es', 'ing.it', 'ing.lu', 'ing.ro', 'abnamro.nl', 'bbva.com', 'bbva.es', 'nubank.com.br', 'itau.com.br', 'usaa.com', 'navyfederal.org', 'creditkarma.com', 'mint.intuit.com', 'zellepay.com', 'cigna.com', 'aetna.com', 'bcbs.com', 'healthequity.com',
    'bmo.com', 'scotiabank.com', 'cibc.com', 'westpac.com.au', 'anz.com', 'nab.com.au', 'bankwest.com.au', 'n26.com', 'starlingbank.com',
    'wealthfront.com', 'betterment.com', 'synchrony.com', 'tdameritrade.com', 'klarna.com', 'affirm.com', 'bitwarden.eu', '1password.eu', 'zocdoc.com',
    'checkout.stripe.com', 'pay.stripe.com', 'billing.stripe.com', 'labcorp.com', 'questdiagnostics.com', 'pay.google.com', 'pay.amazon.com', 'account.microsoft.com', 'console.aws.amazon.com', 'login.salesforce.com', 'studentaid.gov',
    'nationwide.co.uk', 'halifax.co.uk', 'tsb.co.uk', 'rbcroyalbank.com', 'tdcanadatrust.com', 'commerzbank.de', 'dkb.de', 'postbank.de', 'deutsche-bank.de', 'comdirect.de', 'bancolombia.com',
    'kaiserpermanente.org', '23andme.com', 'portal.azure.com', 'console.cloud.google.com',
    'crypto.com', 'gemini.com', 'metamask.io', 'ledger.com', 'workday.com', 'myworkday.com', 'adp.com', 'doctolib.fr', 'doctolib.de', 'etoro.com', 'bnpparibas.com', 'bnpparibas.net', 'mercury.com', 'gusto.com',
    'santander.com.br', 'dbs.com', 'dbs.com.sg', 'maybank2u.com.my', 'mufg.jp', 'my.gov.au', 'mercadopago.com', 'mercadopago.com.ar', 'id.me', 'account.live.com',
    'login.microsoft.com', 'lastpass.eu', 'elster.de', 'mycigna.com',
    'lloydsbank.co.uk', 'bankofscotland.co.uk', 'tescobank.com', 'firstdirect.com', 'kotak.com', 'paytm.com', 'phonepe.com',
    'absa.co.za', 'fnb.co.za', 'standardbank.co.za', 'kiwibank.co.nz', 'anz.co.nz', 'asb.co.nz', 'bunq.com', 'boursorama.com',
    'creditmutuel.fr', 'credit-agricole.fr', 'societegenerale.fr', 'intesasanpaolo.com', 'unicredit.it', 'caixabank.es',
    'swedbank.se', 'nordea.com', 'danskebank.com', 'ubs.com', 'postfinance.ch', 'truist.com', 'regions.com', 'keybank.com',
    'huntington.com', 'fifththird.com', 'lendingclub.com', 'zelle.com', 'okx.com', 'bybit.com', 'kucoin.com', 'blockchain.com',
    'bitstamp.net', 'humana.com', 'unitedhealthcare.com', 'optum.com', 'onlinesbi.com',
    'cra-arc.gc.ca', 'portal.office.com', 'accounts.spotify.com', 'id.atlassian.com', 'messages.google.com', 'messenger.com',
    'monarchmoney.com', 'ynab.com', 'wealthsimple.com', 'questrade.com', 'webull.com', 'tastytrade.com', 'interactivebrokers.com',
    'transferwise.com', 'remitly.com', 'westernunion.com', 'moneygram.com', 'privacy.com', 'mymedicare.gov',
    'account.apple.com', 'idmsa.apple.com', 'signin.ebay.com', 'admin.google.com', 'admin.microsoft.com', 'myapps.microsoft.com',
    'myaccount.microsoft.com', 'login.xero.com', 'quickbooks.intuit.com', 'my.sutterhealth.org', 'my.clevelandclinic.org',
  ];
  // Country sites of the same banks (wellsfargo.com.au, hsbc.co.uk, chase.co.uk); a look-alike such as
  // bankofamerica.com.evil.com does not match because only a two or three letter suffix may follow.
  const SENSITIVE_BRANDS = /(^|\.)(wellsfargo|chase|barclays|hsbc|paypal|citibank|bankofamerica|capitalone|americanexpress|revolut|coinbase)\.(com?\.)?[a-z]{2,3}$/;
  // Google's sign-in and account pages also live on country domains (accounts.google.co.uk, myaccount.google.de).
  const GOOGLE_ACCOUNT = /(^|\.)(accounts|myaccount)\.google\.(com?\.)?[a-z]{2,3}$/;
  // Chat inboxes on sites that are otherwise public, so the host alone cannot decide.
  const CHAT_PATHS = [
    ['facebook.com', /^\/messages(\/|$)/], ['instagram.com', /^\/direct(\/|$)/], ['linkedin.com', /^\/messaging(\/|$)/],
    ['x.com', /^\/messages(\/|$)/], ['reddit.com', /^\/(message|chat)(\/|$)/], ['twitter.com', /^\/messages(\/|$)/], ['discord.com', /^\/channels\/@me(\/|$)/],
  ];
  const SENSITIVE_LABELS = /(^|\.)(mychart|myhealth|patientportal)[\w-]*\./;
  const CODE_DOMAINS = ['github.com', 'gitlab.com', 'bitbucket.org', 'stackoverflow.com', 'stackexchange.com', 'developer.mozilla.org'];
  const EMAIL_HOSTS = ['mail.google.com', 'outlook.live.com', 'outlook.office.com', 'outlook.office365.com', 'mail.yahoo.com',
    'mail.proton.me', 'mail.protonmail.com', 'app.hey.com', 'mail.aol.com', 'mail.zoho.com',
    'outlook.com', 'mail.live.com', 'mail.yandex.com', 'outlook.cloud.microsoft', 'fastmail.com', 'app.tuta.com'];
  const PRICE = /(?:[$€£¥₹]\s?\d[\d,]*(?:\.\d{2})?|\d[\d,.]*(?:[.,]\d{2})?\s?(?:USD|EUR|GBP|CHF|SEK|NOK|DKK|PLN|CZK|BRL|JPY|kr|zł|Kč|円|[€£$])(?!\w)|(?:CHF|BRL|PLN|CZK|SEK|NOK|DKK|Rs\.?)\s?\d[\d,]*(?:\.\d{2})?)/g;
  const FOOD_WORDS = /\b(entr[ée]es?|appetizers?|starters?|sides|desserts?|grilled|fried|roasted|sauce|salad|burger|sandwich|pasta|pizza|tacos?|soup|vegan|vegetarian|gluten|aioli|chicken|beef|tofu|dressing)\b/gi;

  // No leading \b: sites often render "$9.99Add to cart" with no space between price and button.
  const CART_BUTTON = /(add to (cart|bag|basket|trolley)|buy (it )?now|in den warenkorb|jetzt kaufen|ajouter au panier|acheter maintenant|a[ñn]adir al carrito|comprar ahora|aggiungi al carrello|in (het )?winkelwagen|adicionar ao carrinho)(?!\w)/i;

  // Pack sizes ("16 oz", "500g", "12 ct") mean a store shelf, even when the product names are food words.
  const PACK_SIZE = /\b\d+(?:\.\d+)?\s?(?:oz|lbs?|kg|g|ml|l|fl oz|ct|count|pack)\b/gi;

  const hostMatches = (host, list) => list.some((d) => host === d || host.endsWith(`.${d}`));

  function jsonLdTypes(doc) {
    const types = new Set();
    for (const script of doc.querySelectorAll('script[type="application/ld+json"]')) {
      const visit = (node) => {
        if (!node || typeof node !== 'object') return;
        if (Array.isArray(node)) return node.forEach(visit);
        const t = node['@type'];
        (Array.isArray(t) ? t : [t]).filter(Boolean).forEach((x) => types.add(String(x)));
        Object.values(node).forEach(visit);
      };
      try {
        visit(JSON.parse(script.textContent));
      } catch {
        // malformed JSON-LD is common; ignore it
      }
    }
    return types;
  }

  function syllables(word) {
    const w = word.toLowerCase().replace(/[^a-z]/g, '');
    if (w.length <= 3) return 1;
    const groups = w.replace(/(?:[^laeiouy]es|ed|[^laeiouy]e)$/, '').replace(/^y/, '').match(/[aeiouy]{1,2}/g);
    return Math.max(1, groups ? groups.length : 1);
  }

  // Flesch-Kincaid grade level; dense text is a reason to offer help (§3.14).
  function readability(text) {
    const words = text.match(/[A-Za-z][A-Za-z'-]*/g) || [];
    const sentences = Math.max(1, (text.match(/[.!?]+(\s|$)/g) || []).length);
    if (words.length < 50) return { words: words.length, grade: 0, avgSentence: 0 };
    const syl = words.reduce((sum, w) => sum + syllables(w), 0);
    const avgSentence = words.length / sentences;
    return { words: words.length, grade: 0.39 * avgSentence + 11.8 * (syl / words.length) - 15.59, avgSentence };
  }

  function mainText(doc) {
    const main = doc.querySelector('article, main, [role="main"]') || doc.body;
    return main ? main.innerText ?? main.textContent ?? '' : '';
  }

  function detectPage(doc, location) {
    const host = location.hostname.replace(/^www\./, '');
    const passwordField = doc.querySelector('input[type="password" i], input[autocomplete="current-password"], input[autocomplete="one-time-code"]');
    const cardField = doc.querySelector('input[autocomplete^="cc-"], input[name*="card" i][inputmode="numeric"], input[name*="cardnumber" i], input[name*="cc_number" i], input[name*="cc-number" i], input[name*="ccnumber" i], input[name="ccnum" i], input[name="card_no" i], input[name="card-no" i], input[name="cc-exp" i], input[name="cc_exp" i], input[name*="card-number" i], input[name*="card_number" i], input[id*="card-number" i], input[id*="card_number" i], input[id*="cardnumber" i], input[id*="cc-number" i], input[id*="cc_number" i], input[name*="creditcard" i], input[id*="creditcard" i], input[name="expiry" i], input[name="exp_date" i], input[name="expiration" i], input[name*="cvv" i], input[name*="cvc" i], input[name*="security_code" i], input[name*="security-code" i], input[name*="securitycode" i], input[id*="security-code" i], input[name*="credit-card" i], input[name*="credit_card" i], input[id*="credit-card" i], input[id*="credit_card" i], input[name="ccv" i], input[id*="cvv" i], input[id*="cvc" i], input[name*="card_exp" i], input[name*="card-exp" i], input[name*="cardexp" i], input[id*="card_exp" i], input[id*="card-exp" i], input[name*="expiry_date" i], input[name*="expiry-date" i], input[name*="expiration_date" i], input[name*="expiration-date" i], input[name*="exp_month" i], input[name*="exp-month" i], input[name*="expmonth" i], input[id*="exp_month" i], input[id*="exp-month" i], input[id*="expmonth" i], input[name="cc-csc" i]');
    // Exact names for short ones: a substring "ssn" would also match "classname".
    // A show-password toggle turns type="password" into type="text", so the field name has to count too.
    // A field marked autocomplete="new-password" belongs to a sign-up form, which is not a private page.
    const nameField = doc.querySelector('input:not([type="hidden" i], [type="checkbox" i], [type="radio" i], [type="button" i], [type="submit" i], [autocomplete="new-password" i]):is([name*="password" i], [id*="password" i], [name="passwd" i], [id="passwd" i], [name="pw" i], [name="pass" i], [placeholder*="password" i], [aria-label*="password" i])');
    const idField = doc.querySelector(':is(input, textarea):not([autocomplete="new-password" i]):is([name^="ssn" i], [id^="ssn" i], [name="iban" i], [id="iban" i], [name="pin" i], [id="pin" i], [name="pwd" i], [id="pwd" i], [name*="passcode" i], [id*="passcode" i], [name*="social_security" i], [name*="social-security" i], [name*="socialsecurity" i], [name*="routing_number" i], [name*="routing-number" i], [name*="routingnumber" i], [name*="account_number" i], [name*="account-number" i], [name*="accountnumber" i], [name="routing" i], [id="routing" i], [name="otp" i], [id="otp" i], [name*="verification_code" i], [name*="verification-code" i], [name*="verificationcode" i], [name*="api_secret" i], [name*="api-secret" i], [name*="client_secret" i], [name*="client-secret" i], [name="totp" i], [name*="otp_code" i], [name*="otp-code" i], [name*="sms_code" i], [name*="sms-code" i], [name*="two_factor" i], [name*="two-factor" i], [name*="twofactor" i], [name*="mfa_code" i], [name*="mfa-code" i], [name*="seed_phrase" i], [name*="seed-phrase" i], [name*="recovery_phrase" i], [name*="recovery-phrase" i], [name*="private_key" i], [name*="private-key" i], [name*="login_pass" i], [name*="login-pass" i], [name*="user_pass" i], [name*="user-pass" i], [name*="passphrase" i], [id*="passphrase" i], [name*="secret_key" i], [name*="secret-key" i], [name*="access_token" i], [name*="access-token" i], [name*="auth_token" i], [name*="auth-token" i], [name="cardnum" i], [name="cardno" i], [name="tax_id" i], [name="tax-id" i], [name*="sort_code" i], [name*="sort-code" i], [name*="sortcode" i], [name="nino" i], [id="nino" i], [name="bsb" i], [name*="passport_number" i], [name*="passport-number" i], [name*="passportnumber" i], [name*="security_answer" i], [name*="security-answer" i], [name*="national_id" i], [name*="national-id" i], [name*="aadhaar" i], [name*="mnemonic" i], [name*="api_key" i], [name*="api-key" i], [name*="apikey" i], [name*="auth_code" i], [name*="auth-code" i], [name*="tfa_code" i], [name*="tfa-code" i])');
    if (hostMatches(host, SENSITIVE_DOMAINS) || SENSITIVE_BRANDS.test(host) || GOOGLE_ACCOUNT.test(host) || SENSITIVE_LABELS.test(host) || CHAT_PATHS.some(([h, re]) => hostMatches(host, [h]) && re.test(location.pathname)) || passwordField || nameField || cardField || idField) {
      return { kind: 'sensitive', sensitive: true, reason: passwordField || nameField ? 'password field' : cardField ? 'card field' : idField ? 'identity or bank field' : 'sensitive site' };
    }

    const text = mainText(doc);
    const body = doc.body ? doc.body.innerText ?? doc.body.textContent ?? '' : '';
    const types = jsonLdTypes(doc);
    const prices = body.match(PRICE) || [];
    const buyText = /\b(checkout)\b/i.test(body) || CART_BUTTON.test(body);
    // One product page shows one or two prices; only an explicit add-to-cart button counts there, not "checkout".
    const cartButton = CART_BUTTON.test(body);
    const foodWords = new Set((body.match(FOOD_WORDS) || []).map((w) => w.toLowerCase()));
    const { grade, avgSentence, words } = readability(text);
    const packSizes = buyText ? (body.match(PACK_SIZE) || []).length : 0;
    const dense = words > 300 && (grade > 12 || avgSentence > 25);

    // A news or blog page often carries ItemList or a nested Product for the things it writes about.
    const articleType = ['Article', 'NewsArticle', 'BlogPosting', 'ScholarlyArticle'].some((t) => types.has(t));
    const productType = !articleType && ['Product', 'ProductGroup', 'Offer', 'ItemList'].some((t) => types.has(t));

    let kind = 'other';
    if ((host === 'leetcode.com' || host === 'leetcode.cn') && /^(\/contest\/[^/]+)?\/problems\//.test(location.pathname)) kind = 'leetcode';
    else if (hostMatches(host, EMAIL_HOSTS) || (host === 'icloud.com' && location.pathname.startsWith('/mail'))) kind = 'email';
    else if (types.has('Menu') || types.has('Restaurant') || (prices.length >= 5 && foodWords.size >= 3 && packSizes < 3)) kind = 'menu';
    else if (productType || (prices.length >= 3 && buyText) || (prices.length >= 1 && cartButton && !doc.querySelector('article'))) kind = 'shopping';
    else if (hostMatches(host, CODE_DOMAINS) || doc.querySelectorAll('pre code, pre').length >= 2) kind = 'code';
    else if (doc.querySelector('article') || words > 600 || articleType) kind = 'article';
    else if (doc.querySelectorAll('form input:not([type="hidden"])').length >= 4) kind = 'form';

    return { kind, sensitive: false, dense, grade: Math.round(grade * 10) / 10 };
  }

  const api = { detectPage, readability };
  root.LoonPageKind = api;
  if (typeof module !== 'undefined') module.exports = api;
})(globalThis);
