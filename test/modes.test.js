const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const shopping = require('../brain/shopping');
const food = require('../brain/food');
const { summarizeReviews, extractReviews } = require('../brain/reviews');
const { fingerprint, lookupKnown } = require('../brain/errors');
const { jsonToDto, parseJson, fixGrammar } = require('../brain/devtools');

const fixture = (name) => fs.readFileSync(path.join(__dirname, 'fixtures', name), 'utf8');
const dom = async (html) => (await import('linkedom')).parseHTML(html).document;

test('parseQuantity handles multipacks, compound weights and counts', () => {
  const q = (s) => shopping.parseQuantity(s);
  assert.deepStrictEqual(q('Fizz 12 x 330ml'), { amount: 3960, unit: 'ml' });
  assert.deepStrictEqual(q('1.5 L'), { amount: 1500, unit: 'ml' });
  assert.strictEqual(Math.round(q('2 lb 4 oz').amount), 1021);
  assert.strictEqual(Math.round(q('16 fl oz').amount), 473);
  assert.deepStrictEqual(q('Pack of 6'), { amount: 6, unit: 'count' });
  assert.deepStrictEqual(q('Coffee pods 3 x 20 pods'), { amount: 60, unit: 'count' });
  assert.strictEqual(q('no size here'), null);
});

test('parseQuantity multiplies a labeled Count by the labeled Size', () => {
  assert.strictEqual(Math.round(shopping.parseQuantity('Size: 12 oz Count: 6').amount), 2041);
  assert.strictEqual(Math.round(shopping.parseQuantity('Count: 6 Size: 4 oz').amount), 680);
  assert.strictEqual(Math.round(shopping.parseQuantity('Size: 12 oz').amount), 340);
});

test('parseQuantity reads "two 16 oz bottles" and "half a pound"', () => {
  assert.strictEqual(Math.round(shopping.parseQuantity('two 16 oz bottles').amount), 907);
  assert.strictEqual(Math.round(shopping.parseQuantity('half a pound').amount), 227);
  assert.strictEqual(Math.round(shopping.parseQuantity('a pound').amount), 454);
});

test('parseQuantity multiplies "N x M pack" and keeps the size measure', () => {
  const q = (s) => shopping.parseQuantity(s);
  assert.deepEqual(q('2 x 6 pack'), { amount: 12, unit: 'count' });
  assert.deepEqual(q('3 bottles of 500 ml'), { amount: 1500, unit: 'ml' });
  assert.deepEqual(q('4 cans of 330ml'), { amount: 1320, unit: 'ml' });
  assert.deepEqual(q('3 x 12 pack'), { amount: 36, unit: 'count' });
  assert.deepEqual(q('2 x 12 pack 330ml'), { amount: 7920, unit: 'ml' });
  assert.deepEqual(q('2 x 12 ct'), { amount: 24, unit: 'count' });
});

test('parseQuantity does not double count restated sizes and reads spelled-out units', () => {
  const q = (s) => shopping.parseQuantity(s);
  assert.strictEqual(Math.round(q('16 oz (1 lb)').amount), 454);
  assert.deepStrictEqual(q('Total 1kg (2 x 500g)'), { amount: 1000, unit: 'g' });
  assert.strictEqual(Math.round(q('Sauce 8 oz x 3').amount), 680);
  assert.deepStrictEqual(q('500 grams'), { amount: 500, unit: 'g' });
  assert.deepStrictEqual(q('2 kilograms'), { amount: 2000, unit: 'g' });
  assert.deepStrictEqual(q('750 millilitres'), { amount: 750, unit: 'ml' });
  assert.deepStrictEqual(q('1 liter'), { amount: 1000, unit: 'ml' });
  assert.strictEqual(Math.round(q('1 gallon').amount), 3785);
});

test('parseQuantity reads fractions, counted cans and "12-ct"; parsePrice splits "5 for $10"', () => {
  const q = (s) => shopping.parseQuantity(s);
  assert.strictEqual(Math.round(q('1/2 gallon').amount), 1893);
  assert.strictEqual(Math.round(q('1 1/2 lb').amount), 680);
  assert.strictEqual(Math.round(q('2-1/2 gal').amount), 9464);
  assert.strictEqual(Math.round(q('12 cans x 12 fl oz').amount), 4259);
  assert.deepStrictEqual(q('12-ct'), { amount: 12, unit: 'count' });
  assert.strictEqual(q('500g x 2').amount, 1000);
  assert.strictEqual(q('x2 500ml').amount, 1000);
  assert.strictEqual(shopping.parsePrice('5 for $10'), 2);
});

test('parseQuantity does not square "Pack of 100 count" and counts cans, bottles and softgels', () => {
  const q = (s) => shopping.parseQuantity(s);
  assert.deepStrictEqual(q('Pack of 100 count'), { amount: 100, unit: 'count' });
  assert.deepStrictEqual(q('6 Count (Pack of 4)'), { amount: 24, unit: 'count' });
  assert.deepStrictEqual(q('24 cans'), { amount: 24, unit: 'count' });
  assert.deepStrictEqual(q('60 softgels'), { amount: 60, unit: 'count' });
});

test('parseQuantity reads spelled-out packs, a bare dozen and "pt"', () => {
  const q = (s) => shopping.parseQuantity(s);
  assert.deepStrictEqual(q('six pack'), { amount: 6, unit: 'count' });
  assert.deepStrictEqual(q('Dozen eggs'), { amount: 12, unit: 'count' });
  assert.deepStrictEqual(q('half dozen'), { amount: 6, unit: 'count' });
  assert.strictEqual(Math.round(q('1 pt').amount), 473);
  assert.strictEqual(Math.round(q('two-pack, 8 oz').amount), 454);
});

test('parseQuantity reads hyphenated sizes, pints and "gr"; parsePrice takes the sale price', () => {
  const q = (s) => shopping.parseQuantity(s);
  assert.strictEqual(Math.round(q('32-oz bottle').amount), 907);
  assert.strictEqual(Math.round(q('1 pint').amount), 473);
  assert.deepStrictEqual(q('500 gr'), { amount: 500, unit: 'g' });
  assert.strictEqual(shopping.parsePrice('Was $20.00 Now $15.00'), 15);
});

test('parsePrice takes the sale price over the regular price', () => {
  assert.strictEqual(shopping.parsePrice('Regular price $20.00 Sale price $15.00'), 15);
  assert.strictEqual(shopping.parsePrice('Original price: $50 Current price: $35'), 35);
  assert.strictEqual(shopping.parsePrice('MSRP $60 Our price $45'), 45);
  assert.strictEqual(shopping.parsePrice('Was $20 (sale ends soon)'), 20);
});

test('parsePrice skips a list price printed before the real price', () => {
  assert.strictEqual(shopping.parsePrice('List Price: $29.99 Price: $19.99'), 19.99);
  assert.strictEqual(shopping.parsePrice('Typical price $30 Price $25'), 25);
  assert.strictEqual(shopping.parsePrice('RRP £50 Price £35'), 35);
  assert.strictEqual(shopping.parsePrice('List Price: $29.99'), 29.99);
});

test('parsePrice ignores a saving printed next to the price', () => {
  assert.strictEqual(shopping.parsePrice('Save $5 $20'), 20);
  assert.strictEqual(shopping.parsePrice('$20.00 You save 25%'), 20);
  assert.strictEqual(shopping.parsePrice('$4 off $19.99'), 19.99);
  assert.strictEqual(shopping.parsePrice('$20 (save $5)'), 20);
});

test('parsePrice reads decimal-comma prices with a thousands separator', () => {
  assert.strictEqual(shopping.parsePrice('1.299,99 €'), 1299.99);
  assert.strictEqual(shopping.parsePrice('1 299,00 €'), 1299);
  assert.strictEqual(shopping.parsePrice('$1,299.99'), 1299.99);
  assert.strictEqual(shopping.parsePrice('12,5'), 12.5);
});

test('parsePrice reads prices that group thousands with a space', () => {
  assert.strictEqual(shopping.parsePrice('1 000 Kč'), 1000);
  assert.strictEqual(shopping.parsePrice('12\u00a0500 Ft'), 12500);
  assert.strictEqual(shopping.parsePrice('2 500 ₽'), 2500);
  assert.strictEqual(shopping.parsePrice('$12 99'), 12);
});

test('shop page: structured data → unit prices, best value, warnings, judgy verdict', async () => {
  const doc = await dom(fixture('shop.html'));
  const items = shopping.extractStructured(doc);
  assert.strictEqual(items.length, 3);
  const analysis = shopping.analyze(items, 'Subscribe & Save 5% on repeat deliveries.');
  assert.strictEqual(analysis.unit, 'ml');
  assert.match(analysis.bestValue.name, /Bubbly/); // 11.49 / 8520 ml is cheapest per ml
  assert.match(analysis.cheapest.name, /Fizz/);
  assert.ok(analysis.items.find((i) => /Maison/.test(i.name)).warnings.includes('only 12 reviews'));
  assert.strictEqual(analysis.pageWarnings.length, 1);
  const { text, mood } = shopping.verdict(analysis);
  assert.strictEqual(mood, 'judgy');
  assert.match(text, /Bubbly.*best value.*Maison.*% more per 100 ml/s);
  assert.match(shopping.renderTable(analysis), /\| Bubbly Seltzer 24 x 355ml \| \$11\.49 \| \$0\.13 \| 🏆 value/);
});

test('extractor selectors apply to listings without structured data', async () => {
  const doc = await dom(fixture('shop-plain.html'));
  assert.strictEqual(shopping.extractStructured(doc).length, 0);
  const extractor = { item: 'li.card', name: '.title', price: '.cost' };
  assert.ok(shopping.validExtractor(doc, extractor));
  const analysis = shopping.analyze(shopping.applyExtractor(doc, extractor));
  assert.strictEqual(analysis.unit, 'g');
  assert.match(analysis.bestValue.name, /Espresso Roast 2 lb/);
  assert.ok(shopping.outlineForExtractor(doc).some((l) => /li\.card > span\.cost/.test(l.path)));
  assert.deepStrictEqual(shopping.guessExtractor(doc), { item: 'li.card', name: 'span.title', price: 'span.cost' });
  const mixed = shopping.analyze([{ name: 'Water 1 L', price: 2, currency: 'USD' }, { name: 'Coffee 500g', price: 9, currency: 'USD' }]);
  assert.match(shopping.verdict(mixed).text, /different kinds of products/);
});

