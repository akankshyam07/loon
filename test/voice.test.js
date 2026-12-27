const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');
const { route, selectionTask, createSentenceSplitter, speakable, wakePhrase } = require('../brain/intents');
const { normalizeSpoken } = require('../brain/commands');
const { VoiceEngine } = require('../main/voice');

// Home Assistant once shipped a regression that sent every command to the LLM; this list must never reach it.
const NEVER_THE_MODEL = [
  'Remind me to call mom at five', 'remind me to stretch in twenty minutes', 'Add dentist appointment Friday at three pm',
  'Schedule a meeting with Sam next Tuesday at ten am', 'Open Spotify', 'Open github.com', 'Find my resume',
  'Note: buy cat food', 'Remember that I am vegetarian', 'Forget that I am vegetarian',
  'Summarize this page', 'Hey Loon, summarize this page', "What's on this page?", 'What should I do here?',
  'What does this mean?', 'Explain this', 'Simplify this', 'Translate this', 'Define serendipity',
  'Which one is the cheapest?', "What's the best value?", 'What should I order?', 'Quiz me', 'What have I found?',
  'Turn on focus mode', 'Focus mode off', 'Go to sleep', 'Turn on privacy mode', 'Stop', 'Never mind',
];

test('common voice phrases route to templates or commands, never the model', () => {
  const leaked = NEVER_THE_MODEL.filter((p) => route(p).type === 'question');
  assert.deepStrictEqual(leaked, []);
});

test('more ways to tell Loon to be quiet', () => {
  for (const said of ['mute', 'go quiet', 'no more talking', 'Mute yourself!']) assert.strictEqual(route(said, { speaking: true }).type, 'stop', said);
});

test('clarity and plain-words edits of a selection are templates', () => {
  const expected = {
    'make this more clear': 'rewrite', 'rewrite for clarity': 'rewrite', 'improve clarity': 'rewrite',
    'use simpler words': 'simplify', 'say it in simpler words': 'simplify', 'rewrite this in plain language': 'simplify', 'simplify the wording': 'simplify',
  };
  for (const [said, task] of Object.entries(expected)) {
    const r = route(said);
    assert.equal(r.type === 'task' && r.task, task, said);
  }
});

