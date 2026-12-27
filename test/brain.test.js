const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { createMoodParser, stripFlattery, Resolver } = require('../brain/resolve');
const { worldTime, dateMath } = require('../brain/worldtime');
const { ResponseCache } = require('../brain/cache');

function parse(chunks) {
  let out = '';
  const parser = createMoodParser((t) => { out += t; });
  chunks.forEach((c) => parser.push(c));
  return { mood: parser.finish(), out };
}

test('mood tag is pulled out of a streamed reply', () => {
  assert.deepStrictEqual(parse(['[mo', 'od:ju', 'dgy] Hmm, ', 'pricey.']), { mood: 'judgy', out: 'Hmm, pricey.' });
  assert.deepStrictEqual(parse(['[mood: curious]\nWhat is it?']), { mood: 'curious', out: 'What is it?' });
  assert.deepStrictEqual(parse(['<think>', 'x</think>', '[mood:happy] Hi']), { mood: 'happy', out: 'Hi' });
});

test('replies without a valid tag pass through untouched', () => {
  assert.deepStrictEqual(parse(['Hello there', '!']), { mood: null, out: 'Hello there!' });
  assert.deepStrictEqual(parse(['[mood:grumpy] ok']), { mood: null, out: 'ok' });
  assert.deepStrictEqual(parse(['[m']), { mood: null, out: '[m' });
});

test('no flattery: the system prompt says so, and leading praise or agreement fillers are stripped from replies', () => {
  const { SYSTEM_PROMPT } = require('../brain/ai');
  assert.match(SYSTEM_PROMPT, /Never open with praise or agreement fillers/);
  assert.match(SYSTEM_PROMPT, /If the user is wrong, say so plainly/);
  const cases = [
    ['Great question! The answer is 42.', 'The answer is 42.'],
    ["You're absolutely right. it uses UTF-8.", 'It uses UTF-8.'],
    ['What a great question! You’re right! Sure, here it is.', 'Here it is.'],
    ['Absolutely, the second one is cheaper.', 'The second one is cheaper.'],
    ['That’s a really good point — prices vary.', 'Prices vary.'],
    ['Of course!\nStep 1: open it.', 'Step 1: open it.'],
    ["You're right that it's cheaper, but shipping costs more.", "You're right that it's cheaper, but shipping costs more."],
    ['Certainly not. That claim is false.', 'Certainly not. That claim is false.'],
    ['Sure-fire bets are rare.', 'Sure-fire bets are rare.'],
    ['Greatness takes time.', 'Greatness takes time.'],
    ['Absolutely!', 'Absolutely!'], // nothing but filler: left alone
    ['Actually, no. Paris is the capital.', 'Actually, no. Paris is the capital.'],
  ];
  for (const [input, want] of cases) assert.strictEqual(stripFlattery(input), want, input);
  // Streaming: the filter holds only the first clause, wherever the chunks split.
  assert.deepStrictEqual(parse(['[mood:happy] Gre', 'at ques', 'tion! ', "You're absolutely ", 'right. It is ', 'blue.']), { mood: 'happy', out: 'It is blue.' });
  assert.deepStrictEqual(parse(['[mood:focused] Here', ' is the fix: add a semicolon.']), { mood: 'focused', out: 'Here is the fix: add a semicolon.' });
  assert.deepStrictEqual(parse(['[mood:happy] Great question!']), { mood: 'happy', out: 'Great question!' });
});

test('cache evicts least recently used and expires old entries', () => {
  const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'loon-')), 'cache.json');
  const cache = new ResponseCache(file, { maxEntries: 2, ttlMs: 1000 });
  cache.set('a', 1);
  cache.set('b', 2);
  cache.get('a');
  cache.set('c', 3);
  assert.strictEqual(cache.get('b'), null);
  assert.strictEqual(cache.get('a'), 1);
  cache.entries.get('a').savedAt -= 2000;
  assert.strictEqual(cache.get('a'), null);
});

test('worldTime knows countries and dateMath accepts "what day is N days from now"', () => {
  const now = new Date('2026-12-16T22:05:00Z');
  assert.match(worldTime('what time is it in germany', now), /in Germany\.$/);
  assert.match(worldTime('time in the uk', now), /^It's 10:05 PM in UK\.$/);
  assert.match(worldTime('what time is it in california', now), /2:05 PM in California/);
  assert.match(dateMath('what day is 100 days from now', new Date(2026, 11, 16)), /^100 days from now is Friday, March 26\./);
  assert.match(dateMath("what's the date 10 days from now", new Date(2026, 11, 16)), /^10 days from now is Saturday, December 26\./);
});

test('dateMath answers days until a weekday and dates N days away', () => {
  const monday = new Date(2026, 10, 16, 12);
  assert.strictEqual(dateMath('how many days until friday', monday), '4 days until Friday.');
  assert.strictEqual(dateMath('days till monday', monday), '7 days until Monday.');
  assert.strictEqual(dateMath('how many days until next tuesday', monday), '1 day until Tuesday.');
  assert.strictEqual(dateMath('what day is it in 10 days', monday), '10 days from now is Thursday, November 26.');
  assert.strictEqual(dateMath('what date will it be in 2 weeks', monday), '2 weeks from now is Monday, November 30.');
  assert.strictEqual(dateMath('what day is it in a week', monday), '1 week from now is Monday, November 23.');
  assert.strictEqual(dateMath('how many days until the weekend', monday), null);
});

test('dateMath answers dates in the past, the day after tomorrow and days left in the year', () => {
  const monday = new Date(2026, 10, 16, 12);
  assert.strictEqual(dateMath('what day was it 3 days ago', monday), '3 days ago was Friday, November 13.');
  assert.strictEqual(dateMath("what's 2 weeks ago", monday), '2 weeks ago was Monday, November 2.');
  assert.strictEqual(dateMath("what's 3 days from now", monday), '3 days from now is Thursday, November 19.');
  assert.strictEqual(dateMath('what day is the day after tomorrow', monday), 'The day after tomorrow is Wednesday, November 18.');
  assert.strictEqual(dateMath('what was the day before yesterday', monday), 'The day before yesterday was Saturday, November 14.');
  assert.strictEqual(dateMath('days left in the year', monday), '45 days left in 2026.');
  assert.strictEqual(dateMath('days left in the year', new Date(2026, 11, 31, 9)), 'Today is the last day of the year.');
});

test('dateMath answers days until a calendar date or a fixed holiday', () => {
  const day = new Date(2026, 10, 16, 12);
  assert.strictEqual(dateMath('days until july 4th', day), '230 days until Sunday, July 4.');
  assert.strictEqual(dateMath('how many days until 25 december', day), '39 days until Friday, December 25.');
  assert.strictEqual(dateMath('how many days until christmas', day), '39 days until Friday, December 25.');
  assert.strictEqual(dateMath('how many days until nov 16', day), "That's today, Monday, November 16.");
  assert.strictEqual(dateMath('how many days until feb 30', day), null);
  assert.strictEqual(dateMath('how many days until thanksgiving', day), null);
  assert.strictEqual(dateMath('how many days until the weekend', day), null);
  assert.strictEqual(dateMath('what day is christmas', day), 'Friday, December 25.');
  assert.strictEqual(dateMath('what day of the week is march 1', day), 'Monday, March 1.');
  assert.strictEqual(dateMath('when is halloween', day), 'Sunday, October 31.');
  assert.strictEqual(dateMath('how many weeks until dec 25', day), '39 days (about 6 weeks) until Friday, December 25.');
  assert.strictEqual(dateMath('when is a good time', day), null);
  assert.strictEqual(dateMath('2 weeks from today', day), '2 weeks from now is Monday, November 30.');
  assert.strictEqual(dateMath('a week from now', day), '1 week from now is Monday, November 23.');
  assert.strictEqual(dateMath('what day is next monday', day), 'Next Monday is November 23.');
  assert.strictEqual(dateMath('what is the date on friday', day), 'Friday is November 20.');
  assert.strictEqual(dateMath('what date is this monday', day), 'Monday is November 16.');
  assert.strictEqual(dateMath('what day is friday', day), null);
});

test('ladder: instant answers survive smart quotes, "?!", "right now" and a wake word', async () => {
  const brain = { modelId: () => 'fake', chat: async () => { throw new Error('model should not run'); } };
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'loon-'));
  const resolver = new Resolver({ brain, cacheFile: path.join(dir, 'c.json'), countsFile: path.join(dir, 'n.json') });
  for (const q of ['what’s the time?', 'What time is it?!', 'what time is it right now?', 'Hey Loon, what time is it', 'tell me the time', 'what’s the time rn', 'what time', 'what’s the time rn pls', 'time right now please', 'what is the weekday', 'what day of the week is it', 'what’s the date tomorrow', 'what is tomorrow’s date', 'can you tell me the time', 'do you know what time it is', 'could you please tell me what time it is', 'current date and time', 'what day was yesterday', 'what day is it tomorrow', 'days till xmas', 'what’s your name', 'today’s date', 'what can u do', 'help me!', 'how many days until friday', 'what day is it in 10 days', 'hi', 'Hello!', 'hey loon', 'thanks!', 'thank you', 'Good morning', 'thx', 'ok thanks', 'Thanks, that helps!', 'great thank you so much', 'thanks loon', 'thanks a ton', 'tysm', 'got it thanks', 'many thanks', 'thanks again', 'hi again', 'thnx', 'thankyou', 'tyvm', 'hiya', 'howdy', 'wassup', 'good night', 'Goodnight!', 'bye', 'see ya', 'gn loon', 'cya later', 'see ya around', 'catch you later', 'laters', 'adios', 'bye for now', 'talk soon', 'have a good one', 'have a nice day', 'sleep tight', 'thanks for that', 'thanks for the help', 'thank you for helping', 'thanks a bunch', 'much appreciated', 'appreciate it', 'appreciated', 'that helped, thanks']) {
    assert.strictEqual((await resolver.ask(q, { onText: () => {}, firstInThread: true })).tier, 'code', q);
  }
});

