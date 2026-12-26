const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { DatabaseSync } = require('node:sqlite');
const { extract, domainForTask, formatAbout, ME } = require('../brain/graph');
const { instructionsBlock, onboardingResult, parseFeedback, suggestMemory, secondPerson, profileSummary, cleanPersonal } = require('../brain/personal');
const { Memory } = require('../brain/memory');
const { Resolver } = require('../brain/resolve');
const { SYSTEM_PROMPT } = require('../brain/ai');
const { parseCommand } = require('../brain/commands');
const { createCompanion } = require('../main/companion');
const { normalizeVector } = require('../brain/embed');

const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'loon-personal-'));
const entities = (text, opts) => extract(text, opts).entities.map((e) => [e.label, e.kind, e.domain, e.subdomain]);

test('graph: entities, kinds, domains and subdomains from plain facts', () => {
  const cases = [
    ["I'm learning Spring Boot for my internship at Acme", [['Acme', 'org', 'work', 'Acme'], ['Spring Boot', 'tool', 'code', 'Java']]],
    ['I work at Globex Corporation as a data analyst', [['Globex Corporation', 'org', 'work', 'Globex Corporation']]],
    ['I am vegetarian', [['vegetarian', 'preference', 'food', 'diet']]],
    ['I am allergic to peanuts', [['peanuts', 'preference', 'food', 'allergies']]],
    ['I prefer Sony headphones', [['headphones', 'topic', 'shopping', 'electronics'], ['Sony', 'org', 'shopping', 'brands']]],
    ['I hate cilantro', [['cilantro', 'topic', 'food', 'cuisine']]],
    ['My boss Priya likes short status updates', [['Priya', 'person', 'work', 'colleagues']]],
    ['I live in Berlin', [['Berlin', 'place', 'personal', 'home']]],
    ['Planning a trip to Lisbon in May', [['Lisbon', 'place', 'travel', 'destinations']]],
    ['I use github.com for side projects in Rust', [['Rust', 'tool', 'code', 'Rust'], ['github.com', 'site', 'code', 'sites']]],
    ['I love Thai food and spicy ramen', [['thai', 'topic', 'food', 'cuisine'], ['ramen', 'topic', 'food', 'cuisine']]],
    ['My CS 231 course is on Tuesdays', [['CS 231', 'topic', 'study', 'CS 231']]],
    ['I build apps in C++, C# and Node.js', [['Node.js', 'tool', 'code', 'JavaScript'], ['C++', 'tool', 'code', 'C++'], ['C#', 'tool', 'code', 'C#']]],
    ['I go to the gym three times a week', [['gym', 'topic', 'health', 'fitness']]],
    ['Dinner parties stress me out', []],
    ['Filler preference number 3 about gardening', []],
  ];
  for (const [fact, want] of cases) assert.deepStrictEqual(entities(fact), want, fact);
  // Local project names come from brain/projects.js discovery.
  assert.deepStrictEqual(entities('I am working on Loon with Electron', { projects: ['Loon'] })[0], ['Loon', 'project', 'code', 'Loon']);
  const typed = extract("I'm learning Spring Boot for my internship at Acme").entities;
  assert.deepStrictEqual(typed.map((e) => e.relation), ['works at', 'learning']);
  assert.strictEqual(extract('I prefer Sony headphones').entities.every((e) => e.relation === 'prefers'), true);
  assert.deepStrictEqual([domainForTask('food_lightest'), domainForTask('find_bug'), domainForTask('ask', 'amazon.com'), domainForTask('ask', 'example.org')], ['food', 'code', 'shopping', '']);
});

test('graph: facts become nodes with co-occurrence and typed edges; deleting a fact cleans up', () => {
  const memory = new Memory(path.join(tmp(), 'memory.db'));
  const a = memory.add("I'm learning Spring Boot for my internship at Acme");
  memory.add('Spring Boot annotations confuse me');
  const { nodes, edges } = memory.graph();
  assert.deepStrictEqual(nodes.map((n) => n.id).sort(), [ME, 'acme', 'spring boot']);
  const related = edges.find((e) => e.relation === 'related');
  assert.deepStrictEqual([related.src, related.dst, related.weight], ['acme', 'spring boot', 1]);
  assert.ok(edges.some((e) => e.src === ME && e.dst === 'acme' && e.relation === 'works at'));
  assert.deepStrictEqual(memory.nodeFacts('spring boot').facts.length, 2);

  memory.remove(a.id);
  assert.deepStrictEqual(memory.graph().nodes.map((n) => n.id).sort(), [ME, 'spring boot']);
  assert.deepStrictEqual(memory.graph().edges, []);
  memory.removeNode('spring boot');
  assert.strictEqual(memory.all().length, 1); // forgetting a node never deletes facts
  memory.clear();
  assert.deepStrictEqual(memory.graph().nodes.map((n) => n.id), [ME]);
});