test('spoken edits and explanations of a selection are templates', () => {
  const expected = {
    'Explain this to me': 'explain', 'explain it': 'explain', 'Make this shorter': 'shorter', 'shorten it': 'shorter',
    'Simplify it': 'simplify', 'make it easier': 'simplify', 'Rewrite this': 'rewrite',
    'give me a shorter version': 'shorter', 'a simpler version of this': 'simplify', 'can I get a warmer version': 'warmer', 'give me a more formal version': 'professional',
    'Make this more professional': 'professional', 'make it friendlier': 'warmer', 'Summarize this': 'summarize',
    'make this a bit shorter': 'shorter', 'tighten this up': 'shorter', 'Rephrase this': 'rewrite',
    'make it sound professional': 'professional', 'rewrite this more professionally': 'professional',
    'explain this to me simply': 'simplify', 'ELI5': 'simplify', "explain like I'm five": 'simplify', 'dumb it down': 'simplify',
    'Fix the grammar': 'fix_grammar', 'proofread this': 'fix_grammar', 'fix typos': 'fix_grammar',
    'fix my grammar': 'fix_grammar', 'correct my english': 'fix_grammar', 'fix its grammar': 'fix_grammar', 'fix typos only': 'fix_grammar', 'check my spelling': 'fix_grammar', 'proofread': 'fix_grammar',
    'summarize this for me': 'summarize', 'sum this up': 'summarize', 'rewrite this warmer': 'warmer', 'make it short': 'shorter',
    'give me examples': 'examples', 'give me the gist': 'summarize', "what's the gist": 'summarize',
    'summarize': 'summarize', 'tldr': 'summarize', 'tl;dr this': 'summarize',
    'make it way shorter': 'shorter', 'rewrite shorter': 'shorter', 'rewrite this to be shorter': 'shorter', 'make it politer': 'professional', 'cut this down': 'shorter', 'make it more polite': 'professional',
    'rewrite this to be more polite': 'professional', 'rewrite it in a friendlier tone': 'warmer',
    'make this sound more friendly': 'warmer', 'proofread this for me': 'fix_grammar', 'check this for typos': 'fix_grammar',
    'simplify this paragraph': 'simplify', 'rewrite this email': 'rewrite', 'explain this sentence': 'explain',
    'make it less wordy': 'shorter', 'make it brief': 'shorter', 'improve this': 'rewrite', 'polish it': 'rewrite', 'make this better': 'rewrite', 'fix grammer': 'fix_grammar', 'make it sound better': 'rewrite', 'make it clearer': 'rewrite', 'say it nicer': 'warmer', 'fix grammar and spelling': 'fix_grammar', 'say it shorter': 'shorter', 'make this a bit more polite': 'professional', 'write it more formally': 'professional',
    'pls shorten this': 'shorter', 'plz proofread': 'fix_grammar', 'shorten it pls': 'shorter', 'warmer': 'warmer', 'friendlier': 'warmer', 'more formal': 'professional', 'more professional': 'professional',
    'make this a lot shorter': 'shorter', 'rewrite this in a professional tone': 'professional', 'explain this in simple terms': 'simplify',
    'make this more casual': 'casual', 'make it casual': 'casual', 'make it sound less formal': 'casual', 'write this more casually': 'casual',
    'more casual': 'casual', 'casual please': 'casual', 'in a casual tone': 'casual', 'professional please': 'professional', 'in a formal tone': 'professional', 'rewrite this in a casual tone': 'casual',
    'slightly shorter': 'shorter', 'a little warmer': 'warmer', 'a bit longer': 'longer', 'less stiff': 'warmer', 'less robotic': 'warmer', 'humanize this': 'warmer', 'less casual': 'professional',
    'friendlier tone': 'warmer', 'a warmer tone': 'warmer', 'a more professional tone': 'professional', 'more casual tone': 'casual', 'rewrite in a friendly tone': 'warmer',
    'tidy this up': 'rewrite', 'tidy up this': 'rewrite', 'write this better': 'rewrite', 'polish my text': 'rewrite', 'rewrite it for me': 'rewrite', 'less wordy': 'shorter',
    'simplify this for me': 'simplify', 'make it easier to read': 'simplify', 'rewrite in a professional tone': 'professional', 'rephrase it in a more formal tone': 'professional',
    'be more concise': 'shorter', 'keep it short': 'shorter', 'shorten': 'shorter', 'make it shorter 😊': 'shorter', 'improve my writing': 'rewrite', 'rephrase': 'rewrite', 'clean this up': 'rewrite',
    'rewrite this in a friendlier way': 'warmer', 'say it in a more professional way': 'professional', 'write this in a casual way': 'casual', 'rewrite it simply': 'simplify', 'write it more simply': 'simplify',
    'make it sound more natural': 'rewrite', 'sound more professional': 'professional', 'sound friendlier': 'warmer', 'make it a little warmer': 'warmer', 'fix my english': 'fix_grammar',
    'spell check this': 'fix_grammar', 'make it pro': 'professional', 'be more polite': 'professional', 'be more professional': 'professional', 'fix any mistakes': 'fix_grammar', 'proofread my text': 'fix_grammar', 'say it better': 'rewrite', 'paraphrase': 'rewrite', 'shorten it a bit': 'shorter', 'give me the tl;dr': 'summarize',
    'Translate it': 'translate', 'translate the selected text': 'translate', 'explain what I selected': 'explain', 'summarize the highlighted text': 'summarize', 'shorten my selection': 'shorter', 'translate to english': 'translate', 'to english': 'translate', 'into english please': 'translate', 'translate it to en': 'translate', 'translate': 'translate', 'translate it to english for me': 'translate', 'translate all of this to english': 'translate', 'Loon, translate this for me': 'translate', 'translate that into English': 'translate', 'translate the selection': 'translate', 'What does this say in English?': 'translate', "what's this in english": 'translate', 'this in english please': 'translate', 'in english please': 'translate', 'say this in english': 'translate', 'translate this word': 'translate', 'can u translate that': 'translate', 'english please': 'translate', 'how do you say this in english': 'translate', 'what does this mean in english': 'translate', 'what does that mean in English?': 'translate',
  };
  for (const [said, task] of Object.entries(expected)) {
    assert.deepStrictEqual(route(said), { type: 'task', task, needs: 'selection' }, said);
  }
  assert.strictEqual(route('Summarize this page').task, 'page_summary');
  const dev = { 'fact check this': 'fact_check', 'is this true': 'fact_check', 'explain this code': 'explain_code', 'what does this code do': 'explain_code', 'what does this error mean': 'explain_error', "what's this error": 'explain_error', 'why am I getting this error': 'explain_error', "what's wrong with this code": 'find_bug', 'how do I fix this error': 'likely_fix' };
  for (const [said, task] of Object.entries(dev)) assert.deepStrictEqual(route(said), { type: 'task', task, needs: 'selection' }, said);
  // "find bugs" must not become a file search for the word "bugs".
  for (const said of ['find bugs', 'find bugs in this code', 'any bugs in this', 'are there any bugs']) assert.deepStrictEqual(route(said), { type: 'task', task: 'find_bug', needs: 'selection' }, said);
  // Bare one-word asks about a selection run the chip, not a model question.
  for (const said of ['sum up', 'summary', 'a quick summary']) assert.strictEqual(route(said).task, 'summarize', said);
  for (const said of ['clearer', 'more clearly']) assert.strictEqual(route(said).task, 'rewrite', said);
  for (const said of ['explain', 'tell me what this means']) assert.strictEqual(route(said).task, 'explain', said);
  for (const said of ['short version', 'the short version please']) assert.strictEqual(route(said).task, 'shorter', said);
  for (const said of ['grammar check', 'spellcheck', 'spelling check this']) assert.strictEqual(route(said).task, 'fix_grammar', said);
  const pageTasks = { 'turn this page into notes': 'page_notes', 'make a checklist from this page': 'page_checklist', 'summarize the reviews': 'shop_reviews', 'what do people say in the reviews': 'shop_reviews' };
  for (const [said, task] of Object.entries(pageTasks)) assert.deepStrictEqual(route(said), { type: 'task', task }, said);
  for (const said of ['explain this page', 'tell me what this page is about']) assert.strictEqual(route(said).task, 'page_summary', said);
  for (const said of ["what's the cheapest one", 'which one is cheaper']) assert.strictEqual(route(said).task, 'shop_value', said);
  for (const said of ['summarise this article', 'summarize the website']) assert.strictEqual(route(said).task, 'page_summary', said);
  for (const said of ["what's cheapest", 'what is the cheapest one']) assert.strictEqual(route(said).task, 'shop_value', said);
  assert.deepStrictEqual(route('turn private mode off'), { type: 'toggle', key: 'privacy', value: false });
  for (const said of ['what does this function do', 'explain this method please', 'walk me through this script']) assert.strictEqual(route(said).task, 'explain_code', said);
  assert.strictEqual(route("explain this like I'm five years old").task, 'simplify');
  assert.strictEqual(route('give me a summary of this page').task, 'page_summary');
});