test('ladder: stretched greetings and "how are you" get an instant reply, greetings with a request go to the model', async () => {
  let asked = 0;
  const brain = { modelId: () => 'fake', chat: async () => { asked++; return { text: 'model' }; }, chatStream: async () => { asked++; return { text: 'model' }; } };
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'loon-'));
  const resolver = new Resolver({ brain, cacheFile: path.join(dir, 'c.json'), countsFile: path.join(dir, 'n.json') });
  for (const q of ['heyyy', 'hellooo', 'hi there', 'hello there loon', 'morning', 'gm', 'hola', 'how are you', 'how are you?', 'how r u', 'how are you doing', "how's you", 'whats ur name']) {
    assert.strictEqual((await resolver.ask(q, { onText: () => {}, firstInThread: true })).tier, 'code', q);
  }
  assert.strictEqual(asked, 0);
  for (const q of ['hey what is a mutex', 'how are you doing with this error', 'morning routine ideas']) {
    assert.notStrictEqual((await resolver.ask(q, { onText: () => {}, firstInThread: true })).tier, 'code', q);
  }
});

test('ladder: "copy that", "save that" and "read that out loud" point at the real buttons instead of the model', async () => {
  let asked = 0;
  const brain = { modelId: () => 'fake', chat: async () => { asked++; return { text: 'model' }; }, chatStream: async () => { asked++; return { text: 'model' }; } };
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'loon-'));
  const resolver = new Resolver({ brain, cacheFile: path.join(dir, 'c.json'), countsFile: path.join(dir, 'n.json') });
  const history = [{ question: 'explain big o', answer: 'It measures growth.', target: 'fast' }];
  for (const q of ['copy that', 'Copy it please', 'can you copy this?', 'save that', 'save it to notes', 'copy to clipboard', 'read that out loud', 'read it aloud', 'Copy this answer', 'can u copy that', 'copy the code', 'save this as a note', 'add that to my notes', 'note that down', 'read it to me', 'say it out loud']) {
    const r = await resolver.ask(q, { onText: () => {}, firstInThread: false, history });
    assert.strictEqual(r.tier, 'code', q);
    assert.match(r.text, /Copy|Save|aloud|voice/, q);
  }
  assert.strictEqual(asked, 0);
  assert.notStrictEqual((await resolver.ask('save money on groceries', { onText: () => {}, firstInThread: true })).tier, 'code');
});

test('ladder: "email that to me", "print that" and "send it to john" point at Copy instead of the model', async () => {
  let asked = 0;
  const brain = { modelId: () => 'fake', chat: async () => { asked++; return { text: 'model' }; }, chatStream: async () => { asked++; return { text: 'model' }; } };
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'loon-'));
  const resolver = new Resolver({ brain, cacheFile: path.join(dir, 'c.json'), countsFile: path.join(dir, 'n.json') });
  const history = [{ question: 'explain big o', answer: 'It measures growth.', target: 'fast' }];
  for (const q of ['email that to me', 'Send that to John', 'text this to my mom', 'can you print that?', 'share it with Sam', 'mail it to me']) {
    const r = await resolver.ask(q, { onText: () => {}, firstInThread: false, history });
    assert.strictEqual(r.tier, 'code', q);
    assert.match(r.text, /Copy/, q);
  }
  assert.strictEqual(asked, 0);
  for (const q of ['send that error to the model', 'share price of apple', 'print hello world in python']) {
    assert.notStrictEqual((await resolver.ask(q, { onText: () => {}, firstInThread: true })).tier, 'code', q);
  }
});

test('ladder: "are you an ai" and "who made you" get an honest instant answer', async () => {
  let asked = 0;
  const brain = { modelId: () => 'fake', chat: async () => { asked++; return { text: 'model' }; }, chatStream: async () => { asked++; return { text: 'model' }; } };
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'loon-'));
  const resolver = new Resolver({ brain, cacheFile: path.join(dir, 'c.json'), countsFile: path.join(dir, 'n.json') });
  for (const q of ['are you an ai', 'Are you a bot?', 'are you chatgpt', 'who made you', 'who created you?', 'what model are you', 'are you real']) {
    const r = await resolver.ask(q, { onText: () => {}, firstInThread: true });
    assert.strictEqual(r.tier, 'code', q);
    assert.match(r.text, /AI/, q);
  }
  assert.strictEqual(asked, 0);
  assert.notStrictEqual((await resolver.ask('who made the first computer', { onText: () => {}, firstInThread: true })).tier, 'code');
});

test('ladder: a bare "time" or "date" inside a conversation is a follow-up, not a clock question', async () => {
  const brain = { modelId: () => 'fake', chat: async () => ({ text: 'model' }), chatStream: async () => ({ text: 'model' }) };
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'loon-'));
  const resolver = new Resolver({ brain, cacheFile: path.join(dir, 'c.json'), countsFile: path.join(dir, 'n.json') });
  const history = [{ question: 'explain big o', answer: 'It measures growth.', target: 'fast' }];
  for (const q of ['time', 'time?', 'date', 'the date']) {
    assert.strictEqual((await resolver.ask(q, { onText: () => {}, firstInThread: true })).tier, 'code', q);
    let failed = false;
    const out = await resolver.ask(q, { onText: () => {}, firstInThread: false, history }).catch(() => { failed = true; });
    assert.ok(failed || out.tier !== 'code', `${q} mid-thread must not answer the clock`);
  }
});

test('ladder: date questions and trailing emoji are answered by code, not guessed by the model', async () => {
  const brain = { modelId: () => 'fake', chat: async () => { throw new Error('model should not run'); } };
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'loon-'));
  const resolver = new Resolver({ brain, cacheFile: path.join(dir, 'c.json'), countsFile: path.join(dir, 'n.json') });
  const cases = [['what year is it', String(new Date().getFullYear())], ['what month is it?', new Date().toLocaleDateString([], { month: 'long' })], ['current date', 'It\u2019s|It\'s'], ["what's the day", "It's"], ['what day is tomorrow', 'Tomorrow is'], ['what day is yesterday', 'Yesterday was'], ["tomorrow's date", 'Tomorrow is'], ['date tomorrow', 'Tomorrow is'], ['yesterdays date', 'Yesterday was'], ['what day will it be tomorrow', 'Tomorrow is'], ['thanks 🙏', 'Anytime'], ['what time is it? 🕐', "It's"], ['how many days until christmas', /^\d+ days? until Christmas\.$|^Christmas is today\.$/], ['days till new year', /until New Year's Day\./]];
  for (const [q, re] of cases) {
    const r = await resolver.ask(q, { onText: () => {}, firstInThread: true });
    assert.strictEqual(r.tier, 'code', q);
    assert.match(r.text, new RegExp(re), q);
  }
});

test('ladder: "stop remembering" is answered honestly by code, not promised by the model', async () => {
  const brain = { modelId: () => 'fake', chat: async () => { throw new Error('model should not run'); } };
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'loon-'));
  const resolver = new Resolver({ brain, cacheFile: path.join(dir, 'c.json'), countsFile: path.join(dir, 'n.json') });
  for (const q of ['stop remembering things', "don't remember that", 'Turn off memory please', 'stop learning about me']) {
    const r = await resolver.ask(q, { onText: () => {}, firstInThread: true });
    assert.strictEqual(r.tier, 'code', q);
    assert.match(r.text, /Privacy mode/, q);
  }
});