test('verdict does not claim best value when sizes are unreadable', () => {
  const item = (name, price) => ({ name, price, currency: 'USD', rating: null, reviewCount: null, sizeText: name });
  const none = shopping.verdict(shopping.analyze([item('Blue Widget', 10), item('Red Widget', 20)])).text;
  assert.match(none, /can't rank value/);
  assert.doesNotMatch(none, /best value/);
  assert.match(shopping.verdict(shopping.analyze([item('Rice 1kg', 5), item('Widget', 3)])).text, /can't rank value/);
});

test('reviews: aspects, stars and quotes without a model', async () => {
  const reviews = extractReviews(await dom(fixture('shop.html')));
  assert.strictEqual(reviews.length, 3);
  const summary = summarizeReviews(reviews);
  assert.match(summary, /Average 3\.7★ from 3 ratings/);
  assert.match(summary, /People like:.*price/);
  assert.match(summary, /Complaints:.*shipping/);
});

test('menu: raw fish and Japanese fish dishes are not listed as vegetarian', () => {
  for (const name of ['Sashimi Platter', 'Sushi Combo', 'Nigiri Set', 'Yellowtail Crudo', 'Beef Carpaccio', 'Dashi Udon']) {
    assert.strictEqual(food.score({ name, description: '' }).likelyVegetarian, false, name);
  }
});

test('menu: decimal-comma prices and burger words are read correctly', () => {
  const [pizza] = food.extractMenu('Margherita Pizza €11,50\nTomato and basil');
  assert.deepStrictEqual([pizza.name, pizza.price], ['Margherita Pizza', 11.5]);
  assert.strictEqual(food.score({ name: 'Hamburger', description: '' }).likelyVegetarian, false);
  assert.strictEqual(food.score({ name: 'Cheeseburger', description: '' }).likelyVegetarian, false);
});

test('menu: bare and trailing-symbol prices count, promos and add-ons do not', () => {
  const items = food.extractMenu('$5 off any entree today\nFree delivery over $25\nGrilled Chicken Wrap - 13.50\nPad Thai 14.00 €\nAdd bacon +$2');
  assert.deepStrictEqual(items.map((i) => [i.name, i.price]), [['Grilled Chicken Wrap', 13.5], ['Pad Thai', 14]]);
});

test('menu: "-free" dishes are dishes, and stray spaces after the price are tidied', () => {
  const items = food.extractMenu('Gluten-free Pasta $14\nChicken-free Pad Thai $12\nMargherita Pizza $14 (V)\nFree refills $0');
  assert.deepStrictEqual(items.map((i) => i.name), ['Gluten-free Pasta', 'Chicken-free Pad Thai', 'Margherita Pizza (V)']);
  assert.strictEqual(food.score(items[1]).likelyVegetarian, true);
  assert.strictEqual(food.score({ name: 'Gluten-free Chicken Wrap', description: '' }).likelyVegetarian, false);
});

test('menu: lightest, protein and vegetarian picks with tips and a warning', () => {
  const text = fixture('menu.html').replace(/<\/p>/g, '\n').replace(/<[^>]+>/g, '').replace(/&amp;/g, '&');
  const items = food.extractMenu(text);
  assert.strictEqual(items.length, 7);
  const lightest = food.recommend(items, 'lightest');
  assert.match(lightest.text, /Steamed Veggie Dumplings|Grilled Chicken Salad/);
  assert.match(lightest.text, /doing crimes/);
  assert.match(food.recommend(items, 'protein').text, /Seared Salmon Bowl|Grilled Chicken Salad/);
  const veg = food.recommend(items, 'vegetarian').text;
  assert.match(veg, /Lemon Sorbet/);
  assert.doesNotMatch(veg, /Calamari|Salmon|Burger/);
  assert.match(veg, /ask the restaurant about allergens/);
});

test('menu: dishes that always hold meat but do not say so are not called vegetarian', () => {
  for (const name of ['Zuppa Toscana', 'Pot Roast', 'Scotch Egg', 'Pad Kra Pao', 'Larb Gai', 'Chicken Satay', 'Hawaiian Pizza', 'Loco Moco', 'Spam Musubi', 'Birria Tacos', 'Souvlaki Plate']) {
    assert.strictEqual(food.score({ name, description: '' }).likelyVegetarian, false, name);
  }
});

test('menu: dishes with hidden meat or fish are not called vegetarian', () => {
  for (const name of ['Caesar Salad', 'Cobb Salad', 'Spaghetti Carbonara', 'Ragù Pappardelle', 'French Onion Soup']) {
    assert.strictEqual(food.score({ name, description: '' }).likelyVegetarian, false, name);
  }
  for (const name of ['Salade Nicoise', 'Chicken Gyro', 'Doner Kebab', 'Wiener Schnitzel', 'Tonkotsu Ramen', 'Philly Cheesesteak', 'BLT', 'Meat Lovers Pizza', 'Seafood Paella', 'Surf and Turf', 'Sloppy Joe', 'Beef Pho', 'Banh Mi', 'Tacos de Carnitas', 'Poke Bowl', 'Lox Bagel']) {
    assert.strictEqual(food.score({ name, description: '' }).likelyVegetarian, false, name);
  }
  assert.strictEqual(food.score({ name: 'Meat-free Chili', description: '' }).likelyVegetarian, true);
  assert.strictEqual(food.score({ name: 'Garden Salad', description: '' }).likelyVegetarian, true);
});

test('errors: fingerprint ignores paths/values; known errors answer from the table', () => {
  const a = fingerprint('TypeError: Cannot read properties of undefined (reading "id")\n    at /Users/a/app.js:12:5');
  const b = fingerprint('TypeError: Cannot read properties of undefined (reading "name")\n    at /srv/x.js:99:1');
  assert.strictEqual(a.hash, b.hash);
  assert.match(lookupKnown('java.lang.NullPointerException\n at com.x.A.run(A.java:3)'), /NullPointerException \(Java\)[\s\S]*Likely fix/);
  assert.match(lookupKnown('Access to fetch at x has been blocked by CORS policy'), /CORS/);
  assert.match(lookupKnown('java.lang.IllegalArgumentException: bound must be positive\n\tat java.base/java.util.Random.nextInt(Random.java:322)'), /IllegalArgumentException \(Java\)/);
  assert.match(lookupKnown('java.lang.NumberFormatException: For input string: "abc"'), /Text isn’t a number/);
  assert.match(lookupKnown('bash: ./run.sh: /bin/bash^M: bad interpreter: No such file or directory'), /Windows line endings/);
  assert.match(lookupKnown('Error: socket hang up\n    at connResetException (node:internal/errors:720:14)'), /socket hang up/);
  assert.match(lookupKnown('Error response from daemon: pull access denied for foo, repository does not exist'), /pull that image/);
  assert.match(lookupKnown('RuntimeError: CUDA out of memory. Tried to allocate 2.00 GiB'), /GPU out of memory/);
  assert.match(lookupKnown('TypeError: Cannot convert undefined or null to object'), /undefined or null/);
  assert.match(lookupKnown('json.decoder.JSONDecodeError: Expecting value: line 1 column 1 (char 0)'), /Invalid JSON \(Python\)/);
  assert.match(lookupKnown("Failed to configure a DataSource: 'url' attribute is not specified"), /no database settings/);
  assert.match(lookupKnown("error: src refspec main does not match any"), /nothing to push/);
  assert.match(lookupKnown('[ERROR] Failed to execute goal org.apache.maven.plugins:maven-compiler-plugin:3.8.1:compile (default-compile) on project demo'), /Maven build failed/);
  assert.match(lookupKnown('Error: JAVA_HOME is not set and no java command could be found in your PATH.'), /JAVA_HOME/);
  assert.match(lookupKnown("git: 'comit' is not a git command. See 'git --help'."), /Mistyped git command/);
  assert.match(lookupKnown('> Task :compileJava FAILED'), /Gradle compile/);
  assert.match(lookupKnown("ERROR 1064 (42000): You have an error in your SQL syntax; check the manual"), /MySQL syntax/);
  assert.match(lookupKnown('xcode-select: error: invalid developer directory'), /Xcode command line/);
  assert.match(lookupKnown('fatal: bad object HEAD'), /Corrupt git/);
  assert.match(lookupKnown("Your branch and 'origin/main' have diverged"), /diverged/);
  assert.match(lookupKnown('Whitelabel Error Page\nThis application has no explicit mapping for /error, so you are seeing this as a fallback.'), /Whitelabel Error Page \(Spring Boot\)/);
  assert.match(lookupKnown('java.sql.SQLSyntaxErrorException: ORA-00942: table or view does not exist'), /Oracle database error/);
  assert.match(lookupKnown('pandas.errors.ParserError: Error tokenizing data. C error: Expected 1 fields in line 3, saw 2'), /CSV could not be parsed/);
  assert.match(lookupKnown('./main.go:9:14: cannot use x (variable of type int) as string value in argument to f'), /Type mismatch \(Go\)/);
  assert.match(lookupKnown('cannot use x (type int) as type string in assignment'), /Type mismatch \(Go\)/);
  assert.match(lookupKnown('remote: Support for password authentication was removed on August 13, 2021.\nfatal: Authentication failed for \'https://github.com/x/y.git/\''), /GitHub no longer takes your password/);
  assert.match(lookupKnown('error[E0425]: cannot find value `count` in this scope'), /Name not found \(Rust\)/);
  assert.match(lookupKnown('./main.go:5:2: undefined: foo'), /Undefined name \(Go\)/);
  assert.match(lookupKnown("main.cpp:3:1: error: 'vector' does not name a type"), /Unknown type \(C\+\+\)/);
  assert.match(lookupKnown('ld: library not found for -lssl\nclang: error: linker command failed'), /Linker cannot find a library/);
  assert.match(lookupKnown('/usr/bin/ld: cannot find -lz'), /Linker cannot find a library/);
  assert.match(lookupKnown('Error: Unable to access jarfile app.jar'), /cannot find the jar file/);
  assert.match(lookupKnown('SQLSTATE[23000]: Integrity constraint violation: 1062 Duplicate entry \'a@b.c\' for key users.email'), /Duplicate value \(SQL\)/);
  assert.match(lookupKnown('npm ERR! Missing script: "start"\n\nnpm ERR! To see a list of scripts, run:'), /npm script not found/);
  assert.match(lookupKnown("error: pathspec 'main' did not match any file(s) known to git"), /branch or file/);
  assert.match(lookupKnown("TypeError: Cannot destructure property 'a' of 'undefined' as it is undefined."), /Destructuring undefined/);
  assert.match(lookupKnown("UnboundLocalError: local variable 'x' referenced before assignment"), /before it is set/);
  assert.match(lookupKnown('TypeError: list indices must be integers or slices, not str'), /Wrong kind of index/);
  assert.match(lookupKnown('ValueError: too many values to unpack (expected 2)'), /Unpacking the wrong number/);
  assert.match(lookupKnown('java.util.NoSuchElementException: No value present'), /Optional/);
  assert.match(lookupKnown('Exception in thread "main" java.lang.UnsupportedOperationException'), /List\.of/);
  assert.match(lookupKnown('TypeError: Object of type datetime is not JSON serializable'), /default=str/);
  assert.match(lookupKnown('docker: Error response from daemon: Conflict. The container name "/web" is already in use by container abc.'), /docker rm/);
  assert.match(lookupKnown('fatal: The current branch feature has no upstream branch.\nTo push the current branch and set the remote as upstream, use'), /set-upstream/);
  assert.match(lookupKnown('Error: error:0308010C:digital envelope routines::unsupported\n  opensslErrorStack'), /openssl-legacy-provider/);
  assert.match(lookupKnown('error: linker `cc` not found\n  |\n  = note: No such file or directory (os error 2)'), /C linker missing/);
  assert.match(lookupKnown('gyp ERR! find Python Python is not set from command line or npm configuration'), /node-gyp can’t find Python/);
  assert.match(lookupKnown('Port 3000 is already in use'), /Port already in use/);
  assert.match(lookupKnown('@@@ WARNING: REMOTE HOST IDENTIFICATION HAS CHANGED! @@@\nHost key verification failed.'), /ssh-keygen -R/);
  assert.match(lookupKnown("You are in 'detached HEAD' state. You can look around"), /git switch -c/);
  assert.match(lookupKnown('Error: Error acquiring the state lock\n  Lock Info:'), /force-unlock/);
  assert.match(lookupKnown('go: cannot find main module, but found .git/config in /src'), /go mod init/);
  assert.match(lookupKnown("[UnhandledPromiseRejection: This error originated either by throwing inside of an async function"), /Unhandled promise rejection/);
  assert.match(lookupKnown(' ! [rejected]        main -> main (non-fast-forward)'), /git pull --rebase/);
  assert.match(lookupKnown('Get "https://x": tls: failed. x509: certificate signed by unknown authority'), /Certificate not trusted/);
  assert.match(lookupKnown("thread 'main' panicked at 'called `Option::unwrap()` on a `None` value', src/main.rs:4:5"), /unwrap on None or Err/);
  assert.match(lookupKnown('Error: Objects are not valid as a React child (found: object with keys {a})'), /Render a field/);
  assert.match(lookupKnown('xcrun: error: invalid active developer path (/Library/Developer/CommandLineTools)'), /xcode-select --install/);
  assert.match(lookupKnown('MongoServerError: E11000 duplicate key error collection: app.users index: email_1'), /Duplicate value/);
  assert.match(lookupKnown('ssh: connect to host example.com port 22: Operation timed out'), /SSH connection timed out/);
  assert.match(lookupKnown('psql: error: connection to server on socket "/tmp/.s.PGSQL.5432" failed: No such file or directory'), /Postgres/);
  assert.match(lookupKnown('error: externally-managed-environment\n\n× This environment is externally managed'), /virtual environment/);
  assert.match(lookupKnown("java.sql.SQLException: Access denied for user 'root'@'localhost' (using password: YES)"), /Database login/);
  assert.match(lookupKnown('ssl.SSLCertVerificationError: [SSL: CERTIFICATE_VERIFY_FAILED] certificate verify failed'), /certificate/i);
  assert.match(lookupKnown('Error: getaddrinfo ENOTFOUND api.example.com'), /DNS/);
  assert.match(lookupKnown('sh: 1: vite: not found'), /Command not found/);
  assert.match(lookupKnown('TypeError: can only concatenate str (not "int") to str'), /Wrong type/);
  assert.match(lookupKnown('panic: runtime error: index out of range [3] with length 3'), /Index out of range/);
  assert.strictEqual(lookupKnown('SomethingTotallyNewError: flux capacitor'), null);
  assert.strictEqual(lookupKnown('ValueError: bad input\n  at run (/src/app.js:404:3)'), null, 'a line number is not an HTTP status');
  assert.strictEqual(lookupKnown('Process failed at line 500'), null);
  assert.match(lookupKnown('Request failed with status code 404'), /404 Not Found/);
  assert.match(lookupKnown("AttributeError: 'NoneType' object has no attribute 'foo'"), /NoneType/);
  assert.doesNotMatch(lookupKnown('git@github.com: Permission denied (publickey).'), /\*\*Permission denied\*\*/, 'an SSH key problem is not a file permission problem');
  assert.match(lookupKnown("ValueError: invalid literal for int() with base 10: 'abc'"), /isn’t a number/);
  assert.match(lookupKnown('ZeroDivisionError: division by zero'), /Division by zero/);
  assert.match(lookupKnown("./run.sh: line 7: syntax error near unexpected token `fi'"), /Shell syntax error/);
  assert.match(lookupKnown('AssertionError: expected 3 to equal 4'), /Assertion failed/);
  assert.match(lookupKnown("AttributeError: module 'numpy' has no attribute 'int'"), /Missing attribute/);
  assert.match(lookupKnown('TypeError: items is not iterable'), /not iterable \(JavaScript\)/);
  assert.match(lookupKnown("TypeError: 'int' object is not iterable"), /Wrong type/, 'the Python wording keeps its own entry');
  assert.match(lookupKnown("fatal: could not read Username for 'https://github.com': terminal prompts disabled"), /Git can’t log in/);
  assert.match(lookupKnown("TypeError: Cannot read property 'length' of undefined"), /Reading a property/);
  assert.match(lookupKnown("TypeError: Cannot set property 'x' of undefined"), /Setting a property/);
  assert.match(lookupKnown("Module not found: Error: Can't resolve 'react' in '/app/src'"), /Module not found/);
  assert.match(lookupKnown("NameError: name 'totl' is not defined"), /NameError \(Python\)/);
  assert.match(lookupKnown("ImportError: cannot import name 'x' from 'y' (y.py)"), /ImportError \(Python\)/);
  assert.match(lookupKnown('  File "a.py", line 3\n    print "hi"\nSyntaxError: Missing parentheses in call to \'print\'.'), /SyntaxError \(Python\)/);
  assert.match(lookupKnown("Uncaught SyntaxError: Unexpected token '<'"), /HTML page/);
  assert.match(lookupKnown('Unexpected token < in JSON at position 0'), /Invalid JSON/, 'the JSON entry keeps its own answer');
  assert.strictEqual(lookupKnown("SyntaxError: Unexpected token '}'"), null, 'a stray brace is not an HTML page');
  assert.match(lookupKnown('java.net.BindException: Address already in use'), /Port already in use/);
  assert.match(lookupKnown('Web server failed to start. Port 8080 was already in use.'), /Port already in use/);
  assert.match(lookupKnown('zsh: command not found: nvm'), /Command not found/);
  assert.match(lookupKnown('Error: Request failed with status code 429'), /429 Too Many Requests/);
  assert.match(lookupKnown('HTTP/1.1 503 Service Unavailable'), /503/);
  assert.match(lookupKnown("TypeError: Cannot set properties of null (setting 'innerHTML')"), /Setting a property of null/);
  assert.match(lookupKnown("FileNotFoundError: [Errno 2] No such file or directory: 'x.csv'"), /File not found/);
  assert.match(lookupKnown('npm ERR! code ELIFECYCLE'), /npm script failed/);
  assert.match(lookupKnown('npm ERR! code ERESOLVE\nnpm ERR! ERESOLVE could not resolve'), /dependency conflict/);
  assert.match(lookupKnown('ENOSPC: no space left on device, write'), /Disk full/);
  assert.match(lookupKnown('Error: ENOSPC: System limit for number of file watchers reached, watch src'), /file watchers/);
  assert.match(lookupKnown('npm ERR! code E404\nnpm ERR! 404 Not Found - GET https://registry.npmjs.org/foo'), /npm package not found/);
  assert.match(lookupKnown("The term 'git' is not recognized as the name of a cmdlet, function, script file"), /Command not found/);
  assert.match(lookupKnown("Error: EMFILE: too many open files, open 'a.txt'"), /Too many open files/);
  assert.match(lookupKnown("'pnpm' is not recognized as an internal or external command,\noperable program or batch file."), /Command not found/);
  assert.match(lookupKnown('git@github.com: Permission denied (publickey).\nfatal: Could not read from remote repository.'), /SSH key rejected/);
  assert.match(lookupKnown('zsh: Segmentation fault  ./a.out'), /Segmentation fault/);
  assert.match(lookupKnown('ERROR: No matching distribution found for foo'), /pip can/);
  assert.match(lookupKnown('Error: Invalid hook call. Hooks can only be called inside of the body'), /Invalid hook call/);
  assert.match(lookupKnown('Error: Too many re-renders. React limits the number of renders'), /Render loop/);
  assert.match(lookupKnown("error TS2339: Property 'foo' does not exist on type 'Bar'."), /does not exist on type/);
  assert.match(lookupKnown('error[E0502]: cannot borrow `v` as mutable because it is also borrowed as immutable'), /Borrow conflict/);
  assert.match(lookupKnown('web-1  0/1  CrashLoopBackOff  5  3m'), /CrashLoopBackOff/);
  assert.match(lookupKnown('Back-off pulling image "foo:latest"\nImagePullBackOff'), /Image pull failed/);
  assert.match(lookupKnown('Container exited with code 137'), /exit 137/);
  assert.match(lookupKnown('Error: unable to verify the first certificate'), /Certificate not trusted/);
  assert.match(lookupKnown("fatal: unable to access 'https://github.com/x.git/': SSL certificate problem: self signed certificate in certificate chain"), /Certificate not trusted/);
  assert.match(lookupKnown('Killed: 9'), /exit 137/);
  assert.equal(lookupKnown('He Killed it'), null);
  assert.match(lookupKnown("error: failed to push some refs to 'origin'"), /push rejected/);
  assert.match(lookupKnown('Main.java:5: error: cannot find symbol'), /Cannot find symbol/);
  assert.match(lookupKnown('FATAL ERROR: Reached heap limit Allocation failed - JavaScript heap out of memory'), /Node ran out of memory/);
  assert.match(lookupKnown('java.lang.ClassCastException: class A cannot be cast to class B'), /ClassCastException/);
  assert.match(lookupKnown("java.sql.SQLSyntaxErrorException: Unknown column 'email' in 'field list'"), /Column not found/);
  assert.match(lookupKnown('ERROR:  column "emial" does not exist\nLINE 1: SELECT emial FROM users'), /Column not found/);
  assert.match(lookupKnown('sqlite3.OperationalError: no such column: emial'), /Column not found/);
  assert.match(lookupKnown('Cannot connect to the Docker daemon at unix:///var/run/docker.sock. Is the docker daemon running?'), /Docker daemon/);
  assert.match(lookupKnown('permission denied while trying to connect to the Docker daemon socket at unix:///var/run/docker.sock'), /Docker daemon/);
  assert.match(lookupKnown('nginx: [emerg] bind() to 0.0.0.0:80 failed (98: Address already in use)'), /Port already in use/);
  assert.match(lookupKnown('Unsupported class file major version 65'), /Java version/);
  assert.match(lookupKnown('Process finished with exit code 139'), /Segmentation fault/);
  assert.match(lookupKnown("src/app.ts(12,5): error TS2345: Argument of type 'string' is not assignable to parameter of type 'number'."), /TypeScript/);
  assert.match(lookupKnown("TypeError: 'int' object is not subscriptable"), /Python/);
  assert.match(lookupKnown('Warning: Each child in a list should have a unique "key" prop.'), /React/);
  assert.match(lookupKnown('ERROR: duplicate key value violates unique constraint "users_pkey"'), /Duplicate value/);
  assert.match(lookupKnown('error: Your local changes to the following files would be overwritten by merge:'), /git/);
  assert.match(lookupKnown('panic: runtime error: invalid memory address or nil pointer dereference'), /Nil pointer/);
  assert.match(lookupKnown('error[E0382]: borrow of moved value: `s`'), /moved value/);
  assert.match(lookupKnown('502 Bad Gateway'), /502 Bad Gateway/);
  assert.match(lookupKnown('upstream: 504 Gateway Time-out'), /504 Gateway Timeout/);
  assert.strictEqual(lookupKnown('ValueError at app.js:502:9'), null, 'a line number is not a 502');
  assert.match(lookupKnown('Exception in thread "main" java.lang.NoSuchMethodError: com.foo.Bar.baz()V'), /Method missing/);
  assert.match(lookupKnown('org.hibernate.LazyInitializationException: could not initialize proxy - no Session'), /Lazy loading/);
  assert.match(lookupKnown('fatal: refusing to merge unrelated histories'), /Unrelated histories/);
  assert.match(lookupKnown("fatal: Unable to create '/repo/.git/index.lock': File exists.\n\nAnother git process seems to be running"), /Git lock file/);
  assert.match(lookupKnown('error: could not lock config file .git/config: File exists'), /Git lock file/);
  assert.match(lookupKnown("org.springframework.beans.factory.UnsatisfiedDependencyException: Error creating bean with name 'userController'"), /couldn’t build a bean/);
  assert.match(lookupKnown('org.springframework.dao.DataIntegrityViolationException: could not execute statement'), /constraint/);
  assert.match(lookupKnown("com.fasterxml.jackson.databind.exc.MismatchedInputException: Cannot deserialize value of type `int`"), /Request body/);
  assert.match(lookupKnown("UnicodeDecodeError: 'utf-8' codec can't decode byte 0xff in position 0"), /encoding/);
  assert.match(lookupKnown('Error: Hydration failed because the initial UI does not match what was rendered on the server.'), /Hydration/);
});

test('JSON → DTO with quicktype; grammar fixes with Harper', async () => {
  const java = await jsonToDto('{"id": 7, "name": "Loon", "tags": ["cat"]}', 'java');
  assert.match(java, /```java[\s\S]*class Root[\s\S]*private List<String> tags;/);
  const ts = await jsonToDto('{"id": 7}', 'typescript');
  assert.match(ts, /export interface Root \{\s+id: number;/);
  const { fixed, changes } = await fixGrammar('Their is a issue with teh report.');
  assert.strictEqual(fixed, 'There is an issue with the report.');
  assert.strictEqual(changes.length, 3);
});

test('JSON → DTO accepts trailing commas but still rejects other broken JSON', async () => {
  const java = await jsonToDto('{"id": 7, "tags": ["a",],}', 'java');
  assert.match(java, /private long id;[\s\S]*List<String> tags;/);
  await assert.rejects(jsonToDto('{"id": 7', 'java'));
});

test('JSON → DTO keeps the real key for Java keywords so Spring Boot can bind them', async () => {
  const java = await jsonToDto('{"class": "A", "default": 1}', 'java');
  assert.match(java, /@JsonProperty\("class"\)/);
  assert.match(java, /@JsonProperty\("default"\)/);
});

test('JSON → DTO reads JS object literals: single quotes, bare keys, comments', async () => {
  const java = await jsonToDto("{id: 7, 'name': 'it\\'s', // who\n tags: ['a'],}", 'java');
  assert.match(java, /private long id;[\s\S]*String name;[\s\S]*List<String> tags;/);
  assert.deepStrictEqual(parseJson('{"s": "a,}", "b": true}'), { s: 'a,}', b: true });
  assert.throws(() => parseJson('{bad'));
});

test('JSON → DTO skips "..." placeholders that docs leave in examples', () => {
  assert.deepStrictEqual(parseJson('{\n  "id": 1,\n  "items": [\n    {"a": 1},\n    ...\n  ]\n}'), { id: 1, items: [{ a: 1 }] });
  assert.deepStrictEqual(parseJson('{"id": 1, "name": "x", ...}'), { id: 1, name: 'x' });
  assert.deepStrictEqual(parseJson('[1, ..., 5]'), [1, 5]);
  assert.deepStrictEqual(parseJson('{"s": "wait..."}'), { s: 'wait...' });
});

test('JSON → DTO reads pastes with a line-number gutter, HTML-escaped quotes or non-breaking spaces', () => {
  assert.deepStrictEqual(parseJson('1 {\n2   "a": 1,\n3   "b": "x"\n4 }'), { a: 1, b: 'x' });
  assert.deepStrictEqual(parseJson('1| {\n2|   "a": 1\n3| }'), { a: 1 });
  assert.deepStrictEqual(parseJson('{&quot;a&quot;:1,&quot;b&quot;:[1,2]}'), { a: 1, b: [1, 2] });
  assert.deepStrictEqual(parseJson('{\u00a0"a":\u00a01}'), { a: 1 });
  assert.deepStrictEqual(parseJson('[\n1,\n2\n]'), [1, 2]);
});

test('JSON → DTO reads Python literals, JSON lines and JSON with prose around it', () => {
  assert.deepStrictEqual(parseJson("{'ok': True, 'x': None, 'n': False}"), { ok: true, x: null, n: false });
  assert.deepStrictEqual(parseJson('{"a": 1}\n{"a": 2}'), [{ a: 1 }, { a: 2 }]);
  assert.deepStrictEqual(parseJson('{"a":1}{"b":"}{"}'), [{ a: 1 }, { b: '}{' }]);
  assert.deepStrictEqual(parseJson('{\n  "a": 1\n}\n\n{\n  "a": 2\n}'), [{ a: 1 }, { a: 2 }]);
  assert.throws(() => parseJson('{"a":1}}'));
  assert.deepStrictEqual(parseJson('Here is the response: {"id": 7} hope that helps'), { id: 7 });
  assert.throws(() => parseJson('hello world\nnothing here'));
});

test('JSON → DTO reads curly quotes from word processors and chat apps', () => {
  assert.deepStrictEqual(parseJson('{“id”: 7, “name”: “it’s Loon”}'), { id: 7, name: 'it’s Loon' });
  assert.deepStrictEqual(parseJson('{”a”: ”b”}'), { a: 'b' });
});

test('JSON → DTO keeps the other fields when a value is NaN, Infinity or undefined', () => {
  assert.deepStrictEqual(parseJson('{"a": NaN, "b": -Infinity, "c": Infinity, "d": undefined, "e": 1}'), { a: null, b: null, c: null, d: null, e: 1 });
  assert.deepStrictEqual(parseJson('{"NaN": 1}'), { NaN: 1 });
});

test('JSON → DTO types a number written as 10.0 as a decimal, not a long', async () => {
  const out = await jsonToDto('{"price": 10.0, "qty": 2, "note": "v1.0 is 2.0", "tags": [1.0, 2]}');
  assert.match(out, /double price;/);
  assert.match(out, /long qty;/);
  assert.match(out, /List<Double> tags;/);
});

test('JSON → DTO handles top-level arrays, plain values and multi-class Java', async () => {
  const list = await jsonToDto('[{"id": 1}, {"id": 2, "name": "x"}]', 'java');
  assert.match(list, /one per item/);
  assert.match(list, /class Root[\s\S]*private String name;/);
  assert.match(await jsonToDto('42', 'java'), /no fields/);
  const nested = await jsonToDto('{"user": {"id": 1}, "items": [{"sku": "a"}]}', 'java');
  assert.ok(!/package io\.quicktype/.test(nested), 'no package line left in the extra classes');
});

test('Java DTOs keep JSON names that getters would not bind, without the converter boilerplate', async () => {
  const java = await jsonToDto('{"created_at": "x", "first-name": "A", "userId": 3}', 'java');
  assert.match(java, /@JsonProperty\("created_at"\)/);
  assert.match(java, /@JsonProperty\("userId"\)/);
  assert.ok(!/Converter/.test(java), 'no Converter class');
  const plain = await jsonToDto('{"id": 7, "name": "Loon"}', 'java');
  assert.ok(!/JsonProperty/.test(plain), 'simple keys stay annotation free');
});

test('grammar fixer leaves other languages and chat shorthand alone', async () => {
  const spanish = await fixGrammar('Hola, como estas? Quiero un cafe por favor.');
  assert.strictEqual(spanish.fixed, 'Hola, como estas? Quiero un cafe por favor.');
  assert.ok(spanish.notEnglish);
  for (const text of ['Buenos días a todos los amigos', 'Ciao, come stai oggi?']) {
    const r = await fixGrammar(text);
    assert.strictEqual(r.fixed, text);
    assert.ok(r.notEnglish);
  }
  const chat = await fixGrammar('can u send me teh report');
  assert.strictEqual(chat.fixed, 'can u send me the report');
  for (const text of ['omg that was fun', 'thx for the help', 'lol that is funny', 'ok see you', 'brb in a sec']) {
    assert.strictEqual((await fixGrammar(text)).fixed, text);
  }
});

test('grammar fixer turns "your" into "you\'re" before a verb or article, but not in "your welcome message"', async () => {
  for (const [text, want] of [['Your the best', "You're the best"], ['Thanks, your welcome!', "Thanks, you're welcome!"], ['your going to love it', "you're going to love it"], ['Your a star', "You're a star"]]) {
    assert.strictEqual((await fixGrammar(text)).fixed, want);
  }
  for (const text of ['Check your welcome message', 'Do your best', 'Your not-for-profit status']) {
    assert.strictEqual((await fixGrammar(text)).fixed, text);
  }
});

test('grammar fixer leaves informal spellings that Harper would turn into other words', async () => {
  for (const text of ['see you tonite', 'ok untill friday']) {
    assert.strictEqual((await fixGrammar(text)).fixed, text);
  }
  assert.strictEqual((await fixGrammar('Should of called earlier')).fixed, 'Should have called earlier');
});

test('grammar fixer keeps enquire and asap, and prefers the dropped letter', async () => {
  for (const text of ['I am writing to enquire about the job.', 'Please send it asap.']) {
    assert.strictEqual((await fixGrammar(text)).fixed, text);
  }
  assert.strictEqual((await fixGrammar('Wich one is better?')).fixed, 'Which one is better?');
});

test('grammar fixer does not cut a misspelling short or split it into two words', async () => {
  assert.strictEqual((await fixGrammar('Thankyou for your help')).fixed, 'Thankyou for your help');
  assert.strictEqual((await fixGrammar('I belive you')).fixed, 'I belive you');
  assert.strictEqual((await fixGrammar('I recieve it')).fixed, 'I receive it');
  assert.strictEqual((await fixGrammar('alot of it')).fixed, 'a lot of it');
});

test('grammar fixer leaves file names, hashtags and handles alone', async () => {
  for (const text of ['The file is config.yaml and main.js', 'Hey @john check #todo and $HOME', 'Open src/utils.js now']) {
    assert.strictEqual((await fixGrammar(text)).fixed, text);
  }
  assert.strictEqual((await fixGrammar('I recieved it. Thanks.')).fixed, 'I received it. Thanks.');
});

test('grammar fixer does not swap unknown names for other words or restyle phone numbers', async () => {
  const name = 'Thanks,\n\nAkankshya';
  assert.strictEqual((await fixGrammar(name)).fixed, name);
  assert.strictEqual((await fixGrammar('Call me on 555-1234 please')).fixed, 'Call me on 555-1234 please');
  assert.strictEqual((await fixGrammar('I recieve alot of emails')).fixed, 'I receive a lot of emails');
});

test('grammar fixer keeps names, does not shrink words to one letter and does not loop', async () => {
  assert.strictEqual((await fixGrammar('Dear Sam, I hope your well.')).fixed, 'Dear Sam, I hope your well.');
  assert.strictEqual((await fixGrammar('Ill be there at 5 and im bringing cake')).fixed, 'Ill be there at 5 and im bringing cake');
  const loop = await fixGrammar("They're going to there house");
  assert.ok(loop.changes.length < 5, `${loop.changes.length} changes`);
  assert.strictEqual(loop.fixed, "They're going to their house");
});

test('grammar fixer leaves acronyms, British spellings and initialisms alone', async () => {
  for (const text of ['Can you send it by EOD?', 'The meeting is cancelled, my favourite colour is blue.', 'Reply ASAP please.']) {
    assert.strictEqual((await fixGrammar(text)).fixed, text);
  }
});

test('menu: veggie burgers count as vegetarian, two prices on one line name one dish, currency is kept', () => {
  const items = food.extractMenu('Soup $6 | Bowl $8\nVeggie Burger $11\nHamburger $12\nFish & Chips £13.50');
  assert.strictEqual(items[0].name, 'Soup');
  const picks = food.recommend(items, 'vegetarian').text;
  assert.match(picks, /Veggie Burger/);
  assert.doesNotMatch(picks, /\*\*Hamburger/);
  assert.match(food.recommend(items, 'protein').text, /£13\.50/);
});

test('menu: dumplings, wings and lasagna are not called vegetarian unless the name says so', () => {
  const items = food.extractMenu('Steamed Dumplings $8\nBuffalo Wings $12\nLasagna $15\nVegetable Dumplings $8\nCauliflower Wings $11\nKale Salad $10');
  const picks = food.recommend(items, 'vegetarian').text;
  for (const name of ['Vegetable Dumplings', 'Cauliflower Wings', 'Kale Salad']) assert.match(picks, new RegExp(name));
  for (const name of ['Steamed Dumplings', 'Buffalo Wings', 'Lasagna']) assert.doesNotMatch(picks, new RegExp(`\\*\\*${name}`));
});

test('parsePrice and parseQuantity read lakh grouping, bare cents, dozens and half sizes', () => {
  assert.strictEqual(shopping.parsePrice('₹1,29,999'), 129999);
  assert.strictEqual(shopping.parsePrice('$.99'), 0.99);
  assert.deepStrictEqual(shopping.parseQuantity('1 dozen'), { amount: 12, unit: 'count' });
  assert.deepStrictEqual(shopping.parseQuantity('half dozen eggs'), { amount: 6, unit: 'count' });
  assert.ok(Math.abs(shopping.parseQuantity('half gallon').amount - 1892.705892) < 1e-6);
});

test('parseQuantity reads a thousands comma but keeps a European decimal', () => {
  assert.deepStrictEqual(shopping.parseQuantity('1,000 g'), { amount: 1000, unit: 'g' });
  assert.deepStrictEqual(shopping.parseQuantity('2 x 1,500 ml'), { amount: 3000, unit: 'ml' });
  assert.deepStrictEqual(shopping.parseQuantity('0,125 l'), { amount: 125, unit: 'ml' });
  assert.deepStrictEqual(shopping.parseQuantity('1,5 l'), { amount: 1500, unit: 'ml' });
});

test('parseQuantity: a count spelled out twice is not doubled, "kilo", "gm" and "set of" parse', () => {
  assert.deepStrictEqual(shopping.parseQuantity('12 ct (2 x 6)'), { amount: 12, unit: 'count' });
  assert.deepStrictEqual(shopping.parseQuantity('12 Count (Pack of 2)'), { amount: 24, unit: 'count' });
  assert.deepStrictEqual(shopping.parseQuantity('1 Kilo'), { amount: 1000, unit: 'g' });
  assert.deepStrictEqual(shopping.parseQuantity('250gm'), { amount: 250, unit: 'g' });
  assert.deepStrictEqual(shopping.parseQuantity('Set of 4'), { amount: 4, unit: 'count' });
});

test('parseQuantity: "a pound", "case of 24", pairs and sheets parse', () => {
  assert.deepStrictEqual(shopping.parseQuantity('a pound'), { amount: 453.59237, unit: 'g' });
  assert.deepStrictEqual(shopping.parseQuantity('Case of 24'), { amount: 24, unit: 'count' });
  assert.deepStrictEqual(shopping.parseQuantity('3 pairs'), { amount: 3, unit: 'count' });
  assert.deepStrictEqual(shopping.parseQuantity('100 sheets'), { amount: 100, unit: 'count' });
});

test('menu: one-digit cents keep the whole price, em dashes are trimmed, "Veg Burger" is vegetarian', () => {
  const items = food.extractMenu('Side salad $4.5\nCheese pizza 9.5€\nTofu Stir-fry — $13\nVeg Burger $12');
  assert.deepStrictEqual(items.map((i) => [i.name, i.price]), [['Side salad', 4.5], ['Cheese pizza', 9.5], ['Tofu Stir-fry', 13], ['Veg Burger', 12]]);
  assert.match(food.recommend(items, 'vegetarian').text, /Veg Burger/);
});

test('menu: a price range is one price and "cod" is not counted as a second fish protein', () => {
  const items = food.extractMenu('Pizza $11 - 14\nPasta $12 - 15 oz\nFish & Chips $14\nBeer-battered cod with fries');
  assert.deepStrictEqual(items.map((i) => [i.name, i.price]), [['Pizza', 11], ['Pasta - 15 oz', 12], ['Fish & Chips', 14]]);
  assert.deepStrictEqual(food.score(items[2]).proteins, ['cod']);
});

test('menu: chicken-fried steak is not counted as chicken protein', () => {
  const [item] = food.extractMenu('Chicken-fried Steak $16');
  assert.deepStrictEqual(food.score(item).proteins, ['steak']);
});

test('menu: a "-free" dish does not list that ingredient as its protein', () => {
  const items = food.extractMenu('Chicken-free Nuggets $7\nDairy-free Tofu Bowl $11');
  assert.deepStrictEqual(food.score(items[0]).proteins, []);
  assert.deepStrictEqual(food.score(items[1]).proteins, ['tofu']);
});

test('menu: plant-based meat names do not list the meat as protein', () => {
  const [wings, ribs] = food.extractMenu('Vegan Chicken Wings $12\nPlant-based Ribs $11');
  assert.deepStrictEqual(food.score(wings).proteins, []);
  assert.deepStrictEqual(food.score(ribs).proteins, []);
});

test('grammar fixer leaves code identifiers, stretched words and vowel-less abbreviations alone', async () => {
  for (const text of ['using useState hook to fetch data', 'that was sooo funny', 'see you tmrw at the office']) {
    assert.strictEqual((await fixGrammar(text)).changes.filter((c) => /use|soo|tmrw/.test(c)).length, 0, text);
  }
  assert.ok((await fixGrammar('I recieve it')).fixed.includes('receive'));
});

test('grammar fixer leaves room numbers and "It\'s Dr. Smith\'s" alone, and never drops a word from "Your the"', async () => {
  for (const text of ['The meeting is in room 4B', "It's Dr. Smith's office"]) {
    assert.strictEqual((await fixGrammar(text)).fixed, text);
  }
  assert.ok(/the best/.test((await fixGrammar('Your the best')).fixed));
  assert.ok((await fixGrammar('Its a nice day')).fixed.startsWith("It's"));
});

test('menu: a trailing comma after the dish name is dropped, and falafel counts as protein, tom yum and lard as not vegetarian', () => {
  const [item] = food.extractMenu('Plant-based nuggets, $8');
  assert.strictEqual(item.name, 'Plant-based nuggets');
  assert.deepStrictEqual(food.score({ name: 'Falafel wrap', description: '' }).proteins, ['falafel']);
  assert.strictEqual(food.score({ name: 'Tom Yum soup', description: '' }).likelyVegetarian, false);
  assert.strictEqual(food.score({ name: 'Refried beans cooked in lard', description: '' }).likelyVegetarian, false);
});

test('JSON to DTO keeps exponent numbers as decimals and says so for an empty object', async () => {
  const java = await jsonToDto('{"rate": 1e3, "small": 2.5E-3, "n": 4}', 'java');
  assert.match(java, /double rate/);
  assert.match(java, /double small/);
  assert.match(java, /long n/);
  assert.match(await jsonToDto('{}', 'java'), /empty/);
  assert.match(await jsonToDto('[{}, {}]', 'typescript'), /empty/);
});

test('menu: a bare whole-number price counts, table and serving counts do not, lamb and dal are proteins', () => {
  const items = food.extractMenu('Caesar Salad 11\nSoup of the day 4 / 6\nTable 5\nServes 4\nEst. 1998\nLamb Kofta Plate $17');
  assert.deepStrictEqual(items.map((i) => [i.name, i.price]), [['Caesar Salad', 11], ['Soup of the day', 6], ['Lamb Kofta Plate', 17]]);
  assert.deepStrictEqual(food.score({ name: 'Lamb Kofta Plate', description: '' }).proteins, ['lamb']);
  assert.deepStrictEqual(food.score({ name: 'Dal Makhani', description: '' }).proteins, ['dal']);
});

test('parsePrice reads cents as a fraction of a dollar', () => {
  assert.strictEqual(shopping.parsePrice('99¢'), 0.99);
  assert.strictEqual(shopping.parsePrice('75 cents'), 0.75);
  assert.strictEqual(shopping.parsePrice('C$10'), 10);
});

test('menu: a size list keeps one dish name, footnote stars are dropped, dashi and pork hide in classic dishes', () => {
  const items = food.extractMenu('Soup of the day 4 / 6\nNachos Supreme $11 *');
  assert.deepStrictEqual(items.map((i) => [i.name, i.price]), [['Soup of the day', 6], ['Nachos Supreme', 11]]);
  for (const name of ['Mapo Tofu', 'Bibimbap', 'Miso Soup', 'Tom Kha Soup']) {
    assert.strictEqual(food.score({ name, description: '' }).likelyVegetarian, false, name);
  }
});

test('grammar fixer picks "writing" for "writting" and does not reword "very good"', async () => {
  assert.strictEqual((await fixGrammar('I am writting a report')).fixed, 'I am writing a report');
  assert.strictEqual((await fixGrammar('This is a very good idea')).fixed, 'This is a very good idea');
});

test('errors: fetch failures, aborted requests, missing tables and browser connection refused are answered from the table', () => {
  assert.match(lookupKnown('(node:123) UnhandledPromiseRejectionWarning: TypeError: fetch failed'), /Network request failed/);
  assert.match(lookupKnown('Uncaught (in promise) DOMException: The user aborted a request.'), /aborted/);
  assert.match(lookupKnown('error: relation "users" does not exist'), /Table not found/);
  assert.match(lookupKnown('curl: (7) Failed to connect to localhost port 8080: Connection refused'), /Connection refused/);
  assert.match(lookupKnown('Failed to load resource: net::ERR_CONNECTION_REFUSED'), /Connection refused/);
  assert.match(lookupKnown('Access to fetch at x from origin y has been blocked by CORS policy: Failed to fetch'), /CORS/);
});

test('parseQuantity multiplies a chain of packs, counts tea bags, and parsePrice reads "$1 299.00"', () => {
  const q = (s) => shopping.parseQuantity(s);
  assert.deepStrictEqual(q('2 × 6 × 330 ml'), { amount: 3960, unit: 'ml' });
  assert.deepStrictEqual(q('100 tea bags'), { amount: 100, unit: 'count' });
  assert.strictEqual(shopping.parsePrice('$1 299.00'), 1299);
  assert.strictEqual(shopping.parsePrice('Pack 2 100.00'), 2);
});

test('menu: poutine and tonkatsu are not vegetarian, and fish and chips, poutine and masala are not light', () => {
  const items = food.extractMenu('Poutine $9\nVeggie Poutine $9\nTonkatsu $14\nFish and Chips $14\nChicken Tikka Masala $15\nGrilled Chicken Salad $12');
  const veg = food.recommend(items, 'vegetarian', { count: 10 }).text;
  assert.match(veg, /Veggie Poutine/);
  assert.doesNotMatch(veg, /\*\*(Poutine|Tonkatsu)/);
  const lightest = food.recommend(items, 'lightest', { count: 2 }).text;
  assert.doesNotMatch(lightest, /Fish and Chips|Masala|\*\*Poutine/);
});

test('menu: club sandwiches and chef salads are not vegetarian, and chicken parmesan is not light', () => {
  const items = food.extractMenu('Club Sandwich $11\nChef’s Salad $10\nGarden Salad $7\nChicken Parmesan $16\nMushroom Risotto $15');
  const veg = food.recommend(items, 'vegetarian', { count: 10 }).text;
  assert.match(veg, /Garden Salad/);
  assert.doesNotMatch(veg, /Club Sandwich|Chef/);
  assert.ok(food.score(items[3]).heaviness >= 2);
});

test('json to dto: an object whose keys look like a map still gets a class with fields', async () => {
  const ts = await jsonToDto('{"2024-01": 10, "2024-02": 12}', 'typescript');
  assert.match(ts, /interface Root/);
  assert.match(ts, /"2024-01": number/);
  const java = await jsonToDto('{"1st": 1, "my key": 2}', 'java');
  assert.match(java, /public class Root/);
  assert.doesNotMatch(java, /Converter/);
  const kt = await jsonToDto('{"1st": 1, "my key": 2}', 'kotlin');
  assert.match(kt, /data class Root/);
  assert.doesNotMatch(kt, /HashMap|mapper/);
});

test('error table: TypeScript module errors, ESM mix-ups and empty JSON', () => {
  assert.match(lookupKnown("error TS2307: Cannot find module './foo' or its corresponding type declarations."), /TypeScript can’t find/);
  assert.match(lookupKnown("Uncaught SyntaxError: Cannot use import statement outside a module"), /ES modules/);
  assert.match(lookupKnown('ReferenceError: require is not defined in ES module scope, you can use import instead'), /ES modules/);
  assert.match(lookupKnown('SyntaxError: Unexpected end of JSON input'), /Invalid JSON/);
  assert.match(lookupKnown("Error: Cannot find module 'express'"), /Module not found/, 'plain Node module errors keep their answer');
});

test('parseQuantity reads the pack count before "of" and knows "pk of"', () => {
  assert.deepStrictEqual(shopping.parseQuantity('12 pack of 500ml'), { amount: 6000, unit: 'ml' });
  assert.deepStrictEqual(shopping.parseQuantity('pk of 12 500 ml'), { amount: 6000, unit: 'ml' });
});

test('parseQuantity multiplies a count by the size listed with it', () => {
  assert.deepStrictEqual(shopping.parseQuantity('24 count 12 fl oz'), { amount: 24 * 12 * 29.5735295625, unit: 'ml' });
  assert.deepStrictEqual(shopping.parseQuantity('24 ct, 12 oz each'), { amount: 24 * 12 * 28.349523125, unit: 'g' });
  assert.deepStrictEqual(shopping.parseQuantity('100 count, 8 oz'), { amount: 8 * 28.349523125, unit: 'g' });
  assert.deepStrictEqual(shopping.parseQuantity('½ lb'), { amount: 0.5 * 453.59237, unit: 'g' });
  assert.deepStrictEqual(shopping.parseQuantity('1½ lb'), { amount: 1.5 * 453.59237, unit: 'g' });
});

test('jsonToDto makes Kotlin data classes without the quicktype package line', async () => {
  const kt = await jsonToDto('{"id": 7, "name": "Loon"}', 'kotlin');
  assert.match(kt, /data class Root/);
  assert.doesNotMatch(kt, /package/);
});

test('JSON copied from a log as an escaped string still becomes types', async () => {
  for (const text of ['"{\\"id\\": 7, \\"name\\": \\"Loon\\"}"', '{\\"id\\": 7, \\"name\\": \\"Loon\\"}']) {
    assert.deepStrictEqual(parseJson(text), { id: 7, name: 'Loon' }, text);
    assert.match(await jsonToDto(text, 'java'), /class Root/, text);
  }
  assert.strictEqual(parseJson('"just words"'), 'just words');
});

test('menu: rogan josh and kebabs are meat, veggie pho and paneer kebab are not', () => {
  for (const name of ['Rogan Josh', 'Lamb Kebab', 'Beef Pho', 'Lamb Keema Naan']) assert.strictEqual(food.score({ name, description: '' }).likelyVegetarian, false, name);
  for (const name of ['Veggie Pho', 'Mushroom Pho', 'Paneer Kebab', 'Vegetable Kebab']) assert.strictEqual(food.score({ name, description: '' }).likelyVegetarian, true, name);
});

test('menu: a (veg) or [V] marker on the dish name makes it vegetarian, other brackets do not', () => {
  for (const name of ['Gyoza (veg)', 'Wonton Soup [V]', 'Spring Rolls (GF, VG)', 'Dumplings (vegetarian)']) assert.strictEqual(food.score({ name, description: '' }).likelyVegetarian, true, name);
  for (const name of ['Gyoza (pork)', 'Wonton Soup (no veg)', 'Gyoza (with veg)', 'Chicken Wrap (veg option)']) assert.strictEqual(food.score({ name, description: '' }).likelyVegetarian, false, name);
});

test('menu: bean, garden and "-free" burgers and "-less" nuggets are vegetarian, real meat dishes are not', () => {
  for (const name of ['Black Bean Burger', 'Garden Burger', 'Beef-free Burger', 'Chicken-less Nuggets', 'Jackfruit Carnitas', 'Lentil Bolognese']) assert.strictEqual(food.score({ name, description: '' }).likelyVegetarian, true, name);
  for (const name of ['Bacon Burger', 'Pork Carnitas', 'Beef Bolognese']) assert.strictEqual(food.score({ name, description: '' }).likelyVegetarian, false, name);
  assert.deepStrictEqual(food.score({ name: 'Chicken-less Nuggets', description: '' }).proteins, []);
});

test('menu: a dish named vegan or plant based is vegetarian, and eel is not', () => {
  for (const name of ['Vegan Bacon Cheeseburger', 'Vegan Caesar Salad', 'Plant Based Chicken Sandwich', 'Vegan BLT']) {
    assert.strictEqual(food.score({ name, description: '' }).likelyVegetarian, true, name);
  }
  assert.deepStrictEqual(food.score({ name: 'Plant Based Chicken Sandwich', description: '' }).proteins, []);
  assert.strictEqual(food.score({ name: 'Eel Roll', description: '' }).likelyVegetarian, false);
});

test('menu: Pho Chay and tempeh or veggie ramen are vegetarian, plain ramen is not assumed to be', () => {
  for (const name of ['Pho Chay', 'Tempeh Reuben', 'Veggie Ramen', 'Mushroom Ramen']) assert.strictEqual(food.score({ name, description: '' }).likelyVegetarian, true, name);
  for (const name of ['Ramen', 'Miso Ramen', 'Corned Beef Reuben']) assert.strictEqual(food.score({ name, description: '' }).likelyVegetarian, false, name);
});

test('menu: eggs benedict is not listed as vegetarian, a veggie benedict is', () => {
  for (const name of ['Eggs Benedict', 'Classic Benedict']) assert.strictEqual(food.score({ name, description: '' }).likelyVegetarian, false, name);
  assert.strictEqual(food.score({ name: 'Veggie Benedict', description: '' }).likelyVegetarian, true);
});

test('Kotlin DTOs leave plain fields optional when a sibling key needs a JSON name', async () => {
  const kt = await jsonToDto('{"is_active":true,"price":9.99,"items":[{"sku":"a"}]}', 'kotlin');
  assert.ok(!/required=true/.test(kt), kt);
  assert.match(kt, /val price: Double/);
  assert.match(kt, /@get:JsonProperty\("is_active"/);
});

test('Kotlin DTOs keep the JSON names of keys that are not plain camelCase', async () => {
  const kt = await jsonToDto('{"first-name":"a","user_id":1,"class":"x"}', 'kotlin');
  assert.match(kt, /@get:JsonProperty\("first-name"/);
  assert.match(kt, /@get:JsonProperty\("user_id"/);
  assert.match(kt, /@get:JsonProperty\("class"/);
  assert.ok(!/mapper|fromJson|toJson/.test(kt), 'no converter boilerplate');
  assert.ok(!/required=true/.test(kt), 'a payload that omits a field must still deserialize');
  const plain = await jsonToDto('{"firstName":"a","age":1}', 'kotlin');
  assert.ok(!/JsonProperty/.test(plain));
});

test('Kotlin DTOs with date fields keep their java.time imports and drop the converter helper', async () => {
  const kt = await jsonToDto('{"when":"2024-01-01T10:00:00Z","d":"2024-01-01"}', 'kotlin');
  assert.match(kt, /^import java\.time\.OffsetDateTime$/m);
  assert.match(kt, /^import java\.time\.LocalDate$/m);
  assert.ok(!/ObjectMapper|Suppress|StdSerializer/.test(kt), kt);
});

test('error table: Spring startup report, Postgres login and missing Xcode tools', () => {
  assert.match(lookupKnown("APPLICATION FAILED TO START\n\nDescription:\n\nParameter 0 of constructor in com.x.Foo required a bean of type 'com.x.Bar' that could not be found."), /Spring can’t find a bean/);
  assert.match(lookupKnown('psql: error: connection to server at "localhost" failed: FATAL:  password authentication failed for user "postgres"'), /Database login refused/);
  assert.match(lookupKnown('FATAL: password authentication failed for user "app"'), /Database login refused/);
  assert.match(lookupKnown('xcode-select: error: command line tools are not installed, use `xcode-select --install` to install them'), /Xcode command line tools/);
});

test('error table: apt package, C headers, linker and pip wheels', () => {
  assert.match(lookupKnown('E: Unable to locate package htop'), /apt can’t find that package/);
  assert.match(lookupKnown("fatal error: 'iostream' file not found"), /header not found/);
  assert.match(lookupKnown("undefined reference to `main'\ncollect2: error: ld returned 1 exit status"), /Linker error/);
  assert.match(lookupKnown('ERROR: Could not build wheels for numpy, which is required to install pyproject.toml-based projects'), /failed to build/);
});

test('grammar fixer still fixes English with typos when it has no common word', async () => {
  assert.strictEqual((await fixGrammar('teh quick brown fox')).fixed, 'the quick brown fox');
  assert.strictEqual((await fixGrammar('Meeting tomorow morning confirmed')).fixed, 'Meeting tomorrow morning confirmed');
  const german = await fixGrammar('Guten Morgen, wie geht es dir');
  assert.ok(german.notEnglish);
});

test('a $0.00 placeholder never wins the ranking, and "20 count 1.5 oz bars" counts every bar', () => {
  const a = shopping.analyze([{ name: 'Oat Bars 20 count 1.5 oz bars', price: 8, currency: 'USD' }, { name: 'Granola 1 lb', price: 0, currency: 'USD' }, { name: 'Muesli 1 lb', price: 5, currency: 'USD' }]);
  assert.equal(a.items.length, 2);
  assert.equal(a.cheapest.name, 'Muesli 1 lb');
  assert.equal(Math.round(shopping.parseQuantity('20 count 1.5 oz bars').amount), 850);
});

test('a dot before three digits groups thousands in "1.000 g" and "1.000 sheets", while "0.500 kg" stays a decimal', () => {
  assert.deepStrictEqual(shopping.parseQuantity('1.000 g'), { amount: 1000, unit: 'g' });
  assert.deepStrictEqual(shopping.parseQuantity('2.500 ml'), { amount: 2500, unit: 'ml' });
  assert.deepStrictEqual(shopping.parseQuantity('1.000 sheets'), { amount: 1000, unit: 'count' });
  assert.deepStrictEqual(shopping.parseQuantity('0.500 kg'), { amount: 500, unit: 'g' });
});

test('"500ml x 6 bottles" counts the bottles and "1 lb. 8 oz." adds both measures', () => {
  assert.deepStrictEqual(shopping.parseQuantity('500ml x 6 bottles'), { amount: 3000, unit: 'ml' });
  assert.deepStrictEqual(shopping.parseQuantity('200 g x 3 packs'), { amount: 600, unit: 'g' });
  assert.equal(Math.round(shopping.parseQuantity('1 lb. 8 oz.').amount), 680);
});

test('"500ml×6" and "2 - 12 oz cans" count the multiplier', () => {
  assert.deepStrictEqual(shopping.parseQuantity('500ml×6'), { amount: 3000, unit: 'ml' });
  assert.equal(Math.round(shopping.parseQuantity('2 - 12 oz cans').amount), 680);
});

test('food: calories printed on the menu are read as numbers and rank the lightest picks', () => {
  const items = food.extractMenu('Caesar Salad $12 (520 cal)\nFried Chicken $14 900 cal\nGrilled Fish $15 410 kcal\nSoup $6');
  assert.deepEqual(items.map((i) => [i.name, i.price, i.calories]), [['Caesar Salad', 12, 520], ['Fried Chicken', 14, 900], ['Grilled Fish', 15, 410], ['Soup', 6, undefined]]);
  const text = food.recommend(items, 'lightest').text;
  assert.ok(text.indexOf('Grilled Fish') < text.indexOf('Caesar Salad') && text.indexOf('Caesar Salad') < text.indexOf('Fried Chicken'));
  assert.match(text, /410 cal listed/);
});

test('food: "1,150 cal" is read whole and a divider before the calories does not hide the price', () => {
  const items = food.extractMenu('Steak Frites $28 • 1,150 cal\nQuinoa Bowl 14 | 450 cal\nRamen 14 / 550 cal');
  assert.deepEqual(items.map((i) => [i.name, i.price, i.calories]), [['Steak Frites', 28, 1150], ['Quinoa Bowl', 14, 450], ['Ramen', 14, 550]]);
});

test('parsePrice ignores the numbers in a buy-and-get deal', () => {
  assert.strictEqual(shopping.parsePrice('Buy 2 get 1 free $6'), 6);
  assert.strictEqual(shopping.parsePrice('$6 Buy 2 get 1 50% off'), 6);
  assert.strictEqual(shopping.parsePrice('Buy 1 Get 1 Free'), null);
});

test('parsePrice skips a count that sits before the currency symbol', () => {
  assert.strictEqual(shopping.parsePrice('3 x $4'), 4);
  assert.strictEqual(shopping.parsePrice('4 payments of $25'), 25);
  assert.strictEqual(shopping.parsePrice('12 ct $4.99'), 4.99);
  assert.strictEqual(shopping.parsePrice('R$ 29,90'), 29.9);
});

test('errors: const reassignment, 405 and a locked SQLite file are answered from the table', () => {
  assert.match(lookupKnown('TypeError: Assignment to constant variable.\n    at app.js:4:3'), /Assignment to a const/);
  assert.match(lookupKnown('HTTP Status 405 – Method Not Allowed'), /405 Method Not Allowed/);
  assert.match(lookupKnown('sqlite3.OperationalError: database is locked'), /SQLite database is locked/);
  assert.doesNotMatch(lookupKnown('Error at app.js:405:3 something failed') || '', /405 Method/);
});

test('a close verdict on count items reads "per item" and not "wins each"', () => {
  const a = shopping.analyze([{ name: 'Tissues', price: 3, currency: 'USD', sizeText: '100 ct' }, { name: 'Tissues big', price: 7, currency: 'USD', sizeText: '300 ct' }]);
  assert.match(shopping.verdict(a).text, /wins per item/);
  assert.doesNotMatch(shopping.verdict(a).text, /wins each/);
});

test('menu: one-decimal prices, dash dividers and Italian pizza names with meat', () => {
  const items = food.extractMenu('Green Curry .... 14.5\nQuinoa Bowl - $13.00 - 420 cal\nSalad $9');
  assert.deepStrictEqual(items.map((i) => [i.name, i.price]), [['Green Curry', 14.5], ['Quinoa Bowl', 13], ['Salad', 9]]);
  for (const name of ['Al Tonno', 'Diavola', 'Salsiccia e Friarielli', 'Frutti di Mare']) {
    assert.strictEqual(food.score({ name, description: '' }).likelyVegetarian, false, name);
  }
  assert.strictEqual(food.score({ name: 'Quattro Formaggi', description: '' }).likelyVegetarian, true);
});

test('menus priced in baht, yen or Swiss francs keep their own currency and Thai meat words count', () => {
  const items = food.extractMenu('Pad Thai ฿180\nTom Yum Goong ฿220\nRösti CHF 24\nRamen 1400 ¥');
  assert.deepStrictEqual(items.map((i) => [i.name, i.price, i.currency]), [['Pad Thai', 180, '฿'], ['Tom Yum Goong', 220, '฿'], ['Rösti', 24, 'CHF'], ['Ramen', 1400, '¥']]);
  assert.match(food.recommend(items.slice(2, 3)).text, /CHF 24\.00/);
  for (const name of ['Larb Gai', 'Tom Yum Goong', 'Capricciosa']) assert.strictEqual(food.score({ name, description: '' }).likelyVegetarian, false, name);
});

test('error table: jQuery-style globals and TypeScript possibly-undefined', () => {
  assert.match(lookupKnown('Uncaught ReferenceError: $ is not defined'), /ReferenceError/);
  assert.match(lookupKnown("error TS2532: Object is possibly 'undefined'."), /Possibly null or undefined/);
  assert.match(lookupKnown("'user' is possibly 'null'."), /Possibly null or undefined/);
});

test('items in another currency are left out of the ranking and the table says so', () => {
  const a = shopping.analyze([
    { name: 'Rice A 1kg', price: 10, currency: 'USD' },
    { name: 'Rice B 1kg', price: 900, currency: 'JPY' },
    { name: 'Rice C 2kg', price: 12, currency: 'USD' },
  ]);
  assert.equal(a.items.length, 2);
  assert.doesNotMatch(shopping.verdict(a).text, /\d{4,}%/);
  assert.match(a.pageWarnings.join(' '), /another currency/);
});

test('a best-value winner with a weak rating says so in the verdict', () => {
  const a = shopping.analyze([
    { name: 'Rice 1kg', price: 3, currency: 'USD', rating: 4.8, reviewCount: 5000 },
    { name: 'Rice 2kg', price: 5, currency: 'USD', rating: 2.1, reviewCount: 900 },
  ]);
  assert.match(a.bestValue.name, /2kg/);
  assert.match(shopping.verdict(a).text, /Heads up: 2\.1★/);
  const fine = shopping.analyze([{ name: 'Rice 1kg', price: 3, currency: 'USD', rating: 4.8, reviewCount: 5000 }, { name: 'Rice 2kg', price: 5, currency: 'USD', rating: 4.5, reviewCount: 900 }]);
  assert.doesNotMatch(shopping.verdict(fine).text, /Heads up/);
});

test('menu prices with a thousands separator are read whole and shown without decimals in yen and won', () => {
  const yen = food.extractMenu('Tonkotsu Ramen ¥1,200\nGyoza ¥450');
  assert.deepEqual(yen.map((i) => [i.name, i.price]), [['Tonkotsu Ramen', 1200], ['Gyoza', 450]]);
  const won = food.extractMenu('Bibimbap 12,000 ₩\nSalad ₩7,000');
  assert.deepEqual(won.map((i) => [i.name, i.price]), [['Bibimbap', 12000], ['Salad', 7000]]);
  assert.match(food.recommend(yen).text, /Tonkotsu Ramen\*\* ¥1,200\n/);
  assert.equal(food.extractMenu('Pizza €11,50')[0].price, 11.5);
});

test('JSON → Java DTO for a mixed array leaves no unused IOException import', async () => {
  const java = await jsonToDto('{"tags": [1, "two", null]}', 'java');
  assert.match(java, /class Tag/);
  assert.doesNotMatch(java, /IOException/);
});

test('TypeScript DTOs type date-looking strings as string, since JSON.parse never makes a Date', async () => {
  const ts = await jsonToDto('{"when":"2024-01-01T10:00:00Z","d":"2024-01-01"}', 'typescript');
  assert.ok(!/\bDate\b/.test(ts), ts);
  assert.match(ts, /when:\s+string;/);
});

test('menu: promos like "2 for 1" are not dishes and plain drinks are not picks', () => {
  const items = food.extractMenu('Tuesday special - 2 for 1 15\nSalad $9 (310 cal)\nFries $4.50 (420 cal)\nCoke 2.99 (140 cal)\nBeer-battered Cod $16');
  assert.deepStrictEqual(items.map((i) => i.name), ['Salad', 'Fries', 'Coke', 'Beer-battered Cod']);
  const text = food.recommend(items, 'lightest').text;
  assert.doesNotMatch(text, /Coke/);
  assert.match(text, /Salad/);
  assert.doesNotMatch(food.recommend(items, 'vegetarian').text, /Coke/);
  assert.match(food.recommend(food.extractMenu('Coke $3\nWater $2'), 'lightest').text, /Coke/);
});

test('menu: opening hours and gift cards are not dishes, "Soup of the Day" is', () => {
  const items = food.extractMenu('Soup of the Day 6\nOpen daily 11\nMon-Fri 8 - 5\nGift cards available 25\nTofu Banh Mi 9');
  assert.deepStrictEqual(items.map((i) => i.name), ['Soup of the Day', 'Tofu Banh Mi']);
});

test('error table: lowercase module errors, Docker ports, Java timeouts and PKIX', () => {
  assert.match(lookupKnown("error: cannot find module 'express'"), /Module not found/);
  assert.match(lookupKnown('docker: Error response from daemon: port is already allocated'), /Port already in use/);
  assert.match(lookupKnown('java.net.SocketTimeoutException: Read timed out'), /timeout/i);
  assert.match(lookupKnown('javax.net.ssl.SSLHandshakeException: PKIX path building failed'), /Certificate not trusted/);
});

test('menu: a next dish with listed calories is not the previous dish description, and Spanish meat words count', () => {
  const items = food.extractMenu('Chicken Bowl 14 | 650 cal\nVeggie Bowl 12 | 480 cal\nBurrito 13 | 900 cal');
  assert.strictEqual(items[0].description, '');
  assert.ok(!food.score(items[0]).reasons.includes('veggie'));
  const [salad, paella] = food.extractMenu('Ensalada César 8€\nPaella de mariscos 16€').map(food.score);
  assert.strictEqual(salad.likelyVegetarian, false);
  assert.strictEqual(paella.likelyVegetarian, false);
});

test('parsePrice reads a dot between thousands next to euro, krone, koruna and zloty prices', () => {
  assert.strictEqual(shopping.parsePrice('1.299 €'), 1299);
  assert.strictEqual(shopping.parsePrice('€ 1.299'), 1299);
  assert.strictEqual(shopping.parsePrice('12.345 Kč'), 12345);
  assert.strictEqual(shopping.parsePrice('1.299 zł'), 1299);
  assert.strictEqual(shopping.parsePrice('1.299,99 €'), 1299.99);
  assert.strictEqual(shopping.parsePrice('1.29 €'), 1.29);
});

test('a product without a currency is shown in dollars, not as "undefined"', () => {
  const analysis = shopping.analyze([{ name: 'Oats 500 g', price: 3 }, { name: 'Oats 1 kg', price: 5 }]);
  assert.strictEqual(shopping.money(analysis.items[0]), '$3.00');
  const text = `${shopping.verdict(analysis).text}\n${shopping.renderTable(analysis)}`;
  assert.ok(!/undefined/.test(text), text);
});

test('the table crowns no value winner when the verdict cannot rank value', () => {
  const unsized = shopping.analyze([
    { name: 'Headphones B', price: 30, currency: 'USD', rating: 3.2, reviewCount: 10 },
    { name: 'Headphones A', price: 50, currency: 'USD', rating: 4.5, reviewCount: 1200 },
  ]);
  assert.doesNotMatch(shopping.renderTable(unsized), /🏆|⚖️/);
  assert.match(shopping.renderTable(unsized), /💸 cheapest/);
  const mixed = shopping.analyze([{ name: 'Eggs 12 ct', price: 3, currency: 'USD' }, { name: 'Bacon 12 oz', price: 6, currency: 'USD' }]);
  assert.doesNotMatch(shopping.renderTable(mixed), /🏆/);
  assert.doesNotMatch(shopping.renderTable(shopping.analyze([{ name: 'Tide 92 oz', price: 19.99, currency: 'USD' }])), /🏆|💸/);
});

test('menu: fried snacks and sweets are not offered as the lightest picks', () => {
  const items = food.extractMenu('Onion Rings $7\nMozzarella Sticks $8\nTuna Melt $11\nBuffalo Wings $12\nChurros $6\nChicken Quesadilla $12\nGreek Salad $9');
  const lightest = food.recommend(items, 'lightest', { count: 1 }).text;
  assert.match(lightest, /Greek Salad/);
  for (const it of items.slice(0, 6)) assert.ok(food.score(it).heaviness >= 2, it.name);
});

test('menu: pizza, lasagna, cake and Caesar salad are not offered as the lightest picks', () => {
  const items = food.extractMenu('Pepperoni Pizza $14\nLasagna $15\nChocolate Cake $8\nChicken Caesar Salad $13\nGrilled Salmon $22');
  assert.match(food.recommend(items, 'lightest', { count: 1 }).text, /Grilled Salmon/);
  for (const it of items.slice(0, 4)) assert.ok(food.score(it).heaviness >= 0, it.name);
  assert.ok(food.score(items[0]).heaviness >= 2 && food.score(items[1]).heaviness >= 2 && food.score(items[2]).heaviness >= 2);
});

test('parseQuantity reads kgs, gms, ltr and lt as weights and volumes', () => {
  const q = (s) => shopping.parseQuantity(s);
  assert.deepEqual(q('2 kgs'), { amount: 2000, unit: 'g' });
  assert.deepEqual(q('250 gms'), { amount: 250, unit: 'g' });
  assert.deepEqual(q('1 ltr'), { amount: 1000, unit: 'ml' });
  assert.deepEqual(q('3 lt'), { amount: 3000, unit: 'ml' });
});

test('a product name with a pipe does not shift the table columns', () => {
  const analysis = shopping.analyze([
    { name: 'Acme | Oat Milk 1L', price: 2, sizeText: '1 L' },
    { name: 'Other Oat Milk', price: 3, sizeText: '1 L' },
  ]);
  for (const row of shopping.renderTable(analysis).split('\n')) assert.strictEqual(row.split('|').length, 6);
});