test('short tone and trim asks map to their chip task', () => {
  const cases = { shorter: ['condense this', 'trim it down'], professional: ['more professionally', 'politer', 'make this more polite and professional'], casual: ['sound more casual'], warmer: ['be more friendly'], fix_grammar: ['fix spelling mistakes'] };
  for (const [task, said] of Object.entries(cases)) for (const x of said) assert.strictEqual(selectionTask(x), task, x);
});

test('shrink, fluff and wordy asks map to shorter and flesh this out to longer', () => {
  for (const said of ['shrink this', 'cut the fluff', 'remove filler words', 'too wordy', "it's too long"]) assert.strictEqual(selectionTask(said), 'shorter', said);
  for (const said of ['shorten it a lot', 'shorten this a lot']) assert.strictEqual(selectionTask(said), 'shorter', said);
  for (const said of ['improve the grammar', 'improve my spelling', 'fix gramar']) assert.strictEqual(selectionTask(said), 'fix_grammar', said);
  for (const said of ['tighten', 'tighten up', 'tighten this up']) assert.strictEqual(selectionTask(said), 'shorter', said);
  assert.strictEqual(selectionTask('polish'), 'rewrite');
  assert.strictEqual(selectionTask('bullet point this'), 'bullets');
  for (const said of ['flesh this out', 'flesh it out']) assert.strictEqual(selectionTask(said), 'longer', said);
});