test('ladder: time in another city is answered by code, unknown places go to the model', async () => {
  let asked = 0;
  const brain = { modelId: () => 'fake', chat: async (_p, { onText }) => { asked++; onText('Hm.'); } };
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'loon-'));
  const resolver = new Resolver({ brain, cacheFile: path.join(dir, 'c.json'), countsFile: path.join(dir, 'n.json') });
  for (const q of ['what time is it in tokyo', "What's the time in London?", 'time in NYC', 'current time in new york right now']) {
    const r = await resolver.ask(q, { onText: () => {}, firstInThread: true });
    assert.strictEqual(r.tier, 'code', q);
    assert.match(r.text, /^It's \d{1,2}:\d{2}/, q);
  }
  assert.match(worldTime('what time is it in tokyo', new Date('2026-11-03T20:00:00Z')), /^It's 5:00\s?AM on Wednesday in Tokyo\.$/);
  for (const q of ['whats the time in tokyo', 'whats time in paris', 'tokyo time', 'time now in tokyo', 'what is tokyo time']) {
    assert.match(worldTime(q, new Date('2026-11-03T20:00:00Z')), /^It's \d{1,2}:\d{2}/, q);
  }
  const noon = new Date('2026-12-10T20:00:00Z');
  assert.match(worldTime('what time is it in pst', noon), /^It's 12:00\s?PM in PST\.$/);
  assert.match(worldTime('time in est', noon), /^It's 3:00\s?PM in EST\.$/);
  assert.match(worldTime('what time is it in houston', noon), /^It's 2:00\s?PM in Houston\.$/);
  assert.match(worldTime('time in sf', noon), /^It's 12:00\s?PM in SF\.$/);
  for (const q of ['bedtime', 'big time', 'what is lunch time', 'narnia time']) assert.strictEqual(worldTime(q), null, q);
  await resolver.ask('what time is it in narnia', { onText: () => {}, firstInThread: true });
  assert.strictEqual(asked, 1);
});

test('ladder: praise in a thread gets an instant reply, praise with a request still goes to the model', async () => {
  let asked = 0;
  const brain = { modelId: () => 'fake', chat: async (_p, { onText }) => { asked++; onText('Sure.'); } };
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'loon-'));
  const resolver = new Resolver({ brain, cacheFile: path.join(dir, 'c.json'), countsFile: path.join(dir, 'n.json') });
  const history = [{ question: 'explain tcp', answer: 'It is reliable.', target: 'fast' }];
  for (const q of ['nice one', 'good kitty', 'love it', 'you are great', 'Awesome!', 'perfect', 'good job', 'that was helpful', "you're so smart", 'well done']) {
    assert.strictEqual((await resolver.ask(q, { onText: () => {}, firstInThread: false, history })).tier, 'code', q);
  }
  assert.strictEqual(asked, 0);
  for (const q of ['good, now explain udp', 'perfect but shorter', 'nice, what about ports']) {
    assert.notStrictEqual((await resolver.ask(q, { onText: () => {}, firstInThread: false, history })).tier, 'code', q);
  }
});

test('ladder: goodbyes and "that is all" in a thread get an instant reply, with a request they go to the model', async () => {
  let asked = 0;
  const brain = { modelId: () => 'fake', chat: async (_p, { onText }) => { asked++; onText('Sure.'); } };
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'loon-'));
  const resolver = new Resolver({ brain, cacheFile: path.join(dir, 'c.json'), countsFile: path.join(dir, 'n.json') });
  const history = [{ question: 'explain tcp', answer: 'It is reliable.', target: 'fast' }];
  for (const q of ['take care', 'night', "that's all", 'that is all for now', 'never mind', 'nevermind', 'nvm', 'thanks, that was helpful', 'thank you that helped', 'ok bye loon', 'talk to you later', 'k thx bye', 'thanks bud', 'ty ty', "i'm good", 'all good thanks', 'nope all good', "that's enough"]) {
    assert.strictEqual((await resolver.ask(q, { onText: () => {}, firstInThread: false, history })).tier, 'code', q);
  }
  assert.strictEqual(asked, 0);
  for (const q of ['never mind, explain udp', "that's all wrong", 'night mode in chrome', 'take care of the error', 'all good points, explain more', "i'm good at python, now what"]) {
    assert.notStrictEqual((await resolver.ask(q, { onText: () => {}, firstInThread: false, history })).tier, 'code', q);
  }
});

test('ladder: never mind and forget it in a thread get an honest instant reply, not a goodnight or a model call', async () => {
  let asked = 0;
  const brain = { modelId: () => 'fake', chat: async (_p, { onText }) => { asked++; onText('Sure.'); } };
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'loon-'));
  const resolver = new Resolver({ brain, cacheFile: path.join(dir, 'c.json'), countsFile: path.join(dir, 'n.json') });
  const history = [{ question: 'explain tcp', answer: 'It is reliable.', target: 'fast' }];
  for (const q of ['never mind', 'nvm', 'forget it', 'ok never mind', 'drop it', 'no thanks', 'No thank you.', 'np', 'no problem', "you're welcome", 'welcome']) {
    let text = '';
    const out = await resolver.ask(q, { onText: (t) => { text += t; }, firstInThread: false, history });
    assert.strictEqual(out.tier, 'code', q);
    assert.doesNotMatch(text, /Night/, q);
  }
  assert.strictEqual(asked, 0);
  for (const q of ['stop the docker container', 'cancel my subscription how', 'never mind, explain udp', 'no thanks, explain udp', 'welcome screen in figma']) {
    assert.notStrictEqual((await resolver.ask(q, { onText: () => {}, firstInThread: false, history })).tier, 'code', q);
  }
});

test('ladder: apologies and thanks in other languages get an instant reply, an apology with a request goes to the model', async () => {
  let asked = 0;
  const brain = { modelId: () => 'fake', chat: async (_p, { onText }) => { asked++; onText('Sure.'); } };
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'loon-'));
  const resolver = new Resolver({ brain, cacheFile: path.join(dir, 'c.json'), countsFile: path.join(dir, 'n.json') });
  const history = [{ question: 'explain tcp', answer: 'It is reliable.', target: 'fast' }];
  for (const q of ['sorry', 'my bad', 'oops sorry', "I'm sorry loon", 'Gracias!', 'merci beaucoup', 'danke schön', 'arigato']) {
    assert.strictEqual((await resolver.ask(q, { onText: () => {}, firstInThread: false, history })).tier, 'code', q);
  }
  assert.strictEqual(asked, 0);
  for (const q of ['sorry, what about udp', 'sorry I meant ports', 'merci, now in french']) {
    assert.notStrictEqual((await resolver.ask(q, { onText: () => {}, firstInThread: false, history })).tier, 'code', q);
  }
});

test('ladder: stacked acknowledgements and bare reactions get an instant reply', async () => {
  let asked = 0;
  const brain = { modelId: () => 'fake', chat: async (_p, { onText }) => { asked++; onText('Sure.'); } };
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'loon-'));
  const resolver = new Resolver({ brain, cacheFile: path.join(dir, 'c.json'), countsFile: path.join(dir, 'n.json') });
  const history = [{ question: 'explain tcp', answer: 'It is reliable.', target: 'fast' }];
  for (const q of ['ok cool thanks', 'alright thanks', 'okay great thank you', 'cool', 'wow', 'neat']) {
    assert.strictEqual((await resolver.ask(q, { onText: () => {}, firstInThread: false, history })).tier, 'code', q);
  }
  assert.strictEqual(asked, 0);
});

test('ladder: thanks to a friend, "ur the best", "i love you", "that makes sense" and "sry" are instant', async () => {
  let asked = 0;
  const brain = { modelId: () => 'fake', chat: async (_p, { onText }) => { asked++; onText('Sure.'); } };
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'loon-'));
  const resolver = new Resolver({ brain, cacheFile: path.join(dir, 'c.json'), countsFile: path.join(dir, 'n.json') });
  const history = [{ question: 'explain tcp', answer: 'It is reliable.', target: 'fast' }];
  for (const q of ['thanks man', 'thanks buddy', 'ur the best', 'i love you', 'ok that makes sense', 'sry']) {
    assert.strictEqual((await resolver.ask(q, { onText: () => {}, firstInThread: false, history })).tier, 'code', q);
  }
  assert.strictEqual(asked, 0);
});

test('ladder: thanks followed by a real request still goes to the model', async () => {
  const brain = { modelId: () => 'fake', chat: async (_p, { onText }) => onText('Sure.') };
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'loon-'));
  const resolver = new Resolver({ brain, cacheFile: path.join(dir, 'c.json'), countsFile: path.join(dir, 'n.json') });
  for (const q of ['thanks, now translate it to French', 'ok thanks but why is that', 'thanks for the help, now make it shorter', 'appreciate it but what about UDP']) {
    assert.notStrictEqual((await resolver.ask(q, { onText: () => {}, firstInThread: false, history: [{ question: 'a', answer: 'b' }] })).tier, 'code', q);
  }
});