test('graph recall: a mentioned node pulls in linked facts, one hop reaches facts with no shared words', () => {
  const memory = new Memory(path.join(tmp(), 'memory.db'));
  memory.add("I'm learning Spring Boot for my internship at Acme");
  memory.add('Spring Boot annotations confuse me');
  memory.add('I prefer Sony headphones'); // linked to "You" like the Acme fact, but the walk never goes through "You"
  memory.add('I own a red bicycle');
  const recalled = memory.forGroup('writing', 'what should I review for Acme');
  assert.deepStrictEqual(recalled, ["I'm learning Spring Boot for my internship at Acme", 'Spring Boot annotations confuse me']);
  assert.ok(memory.graph().nodes.find((n) => n.id === 'acme').uses >= 1);

  // Same-domain boost: a code task prefers the code fact when both match equally.
  const boosted = new Memory(path.join(tmp(), 'memory.db'));
  boosted.add('Python dinner recipes are my weekend thing');
  boosted.add('Python type hints confuse me');
  assert.strictEqual(boosted.forGroup('writing', 'python', '', 'code')[0], 'Python type hints confuse me');
  assert.strictEqual(boosted.forGroup('writing', 'python', '', 'food')[0], 'Python dinner recipes are my weekend thing');

  assert.deepStrictEqual(parseCommand('what do you know about Acme?'), { action: 'recall', about: 'Acme' });
  assert.deepStrictEqual(parseCommand('What do you know about me?'), { action: 'recall', facts: true });
  const answer = formatAbout(memory.about('acme'), 'Acme');
  assert.match(answer, /\*\*Acme\*\* · org · work/);
  assert.match(answer, /You: works at/);
  assert.match(answer, /Connected to: Spring Boot/);
  assert.match(answer, /internship at Acme/);
  assert.match(formatAbout(memory.about('bicycle'), 'bicycle'), /red bicycle/); // no node: falls back to text search
  assert.match(formatAbout(memory.about('volcanoes'), 'volcanoes'), /don't know anything/);
});

test('memory: an old database without the graph tables is migrated and its facts linked', () => {
  const file = path.join(tmp(), 'memory.db');
  const old = new DatabaseSync(file);
  old.exec(`CREATE TABLE facts (id TEXT PRIMARY KEY, text TEXT NOT NULL, category TEXT NOT NULL, scope TEXT NOT NULL DEFAULT '',
    pinned INTEGER NOT NULL DEFAULT 0, source TEXT NOT NULL DEFAULT 'user', created INTEGER NOT NULL, used INTEGER NOT NULL DEFAULT 0, uses INTEGER NOT NULL DEFAULT 0, vec BLOB);
    INSERT INTO facts (id, text, category, created) VALUES ('old1', 'I work at Initech', 'project', 1);`);
  old.close();
  const memory = new Memory(file);
  assert.deepStrictEqual(memory.all().map((f) => f.text), ['I work at Initech']);
  assert.deepStrictEqual(memory.graph().nodes.map((n) => n.id).sort(), [ME, 'initech']);
  assert.deepStrictEqual(memory.forGroup('writing', 'anything new at initech?'), ['I work at Initech']);
  memory.close();
  const again = new Memory(file); // reopening doesn't relink or duplicate
  assert.strictEqual(again.graph().edges.length, 1);
  again.close();
});

test('consolidation merges duplicates (same text or near-identical vectors) and nothing else', async () => {
  let clock = 1000;
  const vectors = { 'I love hiking': [1, 0, 0], 'Hiking is something I love': [0.99, 0.05, 0], 'I hate hiking': [0, 1, 0] };
  const embedder = { available: () => true, cached: () => null, embed: async (t) => (vectors[t] ? normalizeVector(vectors[t]) : null) };
  const memory = new Memory(path.join(tmp(), 'memory.db'), { now: () => clock++, embedder });
  const first = memory.add("I'm vegetarian.");
  memory.pin(first.id, true);
  memory.add('i’m  vegetarian'); // same normalized text, newer wording
  memory.add('I love hiking');
  memory.add('Hiking is something I love');
  memory.add('I hate hiking');
  memory.add("I'm vegetarian", 'user', { scope: 'doordash.com' }); // different scope: kept
  await new Promise((resolve) => setImmediate(resolve)); // vectors are stored in the background
  assert.strictEqual(memory.consolidate(), 2);
  const texts = memory.all().map((f) => f.text).sort();
  assert.deepStrictEqual(texts, ['Hiking is something I love', 'I hate hiking', "I'm vegetarian", 'i’m  vegetarian'].sort());
  assert.strictEqual(memory.all().find((f) => f.text === 'i’m  vegetarian').pinned, true); // inherits the pin
  assert.strictEqual(memory.consolidate(), 0);
});

test('custom instructions sit right after the fixed system prompt, identical across requests', async () => {
  const dir = tmp();
  const prompts = [];
  const caps = [];
  const brain = { modelId: () => 'fake', chat: async (p, { onText, maxTokens }) => { prompts.push(p); caps.push(maxTokens); onText('[mood:happy] Sure.'); } };
  const settings = { personal: { about: 'I am a CS student.', style: 'Use bullet points.', length: 'short', tone: 'formal', emoji: false, language: 'Spanish' } };
  const memory = new Memory(path.join(dir, 'memory.db'));
  memory.add('I like concrete examples');
  const resolver = new Resolver({ brain, memory, settings, cacheFile: path.join(dir, 'c.json'), countsFile: path.join(dir, 'n.json') });
  const systemBefore = SYSTEM_PROMPT;
  await resolver.ask('Why is the sky blue?', { onText: () => {} });
  await resolver.run('explain', { source: 'selection', text: 'Rayleigh scattering of sunlight.' }, { onText: () => {} });
  const block = instructionsBlock(settings.personal);
  assert.ok(block.startsWith('User preferences'));
  for (const p of prompts) assert.ok(p.startsWith(`${block}\n\n`), p);
  assert.match(block, /About the user: I am a CS student\.[\s\S]*How to reply: Use bullet points\.[\s\S]*very short[\s\S]*formal[\s\S]*Do not use emoji\.[\s\S]*Reply in Spanish\./);
  assert.ok(prompts[0].indexOf('I like concrete examples') > prompts[0].indexOf('Why is the sky blue?')); // memory stays last
  assert.strictEqual(SYSTEM_PROMPT, systemBefore);
  assert.ok(!SYSTEM_PROMPT.includes('CS student'));
  assert.deepStrictEqual(caps, [240, 192]); // short replies: 60% of the task's token cap
  assert.strictEqual(instructionsBlock({}), ''); // defaults add nothing, so the prompt is exactly as before
  assert.doesNotMatch(instructionsBlock(settings.personal, { privacy: true }), /CS student/);
  assert.strictEqual(cleanPersonal({ about: 'x'.repeat(2000), length: 'huge', tone: 1 }).about.length, 600);
  // A damaged settings file must not turn objects into "[object Object]" in the prompt.
  assert.deepStrictEqual([cleanPersonal({ about: { a: 1 } }).about, cleanPersonal({ language: {} }).language], ['', '']);
  assert.deepStrictEqual([cleanPersonal({ length: 'huge' }).length, cleanPersonal({ tone: 1 }).tone], ['normal', 'playful']);
  // a language typed with an emoji, a region code or extra spaces stays readable in "Reply in X."
  // scripts that write vowels as combining marks keep them
  assert.deepStrictEqual(['हिन्दी', 'தமிழ்', 'ଓଡ଼ିଆ'].map((language) => cleanPersonal({ language }).language), ['हिन्दी', 'தமிழ்', 'ଓଡ଼ିଆ']);
  assert.deepStrictEqual(['Español 🇪🇸', 'pt-BR', '  Brazilian   Portuguese '].map((language) => cleanPersonal({ language }).language), ['Español', 'pt-BR', 'Brazilian Portuguese']);
});

test('"Remember this?" detection: stated preferences and facts only', () => {
  const yes = {
    "I'm vegetarian, what should I order here?": "I'm vegetarian",
    'btw i prefer dark roast coffee': 'I prefer dark roast coffee',
    'I hate cilantro so skip anything with it': 'I hate cilantro',
    'My name is Akku.': 'My name is Akku',
    'I work at Acme as a backend dev': 'I work at Acme as a backend dev',
    'call me Akku': 'Call me Akku',
    "I'm allergic to shellfish. Is this safe?": "I'm allergic to shellfish",
    "I don't eat pork": "I don't eat pork",
    'I have a peanut allergy, is this ok?': 'I have a peanut allergy',
    'I have food allergies': 'I have food allergies',
    "i'm on a keto diet": "I'm on a keto diet",
  };
  for (const [message, fact] of Object.entries(yes)) assert.strictEqual(suggestMemory(message), fact, message);
  const no = ['Am I vegetarian?', 'Do I prefer tea or coffee?', 'If I were vegan what would I eat?', "I'm not sure about this", 'I love this!',
    'I like it', "I'm looking for a cheap laptop", 'What is the capital of France?', 'I prefer?', "I'm a bit confused", 'remember to call mom',
    'I have a diet coke', "I'm on a diet of rice"];
  for (const message of no) assert.strictEqual(suggestMemory(message), null, message);
  assert.strictEqual(secondPerson("I'm vegetarian"), "you're vegetarian");
  assert.strictEqual(secondPerson('My name is Akku'), 'your name is Akku');
  assert.strictEqual(secondPerson('Call me Akku'), 'you go by Akku');
});

test('style feedback: shorten, brevity, go deeper, too sassy, add some emoji, speak X to me', () => {
  for (const t of ['shorten your answers', 'use less words', 'brevity please']) assert.deepStrictEqual(parseFeedback(t)?.patch, { length: 'short' }, t);
  assert.deepStrictEqual(parseFeedback('go deeper', { length: 'normal' })?.patch, { length: 'detailed' });
  for (const t of ['in french please', 'in german', 'In Spanish!']) assert.strictEqual(parseFeedback(t)?.patch.language, t.split(' ')[1].replace(/\W/g, '').replace(/^./, (c) => c.toUpperCase()), t);
  assert.strictEqual(parseFeedback('in english', { language: 'French' })?.patch.language, '');
  assert.strictEqual(parseFeedback('in python'), null);
  for (const t of ['reply in short', 'answer in short']) assert.deepStrictEqual(parseFeedback(t)?.patch, { length: 'short' }, t);
  for (const t of ['answer in detail', 'i like long answers', 'i prefer lengthy answers', 'give me thorough answers']) assert.deepStrictEqual(parseFeedback(t, { length: 'normal' })?.patch, { length: 'detailed' }, t);
  assert.deepStrictEqual(parseFeedback('make your answers longer', { length: 'normal' })?.patch, { length: 'detailed' });
  assert.deepStrictEqual(parseFeedback('turn off the cat puns')?.patch, { tone: 'plain' });
  assert.deepStrictEqual(parseFeedback('casual tone')?.patch, { tone: 'playful' });
  for (const t of ['long story short', 'detail', 'full', 'thorough', 'how long is a mile']) assert.strictEqual(parseFeedback(t), null, t);
  for (const t of ['answer briefly', 'reply shortly', 'too lengthy', 'i prefer short answers', 'no essays']) assert.deepStrictEqual(parseFeedback(t)?.patch, { length: 'short' }, t);
  assert.deepStrictEqual(parseFeedback('i prefer detailed answers')?.patch, { length: 'detailed' });
  assert.deepStrictEqual(parseFeedback('stop emojis')?.patch, { emoji: false });
  for (const t of ['be less sassy', 'be less snarky', 'be a bit less sarcastic', 'be less silly']) assert.deepStrictEqual(parseFeedback(t)?.patch, { tone: 'plain' }, t);
  assert.deepStrictEqual(parseFeedback('be more sassy')?.patch, { tone: 'playful' });
  assert.strictEqual(parseFeedback('stop talking about the weather'), null);
  assert.deepStrictEqual(parseFeedback('too sassy')?.patch, { tone: 'plain' });
  assert.deepStrictEqual(parseFeedback('add some emoji')?.patch, { emoji: true });
  assert.deepStrictEqual(parseFeedback('speak spanish to me')?.patch, { language: 'Spanish' });
});

test('style feedback: "stop the sass", mode words, "use english" and emoji with a variation selector', () => {
  for (const t of ['stop the sass', 'stop the snark', 'stop with the jokes']) assert.deepStrictEqual(parseFeedback(t)?.patch, { tone: 'plain' }, t);
  for (const t of ['terse mode', 'brief mode']) assert.deepStrictEqual(parseFeedback(t)?.patch, { length: 'short' }, t);
  for (const t of ['use english', 'use english again', 'english again']) assert.deepStrictEqual(parseFeedback(t)?.patch, { language: '' }, t);
  assert.deepStrictEqual(parseFeedback('use spanish')?.patch, { language: 'Spanish' });
  assert.deepStrictEqual(parseFeedback('\u2764\uFE0F more emoji')?.patch, { emoji: true });
  assert.strictEqual(parseFeedback('use this'), null);
});

test('style feedback: "don\'t be so sassy" and "stop being so long"', () => {
  assert.deepStrictEqual(parseFeedback("don't be so sassy")?.patch, { tone: 'plain' });
  for (const x of ['stop being so long', "don't be so long"]) assert.deepStrictEqual(parseFeedback(x)?.patch, { length: 'short' }, x);
});

test('style feedback: reset, "be chill" and "tbh" filler', () => {
  const cur = { length: 'short', tone: 'plain', emoji: false };
  assert.deepStrictEqual(parseFeedback('reset style', cur).patch, { length: 'normal', tone: 'playful', emoji: true });
  assert.strictEqual(parseFeedback('reset'), null);
  for (const t of ['short and sweet', 'get to the point', 'be less chatty', 'skip the fluff', 'more succinct', 'use fewer words']) {
    assert.deepStrictEqual(parseFeedback(t).patch, { length: 'short' }, t);
  }
  assert.deepStrictEqual(parseFeedback('cut the emoji').patch, { emoji: false });
  assert.deepStrictEqual(parseFeedback('more depth', { length: 'normal' }).patch, { length: 'detailed' });
  assert.deepStrictEqual(parseFeedback("don't be so wordy").patch, { length: 'short' });
  for (const q of ['too much text', 'just the answer', 'one sentence answers', 'wayyy shorter', 'less waffle', 'give me the short version']) {
    assert.deepStrictEqual(parseFeedback(q)?.patch, { length: 'short' }, q);
  }
  assert.deepStrictEqual(parseFeedback('stop being so playful').patch, { tone: 'plain' });
  assert.deepStrictEqual(parseFeedback('answers in german pls').patch, { language: 'German' });
  assert.deepStrictEqual(parseFeedback('be chill').patch, { tone: 'playful' });
  assert.deepStrictEqual(parseFeedback('talk normally').patch, { tone: 'playful' });
  assert.deepStrictEqual(parseFeedback('go back to playful').patch, { tone: 'playful' });
  assert.deepStrictEqual(parseFeedback('too wordy tbh').patch, { length: 'short' });
});

test('feedback messages change the reply style in code, before the model', async () => {
  assert.deepStrictEqual(parseFeedback('be terse').patch, { length: 'short' });
  assert.deepStrictEqual(parseFeedback('use more emojis').patch, { emoji: true });
  assert.deepStrictEqual(parseFeedback('answer in english again').patch, { language: '' });
  assert.deepStrictEqual(parseFeedback('Spanish only').patch, { language: 'Spanish' });
  assert.deepStrictEqual(parseFeedback('shorter please'), { patch: { length: 'short' }, note: 'Got it, shorter from now on. Change it in Settings.' });
  assert.deepStrictEqual(parseFeedback('That was too long!').patch, { length: 'short' });
  assert.deepStrictEqual(parseFeedback('more detail').patch, { length: 'detailed' });
  assert.deepStrictEqual(parseFeedback('make it longer').patch, { length: 'detailed' });
  assert.deepStrictEqual(parseFeedback('tone it down').patch, { tone: 'plain' });
  assert.deepStrictEqual(parseFeedback('less sassy').patch, { tone: 'plain' });
  assert.deepStrictEqual(parseFeedback('be funnier').patch, { tone: 'playful' });
  assert.deepStrictEqual(parseFeedback('more sass please').patch, { tone: 'playful' });
  assert.deepStrictEqual(parseFeedback('way shorter please').patch, { length: 'short' });
  assert.deepStrictEqual(parseFeedback('a lot more detail').patch, { length: 'detailed' });
  assert.deepStrictEqual(parseFeedback('normal length').patch, { length: 'normal' });
  assert.deepStrictEqual(parseFeedback('back to normal length please').patch, { length: 'normal' });
  assert.deepStrictEqual(parseFeedback('not so long').patch, { length: 'short' });
  assert.deepStrictEqual(parseFeedback('not so short').patch, { length: 'detailed' });
  assert.deepStrictEqual(parseFeedback('you can use emojis again').patch, { emoji: true });
  assert.deepStrictEqual(parseFeedback('bring back the emojis').patch, { emoji: true });
  assert.strictEqual(parseFeedback('normal'), null);
  assert.deepStrictEqual(parseFeedback('switch back to English').patch, { language: '' });
  assert.deepStrictEqual(parseFeedback('answer in more detail').patch, { length: 'detailed' });
  assert.deepStrictEqual(parseFeedback('be casual').patch, { tone: 'playful' });
  assert.deepStrictEqual(parseFeedback('less detail').patch, { length: 'short' });
  assert.deepStrictEqual(parseFeedback('stop being so wordy').patch, { length: 'short' });
  assert.deepStrictEqual(parseFeedback('answers are too long').patch, { length: 'short' });
  assert.deepStrictEqual(parseFeedback('stop the emojis').patch, { emoji: false });
  assert.deepStrictEqual(parseFeedback('no emoji please 🙏').patch, { emoji: false });
  assert.deepStrictEqual(parseFeedback('go back to english').patch, { language: '' });
  assert.deepStrictEqual(parseFeedback('shorter', { length: 'detailed' }).patch, { length: 'normal' });
  assert.deepStrictEqual(parseFeedback('less emoji pls').patch, { emoji: false });
  assert.deepStrictEqual(parseFeedback('no more emoji').patch, { emoji: false });
  assert.deepStrictEqual(parseFeedback('can you be shorter next time?').patch, { length: 'short' });
  assert.deepStrictEqual(parseFeedback('talk less').patch, { length: 'short' });
  assert.deepStrictEqual(parseFeedback('Be more formal.').patch, { tone: 'formal' });
  assert.deepStrictEqual(parseFeedback('no jokes').patch, { tone: 'plain' });
  assert.deepStrictEqual(parseFeedback('reply in Spanish from now on').patch, { language: 'Spanish' });
  assert.deepStrictEqual(parseFeedback('answer in english').patch, { language: '' });
  for (const other of ['make this shorter', 'tell me more', 'why is it too long to load?', 'reply in markdown', 'what is formal logic']) assert.strictEqual(parseFeedback(other), null, other);

  // Through the companion: settings change, the note is the answer, the model is never called.
  const settings = { privacy: false, personal: {}, dismissedSuggestions: [] };
  const sent = [];
  let saves = 0;
  let modelCalls = 0;
  const memory = new Memory(path.join(tmp(), 'memory.db'));
  const companion = createCompanion({
    bridge: { clients: new Set() },
    resolver: { run: async () => { modelCalls++; return { text: 'Sure.', tier: 'local' }; }, counts: {}, lastMemory: [] },
    brain: { resetThread() {}, modelLabel: () => 'fake' },
    ui: { cat() {} },
    notes: { files: () => [] },
    actions: {},
    memory,
    settings,
    saveSettings: () => { saves++; },
  });
  const bubble = (type, payload) => sent.push({ type, ...payload });
  await companion.run({ id: 1, question: 'too long' }, bubble);
  assert.deepStrictEqual([settings.personal.length, saves, modelCalls], ['short', 1, 0]);
  assert.match(sent[0].message, /shorter from now on/);

  // A stated preference gets a confirm chip after the answer; nothing is saved until ✓.
  await companion.run({ id: 2, question: "I'm vegetarian, what's good here?" }, bubble);
  const chip = sent.find((m) => m.type === 'suggest');
  assert.deepStrictEqual([chip.text, chip.label], ["I'm vegetarian", "Remember that you're vegetarian?"]);
  assert.strictEqual(memory.all().length, 0);
  companion.dismissSuggestion(chip.text);
  sent.length = 0;
  await companion.run({ id: 3, question: "I'm vegetarian, what's good here?" }, bubble);
  assert.ok(!sent.some((m) => m.type === 'suggest')); // dismissed: never asked again

  // Privacy mode: no suggestions.
  settings.privacy = true;
  sent.length = 0;
  await companion.run({ id: 4, question: 'I prefer dark roast coffee' }, bubble);
  assert.ok(!sent.some((m) => m.type === 'suggest'));
});

test('privacy mode: no memory or graph in prompts, profile text left out', async () => {
  const dir = tmp();
  const prompts = [];
  const brain = { modelId: () => 'fake', chat: async (p, { onText }) => { prompts.push(p); onText('[mood:happy] Ok.'); } };
  const settings = { privacy: true, personal: { about: 'I intern at Acme.', length: 'short' } };
  const memory = new Memory(path.join(dir, 'memory.db'));
  memory.add("I'm learning Spring Boot for my internship at Acme");
  const resolver = new Resolver({ brain, memory, settings, cacheFile: path.join(dir, 'c.json'), countsFile: path.join(dir, 'n.json') });
  await resolver.ask('what should I study for Acme', { onText: () => {} });
  assert.doesNotMatch(prompts[0], /Spring Boot|intern at Acme/);
  assert.match(prompts[0], /very short/); // reply style still applies
  assert.strictEqual(memory.graph().nodes.find((n) => n.id === 'acme').uses, 0); // the graph wasn't even walked

  assert.deepStrictEqual(profileSummary([{ id: '1', text: 'My name is Akku', pinned: true }, { id: '2', text: 'I like tea', pinned: false }], settings.personal),
    [{ source: 'fact', id: '1', text: 'My name is Akku' }, { source: 'setting', key: 'about', text: 'I intern at Acme.' }, { source: 'setting', key: 'style', text: 'Likes short replies.' }]);
});

test('feedback understands "speak French" and "stop being so formal"', () => {
  assert.deepStrictEqual(parseFeedback('speak french').patch, { language: 'French' });
  assert.deepStrictEqual(parseFeedback('Stop being so formal!').patch, { tone: 'playful' });
  assert.strictEqual(parseFeedback('speak up'), null);
});

test('onboarding drops HTML tags from the name instead of keeping their letters', () => {
  assert.deepStrictEqual(onboardingResult({ name: 'José <b>María</b>' }).facts, ['Call me José María']);
});

test('"no more jokes" and "im vegetarian" typed without an apostrophe', () => {
  assert.deepStrictEqual(parseFeedback('no more jokes').patch, { tone: 'plain' });
  assert.strictEqual(suggestMemory('im vegetarian'), "I'm vegetarian");
});

test('onboarding treats name refusals as no answer', () => {
  for (const name of ["don't call me anything", 'whatever you want', 'up to you', 'no thanks']) {
    assert.deepStrictEqual(onboardingResult({ name }).facts, [], name);
  }
});

test('onboarding drops a typed "my name is" and repeated list items', () => {
  assert.deepStrictEqual(onboardingResult({ name: 'my name is Ada' }).facts, ['Call me Ada']);
  assert.deepStrictEqual(onboardingResult({ name: "I'm Sam" }).facts, ['Call me Sam']);
  assert.deepStrictEqual(onboardingResult({ allergies: 'Peanuts, peanuts, shellfish' }).facts, ["I'm allergic to Peanuts and shellfish"]);
});

test('onboarding name keeps only the name from greetings and intros', () => {
  const name = (n) => onboardingResult({ name: n }).facts;
  assert.deepStrictEqual(name("Hi, I'm Ada"), ['Call me Ada']);
  assert.deepStrictEqual(name('hey its Ada'), ['Call me Ada']);
  assert.deepStrictEqual(name("My name’s Ada"), ['Call me Ada']);
  assert.deepStrictEqual(name('you can call me Ada'), ['Call me Ada']);
  assert.deepStrictEqual(name('call me Ada please'), ['Call me Ada']);
  assert.deepStrictEqual(name('my name is'), []);
  assert.deepStrictEqual(name('Imani'), ['Call me Imani']);
  assert.deepStrictEqual(name('Itsuki'), ['Call me Itsuki']);
});

test('more ways to ask for a plainer tone, shorter replies or one language', () => {
  assert.deepStrictEqual(parseFeedback('be serious').patch, { tone: 'plain' });
  assert.deepStrictEqual(parseFeedback('stop the jokes').patch, { tone: 'plain' });
  for (const t of ['tone down the jokes', 'less sass', 'stop being so sarcastic', 'no attitude']) assert.deepStrictEqual(parseFeedback(t).patch, { tone: 'plain' }, t);
  assert.deepStrictEqual(parseFeedback('be funny').patch, { tone: 'playful' });
  assert.deepStrictEqual(parseFeedback('be more brief').patch, { length: 'short' });
  assert.deepStrictEqual(parseFeedback('reply only in spanish').patch, { language: 'Spanish' });
  assert.deepStrictEqual(parseFeedback('answer me in french').patch, { language: 'French' });
  assert.strictEqual(parseFeedback('serious?'), null);
});

test('style requests about answers, rambling, removing emoji and switching language', () => {
  for (const t of ['make answers shorter', 'stop rambling', 'less rambling']) assert.deepStrictEqual(parseFeedback(t).patch, { length: 'short' }, t);
  assert.deepStrictEqual(parseFeedback('answers too short').patch, { length: 'detailed' });
  for (const t of ['remove the emojis', 'get rid of emojis']) assert.deepStrictEqual(parseFeedback(t).patch, { emoji: false }, t);
  assert.deepStrictEqual(parseFeedback('switch to french').patch, { language: 'French' });
  assert.strictEqual(parseFeedback('make this shorter'), null);
});

test('style requests: talk too much, drop the jokes, no puns, serious mode, professional tone', () => {
  assert.deepStrictEqual(parseFeedback('you talk too much').patch, { length: 'short' });
  for (const t of ['drop the jokes', 'no puns', 'less cat puns', 'serious mode']) assert.deepStrictEqual(parseFeedback(t).patch, { tone: 'plain' }, t);
  assert.deepStrictEqual(parseFeedback('more professional tone').patch, { tone: 'formal' });
});

test('onboardingResult splits slash and ampersand allergies, words intolerances honestly and drops a trailing full stop in the name', () => {
  assert.deepStrictEqual(onboardingResult({ allergies: 'peanuts & shellfish' }).facts, ["I'm allergic to peanuts and shellfish"]);
  assert.deepStrictEqual(onboardingResult({ allergies: 'dairy/gluten' }).facts, ["I'm allergic to dairy and gluten"]);
  assert.deepStrictEqual(onboardingResult({ allergies: 'peanuts, lactose intolerant' }).facts, ["I'm allergic to peanuts", "I'm intolerant to lactose"]);
  assert.deepStrictEqual(onboardingResult({ interests: 'AI/ML & cats' }).facts, ["I'm interested in AI/ML and cats"]);
  assert.deepStrictEqual(onboardingResult({ name: 'Ada.' }).facts, ['Call me Ada']);
});

test('onboarding: "N/A", "skip" and "none" are not saved as facts, and a nickname in brackets is dropped', () => {
  for (const a of ['N/A', 'skip', 'None.', 'prefer not to say']) {
    assert.deepStrictEqual(onboardingResult({ name: a, allergies: a, interests: a }).facts, [], a);
  }
  assert.deepStrictEqual(onboardingResult({ name: 'Ada Lovelace (Ada)' }).facts, ['Call me Ada Lovelace']);
});

test('onboarding: spoken lead-ins in the interests and allergy boxes are dropped', () => {
  assert.deepStrictEqual(onboardingResult({ interests: 'I like cooking' }).facts, ["I'm interested in cooking"]);
  assert.deepStrictEqual(onboardingResult({ interests: 'I like to read and write' }).facts, ['I like to read and write']);
  assert.deepStrictEqual(onboardingResult({ interests: 'i love to cook, travel' }).facts, ['I like to cook and travel']);
  assert.deepStrictEqual(onboardingResult({ interests: 'my interests are chess, hiking' }).facts, ["I'm interested in chess and hiking"]);
  assert.deepStrictEqual(onboardingResult({ allergies: 'my allergies are peanuts' }).facts, ["I'm allergic to peanuts"]);
});

test('onboarding reads "dairy-free" as a diet and ignores an emoji after "none"', () => {
  assert.deepStrictEqual(onboardingResult({ allergies: 'dairy-free' }).facts, ['I avoid dairy']);
  assert.deepStrictEqual(onboardingResult({ allergies: 'peanuts, gluten free' }).facts, ['I\'m allergic to peanuts', 'I avoid gluten']);
  assert.deepStrictEqual(onboardingResult({ allergies: 'none 🙂' }).facts, []);
  assert.deepStrictEqual(onboardingResult({ interests: 'chess 🎲, hiking' }).facts, ["I'm interested in chess and hiking"]);
});

test('onboarding handles "I\'m lactose intolerant", "X allergy", "allergies: X", "I go by Ada" and "nothing, thanks"', () => {
  assert.deepStrictEqual(onboardingResult({ allergies: "I'm lactose intolerant" }).facts, ["I'm intolerant to lactose"]);
  assert.deepStrictEqual(onboardingResult({ allergies: 'shellfish allergy' }).facts, ["I'm allergic to shellfish"]);
  assert.deepStrictEqual(onboardingResult({ allergies: 'allergies: peanuts' }).facts, ["I'm allergic to peanuts"]);
  assert.deepStrictEqual(onboardingResult({ allergies: 'nothing, thanks' }).facts, []);
  assert.deepStrictEqual(onboardingResult({ interests: 'hobbies: chess' }).facts, ["I'm interested in chess"]);
  assert.deepStrictEqual(onboardingResult({ name: 'I go by Ada' }).facts, ['Call me Ada']);
  assert.deepStrictEqual(onboardingResult({ name: 'Ada here' }).facts, ['Call me Ada']);
});

test('feedback: "too detailed" and "no emojis in answers" change the matching setting', () => {
  for (const t of ['too detailed', 'too much detail', 'too many words']) assert.deepStrictEqual(parseFeedback(t).patch, { length: 'short' }, t);
  assert.deepStrictEqual(parseFeedback('no emojis in answers').patch, { emoji: false });
  assert.strictEqual(parseFeedback('too much detail in the code'), null);
});

test('onboarding reads "I can\'t eat pork", "no gluten" and "I have a peanut allergy" correctly', () => {
  assert.deepStrictEqual(onboardingResult({ allergies: "I can't eat gluten" }).facts, ['I avoid gluten']);
  assert.deepStrictEqual(onboardingResult({ allergies: 'no gluten, soy' }).facts, ['I\'m allergic to soy', 'I avoid gluten']);
  assert.deepStrictEqual(onboardingResult({ allergies: 'I have a peanut allergy' }).facts, ["I'm allergic to peanut"]);
  assert.deepStrictEqual(onboardingResult({ allergies: 'nada' }).facts, []);
  assert.deepStrictEqual(onboardingResult({ interests: 'I like to hike' }).facts, ['I like to hike']);
});

test('onboarding does not save a smiley, "not allergic to anything" or a severity word as an allergy', () => {
  for (const t of ['Nope :)', 'no allergies :)', 'not allergic to anything']) assert.deepStrictEqual(onboardingResult({ allergies: t }).facts, [], t);
  assert.deepStrictEqual(onboardingResult({ allergies: 'severe peanut allergy' }).facts, ["I'm allergic to peanut"]);
  assert.deepStrictEqual(onboardingResult({ allergies: 'mild lactose intolerance' }).facts, ["I'm intolerant to lactose"]);
});

test('onboarding keeps only the name from a typed sentence and drops trailing severity from allergies', () => {
  assert.deepStrictEqual(onboardingResult({ name: "I'm Ada, nice to meet you" }).facts, ['Call me Ada']);
  assert.deepStrictEqual(onboardingResult({ name: 'my name is Ada and I like cats' }).facts, ['Call me Ada']);
  assert.deepStrictEqual(onboardingResult({ allergies: 'peanuts (severe)' }).facts, ["I'm allergic to peanuts"]);
  assert.deepStrictEqual(onboardingResult({ allergies: 'peanuts, severe' }).facts, ["I'm allergic to peanuts"]);
});

test('onboarding keeps long allergy lists, "and also" and "name:" or "my friends call me" leads', () => {
  const seven = onboardingResult({ allergies: 'peanuts, tree nuts, soy, wheat, eggs, milk, fish' }).facts;
  assert.deepStrictEqual(seven, ["I'm allergic to peanuts, tree nuts, soy, wheat, eggs, milk and fish"]);
  assert.deepStrictEqual(onboardingResult({ allergies: 'peanuts and also shellfish' }).facts, ["I'm allergic to peanuts and shellfish"]);
  assert.deepStrictEqual(onboardingResult({ name: 'name: Tom' }).facts, ['Call me Tom']);
  assert.deepStrictEqual(onboardingResult({ name: 'my friends call me Dizzy' }).facts, ['Call me Dizzy']);
});

test('onboarding does not turn "not allergic" into an allergy, and reads "it\'s me, Kai", "lactose" and "celiac"', () => {
  assert.deepStrictEqual(onboardingResult({ allergies: 'not allergic' }).facts, []);
  assert.deepStrictEqual(onboardingResult({ allergies: "I'm not allergic" }).facts, []);
  assert.deepStrictEqual(onboardingResult({ name: "it's me, Kai" }).facts, ['Call me Kai']);
  assert.deepStrictEqual(onboardingResult({ allergies: 'lactose' }).facts, ["I'm intolerant to lactose"]);
  assert.deepStrictEqual(onboardingResult({ allergies: 'celiac' }).facts, ['I avoid gluten (celiac)']);
});

test('style feedback: "emoji off", "skip the jokes" and "english please"', () => {
  assert.deepStrictEqual(parseFeedback('emoji off').patch, { emoji: false });
  assert.deepStrictEqual(parseFeedback('turn off emojis').patch, { emoji: false });
  assert.deepStrictEqual(parseFeedback('skip the jokes').patch, { tone: 'plain' });
  assert.deepStrictEqual(parseFeedback('english please').patch, { language: '' });
  assert.strictEqual(parseFeedback('spanish'), null);
});

test('onboarding does not save filler such as "anything really" or "tbd" as an interest or allergy', () => {
  for (const filler of ['anything really', 'stuff', 'various', 'a bit of everything', 'lots of things', 'tbd', 'hmm', 'whatever']) {
    assert.deepStrictEqual(onboardingResult({ interests: filler, allergies: filler }).facts, [], filler);
  }
  assert.deepStrictEqual(onboardingResult({ interests: 'reading, anything really' }).facts, ["I'm interested in reading"]);
  assert.deepStrictEqual(onboardingResult({ allergies: 'eggs, whatever' }).facts, ["I'm allergic to eggs"]);
});

test('onboarding does not save "not sure yet" as an interest or allergy', () => {
  for (const filler of ['not sure yet', 'not sure at all', 'not really sure', 'not sure yet lol']) {
    assert.deepStrictEqual(onboardingResult({ interests: filler, allergies: filler }).facts, [], filler);
  }
  assert.deepStrictEqual(onboardingResult({ interests: 'not sure, maybe chess' }).facts, ["I'm interested in chess"]);
});

test('"stop replying in spanish" returns to English and "talk formally" sets the tone', () => {
  for (const t of ['stop replying in spanish', 'stop speaking spanish', "don't reply in spanish", 'no more spanish', 'stop spanish']) {
    assert.deepStrictEqual(parseFeedback(t, { language: 'Spanish' })?.patch, { language: '' }, t);
  }
  assert.strictEqual(parseFeedback('stop replying in spanish', { language: 'French' }), null);
  assert.strictEqual(parseFeedback('stop replying in spanish'), null);
  assert.deepStrictEqual(parseFeedback('in english please')?.patch, { language: '' });
  for (const t of ['talk formally', 'speak more formally', 'write professionally']) assert.deepStrictEqual(parseFeedback(t)?.patch, { tone: 'formal' }, t);
});

test('onboardingResult keeps one name from "it is Ada" and "Ada from Ohio"', () => {
  assert.deepStrictEqual(onboardingResult({ name: 'it is Ada' }).facts, ['Call me Ada']);
  assert.deepStrictEqual(onboardingResult({ name: 'Ada from Ohio' }).facts, ['Call me Ada']);
});

test('onboarding reads "people call me", "folks call me" and a greeting that names Loon', () => {
  assert.deepStrictEqual(onboardingResult({ name: 'people call me Sam' }).facts, ['Call me Sam']);
  assert.deepStrictEqual(onboardingResult({ name: 'my coworkers call me Sam' }).facts, ['Call me Sam']);
  assert.deepStrictEqual(onboardingResult({ name: 'hey loon, I am Sam' }).facts, ['Call me Sam']);
});