test('bullet point and punchier asks map to their own replaceable tasks', () => {
  for (const said of ['turn this into bullet points', 'bullet points', 'make it a list', 'put this into bullets']) assert.strictEqual(selectionTask(said), 'bullets', said);
  for (const said of ['convert to bullets', 'bullet this', 'turn into bullet points', 'list this']) assert.strictEqual(selectionTask(said), 'bullets', said);
  for (const said of ['fix punctuation', 'fix the capitalization', 'proof read this', 'proof-read it', 'fix grammar & spelling']) assert.strictEqual(selectionTask(said), 'fix_grammar', said);
  assert.strictEqual(selectionTask('polish it up'), 'rewrite');
  for (const said of ['make it punchier', 'punchier', 'make it sound more confident', 'make this more direct']) assert.strictEqual(selectionTask(said), 'punchier', said);
});

test('softening asks map to the warmer task', () => {
  for (const said of ['soften this', 'Soften it up', 'make it less harsh', 'make this sound less rude', 'tone it down', 'tone this down']) assert.strictEqual(selectionTask(said), 'warmer', said);
});

test('asks to make a selection longer map to the longer task', () => {
  for (const said of ['make it longer', 'expand this', 'more detailed', 'add more detail', 'elaborate on it', 'make this a bit longer', 'Please expand it']) assert.strictEqual(selectionTask(said), 'longer', said);
  for (const said of ['expand the abbreviation', 'how long is this', 'is this too long?']) assert.strictEqual(selectionTask(said), null, said);
});

test('typed edits of a selection map to the chip task, other questions do not', () => {
  assert.strictEqual(selectionTask('Fix my grammar'), 'fix_grammar');
  assert.strictEqual(selectionTask('make it shorter pls'), 'shorter');
  assert.strictEqual(selectionTask('rewrite this professionally'), 'professional');
  assert.strictEqual(selectionTask('is this grammar correct?'), null);
  // A bare "fix this" follows the selection kind: grammar on prose, the error or bug on a trace or code.
  assert.strictEqual(selectionTask('fix this'), 'fix_grammar');
  assert.strictEqual(selectionTask('fix this', 'paragraph'), 'fix_grammar');
  assert.strictEqual(selectionTask('fix this', 'stacktrace'), 'likely_fix');
  assert.strictEqual(selectionTask('Fix it please', 'code'), 'find_bug');
  assert.strictEqual(selectionTask('fix my grammar', 'code'), 'fix_grammar');
  assert.strictEqual(selectionTask('summarize this page'), null); // a page task, not an edit of the selection
  assert.strictEqual(selectionTask('define: ephemeral'), null);
});

test('open questions still go to the model; yes/no only count while confirming', () => {
  assert.strictEqual(route('Why is the sky blue?').type, 'question');
  assert.strictEqual(route('What is a black hole?').text, 'What is a black hole?');
  assert.strictEqual(route('yes').type, 'question');
  assert.strictEqual(route('Yes.', { awaitingConfirmation: true }).type, 'yes');
  assert.strictEqual(route('Nope', { awaitingConfirmation: true }).type, 'no');
  assert.strictEqual(route('Stop!', { speaking: true }).type, 'stop');
  for (const p of ['stop talking', 'Shut up', 'okay stop', "that's enough", 'stop speaking']) assert.strictEqual(route(p, { speaking: true }).type, 'stop', p);
  assert.deepStrictEqual(route('Define serendipity.'), { type: 'task', task: 'define', slot: 'text', text: 'serendipity' });
});

test('spoken interruptions stop Loon, and "wait" only counts while it talks or asks', () => {
  for (const p of ['hush now', "that's enough thanks", 'I said stop', 'thanks stop', 'cancel that', 'forget it', 'okay that\'s enough', 'wait', 'hold on', 'not yet', 'no wait']) {
    assert.strictEqual(route(p, { speaking: true }).type, 'stop', p);
    assert.strictEqual(route(p, { awaitingConfirmation: true }).type, 'stop', p);
  }
  assert.strictEqual(route('wait').type, 'question');
  assert.strictEqual(route('cancel that').type, 'stop');
});

test('"stop listening", "explain in simple terms" and "explain this stack trace" are templates, not model questions', () => {
  assert.strictEqual(route('stop listening').type, 'stop');
  assert.strictEqual(route('Explain in simple terms').task, 'simplify');
  assert.strictEqual(route('explain this stack trace').task, 'explain_error');
  assert.strictEqual(route('what does this exception mean').task, 'explain_error');
});

test('"Hey Loon" wake phrase: acts on commands after it, ignores everything else', () => {
  assert.deepStrictEqual(wakePhrase('Hey Loon, what time is it?'), { rest: 'what time is it?' });
  assert.deepStrictEqual(wakePhrase('Loon.'), { rest: '' });
  assert.strictEqual(wakePhrase('I was talking to my friend about balloons'), null);
  assert.strictEqual(wakePhrase('the lunar eclipse is tonight'), null);
});