test('ladder: a bare "help" inside a conversation goes to the model with the thread, not the feature list', async () => {
  const brain = { modelId: () => 'fake', chat: async (_p, { onText }) => onText('Sure, what part?') };
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'loon-'));
  const resolver = new Resolver({ brain, cacheFile: path.join(dir, 'c.json'), countsFile: path.join(dir, 'n.json') });
  const history = [{ question: 'explain bloom filters', answer: 'They test set membership.' }];
  for (const q of ['help', 'help me!']) {
    assert.notStrictEqual((await resolver.ask(q, { onText: () => {}, firstInThread: false, history })).tier, 'code', q);
  }
  assert.strictEqual((await resolver.ask('what can you do', { onText: () => {}, firstInThread: false, history })).tier, 'code');
});

test('ladder: yesterday is answered in the past tense and bare "what was yesterday" is instant', async () => {
  const brain = { modelId: () => 'fake', chat: async () => { throw new Error('model should not run'); } };
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'loon-'));
  const resolver = new Resolver({ brain, cacheFile: path.join(dir, 'c.json'), countsFile: path.join(dir, 'n.json') });
  const ask = (q) => resolver.ask(q, { onText: () => {}, firstInThread: true });
  for (const q of ['what day was it yesterday', 'what was yesterday']) {
    const r = await ask(q);
    assert.strictEqual(r.tier, 'code', q);
    assert.match(r.text, /^Yesterday was /, q);
  }
  assert.match((await ask('what day is tomorrow')).text, /^Tomorrow is /);
});

test('ladder: arithmetic, percentages and unit conversions are answered by code', async () => {
  const brain = { modelId: () => 'fake', chat: async () => { throw new Error('model should not run'); } };
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'loon-'));
  const resolver = new Resolver({ brain, cacheFile: path.join(dir, 'c.json'), countsFile: path.join(dir, 'n.json') });
  const cases = [['what is 15% of 80?', /^12\./], ['2+2', /= 4$/], ["what's 12 x 12", /144/], ['(3+4)*2', /= 14/], ['5 miles in km', /8\.0467 km/], ['100 f to c', /37\.7778 c/], ['convert 3 cups to ml', /709\.7647 ml/], ['15 percent of 80', /^12\./], ["what's 8 times 9", /= 72/], ['100 minus 37', /= 63/], ['100 divided by 4', /= 25/], ['what is 2 to the power of 10', /1,024/], ["what's 7 squared", /= 49/], ['15% of $80', /^\$12\.00\./], ['$45 * 1.08', /= \$48\.60/], ['20% off 80', /^64 after 20% off/], ['how many cups in a gallon', /1 gallon is about 16 cups/], ['how many oz in a lb', /16 oz/], ['tip on 45 at 18%', /^Tip 8\.10, total 53\.10/], ['15% tip on $80', /^Tip \$12\.00, total \$92\.00/], ['tip 18% on 64.20', /^Tip 11\.56, total 75\.76/], ['tip of 15% on 40', /^Tip 6\.00, total 46\.00/], ["what's the tip on a $50 bill at 20%", /^Tip \$10\.00, total \$60\.00/], ['8.5% tax on 120', /^Tax 10\.20, total 130\.20/], ['sales tax 8% on $50', /^Tax \$4\.00, total \$54\.00/], ['how many hours is 90 minutes', /90 minutes is about 1\.5 hours/], ['how long is 90 minutes in hours', /1\.5 hours/], ['half of 50', /^25\./], ['sqrt(16)', /= 4$/], ['square root of 144', /= 12$/], ["what's 3 cubed", /= 27$/], ['how many days in a year', /1 year is about 365 days/], ['how many minutes in 3 hours', /3 hours is about 180 minutes/], ['1/0', /divides by zero/], ['5/0.5', /= 10$/], ['percent change from 50 to 75', /^Up 50% \(50 to 75\)/], ['% change from 80 to 60', /^Down 25%/], ['percent change from 0 to 5', /zero/], ['what is 20 degrees c in f', /^20 c is about 68 f/], ['18% of 250 dollars', /^\$45\.00/], ['$120 split 4 ways', /^\$30\.00 each/], ['split 100 between 3', /^33\.3333 each/], ['split $120 4 ways', /^\$30\.00 each/], ['split the bill 120 in 4', /^30 each/], ['$120 divided among 4 people', /^\$30\.00 each/], ['7 mod 3', /= 1$/], ['2 ** 3', /= 8$/], ['5 squared plus 3', /= 28$/], ['sqrt of 144', /= 12$/], ['what is the square root of 81', /= 9$/], ['15 is what percent of 60', /^15 is 25% of 60/], ['what percent is 15 of 60', /^15 is 25% of 60/], ['15 out of 60 as a percent', /^15 is 25% of 60/], ['3 is what percent of 8', /^3 is 37\.5% of 8/], ['$80 with 18% tip', /^Tip \$14\.40, total \$94\.40/], ['250 minus 10%', /^225\./], ['200 plus 15%', /^230\./], ['60 mph in kph', /96\.5606 kph/], ['whats 2+2', /= 4$/], ['whats 15% of 80', /^12\./], ['5 - -3', /= 8$/], ['10 / -2', /= -5$/], ['5 factorial', /^5! = 120$/], ['5!', /^5! = 120$/], ['what is 6!', /^6! = 720$/], ['average of 4, 8, 15', /^The average of 4, 8, 15 is 9\./], ['mean of 2 and 5', /^The average of 2, 5 is 3\.5\./], ['factorial of 10', /3,628,800/], ['5 ft 10 in to cm', /177\.8 cm/], ["5'10 to cm", /177\.8 cm/], ['100 mph in km/h', /160\.9344/], ['increase 80 by 20%', /^96\./], ['reduce $200 by 15%', /^\$170\.00\./], ['80 with 10% off', /^72 after 10% off/], ['add 20% to 50', /^60\./], ['subtract 15% from 200', /^170\./], ['take 10% off 80', /^72 after 10% off/], ['20 percent increase on 80', /^96\./], ['10% decrease of 50', /^45\./], ["what's 20% off 49.99", /^39\.99 after 20% off/], ['double 45', /= 90$/], ['triple 12.5', /= 37\.5$/], ['1.5k * 3', /= 4,500$/], ['$2k / 4', /= \$500\.00$/], ['2 hours 30 minutes in minutes', /is about 150 minutes/], ['5 lb 8 oz to kg', /2\.4948 kg/], ['5 stone in kg', /31\.7515 kg/], ['cube root of 27', /= 3$/], ['log 100', /= 2$/], ['ln 1', /= 0$/], ['log of 0', /above zero/], ['what is 3/4 of 100', /^75\./], ['1/4 of $80', /^\$20\.00\./], ['1/0 of 5', /divides by zero/], ['2 to the power 3', /= 8$/], ["what's 5 to the 3rd power", /= 125$/], ['25 mph in m/s', /^25 mph is about 11\.176 m\/s\./], ['100 km/h to mph', /^100 km\/h is about 62\.1371 mph/], ['40 miles per hour in km/h', /64\.3738 km\/h/], ['10 km per hour in mph', /6\.2137 mph/], ['100 usd to eur', /live exchange rates/], ['$50 in euros', /live exchange rates/], ['convert 20 gbp to usd', /live exchange rates/]];
  for (const [q, re] of cases) {
    const r = await resolver.ask(q, { onText: () => {}, firstInThread: true });
    assert.strictEqual(r.tier, 'code', q);
    assert.match(r.text, re, q);
  }
  for (const q of ['555-1234', 'banana', 'what is 3 in']) {
    await assert.rejects(resolver.ask(q, { onText: () => {}, firstInThread: true }), /model should not run/, q);
  }
});

test('ladder: typed dictionary questions use WordNet, not the model', async () => {
  const brain = { modelId: () => 'fake', chat: async () => { throw new Error('model should not run'); } };
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'loon-'));
  const resolver = new Resolver({ brain, cacheFile: path.join(dir, 'c.json'), countsFile: path.join(dir, 'n.json') });
  for (const q of ['define ephemeral', 'What does ephemeral mean?', 'meaning of the word ephemeral', 'what’s the definition of ephemeral?']) {
    const r = await resolver.ask(q, { onText: () => {}, firstInThread: true });
    assert.strictEqual(r.tier, 'code', q);
    assert.match(r.text, /lasting a very short time/, q);
  }
  const synonym = await resolver.ask('synonym for big', { onText: () => {}, firstInThread: true });
  assert.strictEqual(synonym.tier, 'code');
  assert.match(synonym.text, /large/);
  for (const q of ['what does that mean', 'what does this error mean', 'what is python']) {
    await assert.rejects(resolver.ask(q, { onText: () => {}, firstInThread: true }), /model should not run/, q);
  }
});