test('spoken numbers become digits for dates only', () => {
  assert.strictEqual(normalizeSpoken('remind me at five thirty'), 'remind me at 5:30');
  assert.strictEqual(normalizeSpoken('in twenty five minutes.'), 'in 25 minutes');
  assert.strictEqual(route('Remind me to call mom at five').command.when.getHours(), 17);
});

test('streamed text splits into sentences; only prose gets spoken', () => {
  const got = [];
  const splitter = createSentenceSplitter((s) => got.push(s));
  for (const chunk of ['Hello th', 'ere. How ', 'are you? I am ', 'fine.']) splitter.push(chunk);
  splitter.flush();
  assert.deepStrictEqual(got, ['Hello there.', 'How are you?', 'I am fine.']);
  const { text, truncated } = speakable('The **24-pack** wins. It is 30% cheaper. Third.\n\n| a | b |\n|---|---|');
  assert.strictEqual(text, 'The 24-pack wins. It is 30% cheaper.');
  assert.strictEqual(truncated, true);
});

test('decimals and abbreviations do not end a spoken sentence', () => {
  assert.strictEqual(speakable('It costs $3.50 per lb. Dr. Smith agrees. Third.').text, 'It costs $3.50 per lb. Dr. Smith agrees.');
  assert.strictEqual(speakable('The U.S. price is lower. Use e.g. the 24-pack.').text, 'The U.S. price is lower. Use e.g. the 24-pack.');
  assert.strictEqual(speakable('Rated 4.5 (see [reviews](https://x.com/a.b)). Fine.').text, 'Rated 4.5 (see reviews). Fine.');
  const got = [];
  const splitter = createSentenceSplitter((s) => got.push(s));
  for (const chunk of ['It costs $3.', '50 total. Dr. Smith', ' agrees. Ok']) splitter.push(chunk);
  splitter.flush();
  assert.deepStrictEqual(got, ['It costs $3.50 total.', 'Dr. Smith agrees.', 'Ok']);
});

const engine = new VoiceEngine(path.join(os.homedir(), 'Library/Application Support/loon/voice'));
test('speech → end of turn → text, all on this Mac', { skip: !engine.modelsReady() && 'voice models not downloaded' }, () => {
  const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'loon-voice-')), 'cmd.wav');
  execFileSync('say', ['-o', file, '--data-format=LEF32@16000', 'Remind me to call mom at five.']);
  const { samples } = require('sherpa-onnx-node').readWave(file);
  // a second of silence either side, streamed in 100 ms chunks as the mic would
  const padded = new Float32Array(samples.length + 32000);
  padded.set(samples, 16000);
  const utterances = [];
  const detector = engine.createTurnDetector((u) => utterances.push(u));
  for (let i = 0; i < padded.length; i += 1600) detector.push(padded.subarray(i, i + 1600));
  detector.flush();
  assert.strictEqual(utterances.length, 1);
  const text = engine.transcribe(utterances[0]);
  assert.match(text, /remind me to call mom at five/i);
  assert.strictEqual(route(text).type, 'command');
});

test('spoken confirmations, focus and define phrasings route to the right intent', () => {
  assert.strictEqual(route('Yes, do it.', { awaitingConfirmation: true }).type, 'yes');
  assert.strictEqual(route('No thanks', { awaitingConfirmation: true }).type, 'no');
  assert.strictEqual(route('not now', { awaitingConfirmation: true }).type, 'no');
  assert.deepStrictEqual(route('turn off focus'), { type: 'toggle', key: 'focus', value: false });
  assert.deepStrictEqual(route('go to sleep, Loon'), { type: 'toggle', key: 'focus', value: true });
  assert.deepStrictEqual(route('define: ephemeral'), { type: 'task', task: 'define', slot: 'text', text: 'ephemeral' });
  assert.strictEqual(route('define the word ephemeral').text, 'ephemeral');
});

test('spoken fillers, "turn focus off", private mode and "what\'s the cheapest" are understood', () => {
  assert.deepStrictEqual(route('turn focus off'), { type: 'toggle', key: 'focus', value: false });
  assert.deepStrictEqual(route('turn on private mode'), { type: 'toggle', key: 'privacy', value: true });
  assert.deepStrictEqual(route('turn off private mode'), { type: 'toggle', key: 'privacy', value: false });
  assert.deepStrictEqual(route("what's the cheapest"), { type: 'task', task: 'shop_value' });
  assert.deepStrictEqual(route('um, make this shorter please'), { type: 'task', task: 'shorter', needs: 'selection' });
  // A closing thanks, "lol" or "please!" must not turn a fixed edit into a free question.
  for (const t of ['make it shorter thanks', 'make it shorter, thank you', 'fix my grammar thx', 'shorter please!', 'make it professional lol']) assert.strictEqual(selectionTask(t) !== null, true, t);
  assert.strictEqual(selectionTask('make it shorter thanks'), 'shorter');
  assert.strictEqual(route('uh yes', { awaitingConfirmation: true }).type, 'yes');
  assert.strictEqual(route('yeah sure', { awaitingConfirmation: true }).type, 'yes');
});

test('spoken privacy and focus toggles, page and shopping variants reach their templates', () => {
  const toggle = (t) => { const r = route(t); return `${r.type}:${r.key}:${r.value}`; };
  assert.strictEqual(toggle('turn private mode on'), 'toggle:privacy:true');
  assert.strictEqual(toggle('enable privacy mode'), 'toggle:privacy:true');
  assert.strictEqual(toggle('disable private mode'), 'toggle:privacy:false');
  assert.strictEqual(toggle('exit focus mode'), 'toggle:focus:false');
  assert.strictEqual(toggle('disable focus mode'), 'toggle:focus:false');
  for (const t of ['explain this page to me', "what's this page", 'summarize page']) assert.strictEqual(route(t).task, 'page_summary', t);
  for (const t of ["which one's the cheapest", "what's the cheapest option", 'which is cheaper']) assert.strictEqual(route(t).task, 'shop_value', t);
});

test('spoken ways to leave private or focus mode and to ask for quiet turn the toggle off or focus on', () => {
  const toggle = (t) => { const r = route(t); return `${r.type}:${r.key}:${r.value}`; };
  for (const t of ['leave private mode', 'end privacy mode', 'stop private mode', 'turn private mode off please']) assert.strictEqual(toggle(t), 'toggle:privacy:false', t);
  for (const t of ['do not disturb', "don't disturb me", 'unfocus', 'un-focus']) assert.strictEqual(toggle(t), t.includes('focus') ? 'toggle:focus:false' : 'toggle:focus:true', t);
  assert.strictEqual(toggle('leave focus mode'), 'toggle:focus:false');
});

test('turn on do not disturb, "which one is the cheapest option", bare "shorter" and "explain it to me like I\'m five" are understood', () => {
  const r = route('turn on do not disturb');
  assert.deepStrictEqual([r.type, r.key, r.value], ['toggle', 'focus', true]);
  assert.strictEqual(route('which one is the cheapest option').task, 'shop_value');
  assert.strictEqual(route('shorter please').task, 'shorter');
  assert.strictEqual(route('simpler').task, 'simplify');
  assert.strictEqual(route("explain it to me like I'm five").task, 'simplify');
});

test('stacked politeness and "no, don\'t" still route to the right intent', () => {
  assert.strictEqual(route('Could you please summarize this').task, 'summarize');
  assert.strictEqual(route('can you please explain this').task, 'explain');
  assert.strictEqual(route("No, don't", { awaitingConfirmation: true }).type, 'no');
  assert.strictEqual(route('no stop', { awaitingConfirmation: true }).type, 'no');
  assert.strictEqual(route('tl;dr this page').task, 'page_summary');
});

test('fillers and the wake phrase can come in any order before a spoken command', () => {
  assert.strictEqual(route('um hey loon explain this').task, 'explain');
  assert.strictEqual(route('uh, hey loon, summarize this').task, 'summarize');
  assert.strictEqual(route('can you like explain this').task, 'explain');
  assert.strictEqual(route('so like make it shorter').task, 'shorter');
  assert.strictEqual(route('um loon, remind me to stretch in twenty minutes').type, 'command');
});

test('natural yes and no answers to a confirm card are understood', () => {
  const ask = { awaitingConfirmation: true };
  for (const t of ['yeah go for it', 'yes yes', 'sure thing', 'absolutely', 'of course', 'yes, send it']) assert.strictEqual(route(t, ask).type, 'yes', t);
  for (const t of ['no no no', 'oh no', 'actually no', "nope don't", 'no thank you loon']) assert.strictEqual(route(t, ask).type, 'no', t);
  assert.strictEqual(route('what is the capital of France', ask).type, 'question');
});