test('ladder: templates skip the model, repeats hit the cache, follow-ups do not', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'loon-'));
  let modelCalls = 0;
  const brain = {
    modelId: () => 'fake',
    chat: async (_q, { onText }) => { modelCalls++; onText('[mood:curious] Boxes feel safe.'); },
  };
  const resolver = new Resolver({ brain, cacheFile: path.join(dir, 'c.json'), countsFile: path.join(dir, 'n.json') });
  const ask = (q, firstInThread = true) => resolver.ask(q, { onText: () => {}, firstInThread });

  assert.strictEqual((await ask('What time is it?')).tier, 'code');
  assert.strictEqual(modelCalls, 0);
  const first = await ask('Why boxes?');
  assert.deepStrictEqual([first.text, first.mood, first.tier], ['Boxes feel safe.', 'curious', 'local']);
  assert.strictEqual((await ask('  why   BOXES? ')).tier, 'cache');
  assert.strictEqual((await ask('Why boxes?', false)).tier, 'local');
  assert.strictEqual(modelCalls, 2);
  assert.deepStrictEqual(resolver.counts.tiers, { code: 1, cache: 1, local: 2 });
});

test('dictionaryTerm leaves typed acronyms to the model', () => {
  const { dictionaryTerm } = require('../brain/define');
  assert.strictEqual(dictionaryTerm('what does AI mean?'), null);
  assert.strictEqual(dictionaryTerm('define PM'), null);
  assert.strictEqual(dictionaryTerm('WHAT DOES EPHEMERAL MEAN'), 'EPHEMERAL');
  assert.strictEqual(dictionaryTerm('what does ephemeral mean'), 'ephemeral');
});

test('dictionaryTerm accepts a colon, a polite tail and "X meaning"', () => {
  const { dictionaryTerm } = require('../brain/define');
  assert.strictEqual(dictionaryTerm('define: ennui'), 'ennui');
  assert.strictEqual(dictionaryTerm('define ephemeral please'), 'ephemeral');
  assert.strictEqual(dictionaryTerm('ephemeral meaning'), 'ephemeral');
  assert.strictEqual(dictionaryTerm('Ephemeral definition?'), 'Ephemeral');
  assert.strictEqual(dictionaryTerm('this meaning'), null);
});

test('dictionaryTerm accepts "give me a definition of" and a bare "meaning X"', () => {
  const { dictionaryTerm } = require('../brain/define');
  assert.strictEqual(dictionaryTerm('give me a definition of ephemeral'), 'ephemeral');
  assert.strictEqual(dictionaryTerm('show me the meaning of ephemeral'), 'ephemeral');
  assert.strictEqual(dictionaryTerm('meaning ephemeral'), 'ephemeral');
  assert.strictEqual(dictionaryTerm('meaning this'), null);
});

test('dictionaryTerm ignores polite openers, "in english" tails and emoji', () => {
  const { dictionaryTerm } = require('../brain/define');
  assert.strictEqual(dictionaryTerm('pls define ephemeral'), 'ephemeral');
  assert.strictEqual(dictionaryTerm('could you define ephemeral'), 'ephemeral');
  assert.strictEqual(dictionaryTerm('hey loon define ennui'), 'ennui');
  assert.strictEqual(dictionaryTerm('what does ephemeral mean in english'), 'ephemeral');
  assert.strictEqual(dictionaryTerm('whats ephemeral mean'), 'ephemeral');
  assert.strictEqual(dictionaryTerm('what does ephemeral mean in simple words'), 'ephemeral');
  assert.strictEqual(dictionaryTerm('what do u mean by ephemeral'), 'ephemeral');
  assert.strictEqual(dictionaryTerm('define ephemeral in plain terms'), 'ephemeral');
  assert.strictEqual(dictionaryTerm('define ephemeral 🤔'), 'ephemeral');
  assert.strictEqual(dictionaryTerm('definition: ephemeral'), 'ephemeral');
  assert.strictEqual(dictionaryTerm('ephemeral means?'), 'ephemeral');
  assert.strictEqual(dictionaryTerm('what does it mean'), null);
});

test('dictionaryTerm handles typos and filler words in "what does X mean"', () => {
  const { dictionaryTerm } = require('../brain/define');
  assert.strictEqual(dictionaryTerm('wat does ephemeral mean'), 'ephemeral');
  assert.strictEqual(dictionaryTerm('whats the meaning of ennui'), 'ennui');
  assert.strictEqual(dictionaryTerm('what does ephemeral even mean'), 'ephemeral');
  assert.strictEqual(dictionaryTerm('what does ephemeral mean again'), 'ephemeral');
  assert.strictEqual(dictionaryTerm('what does ephemeral mean thanks'), 'ephemeral');
  assert.strictEqual(dictionaryTerm('what do you mean'), null);
  assert.strictEqual(dictionaryTerm('do you know what ephemeral means?'), 'ephemeral');
});

test('antonymTerm reads "opposite of X"; antonyms follow WordNet word links and the resolver answers in code', async () => {
  const { antonymTerm, antonyms } = require('../brain/define');
  assert.strictEqual(antonymTerm('opposite of happy'), 'happy');
  assert.strictEqual(antonymTerm("hot's opposite"), 'hot');
  assert.strictEqual(antonymTerm("what is happy's opposite"), 'happy');
  assert.strictEqual(require('../brain/define').synonymTerm("what's a better word than good?"), 'good');
  assert.strictEqual(antonymTerm("what's the opposite of hot?"), 'hot');
  assert.strictEqual(antonymTerm('Antonym for "big" please'), 'big');
  assert.strictEqual(antonymTerm('opposite of this'), 'this');
  assert.strictEqual(antonymTerm('opposite day'), null);
  assert.match(await antonyms('hot'), /cold/);
  assert.match(await antonyms('big'), /small|little/);
  assert.strictEqual(await antonyms('zzqxv'), null);
  const brain = { modelId: () => 'fake', chat: async () => { throw new Error('model should not run'); } };
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'loon-'));
  const resolver = new Resolver({ brain, cacheFile: path.join(dir, 'c.json'), countsFile: path.join(dir, 'n.json') });
  const reply = await resolver.ask('opposite of hot', { onText: () => {}, firstInThread: true });
  assert.strictEqual(reply.tier, 'code');
  assert.match(reply.text, /cold/);
});

test('synonymTerm reads "synonym for X" and "another word for X"; synonyms lists WordNet siblings', async () => {
  const { synonymTerm, synonyms } = require('../brain/define');
  assert.strictEqual(synonymTerm('synonym for happy'), 'happy');
  assert.strictEqual(synonymTerm('Synonyms of "big"?'), 'big');
  assert.strictEqual(synonymTerm('pls give me another word for big'), 'big');
  assert.strictEqual(synonymTerm('what is a word for ephemeral'), 'ephemeral');
  assert.strictEqual(synonymTerm('synonym for this sentence'), null);
  assert.strictEqual(synonymTerm('other word for sad'), 'sad');
  assert.strictEqual(synonymTerm('words like happy'), 'happy');
  assert.strictEqual(synonymTerm('a better word for said'), 'said');
  assert.strictEqual(synonymTerm('other ways to say happy'), 'happy');
  assert.strictEqual(synonymTerm('fancy word for big'), 'big');
  assert.strictEqual(synonymTerm('a smarter word for said?'), 'said');
  assert.strictEqual(synonymTerm('words that mean happy'), 'happy');
  assert.strictEqual(require('../brain/define').antonymTerm('opposite word for hot'), 'hot');
  assert.strictEqual(require('../brain/define').antonymTerm('contrary of hot'), 'hot');
  const text = await synonyms('big');
  assert.match(text, /^\*\*big\*\*: large/, 'adverb senses like "boastfully" come after the adjective ones');
  assert.doesNotMatch(text, /\(a\)|_/);
  assert.strictEqual(await synonyms('zzqxv'), null);
  assert.match(await synonyms('said'), /^\*\*say\*\*: state, tell/, '"another word for said" means the verb, not "aforesaid"');
  const went = await synonyms('went');
  assert.match(went, /^\*\*go\*\*: travel/);
  assert.doesNotMatch(went, /disco|XTC/);
});

test('dictionary, synonym and antonym asks accept "definition for" and "X synonym"', () => {
  const { dictionaryTerm, synonymTerm, antonymTerm } = require('../brain/define');
  assert.strictEqual(dictionaryTerm('definition for ephemeral'), 'ephemeral');
  assert.strictEqual(dictionaryTerm('meaning for ephemeral'), 'ephemeral');
  assert.strictEqual(synonymTerm('happy synonyms'), 'happy');
  assert.strictEqual(antonymTerm('happy antonym'), 'happy');
});