test('spoken plain-language, summary and best-deal phrasings run the chip task', () => {
  for (const t of ['explain this in plain english', 'explain this in simple words']) assert.strictEqual(route(t).task, 'simplify', t);
  for (const t of ['break this down', 'help me understand this', "I don't get this"]) assert.strictEqual(route(t).task, 'explain', t);
  assert.strictEqual(route('give me a summary').task, 'summarize');
  assert.strictEqual(route('which one is the best deal').task, 'shop_value');
  assert.strictEqual(route('give me a summary of the war of 1812').type, 'question');
});

test('"note this down" with nothing after it is not saved as a note reading "down"', () => {
  for (const t of ['note this down', 'jot this down', 'write this down']) assert.notStrictEqual(route(t).command && route(t).command.action, 'note', t);
  assert.strictEqual(route('note this down: buy milk').command.text, 'buy milk');
  assert.strictEqual(route("what's this page about").task, 'page_summary');
});

test('spoken page-to-do and menu asks run the chip task', () => {
  for (const t of ['what am I supposed to do on this page', 'what do I need to do here', 'what do I have to do on this page']) assert.strictEqual(route(t).task, 'page_todo', t);
  for (const t of ['which is highest protein', "what's the highest protein option", 'which one has the most protein']) assert.strictEqual(route(t).task, 'food_protein', t);
  for (const t of ["what's vegetarian here", 'which ones are vegetarian']) assert.strictEqual(route(t).task, 'food_veg', t);
  for (const t of ['what has the most protein', 'what is the lightest thing on the menu', "what's the lowest fat option", 'which has the least calories', 'which one is the lowest in calories', 'which one has the lowest fat']) assert.strictEqual(route(t).task, t.includes('protein') ? 'food_protein' : 'food_lightest', t);
  assert.strictEqual(route('what is the lightest shade of blue').type, 'question');
  assert.strictEqual(route('what do I need to do to get a visa').type, 'question');
});

test('typed "make a DTO" next to a selection runs the code tier, other class requests stay questions', () => {
  const cases = { make_dto_java: ['make a java class from this json', 'Make me a DTO', 'json to java', 'turn this into a java class', 'generate a pojo', 'json to dto', 'dto', 'java dto', 'make a spring dto', 'make a lombok dto', 'json to pojo', 'make dtos', 'make this a java class', 'make it a lombok class', 'make this a pojo', 'json to java record', 'java classes from json', 'pojo', 'create a DTO for this response', 'create dto from this json response', 'json -> java', 'java model class', 'create a java model from this json'], make_dto_ts: ['ts types please', 'interfaces from this json', 'make typescript interfaces from this json', 'json to ts', 'make this json into typescript types', 'make this a ts interface', 'convert to typescript', 'convert this to ts', 'make it a ts type', 'json => ts', 'typescript type from this'], make_dto_kotlin: ['make a kotlin data class from this json', 'json to kotlin', 'turn this into a kotlin class', 'generate kotlin dto', 'make dto in kotlin', 'convert this to kotlin', 'kotlin dto', 'make this a kotlin data class', 'json -> kotlin'] };
  for (const [task, said] of Object.entries(cases)) for (const x of said) assert.strictEqual(selectionTask(x), task, x);
  for (const x of ['make a class that sorts a list', 'create a class diagram', 'what are types', 'make a python dataclass']) assert.strictEqual(selectionTask(x), null, x);
});

test('"be quiet cat" and "go away" stop speech, "what\'s this mean" explains the selection', () => {
  for (const t of ['be quiet cat', 'go away', 'shush kitty']) assert.strictEqual(route(t).type, 'stop', t);
  assert.strictEqual(route("what's this mean").task, 'explain');
  assert.strictEqual(route('what does this mean in simple terms').task, 'simplify');
  assert.strictEqual(route('what is a cat').type, 'question');
});

test('a misspelled "professional" or a trailing "for work" still maps to the professional edit', () => {
  for (const said of ['make it profesional', 'make it more proffesional', 'make it sound more professional for work', 'make this more formal for my boss']) assert.strictEqual(selectionTask(said), 'professional', said);
});