test('dictionaryTerm accepts "def", "look up" and "tell me" wordings but not pronouns', () => {
  const { dictionaryTerm } = require('../brain/define');
  assert.strictEqual(dictionaryTerm('def ephemeral'), 'ephemeral');
  assert.strictEqual(dictionaryTerm('look up ephemeral'), 'ephemeral');
  assert.strictEqual(dictionaryTerm('lookup ephemeral'), 'ephemeral');
  assert.strictEqual(dictionaryTerm('tell me what ephemeral means'), 'ephemeral');
  assert.strictEqual(dictionaryTerm('tell me the meaning of ephemeral'), 'ephemeral');
  assert.strictEqual(dictionaryTerm('what ephemeral means'), 'ephemeral');
  assert.strictEqual(dictionaryTerm('tell me what this means'), null);
  assert.strictEqual(dictionaryTerm('what it means'), null);
});

test('dictionaryTerm takes "explain the word X" and a ", loon" tail but leaves "meaning of life" to the model', () => {
  const { dictionaryTerm } = require('../brain/define');
  assert.strictEqual(dictionaryTerm('explain the word ennui'), 'ennui');
  assert.strictEqual(dictionaryTerm('what does ephemeral mean, loon'), 'ephemeral');
  assert.strictEqual(dictionaryTerm('meaning of life'), null);
  assert.strictEqual(dictionaryTerm('what is the meaning of the word life'), 'life');
  assert.strictEqual(dictionaryTerm('explain this error'), null);
});

test('dictionary, synonym and antonym asks accept "can u" texting spelling', () => {
  const { dictionaryTerm, synonymTerm, antonymTerm } = require('../brain/define');
  assert.strictEqual(dictionaryTerm('can u define nostalgia pls'), 'nostalgia');
  assert.strictEqual(dictionaryTerm('could u tell me what ennui means'), 'ennui');
  assert.strictEqual(synonymTerm('can u give me a synonym for happy'), 'happy');
  assert.strictEqual(antonymTerm('would u give me the opposite of hot'), 'hot');
});

test('ladder: laughs and "got it" mid-thread get an instant reply, with a request they still reach the model', async () => {
  let asked = 0;
  const brain = { modelId: () => 'fake', chat: async (_p, { onText }) => { asked++; onText('Sure.'); } };
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'loon-'));
  const resolver = new Resolver({ brain, cacheFile: path.join(dir, 'c.json'), countsFile: path.join(dir, 'n.json') });
  const history = [{ question: 'explain tcp', answer: 'It is reliable.', target: 'fast' }];
  for (const q of ['lol', 'LOLLL', 'haha', 'hahaha!', 'lmao', 'got it', 'ok got it', 'makes sense', 'i see', 'understood', 'noted']) {
    assert.strictEqual((await resolver.ask(q, { onText: () => {}, firstInThread: false, history })).tier, 'code', q);
  }
  assert.strictEqual(asked, 0);
  for (const q of ['got it, now udp', 'i see but why', 'lol what about ports']) {
    assert.notStrictEqual((await resolver.ask(q, { onText: () => {}, firstInThread: false, history })).tier, 'code', q);
  }
});

test('ladder: emoji-only reactions and stretched thanks mid-thread are answered from code, "❓" is not', async () => {
  let asked = 0;
  const brain = { modelId: () => 'fake', chat: async (_p, { onText }) => { asked++; onText('Sure.'); } };
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'loon-'));
  const resolver = new Resolver({ brain, cacheFile: path.join(dir, 'c.json'), countsFile: path.join(dir, 'n.json') });
  const history = [{ question: 'explain tcp', answer: 'It is reliable.', target: 'fast' }];
  for (const q of ['👍', '🙏', '😂😂', '👌', 'tyyy', 'thankss', 'thanks 🙏']) {
    assert.strictEqual((await resolver.ask(q, { onText: () => {}, firstInThread: false, history })).tier, 'code', q);
  }
  assert.strictEqual(asked, 0);
  for (const q of ['❓', '🤔']) {
    assert.notStrictEqual((await resolver.ask(q, { onText: () => {}, firstInThread: false, history })).tier, 'code', q);
  }
});

test('dictionaryTerm and antonymTerm accept "what do you mean by X", "X means what" and "X opposite"', () => {
  const { dictionaryTerm, antonymTerm } = require('../brain/define');
  assert.strictEqual(dictionaryTerm('what do you mean by ephemeral'), 'ephemeral');
  assert.strictEqual(dictionaryTerm('ephemeral means what?'), 'ephemeral');
  assert.strictEqual(dictionaryTerm('what do you mean by that'), null);
  assert.strictEqual(antonymTerm('hot opposite'), 'hot');
});

test('ladder: thanks with a goodbye, "gtg" and "thanks cat" are answered from code, thanks with a request is not', async () => {
  let asked = 0;
  const brain = { modelId: () => 'fake', chat: async (_p, { onText }) => { asked++; onText('Sure.'); } };
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'loon-'));
  const resolver = new Resolver({ brain, cacheFile: path.join(dir, 'c.json'), countsFile: path.join(dir, 'n.json') });
  const history = [{ question: 'explain tcp', answer: 'It is reliable.', target: 'fast' }];
  for (const q of ['ok thanks bye', 'thanks, that is all', 'ty bye', 'thx bye loon', 'gtg', 'brb', 'lol thanks', 'ohh thanks', 'thanks cat', 'thanks a million', 'much obliged', 'thanku']) {
    assert.strictEqual((await resolver.ask(q, { onText: () => {}, firstInThread: false, history })).tier, 'code', q);
  }
  assert.strictEqual(asked, 0);
  for (const q of ['thanks, now explain udp', 'thanks but why', 'bye the way what is udp']) {
    assert.notStrictEqual((await resolver.ask(q, { onText: () => {}, firstInThread: false, history })).tier, 'code', q);
  }
});

test('"word meaning of X" is a definition, not a synonym ask', () => {
  const { dictionaryTerm, synonymTerm } = require('../brain/define');
  assert.strictEqual(dictionaryTerm('word meaning of ephemeral'), 'ephemeral');
  assert.strictEqual(synonymTerm('word meaning of ephemeral'), null);
  assert.strictEqual(synonymTerm('words meaning happy'), 'happy');
});

test('calc knows pi and remainders', () => {
  const { calc } = require('../brain/calc');
  assert.strictEqual(calc('what is pi'), 'π = 3.1416');
  assert.strictEqual(calc('pi * 2'), 'π × 2 = 6.2832');
  assert.strictEqual(calc('remainder of 17 / 5'), '17 mod 5 = 2');
  assert.strictEqual(calc('pie 3+1'), null);
  // A bare oz beside a volume unit is a fluid ounce, beside a mass unit it stays an ounce.
  assert.strictEqual(calc('how many oz in a cup'), '1 cup is about 8 oz.');
  assert.strictEqual(calc('100 ml to oz'), '100 ml is about 3.3814 oz.');
  assert.strictEqual(calc('16 oz in lb'), '16 oz is about 1 lb.');
});

test('calc ignores polite wrapping around a sum', () => {
  const { calc } = require('../brain/calc');
  assert.match(calc('what is 15% of 80 please'), /^12\./);
  assert.match(calc('can you calculate 2+2'), /= 4$/);
  assert.match(calc('hey loon what is 2+2, thanks!'), /= 4$/);
  assert.match(calc('convert 5 miles to kilometers please'), /8\.0467 kilometers/);
});

test('calc reads spelled-out metric units, fl oz, yr, wk and ms', () => {
  const { calc } = require('../brain/calc');
  assert.match(calc('8 fl oz to ml'), /^8 fl oz is about 236\.5882 ml/);
  assert.match(calc('250 milliliters to cups'), /1\.0567 cups/);
  assert.match(calc('100 centimetres in inches'), /39\.3701 inches/);
  assert.match(calc('500 milligrams to grams'), /0\.5 grams/);
  assert.match(calc('3 yrs in days'), /1,095 days/);
  assert.match(calc('30 secs in ms'), /30,000 ms/);
  assert.match(calc('1 tonne to kg'), /1,000 kg/);
});

test('calc writes big whole numbers in full and reads a typographic minus', () => {
  const { calc } = require('../brain/calc');
  assert.match(calc('1000000 * 1000000'), /= 1,000,000,000,000$/);
  assert.match(calc('−5 + 8'), /= 3$/);
});

test('define candidates reach the base word for -oes, -ves and possessive forms', () => {
  const { candidates } = require('../brain/define');
  assert.ok(candidates('tomatoes').includes('tomato'));
  assert.ok(candidates('knives').includes('knife'));
  assert.ok(candidates('shelves').includes('shelf'));
  assert.ok(candidates("dog's").includes('dog'));
  assert.ok(candidates('bigger').includes('big'));
  assert.ok(candidates('saddest').includes('sad'));
  assert.ok(candidates('lying').includes('lie'));
});

test('dictionaryTerm accepts a three-word phrase', () => {
  const { dictionaryTerm } = require('../brain/define');
  assert.strictEqual(dictionaryTerm("what does 'in lieu of' mean"), 'in lieu of');
  assert.strictEqual(dictionaryTerm('define in vitro fertilization'), 'in vitro fertilization');
  assert.strictEqual(dictionaryTerm('what does this error mean'), null);
});

test('ladder: cancel, snooze and list requests for reminders say they live in Reminders instead of reaching the model', async () => {
  let asked = 0;
  const brain = { modelId: () => 'fake', chat: async () => { asked++; return { text: 'model' }; }, chatStream: async () => { asked++; return { text: 'model' }; } };
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'loon-'));
  const resolver = new Resolver({ brain, cacheFile: path.join(dir, 'c.json'), countsFile: path.join(dir, 'n.json') });
  for (const q of ['cancel my timer', 'delete the reminder', 'snooze', 'snooze 10 minutes', 'show my reminders', 'what reminders do i have', 'list my alarms', 'stop the timer', 'cancel the 5 minute timer', 'can you cancel my timer', 'cancel my reminder to call mom', 'how long is left on my timer', 'is my timer still running', 'do i have any reminders', 'what reminders do i have today']) {
    const r = await resolver.ask(q, { onText: () => {}, firstInThread: true });
    assert.strictEqual(r.tier, 'code', q);
    assert.match(r.text, /Reminders/, q);
  }
  assert.strictEqual(asked, 0);
  for (const q of ['stop', 'clear', 'what is a reminder in swift']) assert.notStrictEqual((await resolver.ask(q, { onText: () => {}, firstInThread: true })).tier, 'code', q);
});

test('ladder: start over and new chat explain the real reset, and "what is your name again" is instant', async () => {
  let asked = 0;
  const brain = { modelId: () => 'fake', chat: async () => { asked++; return { text: 'model' }; }, chatStream: async () => { asked++; return { text: 'model' }; } };
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'loon-'));
  const resolver = new Resolver({ brain, cacheFile: path.join(dir, 'c.json'), countsFile: path.join(dir, 'n.json') });
  for (const q of ['start over', 'new chat', 'clear chat', 'can you reset this conversation', 'reset']) {
    const r = await resolver.ask(q, { onText: () => {}, firstInThread: false });
    assert.strictEqual(r.tier, 'code', q);
    assert.match(r.text, /Esc/, q);
  }
  assert.strictEqual((await resolver.ask("what's your name again", { onText: () => {}, firstInThread: true })).tier, 'code');
  assert.strictEqual(asked, 0);
  assert.notStrictEqual((await resolver.ask('how do i reset a git branch', { onText: () => {}, firstInThread: true })).tier, 'code');
});

test('dictionaryTerm drops the stray "mean" in "what does mean X"', () => {
  const { dictionaryTerm } = require('../brain/define');
  assert.strictEqual(dictionaryTerm('what does mean ephemeral'), 'ephemeral');
  assert.strictEqual(dictionaryTerm('what does mean serendipity?'), 'serendipity');
  assert.strictEqual(dictionaryTerm('what does ephemeral mean'), 'ephemeral');
});

test('calc adds sales tax and takes a percent "less" in code', () => {
  const { calc } = require('../brain/calc');
  assert.strictEqual(calc('$19.99 + 8% tax'), '$21.59.');
  assert.strictEqual(calc('19.99 plus 8.5% tax'), '21.69.');
  assert.strictEqual(calc('50 + 7% vat'), '53.5.');
  assert.strictEqual(calc('80 less 25%'), '60.');
  assert.strictEqual(calc('59.99 minus 20%'), '47.99.');
});

test('calc takes sums, averages without commas and "% more than" in code', () => {
  const { calc } = require('../brain/calc');
  assert.strictEqual(calc('average of 10 20 30'), 'The average of 10, 20, 30 is 20.');
  assert.strictEqual(calc('sum of 1 2 3'), 'The sum of 1, 2, 3 is 6.');
  assert.strictEqual(calc('total of 4 and 6'), 'The sum of 4, 6 is 10.');
  assert.strictEqual(calc('20% more than 50'), '60.');
  assert.strictEqual(calc('$20 less than 50'), null);
  assert.strictEqual(calc('25% less than $80'), '$60.00.');
});

test('calc takes "add A and B", "product of", "cube of" and "square of" in code', () => {
  const { calc } = require('../brain/calc');
  assert.match(calc('add 3 and 4'), /= 7$/);
  assert.match(calc('product of 4 and 5'), /= 20$/);
  assert.match(calc('multiply 6 by 7'), /= 42$/);
  assert.match(calc('cube of 3'), /= 27$/);
  assert.match(calc('the square of 5'), /= 25$/);
});

test('"def of X" is a dictionary ask and synonym asks drop a trailing "lol"', () => {
  const { dictionaryTerm, antonymTerm, synonymTerm } = require('../brain/define');
  assert.strictEqual(dictionaryTerm('def of ephemeral'), 'ephemeral');
  assert.strictEqual(antonymTerm('what is the opposite of hot lol'), 'hot');
  assert.strictEqual(synonymTerm('another word for big, thx'), 'big');
});

test('ladder: web search, media, mail and screenshot asks get an honest instant answer', async () => {
  let asked = 0;
  const brain = { modelId: () => 'fake', chat: async () => { asked++; return { text: 'model' }; }, chatStream: async () => { asked++; return { text: 'model' }; } };
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'loon-'));
  const resolver = new Resolver({ brain, cacheFile: path.join(dir, 'c.json'), countsFile: path.join(dir, 'n.json') });
  for (const q of ['search the web for cats', 'can you google it', 'play some music', 'pause the music', 'next song', 'turn the volume up', 'check my email', "what's on my calendar today", 'take a screenshot']) {
    const out = await resolver.ask(q, { onText: () => {}, firstInThread: false });
    assert.strictEqual(out.tier, 'code', q);
  }
  assert.strictEqual(asked, 0);
  for (const q of ['how do I play a sound in python', 'what is a volume in docker', 'explain google cloud storage']) {
    assert.notStrictEqual((await resolver.ask(q, { onText: () => {}, firstInThread: false })).tier, 'code', q);
  }
});

test('ladder: weather, news and prices and "undo" get an honest instant answer, not a model guess', async () => {
  let asked = 0;
  const brain = { modelId: () => 'fake', chat: async () => { asked++; return { text: 'model' }; }, chatStream: async () => { asked++; return { text: 'model' }; } };
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'loon-'));
  const resolver = new Resolver({ brain, cacheFile: path.join(dir, 'c.json'), countsFile: path.join(dir, 'n.json') });
  for (const q of ["what's the weather", 'weather in Paris', 'weather tomorrow?', 'is it going to rain', 'latest news', 'bitcoin price', 'stock price', 'whats the weather like', 'hows the weather', 'whats the score', 'whats on my calendar', 'undo', 'undo that', 'go back', 'take that back']) {
    const out = await resolver.ask(q, { onText: () => {}, firstInThread: false });
    assert.strictEqual(out.tier, 'code', q);
  }
  assert.strictEqual(asked, 0);
  for (const q of ['how do I undo a git commit', 'weather api in python', 'news article summary please']) {
    assert.notStrictEqual((await resolver.ask(q, { onText: () => {}, firstInThread: false })).tier, 'code', q);
  }
});

test('ladder: calls, orders, system and tab controls, scores and "delete this chat" get an honest instant answer', async () => {
  let asked = 0;
  const brain = { modelId: () => 'fake', chat: async () => { asked++; return { text: 'model' }; }, chatStream: async () => { asked++; return { text: 'model' }; } };
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'loon-'));
  const resolver = new Resolver({ brain, cacheFile: path.join(dir, 'c.json'), countsFile: path.join(dir, 'n.json') });
  for (const q of ['call mom', 'text sarah', 'order a pizza', 'lock my screen', 'open a new tab', 'play despacito on spotify', 'who won the game last night', 'delete this chat', 'turn up the volume', 'Turn the music down', 'send an email to bob', 'text mom i’m running late', 'send a message to my boss saying hi']) {
    const out = await resolver.ask(q, { onText: () => {}, firstInThread: false });
    assert.strictEqual(out.tier, 'code', q);
  }
  assert.strictEqual(asked, 0);
  for (const q of ['call it something else', 'text me the summary', 'order by date in sql', 'lock file in npm', 'delete this row from the table', 'send a message to a queue in rabbitmq', 'text editor shortcuts']) {
    assert.notStrictEqual((await resolver.ask(q, { onText: () => {}, firstInThread: false })).tier, 'code', q);
  }
});

test('ladder: meowing, petting and "you there?" get an instant purr, real questions with the same words go to the model', async () => {
  let asked = 0;
  const brain = { modelId: () => 'fake', chat: async () => { asked++; return { text: 'model' }; }, chatStream: async () => { asked++; return { text: 'model' }; } };
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'loon-'));
  const resolver = new Resolver({ brain, cacheFile: path.join(dir, 'c.json'), countsFile: path.join(dir, 'n.json') });
  const history = [{ question: 'explain big o', answer: 'It measures growth.', target: 'fast' }];
  for (const q of ['meow', 'Meowww!', 'purr', 'pspsps', 'here kitty kitty', 'good boy', "you're a good cat", 'you there?', 'are you awake']) {
    const r = await resolver.ask(q, { onText: () => {}, firstInThread: false, history });
    assert.strictEqual(r.tier, 'code', q);
  }
  assert.strictEqual(asked, 0);
  for (const q of ['why do cats purr', 'good practices for java', 'is the server there']) {
    assert.notStrictEqual((await resolver.ask(q, { onText: () => {}, firstInThread: false, history })).tier, 'code', q);
  }
});

test('dictionary and synonym asks accept "how do you define" and "a good word for"', () => {
  const { dictionaryTerm, synonymTerm } = require('../brain/define');
  assert.strictEqual(dictionaryTerm('how do you define ephemeral'), 'ephemeral');
  assert.strictEqual(dictionaryTerm('how would you define ennui?'), 'ennui');
  assert.strictEqual(synonymTerm('what is a good word for sad'), 'sad');
  assert.strictEqual(synonymTerm("what's a great word for big?"), 'big');
});

test('typed "definition of: X" and a bare "antonym X" reach the dictionary', () => {
  const { dictionaryTerm, antonymTerm } = require('../brain/define');
  assert.strictEqual(dictionaryTerm('definition of: ephemeral'), 'ephemeral');
  assert.strictEqual(antonymTerm('antonym hot'), 'hot');
  assert.strictEqual(antonymTerm('opposite day'), null); // a bare "opposite X" is a phrase, not a lookup
});

test('ladder: time zone and leap year questions are answered by code', async () => {
  const brain = { modelId: () => 'fake', chat: async () => { throw new Error('model should not run'); } };
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'loon-'));
  const resolver = new Resolver({ brain, cacheFile: path.join(dir, 'c.json'), countsFile: path.join(dir, 'n.json') });
  const ask = (q) => resolver.ask(q, { onText: () => {}, firstInThread: true });
  for (const q of ['what time zone am i in', "what's my timezone", 'which time zone are we in?']) {
    const r = await ask(q);
    assert.strictEqual(r.tier, 'code', q);
    assert.ok(r.text.includes(Intl.DateTimeFormat().resolvedOptions().timeZone), q);
  }
  assert.strictEqual((await ask('is 2028 a leap year')).text, '2028 is a leap year.');
  assert.strictEqual((await ask('is 1900 a leap year?')).text, '1900 was not a leap year.');
  assert.strictEqual((await ask('is 2000 a leap year')).text, '2000 was a leap year.');
  assert.strictEqual((await ask('is it a leap year')).tier, 'code');
});

test('ladder: a lone thumbs-down in a thread asks what was off instead of calling the model', async () => {
  let asked = 0;
  const brain = { modelId: () => 'fake', chat: async (_p, { onText }) => { asked++; onText('Sure.'); } };
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'loon-'));
  const resolver = new Resolver({ brain, cacheFile: path.join(dir, 'c.json'), countsFile: path.join(dir, 'n.json') });
  const history = [{ question: 'explain tcp', answer: 'It is reliable.', target: 'fast' }];
  for (const q of ['👎', '👎🏽'.slice(0, 2), '🙄', '😕']) {
    let text = '';
    const out = await resolver.ask(q, { onText: (t) => { text += t; }, firstInThread: false, history });
    assert.strictEqual(out.tier, 'code', q);
    assert.match(text, /what was off/, q);
  }
  assert.strictEqual(asked, 0);
  assert.notStrictEqual((await resolver.ask('👎 too long', { onText: () => {}, firstInThread: false, history })).tier, 'code');
});

test('calc binds a leading minus looser than a power', () => {
  const { calc } = require('../brain/calc');
  assert.match(calc('-2^2'), /= -4$/);
  assert.match(calc('(-2)^2'), /= 4$/);
  assert.match(calc('2^-1'), /= 0\.5$/);
  assert.match(calc('3 * -2^2'), /= -12$/);
});

test('ladder: short acknowledgements mid-thread get an instant reply and never reach the model', async () => {
  const brain = { modelId: () => 'fake', chat: async () => { throw new Error('model should not run'); }, chatStream: async () => { throw new Error('model should not run'); } };
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'loon-'));
  const resolver = new Resolver({ brain, cacheFile: path.join(dir, 'c.json'), countsFile: path.join(dir, 'n.json') });
  const history = [{ question: 'what is dns', answer: 'It maps names to addresses.', target: 'fast' }];
  for (const q of ['interesting', "that's interesting", 'true', 'exactly', 'fair enough', 'bet', 'k', 'kk', 'okie', 'makes sense now', 'ohh i get it', 'I see, thanks', 'that makes sense thanks', 'very helpful, thank you', 'never mind thanks', 'haha nice']) {
    assert.strictEqual((await resolver.ask(q, { onText: () => {}, firstInThread: false, history })).tier, 'code', q);
  }
});

test('ladder: "can you see my screen" and "are you listening" get a code answer that states what Loon reads', async () => {
  let asked = 0;
  const brain = { modelId: () => 'fake', chat: async () => { asked++; return { text: 'model' }; }, chatStream: async () => { asked++; return { text: 'model' }; } };
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'loon-'));
  const resolver = new Resolver({ brain, cacheFile: path.join(dir, 'c.json'), countsFile: path.join(dir, 'n.json') });
  for (const q of ['can you see my screen?', 'what can you see', 'are you watching me', 'are you listening?', 'are you recording me', "Can you hear me", 'do you read my screen']) {
    const out = await resolver.ask(q, { onText: () => {}, firstInThread: false });
    assert.strictEqual(out.tier, 'code', q);
    assert.match(out.text, /highlight/i, q);
  }
  assert.strictEqual(asked, 0);
  for (const q of ['can you see the difference between let and var', 'are you listening to me explain python', 'what can you see in this chart']) {
    assert.notStrictEqual((await resolver.ask(q, { onText: () => {}, firstInThread: false })).tier, 'code', q);
  }
});

test('calc finds the whole behind a percent and accepts "percentage" and "avg"', () => {
  const { calc } = require('../brain/calc');
  assert.strictEqual(calc('12 is 15% of what'), '12 is 15% of 80.');
  // Spoken sums use number words, but a lone "one" stays a unit question
  assert.strictEqual(calc('five plus five'), '5+5 = 10');
  assert.strictEqual(calc('what is twenty five times four?'), '25×4 = 100');
  assert.strictEqual(calc('thirty-two divided by two'), '32/2 = 16');
  assert.match(calc('how many cups in one gallon'), /16 cups/);
  assert.strictEqual(calc('15% of what is 12'), '12 is 15% of 80.');
  assert.strictEqual(calc('what percentage is 3 of 12'), '3 is 25% of 12.');
  assert.strictEqual(calc('avg 4 8 12'), 'The average of 4, 8, 12 is 8.');
});

test('calc does a percent then a sum, and hours at a rate', () => {
  const { calc } = require('../brain/calc');
  assert.strictEqual(calc('25% of 200 plus 5'), '55.');
  assert.strictEqual(calc('18% of $250 - 5'), '$40.00.');
  assert.strictEqual(calc('40 hours at $22.5/hr'), '$900.00.');
  assert.strictEqual(calc('8 hrs at 15 an hour'), '120.');
});

test('calc converts "an inch in cm" and "1 mile is how many feet" like the how-many forms', () => {
  const { calc } = require('../brain/calc');
  assert.match(calc('an inch in cm'), /^1 inch is about 2\.54 cm/);
  assert.match(calc('a pound in grams'), /453\.5924 grams/);
  assert.match(calc('what is a stone in pounds'), /1 stone is about 14 pounds/);
  assert.match(calc('1 mile is how many feet'), /5,280 feet/);
});
