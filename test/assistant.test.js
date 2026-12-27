const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { parseCommand, describe } = require('../brain/commands');
const { Notes } = require('../brain/notes');
const { makeQuiz, grade } = require('../brain/quiz');
const { Memory, categorize } = require('../brain/memory');
const { Actions, appleDate } = require('../main/actions');
const { Resolver } = require('../brain/resolve');
const { recommend, extractMenu } = require('../brain/food');

const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'loon-m4-'));
const NOW = new Date('2026-09-30T14:00:00');

test('commands: reminders, events, open, find, notes, memory; questions fall through', () => {
  const at5 = parseCommand('remind me to call mom at 5', NOW);
  assert.strictEqual(at5.action, 'reminder');
  assert.strictEqual(at5.title, 'call mom');
  assert.strictEqual(at5.when.getHours(), 17);
  assert.strictEqual(at5.when.getDate(), 30); // today, since 5pm hasn't happened yet
  assert.strictEqual(parseCommand('remind me to water plants', NOW).when, null);
  assert.strictEqual(parseCommand('remind me tomorrow to buy milk', NOW).title, 'buy milk');
  for (const w of ['tomorow', 'tommorow']) assert.strictEqual(parseCommand('remind me ' + w + ' to buy milk', NOW).title, 'buy milk', w + ' is tomorrow');
  const later = parseCommand('remind me the day after tomorrow to call mom', NOW);
  assert.strictEqual(later.title, 'call mom');
  assert.deepStrictEqual([later.when.getDate(), later.when.getHours()], [2, 9], 'day after tomorrow is Oct 2 at 9');
  for (const w of ['tmrw', 'tmrrw', '2moro']) assert.strictEqual(parseCommand('remind me ' + w + ' to buy milk', NOW).when.getHours(), 9, w + ' means tomorrow at 9');
  assert.strictEqual(parseCommand('remind me to', NOW), null);
  // Event names drop "called", "on my calendar" and the dangling "on" left by the date.
  for (const [q, title] of [['put a meeting on my calendar tomorrow at 2pm called standup', 'standup'], ['create an event called birthday party on dec 20', 'birthday party'], ['add flight to nyc on jan 3 at 6:45am to my calendar', 'flight to nyc']]) {
    assert.strictEqual(parseCommand(q, NOW).title, title, q);
  }
  assert.strictEqual(parseCommand('Could you please remind me to call mom at 5, thanks!', NOW).title, 'call mom');
  // "for 30 minutes" is how long the event runs, not when it starts.
  const call = parseCommand('schedule a call with mom tomorrow at 10 for 30 minutes', NOW);
  assert.strictEqual(call.title, 'call with mom');
  assert.strictEqual(call.start.getHours(), 10);
  assert.strictEqual(call.start.getDate(), new Date(NOW.getTime() + 24 * 60 * 60 * 1000).getDate());
  assert.strictEqual(call.end - call.start, 30 * 60 * 1000);
  assert.strictEqual(parseCommand('book a meeting tomorrow at 3pm for an hour', NOW).end - parseCommand('book a meeting tomorrow at 3pm for an hour', NOW).start, 60 * 60 * 1000);
  assert.deepStrictEqual(parseCommand('can you open Spotify', NOW), { action: 'open', target: 'Spotify', kind: 'app' });
  // Not app names, so no confirm card for an app that does not exist.
  for (const q of ['open a new tab', 'open an incognito window', 'open the file report.pdf', 'open Slack and Teams', 'open the link']) assert.strictEqual(parseCommand(q, NOW), null, q);
  // File names and paths are not apps, and a link with a query string is still a link.
  for (const q of ['open report.pdf', 'open /tmp', 'open ~/Desktop/a.txt']) assert.strictEqual(parseCommand(q, NOW), null, q);
  assert.deepStrictEqual(parseCommand('open https://x.com?a=b', NOW), { action: 'open', target: 'https://x.com?a=b', kind: 'url' });
  // "create a reminder" is a reminder, not a calendar event.
  for (const q of ['create a reminder to email bob on friday', 'add a reminder to email bob on friday']) {
    const r = parseCommand(q, NOW);
    assert.deepStrictEqual([r.action, r.title, r.when.getDay()], ['reminder', 'email bob', 5], q);
  }
  const event = parseCommand('schedule meeting with Sam next Tuesday 10am', NOW);
  assert.deepStrictEqual([event.action, event.title, event.start.getDay(), event.start.getHours()], ['event', 'meeting with Sam', 2, 10]);
  // "open up" and "bring up" are verbs, not part of the app name.
  assert.deepStrictEqual(parseCommand('open up spotify', NOW), { action: 'open', target: 'spotify', kind: 'app' });
  assert.deepStrictEqual(parseCommand('bring up reddit', NOW), { action: 'open', target: 'https://www.reddit.com', kind: 'url' });
  // Websites with no Mac app, "keychain" for Keychain Access, "finder window" for Finder, and settings panes that are not apps.
  assert.deepStrictEqual(parseCommand('open bing', NOW), { action: 'open', target: 'https://www.bing.com', kind: 'url' });
  assert.deepStrictEqual(parseCommand('open keychain', NOW), { action: 'open', target: 'Keychain Access', kind: 'app' });
  assert.deepStrictEqual(parseCommand('open finder window', NOW), { action: 'open', target: 'finder', kind: 'app' });
  for (const q of ['open wifi', 'open bluetooth', 'open vpn']) assert.strictEqual(parseCommand(q, NOW), null, q);
  assert.deepStrictEqual(parseCommand('open github.com', NOW), { action: 'open', target: 'https://github.com', kind: 'url' });
  assert.deepStrictEqual(parseCommand('open Spotify', NOW), { action: 'open', target: 'Spotify', kind: 'app' });
  // App names lose "the" and "app", file names are not websites, and "open it" has nothing to open.
  assert.deepStrictEqual(parseCommand('open the Calculator app', NOW), { action: 'open', target: 'Calculator', kind: 'app' });
  assert.deepStrictEqual(parseCommand('launch chrome', NOW), { action: 'open', target: 'Google Chrome', kind: 'app' });
  assert.strictEqual(parseCommand('open notes.txt', NOW), null);
  assert.deepStrictEqual(parseCommand('open reddit.com/r/cats', NOW), { action: 'open', target: 'https://reddit.com/r/cats', kind: 'url' });
  assert.strictEqual(parseCommand('open that link', NOW), null);
  // Router pages are plain http, and schemes or places with no app go to the chat instead of a card that fails.
  assert.deepStrictEqual(parseCommand('open 192.168.1.1', NOW), { action: 'open', target: 'http://192.168.1.1', kind: 'url' });
  for (const q of ['open mailto:a@b.com', 'open file:///tmp/a', 'open the trash', 'open home folder']) assert.strictEqual(parseCommand(q, NOW), null, q);
  // Two-step requests go to the chat, local servers are web links, quotes around an app name are dropped.
  assert.strictEqual(parseCommand('open youtube and search cats', NOW), null);
  assert.strictEqual(parseCommand('launch safari and go to apple.com', NOW), null);
  assert.deepStrictEqual(parseCommand('open localhost:3000', NOW), { action: 'open', target: 'http://localhost:3000', kind: 'url' });
  assert.deepStrictEqual(parseCommand('open http://127.0.0.1:8080/app', NOW), { action: 'open', target: 'http://127.0.0.1:8080/app', kind: 'url' });
  assert.deepStrictEqual(parseCommand('open "Visual Studio Code"', NOW), { action: 'open', target: 'Visual Studio Code', kind: 'app' });
  // Trailing filler and emoji aren't part of the app name, and "music app" is the Music app, not the folder.
  for (const [q, t] of [['open chrome 🙂', 'Google Chrome'], ['open slack for me', 'slack'], ['open Slack now', 'Slack'], ['open the music app', 'music']]) assert.deepStrictEqual(parseCommand(q, NOW), { action: 'open', target: t, kind: 'app' }, q);
  // Web services have no Mac app to launch, and spaced links and dotfiles go to the chat.
  assert.deepStrictEqual(parseCommand('open gmail', NOW), { action: 'open', target: 'https://mail.google.com', kind: 'url' });
  for (const [q, t] of [['open task manager', 'Activity Monitor'], ['open cmd', 'Terminal'], ['open explorer', 'Finder'], ['open notepad', 'TextEdit']]) assert.deepStrictEqual(parseCommand(q, NOW), { action: 'open', target: t, kind: 'app' }, q);
  // macOS `open -a` needs the real app name, not what people say.
  for (const [q, t] of [['open chrome', 'Google Chrome'], ['open ms word', 'Microsoft Word'], ['open excel', 'Microsoft Excel'], ['open teams', 'Microsoft Teams'], ['open iterm', 'iTerm'], ['open quicktime', 'QuickTime Player'], ['open imessage', 'Messages'], ['open apple music', 'Music'], ['open ms teams', 'Microsoft Teams'], ['open ms outlook', 'Microsoft Outlook'], ['open itunes', 'Music'], ['open docker desktop', 'Docker'], ['open the browser', 'Safari'], ['open my web browser', 'Safari']]) assert.deepStrictEqual(parseCommand(q, NOW), { action: 'open', target: t, kind: 'app' }, q);
  for (const [q, t] of [['open system settings', 'System Settings'], ['open code', 'Visual Studio Code'], ['open vs', 'Visual Studio Code']]) assert.deepStrictEqual(parseCommand(q, NOW), { action: 'open', target: t, kind: 'app' }, q);
  for (const [q, t] of [['open github', 'https://github.com'], ['open chatgpt', 'https://chatgpt.com'], ['open google', 'https://www.google.com'], ['open yt', 'https://www.youtube.com']]) assert.deepStrictEqual(parseCommand(q, NOW), { action: 'open', target: t, kind: 'url' }, q);
  assert.strictEqual(parseCommand('open wifi settings', NOW), null);
  for (const q of ['open maps for pizza', 'open Safari in private', 'open chrome incognito', 'open notes on my iphone']) assert.strictEqual(parseCommand(q, NOW), null, q);
  for (const [q, t] of [['open chrome browser', 'Google Chrome'], ['open music', 'music']]) assert.deepStrictEqual(parseCommand(q, NOW), { action: 'open', target: t, kind: 'app' }, q);
  for (const [q, t] of [['open google meet', 'https://meet.google.com'], ['open drive', 'https://drive.google.com']]) assert.deepStrictEqual(parseCommand(q, NOW), { action: 'open', target: t, kind: 'url' }, q);
  assert.deepStrictEqual(parseCommand('open music folder', NOW), { action: 'open', target: '~/Music', kind: 'folder' });
  for (const [q, t] of [['open reddit', 'https://www.reddit.com'],['open twitter', 'https://x.com'], ['open amazon', 'https://www.amazon.com']]) assert.deepStrictEqual(parseCommand(q, NOW), { action: 'open', target: t, kind: 'url' }, q);
  assert.deepStrictEqual(parseCommand('open YouTube', NOW), { action: 'open', target: 'https://www.youtube.com', kind: 'url' });
  assert.strictEqual(parseCommand('open http://localhost:3000/a b', NOW), null);
  assert.strictEqual(parseCommand('open .env', NOW), null);
  assert.deepStrictEqual(parseCommand('open my downloads folder', NOW), { action: 'open', target: '~/Downloads', kind: 'folder' });
  assert.deepStrictEqual(parseCommand('open ~/Documents', NOW), { action: 'open', target: '~/Documents', kind: 'folder' });
  assert.deepStrictEqual(parseCommand('open my calendar', NOW), { action: 'open', target: 'calendar', kind: 'app' });
  for (const [q, t] of [['open settings', 'System Settings'], ['open system preferences', 'System Settings'], ['open vs code', 'Visual Studio Code'], ['open my email', 'Mail']]) assert.deepStrictEqual(parseCommand(q, NOW), { action: 'open', target: t, kind: 'app' }, q);
  assert.strictEqual(parseCommand('open wifi settings', NOW), null);
  assert.deepStrictEqual(parseCommand('find my resume', NOW), { action: 'find', query: 'resume' });
  assert.deepStrictEqual(parseCommand('note: buy cat food', NOW), { action: 'note', text: 'buy cat food' });
  assert.deepStrictEqual(parseCommand('remember that I am vegetarian', NOW), { action: 'remember', text: 'I am vegetarian' });
  assert.strictEqual(parseCommand('what is the capital of France?', NOW), null);
  assert.match(describe(at5), /^Reminder: call mom, /);
});

test('commands: timers, alarms and "reminder:" forms become reminders; "focus 90" starts focus', () => {
  const timer = parseCommand('set a timer for 1 hour 30 minutes', NOW);
  assert.deepStrictEqual([timer.action, timer.title, timer.when.getTime() - NOW.getTime()], ['reminder', 'Timer is up', 90 * 60000]);
  assert.strictEqual(parseCommand('timer 10 min', NOW).when.getTime() - NOW.getTime(), 10 * 60000);
  assert.strictEqual(parseCommand('25 minute timer', NOW).when.getTime() - NOW.getTime(), 25 * 60000);
  const alarm = parseCommand('wake me at 7', NOW);
  assert.deepStrictEqual([alarm.title, alarm.when.getHours()], ['Wake up', 7]);
  assert.strictEqual(parseCommand('set an alarm for 7am', NOW).when.getHours(), 7);
  const dated = parseCommand('set a reminder for 3pm to call bob', NOW);
  assert.deepStrictEqual([dated.title, dated.when.getHours()], ['call bob', 15]);
  assert.strictEqual(parseCommand('reminder: dentist friday 2pm', NOW).title, 'dentist');
  assert.deepStrictEqual(parseCommand('focus 90', NOW), { action: 'focus', minutes: 90 });
  assert.strictEqual(parseCommand('timer', NOW), null);
});

test('commands: focus lengths spoken as words, and "pomodoro 50"', () => {
  assert.deepStrictEqual(parseCommand('focus for one hour', NOW), { action: 'focus', minutes: 60 });
  assert.deepStrictEqual(parseCommand('focus for thirty minutes', NOW), { action: 'focus', minutes: 30 });
  assert.deepStrictEqual(parseCommand('focus for two hours', NOW), { action: 'focus', minutes: 120 });
  assert.deepStrictEqual(parseCommand('pomodoro 50', NOW), { action: 'focus', minutes: 50 });
});

test('commands: bare "dnd" and "do not disturb" start focus, "dnd off" ends it', () => {
  for (const q of ['dnd', 'do not disturb', "don't disturb me", 'focus time', 'turn on do not disturb']) assert.deepStrictEqual(parseCommand(q, NOW), { action: 'focus', minutes: 25 }, q);
  for (const q of ['dnd off', 'turn off do not disturb', 'do not disturb off']) assert.deepStrictEqual(parseCommand(q, NOW), { action: 'focus', minutes: 0 }, q);
});

test('commands: focus with the length first, and a reminder with only a day gets a plain title', () => {
  assert.deepStrictEqual(parseCommand('start a 25 minute focus', NOW), { action: 'focus', minutes: 25 });
  assert.deepStrictEqual(parseCommand('focus for an hour', NOW), { action: 'focus', minutes: 60 });
  assert.deepStrictEqual(parseCommand('focus until 3:30pm', NOW), { action: 'focus', minutes: 90 });
  assert.deepStrictEqual(parseCommand('dnd till 3pm', NOW), { action: 'focus', minutes: 60 });
  assert.deepStrictEqual(parseCommand('quiet mode until 11pm', NOW), { action: 'focus', minutes: 240 });
  assert.strictEqual(parseCommand('focus until the cows come home', NOW), null);
  assert.strictEqual(parseCommand('focus a', NOW), null);
  assert.deepStrictEqual(parseCommand('focus for half an hour', NOW), { action: 'focus', minutes: 30 });
  assert.deepStrictEqual(parseCommand('focus for an hour and a half', NOW), { action: 'focus', minutes: 90 });
  assert.deepStrictEqual(parseCommand('focus for 1h30', NOW), { action: 'focus', minutes: 90 });
  assert.deepStrictEqual(parseCommand('focus for 1 hour 15 min', NOW), { action: 'focus', minutes: 75 });
  assert.deepStrictEqual(parseCommand('help me focus for 20 minutes', NOW), { action: 'focus', minutes: 20 });
  assert.strictEqual(parseCommand('remind me on friday', NOW).title, 'Reminder');
  for (const q of ['remind me about this tomorrow', 'remind me about that on friday', 'remind me about it tomorrow']) assert.strictEqual(parseCommand(q, NOW).title, 'Reminder', q);
});

test('commands: the time after "at" wins over a time inside the title, and focus takes decimals', () => {
  const r = parseCommand('remind me about the 5pm meeting at 4:30', NOW);
  assert.strictEqual(new Date(r.when).getHours(), 16);
  assert.strictEqual(new Date(r.when).getMinutes(), 30);
  assert.strictEqual(r.title, 'the 5pm meeting');
  assert.deepStrictEqual(parseCommand('focus 1.5 hours', NOW), { action: 'focus', minutes: 90 });
});

test('notes: markdown per day, entries with sources, search', () => {
  const notes = new Notes(tmp());
  const file = notes.save({ title: 'Why cats love boxes', text: 'Enclosed spaces feel safe.', url: 'https://example.com/cats' });
  notes.save({ title: 'Quick note', text: 'Buy cat food' });
  assert.match(fs.readFileSync(file, 'utf8'), /^# Loon notes · [\s\S]*## \d\d:\d\d( [AP]M)? · Why cats love boxes\n\nEnclosed spaces feel safe\.\n\nSource: <https:\/\/example\.com\/cats>/);
  const entries = notes.entries();
  assert.strictEqual(entries.length, 2);
  assert.strictEqual(entries[1].source, 'https://example.com/cats');
  assert.strictEqual(notes.search('enclosed spaces')[0].heading.endsWith('Why cats love boxes'), true);
});

test('quiz: cloze cards with distinct answers; forgiving grading', () => {
  const text = 'Researchers in the Netherlands found that shelter cats given a hiding box adapted much faster. ' +
    'Enclosed spaces make cats feel safe from predators, which lowers their stress levels a great deal. ' +
    'Boxes also keep cats warm, because cats are comfortable at temperatures well above what humans prefer. ' +
    'Scientists think the habit comes from wild ancestors that hid in small dens to ambush their prey.';
  const quiz = makeQuiz(text, 3);
  assert.strictEqual(quiz.length, 3);
  assert.strictEqual(new Set(quiz.map((q) => q.answer.toLowerCase())).size, 3);
  assert.ok(quiz.every((q) => q.prompt.includes('_____')));
  assert.ok(grade('netherland', 'Netherlands'));
  assert.ok(grade('PREDATORS!', 'predators'));
  assert.ok(!grade('dog', 'cat'));
  assert.ok(!grade('', 'cat'));
});

test('memory: categories, per-task groups, forget', () => {
  const memory = new Memory(path.join(tmp(), 'memory.db'));
  assert.deepStrictEqual(['I am vegetarian', 'Keep emails casual', 'I like short answers'].map(categorize), ['diet', 'tone', 'preference']);
  memory.add('I am vegetarian');
  memory.add('I like short answers');
  assert.deepStrictEqual(memory.forGroup('food'), ['I am vegetarian']);
  assert.deepStrictEqual(memory.forGroup('default'), ['I like short answers']);
  assert.strictEqual(memory.forget(parseCommand('forget that I am vegetarian').text).length, 1);
  assert.strictEqual(memory.forget("I'm not vegetarian any more").length, 0); // already gone
  assert.strictEqual(memory.all().length, 1);
});

test('memory: forget needs most words to match, and "what I just said" matches nothing', () => {
  const memory = new Memory(path.join(tmp(), 'memory.db'));
  memory.add('I prefer just short answers');
  memory.add('Dentist appointment is on Friday');
  memory.add('Accountant appointment is in May');
  assert.strictEqual(memory.forget(parseCommand('forget what I just said').text).length, 0);
  assert.strictEqual(memory.forget('forget the last thing').length, 0);
  assert.strictEqual(memory.forget('forget my dentist appointment').length, 1);
  assert.strictEqual(memory.all().length, 2);
});

test('memory: forget matches whole words, not parts of other words', () => {
  const memory = new Memory(path.join(tmp(), 'memory.db'));
  memory.add('I work as a manager');
  memory.add('My cat is called Mo');
  memory.add('I love Café Müller');
  assert.strictEqual(memory.forget('my age').length, 0);
  assert.strictEqual(memory.forget('the cats').length, 1);
  assert.strictEqual(memory.forget('café').length, 1);
  assert.strictEqual(memory.all().length, 1);
});

test('commands: remember with a colon, forget idioms are not deletions, blanket forget is flagged', () => {
  assert.deepStrictEqual(parseCommand('Remember: my name is Sam'), { action: 'remember', text: 'my name is Sam' });
  for (const t of ['forget it', 'forget about it', 'forget that']) assert.strictEqual(parseCommand(t), null, t);
  assert.strictEqual(parseCommand('forget everything you know about me').all, true);
  assert.strictEqual(parseCommand('forget that I am vegetarian').all, false);
});

test('commands: remember to is a reminder, empty remembers save nothing, clearing memory is flagged', () => {
  assert.strictEqual(parseCommand('remember to buy milk').action, 'reminder');
  assert.strictEqual(parseCommand('remember to buy milk').title, 'buy milk');
  for (const t of ['remember to', 'remember me', 'remember:']) assert.strictEqual(parseCommand(t), null, t);
  assert.strictEqual(parseCommand('remember the milk').action, 'reminder');
  assert.strictEqual(parseCommand('remember the milk').title, 'get the milk');
  assert.strictEqual(parseCommand('remember my name is Sam').action, 'remember');
  assert.strictEqual(parseCommand('remember the sky is blue').action, 'remember');
  for (const t of ['clear your memory', 'delete my memories', 'wipe all memory']) assert.strictEqual(parseCommand(t).all, true, t);
});

test('commands: "remind myself", "don\'t let me forget to" and "remind me of X" are reminders without a stray "of"', () => {
  assert.strictEqual(parseCommand('remind myself to call dad').title, 'call dad');
  assert.strictEqual(parseCommand("don't let me forget to buy eggs").title, 'buy eggs');
  assert.strictEqual(parseCommand('remind me of the meeting tomorrow at 4pm').title, 'the meeting');
});

test('commands: "remove X from memory" forgets X and "remember everything I say" saves nothing', () => {
  assert.deepStrictEqual(parseCommand('remove my name from memory'), { action: 'forget', text: 'my name', all: false });
  assert.deepStrictEqual(parseCommand('delete the pork thing out of your memory'), { action: 'forget', text: 'the pork thing', all: false });
  assert.strictEqual(parseCommand('delete everything from memory').all, true);
  for (const t of ['remember everything I say', 'always remember everything i tell you']) assert.strictEqual(parseCommand(t), null, t);
});

test('commands: "clear my history" points at Settings and never searches memories', () => {
  for (const t of ['clear my history', 'forget my history', 'delete all history', 'erase my chat history', 'wipe the search history']) {
    const c = parseCommand(t);
    assert.ok(c && c.action === 'forget' && c.history && c.all, t);
  }
  for (const t of ['forget what i asked today', 'forget what we talked about', 'forget my last question', 'forget the chat about docker']) {
    const c = parseCommand(t);
    assert.ok(c && c.history, t);
  }
  assert.strictEqual(parseCommand('forget what i said about pork').history, undefined);
  assert.strictEqual(parseCommand('show history').action, 'recall');
  for (const q of ["what's in my history", 'whats in my history', 'show me old questions']) assert.deepStrictEqual(parseCommand(q), { action: 'recall', query: '' }, q);
  assert.deepStrictEqual(parseCommand('what did i google about cats'), { action: 'recall', query: 'cats' });
  for (const q of ['wat did i ask', 'recall', 'what did you tell me earlier', 'what did I say earlier', 'repeat my last question', 'last conversation', 'show me my chats', 'pull up my last chat']) assert.deepStrictEqual(parseCommand(q), { action: 'recall', query: '' }, q);
  for (const q of ['find my chat about docker', 'history docker', 'search for our conversations about docker', 'find the chat about docker', 'find that conversation about docker', 'find a chat about docker', 'find chats about docker', 'search chats for docker', 'search my conversations about docker', 'find chat about docker']) assert.deepStrictEqual(parseCommand(q), { action: 'recall', query: 'docker' }, q);
  for (const [q, topic] of [['find my chat with docker', 'docker'], ['what was that recipe i looked up', 'recipe'], ['whats my history about css', 'css']]) assert.deepStrictEqual(parseCommand(q), { action: 'recall', query: topic }, q);
  for (const q of ['continue my last chat', 'resume last conversation', 'reopen my last chat']) assert.deepStrictEqual(parseCommand(q), { action: 'recall', query: '', resume: true }, q);
  for (const q of ['list my past questions', 'show my searches from last week', 'list my chats from yesterday']) assert.deepStrictEqual(parseCommand(q), { action: 'recall', query: '' }, q);
  assert.deepStrictEqual(parseCommand('show my chats about python'), { action: 'recall', query: 'python' });
  assert.strictEqual(parseCommand('show questions about python'), null);
  assert.deepStrictEqual(parseCommand('find the thing about kubernetes in my history'), { action: 'recall', query: 'kubernetes' });
  assert.notStrictEqual(parseCommand('what was that thing i asked')?.query, 'thing');
  for (const q of ['find the question i asked about docker', 'find the thing I asked about docker', 'what did you say last time about docker', 'what was that thing i asked about earlier regarding docker']) assert.deepStrictEqual(parseCommand(q), { action: 'recall', query: 'docker' }, q);
  assert.strictEqual(parseCommand('find the file about docker').action, 'find');
  assert.strictEqual(parseCommand('find my chat app').action, 'find');
  for (const q of ['continue the docker chat', 'go back to the docker conversation', 'resume our docker chat', 'open the docker chat', 'open my docker conversation']) assert.deepStrictEqual(parseCommand(q), { action: 'recall', query: 'docker', resume: true }, q);
  for (const [q, query] of [['continue my chat about docker', 'docker'], ['resume the conversation about taxes', 'taxes'], ['go back to the chat about spring boot', 'spring boot'], ['can you continue my last chat about css', 'css']]) assert.deepStrictEqual(parseCommand(q), { action: 'recall', query, resume: true }, q);
  for (const q of ['continue where we left off', 'pick up where we left off']) assert.deepStrictEqual(parseCommand(q), { action: 'recall', query: '', resume: true }, q);
  assert.deepStrictEqual(parseCommand('what questions did i ask about java'), { action: 'recall', query: 'java' });
  assert.deepStrictEqual(parseCommand('remind me what we were talking about'), { action: 'recall', query: '' });
});

test('commands: "stop remembering" and "go private" point at Privacy mode and never reach the model', () => {
  for (const t of ['stop remembering my stuff', "don't remember anything about me", 'never save anything', 'turn off memory', 'pause memory', 'private mode on', 'go private', 'please stop remembering things.']) {
    const c = parseCommand(t);
    assert.ok(c && c.action === 'forget' && c.privacy && c.all, t);
  }
  for (const t of ['turn off privacy mode', 'private mode off', 'turn on memory']) assert.strictEqual(parseCommand(t).off, true, t);
  for (const t of ['turn on privacy mode', 'turn off memory', 'go private']) assert.strictEqual(parseCommand(t).off, undefined, t);
  assert.strictEqual(parseCommand('remember that I like private jets').action, 'remember');
  assert.strictEqual(parseCommand('go private equity analysis'), null);
});

test('commands: bare "remember that" saves nothing, "never forget" saves a fact, "delete memory about X" forgets X', () => {
  assert.strictEqual(parseCommand('remember that'), null);
  assert.strictEqual(parseCommand('remember this'), null);
  assert.deepStrictEqual(parseCommand("never forget that I'm vegan"), { action: 'remember', text: "I'm vegan" });
  assert.deepStrictEqual(parseCommand('delete memory about food'), { action: 'forget', text: 'food', all: false });
  assert.deepStrictEqual(parseCommand('remove the memories of my dog'), { action: 'forget', text: 'my dog', all: false });
  assert.strictEqual(parseCommand('delete everything you know about me').all, true);
});

test('commands: "forget what you know", "wipe everything you remember" and "forget it all" point to the wipe path, not a word match', () => {
  for (const t of ['forget what you know about me', 'delete everything you remember', 'wipe everything you know about me', 'forget it all']) {
    assert.strictEqual(parseCommand(t).all, true, t);
  }
  assert.strictEqual(parseCommand('forget what you know about me').text, 'everything');
});

test('commands: dont forget, keep in mind and trailing remember that all save a fact', () => {
  assert.deepStrictEqual(parseCommand("don't forget I'm vegan"), { action: 'remember', text: "I'm vegan" });
  assert.deepStrictEqual(parseCommand('keep in mind that I am allergic to nuts'), { action: 'remember', text: 'I am allergic to nuts' });
  assert.deepStrictEqual(parseCommand("keep that in mind: I'm lactose intolerant"), { action: 'remember', text: "I'm lactose intolerant" });
  assert.deepStrictEqual(parseCommand('do you remember my name?'), { action: 'recall', about: 'name' });
  assert.deepStrictEqual(parseCommand("I'm vegetarian, remember that"), { action: 'remember', text: "I'm vegetarian" });
  assert.deepStrictEqual(parseCommand('remember this: I like short answers'), { action: 'remember', text: 'I like short answers' });
  assert.strictEqual(parseCommand("don't forget to call mom at 5").action, 'reminder');
  assert.strictEqual(parseCommand("don't forget"), null);
});

test('commands: "don\'t remember this" saves nothing, pls is polite, and memory can be listed by asking', () => {
  assert.strictEqual(parseCommand("don't remember this"), null);
  assert.strictEqual(parseCommand('never remember that'), null);
  assert.deepStrictEqual(parseCommand("remember I'm vegan pls"), { action: 'remember', text: "I'm vegan" });
  assert.strictEqual(parseCommand('pls forget everything').all, true);
  for (const t of ["what's in your memory", 'show my memories', 'what have you saved about me']) assert.deepStrictEqual(parseCommand(t), { action: 'recall', facts: true }, t);
});

test('actions: remember refuses a password', async () => {
  const dir = tmp();
  const memory = new Memory(path.join(dir, 'memory.json'));
  const actions = new Actions({ auditFile: path.join(dir, 'audit.jsonl'), notes: new Notes(path.join(dir, 'notes')), memory, executors: {} });
  const result = await actions.execute({ action: 'remember', text: 'my wifi password is hunter2' });
  assert.match(result.message, /won't keep/);
  assert.strictEqual(memory.all().length, 0);
});

test('commands: deleting notes points to the notes folder instead of memory or the model', async () => {
  for (const q of ['delete my notes', 'clear my notes', 'wipe notes', 'forget my notes', 'remove the note about milk']) assert.deepStrictEqual(parseCommand(q), { action: 'forget', text: 'notes', all: true, notes: true }, q);
  assert.strictEqual(parseCommand('delete notes.txt'), null);
  const dir = tmp();
  const memory = new Memory(path.join(dir, 'memory.json'));
  memory.add('Likes notes in markdown');
  const actions = new Actions({ auditFile: path.join(dir, 'audit.jsonl'), notes: new Notes(path.join(dir, 'notes')), memory, executors: {} });
  const result = await actions.execute({ action: 'forget', text: 'notes', all: true, notes: true });
  assert.match(result.message, /Open notes folder/);
  assert.strictEqual(memory.all().length, 1);
});

test('actions: executors only via execute, audit keeps metadata not content', async () => {
  const dir = tmp();
  const calls = [];
  const actions = new Actions({
    auditFile: path.join(dir, 'audit.jsonl'),
    notes: new Notes(path.join(dir, 'notes')),
    memory: new Memory(path.join(dir, 'memory.json')),
    openExternal: async () => {},
    executors: { reminder: async (c) => { calls.push(c); return 'Added to Reminders.'; }, find: async () => ['/tmp/a.pdf'] },
  });
  const result = await actions.execute({ action: 'reminder', title: 'call mom', when: new Date('2026-09-30T17:00:00') });
  assert.deepStrictEqual([result.ok, calls.length, calls[0].title], [true, 1, 'call mom']);
  assert.strictEqual((await actions.execute({ action: 'remember', text: 'I like short answers' })).ok, true);
  assert.strictEqual((await actions.execute({ action: 'find', query: 'resume' })).results.length, 1);
  const failed = await actions.execute({ action: 'event', title: 'x', start: new Date(), end: new Date() });
  assert.strictEqual(failed.ok, false);
  const audit = actions.recent();
  assert.strictEqual(audit.length, 4);
  assert.ok(!fs.readFileSync(path.join(dir, 'audit.jsonl'), 'utf8').includes('call mom'));
  assert.match(appleDate('d', new Date(2026, 1, 28, 9, 30)), /set day of d to 1\nset year of d to 2026\nset month of d to 2\nset day of d to 28\nset time of d to 34200/);
});

test('memory reaches prompts; privacy mode skips memory and the cache', async () => {
  const dir = tmp();
  const memory = new Memory(path.join(dir, 'memory.json'));
  memory.add('I like short answers');
  const prompts = [];
  const brain = { modelId: () => 'fake', chat: async (p, { onText }) => { prompts.push(p); onText('[mood:happy] Sure.'); } };
  const settings = { privacy: false };
  const resolver = new Resolver({ brain, memory, settings, cacheFile: path.join(dir, 'c.json'), countsFile: path.join(dir, 'n.json') });
  const ask = (q) => resolver.ask(q, { onText: () => {}, firstInThread: true });
  await ask('Why is the sky blue?');
  assert.match(prompts[0], /About the user[\s\S]*I like short answers/);
  assert.strictEqual((await ask('Why is the sky blue?')).tier, 'cache');
  settings.privacy = true;
  const privateAnswer = await ask('Why is the sky blue?');
  assert.strictEqual(privateAnswer.tier, 'local');
  assert.doesNotMatch(prompts[1], /I like short answers/);
});

test('saved diet memory filters menu picks without a model', () => {
  const items = extractMenu('Grilled Chicken Salad $14.50\nMixed greens, grilled chicken breast\nSteamed Veggie Dumplings $9.00\nCabbage, carrot and tofu in a light wrapper');
  const picks = recommend(items, 'lightest', { vegetarianOnly: true }).text;
  assert.match(picks, /Dumplings/);
  assert.doesNotMatch(picks, /Chicken/);
  assert.match(picks, /because you asked me to remember/);
});

test('menu prices in kroner, zloty, rupees and reais keep their currency and dish names', () => {
  const items = extractMenu('Köttbullar kr 129\nGrillad lax 189 kr\nPad Thai Rs. 250\nFeijoada R$ 45,90\nPierogi 22 zł');
  assert.deepEqual(items.map((i) => [i.name, i.price, i.currency]), [['Köttbullar', 129, 'kr'], ['Grillad lax', 189, 'kr'], ['Pad Thai', 250, 'Rs.'], ['Feijoada', 45.9, 'R$'], ['Pierogi', 22, 'zł']]);
});

test('a dietary tag or note after the price keeps the dish on the menu', () => {
  const items = extractMenu('Pepperoni Pizza 14.5 (v)\nCurry 12 [VG]\nTacos 10 (3 pcs)\nSoup $6 | Bowl $8 (v)');
  assert.deepEqual(items.map((i) => [i.name, i.price]), [['Pepperoni Pizza (v)', 14.5], ['Curry [VG]', 12], ['Tacos (3 pcs)', 10], ['Soup', 6]]);
  assert.match(recommend(extractMenu('Chicken Gyoza 9 (veg)\nBeef Burger 12'), 'vegetarian').text, /Chicken Gyoza/);
});

test('desserts and cheeseburgers do not rank as the lightest picks', () => {
  const items = extractMenu('Chocolate Brownie Sundae $9\nCheesecake $8\nCheeseburger $14\nGarden Salad $9\nGrilled Chicken $13');
  const lines = recommend(items, 'lightest').text.split('\n').filter((l) => l.startsWith('- '));
  assert.match(lines[0], /Garden Salad/);
  assert.match(lines[1], /Grilled Chicken/);
  assert.match(lines[2], /Cheeseburger/);
});

test('memory store: profile, BM25 recall with site boost, budget, history search, legacy import', () => {
  const { ftsQuery, scopeOf } = require('../brain/memory');
  const dir = tmp();
  const legacy = path.join(dir, 'memory.json');
  fs.writeFileSync(legacy, JSON.stringify([{ text: 'I like short answers', createdAt: '2026-01-01T00:00:00Z', source: 'user' }]));
  let clock = Date.parse('2026-10-05T12:00:00Z');
  const memory = new Memory(path.join(dir, 'memory.db'), { legacyJson: legacy, now: () => clock });
  assert.ok(fs.existsSync(`${legacy}.imported`) && !fs.existsSync(legacy));
  memory.add('My name is Akku');
  memory.add('I am allergic to peanuts');
  memory.add('I prefer Sony headphones', 'user', { scope: 'amazon.com' });
  memory.add('I prefer Bose headphones');
  for (let i = 0; i < 40; i++) memory.add(`Filler preference number ${i} about gardening`);

  assert.strictEqual(ftsQuery('Which "laptop" is the cheapest?'), '"laptop"* OR "cheapest"*');
  assert.strictEqual(ftsQuery('a an ?'), '');
  assert.strictEqual(scopeOf({ url: 'https://www.amazon.com/dp/1' }), 'amazon.com');

  // Pinned profile first, then BM25 matches; "peanut" finds "peanuts" (porter + prefix).
  const food = memory.forGroup('food', 'is there peanut in this satay?');
  assert.strictEqual(food[0], 'My name is Akku');
  assert.ok(food.includes('I am allergic to peanuts'));
  // The same request on Amazon prefers the Amazon-scoped fact.
  const onAmazon = memory.forGroup('shopping', 'which headphones should I buy', 'amazon.com');
  assert.ok(onAmazon.indexOf('I prefer Sony headphones') < onAmazon.indexOf('I prefer Bose headphones'));
  // Never more than the budget, whatever is stored.
  assert.ok(memory.forGroup('default', 'gardening preference').join('').length <= 1200);
  assert.ok(memory.forGroup('default', 'gardening preference').length <= 8);

  memory.logEpisode({ kind: 'explain', title: 'Explain · Kubernetes pods', text: 'A pod is the smallest deployable unit.', scope: 'kubernetes.io' });
  clock += 3 * 86400000;
  memory.logEpisode({ kind: 'ask', title: 'best rice cooker under $80', text: 'The Zojirushi is pricier but...', scope: 'amazon.com' });
  assert.strictEqual(memory.searchEpisodes('kubernetes')[0].title, 'Explain · Kubernetes pods');
  assert.strictEqual(memory.searchEpisodes('')[0].title, 'best rice cooker under $80');
  assert.strictEqual(memory.searchEpisodes('', 5, true)[0].title, 'Explain · Kubernetes pods'); // oldest first
  assert.deepStrictEqual(memory.searchEpisodes('volcano'), []);
  clock += 91 * 86400000;
  memory.open(memory.file); // old history is dropped on open
  assert.strictEqual(memory.historyCount(), 0);
  memory.close();
  assert.deepStrictEqual(parseCommand('what did I look up about kubernetes?'), { action: 'recall', query: 'kubernetes' });
  assert.deepStrictEqual(parseCommand('What do you know about me?'), { action: 'recall', facts: true });
  assert.deepStrictEqual(parseCommand('what did I ask today'), { action: 'recall', query: '' });
  // Typed shorthand and "save to memory" must reach the memory code, not the model that may claim to have saved something.
  assert.deepStrictEqual(parseCommand('what do u know about me'), { action: 'recall', facts: true });
  assert.deepStrictEqual(parseCommand('what do you remember'), { action: 'recall', facts: true });
  for (const t of ['what do you know about me?!', 'what do you know about me!', 'what do you know about myself', 'what do you know about me then?', 'what do you remember?!']) assert.deepStrictEqual(parseCommand(t), { action: 'recall', facts: true }, t);
  // Questions about saved personal facts must read the memory, not go to a model that can invent a name.
  for (const t of ['what have i told you', 'what have you learned about me?']) assert.deepStrictEqual(parseCommand(t), { action: 'recall', facts: true }, t);
  for (const [t, about] of [["what's my name", 'name'], ['whats my name?', 'name'], ['what is my diet', 'diet'], ["what's my favorite food", 'favorite food']]) assert.deepStrictEqual(parseCommand(t), { action: 'recall', about }, t);
  assert.deepStrictEqual(parseCommand('save to memory: I work at Acme'), { action: 'remember', text: 'I work at Acme' });
  assert.deepStrictEqual(parseCommand("add to memory I'm left handed"), { action: 'remember', text: "I'm left handed" });
});

test('history lookups in other wordings search history instead of reaching the model or saving a memory', () => {
  for (const t of ['recall docker', 'recall: docker', 'what was that thing I asked about docker', 'recent questions about docker', 'what did you tell me about docker', 'what did you say about docker', 'remember what we discussed about docker']) {
    assert.deepStrictEqual(parseCommand(t), { action: 'recall', query: 'docker' }, t);
  }
});

test('history questions drop time words and "you" instead of searching for them', () => {
  assert.deepStrictEqual(parseCommand('what did I ask yesterday'), { action: 'recall', query: '' });
  assert.deepStrictEqual(parseCommand('what did I search for last week'), { action: 'recall', query: '' });
  assert.deepStrictEqual(parseCommand('what did i read about taxes yesterday'), { action: 'recall', query: 'taxes' });
  assert.deepStrictEqual(parseCommand('what did i ask you about the laptop'), { action: 'recall', query: 'the laptop' });
  assert.deepStrictEqual(parseCommand('show my history'), { action: 'recall', query: '' });
  // A pronoun is not a topic. "what did you say about it" is a follow-up in the chat, and "wat" is a typo of "what".
  for (const q of ['what did you say about it', 'what did you tell me about that', 'what did we say about this']) assert.strictEqual(parseCommand(q), null, q);
  assert.deepStrictEqual(parseCommand('wat did i ask about python'), { action: 'recall', query: 'python' });
  for (const t of ['show me my last question', 'pull up my history', 'what did i ask u']) assert.deepStrictEqual(parseCommand(t), { action: 'recall', query: '' }, t);
  assert.deepStrictEqual(parseCommand('pull up history for docker'), { action: 'recall', query: 'docker' });
  for (const q of ['what did I ask', 'what have I asked you', "what's my history", 'what are my recent questions', 'what did we talk about yesterday']) {
    assert.deepStrictEqual(parseCommand(q), { action: 'recall', query: '' }, q);
  }
  assert.deepStrictEqual(parseCommand('history for docker'), { action: 'recall', query: 'docker' });
  for (const q of ['my last 5 searches', 'show last 10 searches', 'remind me what I asked', 'remind me what we discussed', 'remind me what we talked about']) assert.deepStrictEqual(parseCommand(q), { action: 'recall', query: '' }, q);
  for (const q of ['find the chat where we talked about docker', 'pull up the conversation where I asked about docker', 'any chats about docker?']) assert.deepStrictEqual(parseCommand(q), { action: 'recall', query: 'docker' }, q);
  assert.strictEqual(parseCommand('searches'), null);
  assert.deepStrictEqual(parseCommand('find my question about redis'), { action: 'recall', query: 'redis' });
  assert.deepStrictEqual(parseCommand('did I look up kubernetes'), { action: 'recall', query: 'kubernetes' });
  assert.deepStrictEqual(parseCommand('what was my last question'), { action: 'recall', query: '' });
  assert.deepStrictEqual(parseCommand('show me my past questions'), { action: 'recall', query: '' });
  assert.deepStrictEqual(parseCommand('what have I asked'), { action: 'recall', query: '' });
  assert.deepStrictEqual(parseCommand('what did I ask earlier about spring boot'), { action: 'recall', query: 'spring boot' });
  assert.deepStrictEqual(parseCommand('have I looked up docker before?'), { action: 'recall', query: 'docker' });
  assert.deepStrictEqual(parseCommand('what did i search for'), { action: 'recall', query: '' });
  assert.deepStrictEqual(parseCommand('what did I ask last'), { action: 'recall', query: '' });
  for (const q of ['what did I look up', 'show me what I looked up', 'show me what i searched for yesterday', 'what did I google', 'what was the last thing I asked', 'my last search', 'open my history']) {
    assert.deepStrictEqual(parseCommand(q), { action: 'recall', query: '' }, q);
  }
  assert.deepStrictEqual(parseCommand('search my history for docker'), { action: 'recall', query: 'docker' });
  assert.deepStrictEqual(parseCommand('find in my history redis'), { action: 'recall', query: 'redis' });
  assert.deepStrictEqual(parseCommand('what did i ask you earlier about docker'), { action: 'recall', query: 'docker' });
  // Found by a user run: "find X in my history" searched files, and "loon" became the search word.
  for (const q of ['find docker in my history', 'show me history for docker', 'search for docker in history']) assert.deepStrictEqual(parseCommand(q), { action: 'recall', query: 'docker' }, q);
  for (const q of ['what did i ask loon', 'what was the last thing I asked you']) assert.deepStrictEqual(parseCommand(q), { action: 'recall', query: '' }, q);
  for (const q of ['what did we discuss', 'what did we discuss yesterday']) assert.deepStrictEqual(parseCommand(q), { action: 'recall', query: '' }, q);
  assert.deepStrictEqual(parseCommand('what did we talk about last week'), { action: 'recall', query: '' });
  for (const q of ['show my past chats', 'my recent conversations', 'last thing we talked about', 'what was the last thing we discussed']) assert.deepStrictEqual(parseCommand(q), { action: 'recall', query: '' }, q);
  for (const q of ['chat history', 'show chat history', 'conversation history', 'history of my questions', 'search history']) assert.deepStrictEqual(parseCommand(q), { action: 'recall', query: '' }, q);
  assert.deepStrictEqual(parseCommand('look up docker in history'), { action: 'recall', query: 'docker' });
  for (const q of ['what have I asked about docker', 'what have i looked up about docker']) assert.deepStrictEqual(parseCommand(q), { action: 'recall', query: 'docker' }, q);
  for (const q of ['did we talk about docker', 'anything about docker in my history', 'show me what i asked about docker', 'remind me what we discussed about docker']) assert.deepStrictEqual(parseCommand(q), { action: 'recall', query: 'docker' }, q);
  for (const q of ['what did we say about docker', 'what did we discuss about docker', 'find what I asked about docker', 'what did I ask about docker 🐳']) assert.deepStrictEqual(parseCommand(q), { action: 'recall', query: 'docker' }, q);
  for (const q of ['what were we talking about', 'what were we talking about yesterday']) assert.deepStrictEqual(parseCommand(q), { action: 'recall', query: '' }, q);
  for (const q of ['remember when I asked about docker', 'remember when we talked about docker?', 'chat history for docker']) assert.deepStrictEqual(parseCommand(q), { action: 'recall', query: 'docker' }, q);
  for (const q of ['look up my past searches about docker', 'show me everything I asked about docker']) assert.deepStrictEqual(parseCommand(q), { action: 'recall', query: 'docker' }, q);
  for (const q of ['past chats about docker', 'previous conversations on docker', 'what did I ask you about docker the other day', 'what did I look up about docker on monday', 'what did i search for docker 2 days ago']) assert.deepStrictEqual(parseCommand(q), { action: 'recall', query: 'docker' }, q);
  assert.deepStrictEqual(parseCommand('what did I ask about the sun'), { action: 'recall', query: 'the sun' });
  for (const q of ['what did i search for in october', 'what did I ask you before this', 'what did i ask you just now', 'what did i just ask']) assert.deepStrictEqual(parseCommand(q), { action: 'recall', query: '' }, q);
  assert.deepStrictEqual(parseCommand('what did I ask about docker in march'), { action: 'recall', query: 'docker' });
  for (const q of ['look at my past questions', 'show my chat history from last week', 'show me everything i asked today']) assert.deepStrictEqual(parseCommand(q), { action: 'recall', query: '' }, q);
  for (const q of ['what did I ask at 3pm', 'what questions did I ask today', 'what things did I look up this afternoon']) assert.deepStrictEqual(parseCommand(q), { action: 'recall', query: '' }, q);
  assert.deepStrictEqual(parseCommand('did i google pandas'), { action: 'recall', query: 'pandas' });
  assert.deepStrictEqual(parseCommand('what did I ask about docker at 3pm'), { action: 'recall', query: 'docker' });
  for (const q of ['delete my chats', 'clear my past conversations', 'wipe my searches']) assert.deepStrictEqual(parseCommand(q), { action: 'forget', text: 'history', all: true, history: true }, q);
  // "history of Rome" is a real question for the model, not a history search.
  assert.strictEqual(parseCommand('history of rome'), null);
});

test('commands: "timer 1h30" and a bare number are timers, "on the 1st" is a date', () => {
  const ms = (t) => parseCommand(t, NOW).when.getTime() - NOW.getTime();
  assert.strictEqual(ms('timer 1h30'), 90 * 60000);
  assert.strictEqual(ms('set a timer for 5'), 5 * 60000);
  const rent = parseCommand('remind me to pay rent on the 1st', NOW);
  assert.strictEqual(rent.title, 'pay rent');
  assert.strictEqual(rent.when.getDate(), 1);
  assert.ok(rent.when > NOW);
});

test('commands: reminders read "in 1h30" like timers do', () => {
  const r = parseCommand('remind me in 1h30 to call mom', NOW);
  assert.strictEqual(r.title, 'call mom');
  assert.strictEqual(r.when.getTime() - NOW.getTime(), 90 * 60000);
  assert.strictEqual(parseCommand('remind me to call mom in 1h 15 min', NOW).when.getTime() - NOW.getTime(), 75 * 60000);
});

test('commands: "in 10 to check oven" means ten minutes', () => {
  const oven = parseCommand('remind me in 10 to check oven', NOW);
  assert.strictEqual(oven.title, 'check oven');
  assert.strictEqual(oven.when.getTime() - NOW.getTime(), 10 * 60000);
  assert.strictEqual(parseCommand('remind me in 3 days to follow up', NOW).title, 'follow up');
});

test('alarms parse without "set" and with "my" or "clock"', () => {
  for (const ask of ['alarm 7am', 'alarm for 7', 'an alarm at 7', 'set my alarm to 7am', 'alarm clock 7am']) {
    const cmd = parseCommand(ask, NOW);
    assert.strictEqual(cmd?.title, 'Wake up', ask);
    assert.strictEqual(cmd.when.getHours(), 7, ask);
  }
  assert.strictEqual(parseCommand('alarm for 7:15 pm', NOW).when.getHours(), 19);
});

test('alarms are mornings, timers can carry a label, and "about" does not stay in a reminder title', () => {
  assert.strictEqual(parseCommand('wake me up at 6:45 tomorrow', NOW).when.getHours(), 6);
  assert.strictEqual(parseCommand('wake me at 6', NOW).when.getHours(), 6);
  const tea = parseCommand('set a 5 minute timer for tea', NOW);
  assert.strictEqual(tea.title, 'Timer is up for tea');
  assert.strictEqual(tea.when.getTime() - NOW.getTime(), 5 * 60 * 1000);
  assert.strictEqual(parseCommand('remind me next friday about the dentist', NOW).title, 'the dentist');
});

test('commands: midnight is the next 00:00, and plain "focus mode" starts a default session', () => {
  const r = parseCommand('remind me at midnight to lock up', NOW);
  assert.strictEqual(r.title, 'lock up');
  assert.strictEqual(r.when.getHours(), 0);
  assert.ok(r.when > NOW);
  assert.deepStrictEqual(parseCommand('focus mode', NOW), { action: 'focus', minutes: 25 });
  assert.strictEqual(parseCommand('focus on my essay', NOW), null);
});

test('commands: "and a half" durations are read as one and a half, not dropped', () => {
  const mins = (s) => (parseCommand(s, NOW).when - NOW) / 60000;
  assert.strictEqual(mins('set a timer for 2 and a half minutes'), 2.5);
  assert.strictEqual(mins('remind me in 2 and a half hours to call'), 150);
  assert.strictEqual(mins('remind me in an hour and a half to eat'), 90);
  assert.strictEqual(parseCommand('remind me in an hour and a half to eat', NOW).title, 'eat');
});

test('commands: note phrasings drop their lead-in word, and "note taking tips" is a question', () => {
  const note = (t) => (parseCommand(t, NOW) || {}).text;
  assert.strictEqual(note('note that I prefer metric'), 'I prefer metric');
  assert.strictEqual(note('note to self: call mom'), 'call mom');
  assert.strictEqual(note('make a note that the meeting moved'), 'the meeting moved');
  assert.strictEqual(note('write this down: ping Bob'), 'ping Bob');
  assert.strictEqual(note('jot down that the meeting moved'), 'the meeting moved');
  assert.strictEqual(parseCommand('note taking tips', NOW), null);
  assert.strictEqual(parseCommand('note that', NOW), null);
});

test('commands: "end of day" and "eod" mean 5pm, and "remindme" without a space still works', () => {
  const eod = parseCommand('remind me end of day to submit the report', NOW);
  assert.strictEqual(eod.title, 'submit the report');
  assert.strictEqual(eod.when.getHours(), 17);
  assert.strictEqual(parseCommand('remind me eod to send notes', NOW).when.getHours(), 17);
  const glued = parseCommand('remindme to call mom at 6pm', NOW);
  assert.strictEqual(glued.title, 'call mom');
  assert.strictEqual(glued.when.getHours(), 18);
});

test('a reminder for a time that has already passed has no time instead of a past one', () => {
  const past = parseCommand('remind me yesterday to call bob', NOW);
  assert.strictEqual(past.title, 'call bob');
  assert.strictEqual(past.when, null);
  assert.ok(parseCommand('remind me tomorrow to call bob', NOW).when > NOW);
});

test('commands: "forget everything about X" forgets X and only a bare "forget everything" is a wipe', () => {
  assert.deepStrictEqual(parseCommand('forget everything about pork'), { action: 'forget', text: 'pork', all: false });
  assert.deepStrictEqual(parseCommand('forget all about pork'), { action: 'forget', text: 'pork', all: false });
  assert.deepStrictEqual(parseCommand('forget about pork'), { action: 'forget', text: 'pork', all: false });
  assert.strictEqual(parseCommand('forget everything').all, true);
  assert.strictEqual(parseCommand('forget about everything').all, true);
});

test('commands: "remember nothing" and "remember it" save no fact', () => {
  for (const t of ['remember nothing', 'remember it', 'remember everything', 'remember all of this']) assert.strictEqual(parseCommand(t), null, t);
});

test('commands: "thursday at 3" is the coming Thursday, not today at 3pm', () => {
  const wed = new Date(2026, 10, 11, 10, 0, 0);
  const r = parseCommand('remind me thursday at 3 to pay', wed);
  assert.strictEqual(r.title, 'pay');
  assert.strictEqual(r.when.getDate(), 12);
  assert.strictEqual(r.when.getHours(), 15);
});

test('commands: time-first reminders, "hey loon" prefix and m:ss timers', () => {
  const now = new Date(2026, 10, 11, 10, 0, 0);
  const a = parseCommand('in 10 minutes remind me to stretch', now);
  assert.strictEqual(a.title, 'stretch');
  assert.strictEqual(a.when.getTime(), now.getTime() + 10 * 60 * 1000);
  const b = parseCommand('tomorrow at 9, remind me to email bob', now);
  assert.strictEqual(b.title, 'email bob');
  assert.strictEqual(b.when.getDate(), 12);
  assert.strictEqual(b.when.getHours(), 9);
  assert.strictEqual(parseCommand('hey loon remind me to drink water in 20 min', now).title, 'drink water');
  assert.strictEqual(parseCommand('timer 1:30', now).when.getTime(), now.getTime() + 90 * 1000);
  assert.strictEqual(parseCommand('set a timer for 2 mins 30 secs', now).when.getTime(), now.getTime() + 150 * 1000);
  assert.strictEqual(parseCommand('timer 90 secs', now).when.getTime(), now.getTime() + 90 * 1000);
});

test('food: rich sauces and tempura are not light picks', () => {
  const { score } = require('../brain/food');
  const items = extractMenu('Poached Eggs Benedict with hollandaise $15\nShrimp Tempura $13\nSteamed Fish with greens $18');
  assert.ok(score(items[0]).heaviness >= 0);
  assert.ok(score(items[1]).heaviness >= 3);
  assert.ok(recommend(items, 'lightest').text.startsWith('**Lightest picks**\n- **Steamed Fish'));
});

test('commands: "call me Sam" saves the name, "call me back" does not, and "you can forget" deletes', () => {
  assert.deepStrictEqual(parseCommand('from now on call me Sam'), { action: 'remember', text: 'Call me Sam' });
  assert.deepStrictEqual(parseCommand('you can call me Mary Ann'), { action: 'remember', text: 'Call me Mary Ann' });
  assert.strictEqual(parseCommand('call me back'), null);
  assert.strictEqual(parseCommand('call me when you land'), null);
  assert.deepStrictEqual(parseCommand('you can forget the peanut thing'), { action: 'forget', text: 'the peanut thing', all: false });
});

test('commands: "quarter past 3" and "half past 4" are times, and "egg timer 5 minutes" is a labeled timer', () => {
  const at = (s) => parseCommand(s, NOW).when;
  assert.deepStrictEqual([at('remind me at quarter past 3 to call mom').getHours(), at('remind me at quarter past 3 to call mom').getMinutes()], [15, 15]);
  assert.strictEqual(parseCommand('remind me at half past 4 to stretch', NOW).title, 'stretch');
  assert.deepStrictEqual([at('remind me at quarter to 4 to leave').getHours(), at('remind me at quarter to 4 to leave').getMinutes()], [15, 45]);
  const egg = parseCommand('egg timer 5 minutes', NOW);
  assert.strictEqual(egg.title, 'Timer is up for egg');
  assert.strictEqual(egg.when.getTime() - NOW.getTime(), 5 * 60000);
  assert.strictEqual(parseCommand('set a pasta timer for 10 min', NOW).when.getTime() - NOW.getTime(), 10 * 60000);
  // "9 tomorrow evening" is 9pm, and the part of the day does not stay in the title.
  const evening = parseCommand('remind me at 9 tomorrow evening to take pills', NOW);
  assert.deepStrictEqual([evening.title, evening.when.getDate(), evening.when.getHours()], ['take pills', 1, 21]);
  assert.strictEqual(parseCommand('remind me tomorrow at 9 in the evening to call', NOW).when.getHours(), 21);
  assert.strictEqual(parseCommand('remind me at 9 tomorrow morning to call', NOW).when.getHours(), 9);
  // "tmw" and "in the evening" must not leave words in the title.
  assert.strictEqual(parseCommand('remind me tmw morning to gym', NOW).title, 'gym');
  assert.strictEqual(parseCommand('remind me in the evening to read', NOW).title, 'read');
  assert.strictEqual(parseCommand('start a 5 minute countdown', NOW).when.getTime() - NOW.getTime(), 5 * 60000);
  const plain = parseCommand('set timer 2h', NOW);
  assert.strictEqual(plain.title, 'Timer is up');
  assert.strictEqual(plain.when.getTime() - NOW.getTime(), 120 * 60000);
  assert.deepStrictEqual(parseCommand('set a 25 minute pomodoro', NOW), { action: 'focus', minutes: 25 });
  assert.deepStrictEqual(parseCommand('start a pomodoro', NOW), { action: 'focus', minutes: 25 });
});

test('commands: "always remember" and "memorize" save a fact, "remember me?" and "remember what I said" save nothing', () => {
  assert.deepStrictEqual(parseCommand('always remember that I use vim'), { action: 'remember', text: 'I use vim' });
  assert.deepStrictEqual(parseCommand('memorize that I like jazz'), { action: 'remember', text: 'I like jazz' });
  for (const t of ['remember me?', 'remember what I said', 'remember the last thing I told you']) assert.strictEqual(parseCommand(t), null, t);
});

test('commands: "the 1st of next month" is a date, so "of next month" does not stay in the reminder title', () => {
  const now = new Date(2026, 10, 21, 10, 0);
  const r = parseCommand('remind me to pay bill on the 1st of next month', now);
  assert.strictEqual(r.title, 'pay bill');
  assert.strictEqual(r.when.getMonth(), 11);
  assert.strictEqual(r.when.getDate(), 1);
});

test('commands: "the 3rd of march" is a date, so "the" does not stay in the reminder title', () => {
  const now = new Date(2026, 10, 21, 10, 0);
  const r = parseCommand('remind me on the 3rd of march to renew', now);
  assert.strictEqual(r.title, 'renew');
  assert.strictEqual(r.when.getMonth(), 2);
  assert.strictEqual(r.when.getDate(), 3);
  assert.strictEqual(parseCommand('remind me the 15th of December to pay', now).title, 'pay');
});

test('commands: "for the record", "I want you to remember" and "from now on remember" save a fact', () => {
  assert.deepStrictEqual(parseCommand("for the record, I'm vegetarian"), { action: 'remember', text: "I'm vegetarian" });
  assert.deepStrictEqual(parseCommand('FYI my dog is called Rex'), { action: 'remember', text: 'my dog is called Rex' });
  assert.strictEqual(parseCommand('fyi the meeting moved to 3'), null);
  assert.deepStrictEqual(parseCommand('I want you to remember that I am vegan'), { action: 'remember', text: 'I am vegan' });
  assert.deepStrictEqual(parseCommand('from now on remember I like tea'), { action: 'remember', text: 'I like tea' });
  assert.deepStrictEqual(parseCommand('you should remember that I use a Mac'), { action: 'remember', text: 'I use a Mac' });
  assert.deepStrictEqual(parseCommand('you need to always remember I am a nurse'), { action: 'remember', text: 'I am a nurse' });
  assert.deepStrictEqual(parseCommand("you'll remember that I use Windows, ok?"), { action: 'remember', text: 'I use Windows, ok' });
  assert.deepStrictEqual(parseCommand('you will remember I like tea'), { action: 'remember', text: 'I like tea' });
  assert.deepStrictEqual(parseCommand("you'd better forget that I like tea"), { action: 'forget', text: 'I like tea', all: false });
  assert.deepStrictEqual(parseCommand('you can forget that I like tea'), { action: 'forget', text: 'I like tea', all: false });
  assert.deepStrictEqual(parseCommand('remember about me that I am 30'), { action: 'remember', text: 'I am 30' });
});

test('commands: "on the weekend" leaves no "the" in the title and "at 1730" is 5:30pm', () => {
  const now = new Date(2026, 10, 23, 10, 0);
  assert.strictEqual(parseCommand('remind me on the weekend to clean', now).title, 'clean');
  assert.strictEqual(parseCommand('remind me to call mom at the weekend', now).title, 'call mom');
  const r = parseCommand('remind me at 1730 to leave', now);
  assert.strictEqual(r.title, 'leave');
  assert.strictEqual(r.when.getHours(), 17);
  assert.strictEqual(r.when.getMinutes(), 30);
});

test('commands: "forget everything about me" is a wipe request, not a search for the word me', () => {
  for (const t of ['forget everything about me', 'forget all about myself']) assert.strictEqual(parseCommand(t).all, true, t);
  assert.strictEqual(parseCommand('forget everything about pork').all, false);
});

test('commands: "forget me" and "forget the last thing" ask what to forget instead of searching memory', () => {
  for (const t of ['forget me', 'forget the last thing', 'forget what I just said', 'forget i said that']) assert.strictEqual(parseCommand(t).vague, true, t);
  assert.strictEqual(parseCommand('forget about pork').vague, undefined);
  assert.strictEqual(parseCommand('forget my last name').vague, undefined);
});

test('commands: a zero-length timer is not a reminder that fires at once', () => {
  assert.strictEqual(parseCommand('set a timer for 0 minutes', NOW), null);
  assert.strictEqual(parseCommand('egg timer 0 minutes', NOW), null);
  assert.strictEqual(parseCommand('set a timer for 1 minute', NOW).when.getTime() - NOW.getTime(), 60000);
});

test('hyphenated timers and a bare alarm hour set a reminder', () => {
  assert.strictEqual(parseCommand('set a 10-minute timer', NOW).when.getTime() - NOW.getTime(), 10 * 60000);
  assert.strictEqual(parseCommand('start a 1-hour timer', NOW).when.getTime() - NOW.getTime(), 3600000);
  assert.strictEqual(parseCommand('set alarm for 7', NOW).when.getHours(), 7);
});

test('commands: "save this: X" is a note, "remember — X" drops the dash, "remember that for later" saves nothing', () => {
  assert.deepStrictEqual(parseCommand('save this: I prefer metric units'), { action: 'note', text: 'I prefer metric units' });
  assert.deepStrictEqual(parseCommand("remember — I'm vegan"), { action: 'remember', text: "I'm vegan" });
  assert.strictEqual(parseCommand('remember that for later'), null);
  assert.strictEqual(parseCommand('save this page'), null);
});

test('memory commands: destination last, "what I said about", and "memory of me"', () => {
  assert.deepStrictEqual(parseCommand('save that I like dark mode to memory'), { action: 'remember', text: 'I like dark mode' });
  assert.deepStrictEqual(parseCommand('forget what I said about pizza'), { action: 'forget', text: 'pizza', all: false });
  assert.deepStrictEqual(parseCommand('wipe your memory of me'), { action: 'forget', text: 'everything', all: true });
});

test('commands: questions about memory are not saved as facts', () => {
  for (const t of ['can you remember things?', 'will you remember this?', 'remember that?', 'remember where I put my keys?', 'remember how I fixed that bug?']) assert.strictEqual(parseCommand(t), null, t);
  assert.deepStrictEqual(parseCommand('remember where I parked, level 3'), { action: 'remember', text: 'where I parked, level 3' });
});

test('commands: "7:15a" and "5p" are read as am and pm', () => {
  const now = new Date(2026, 11, 8, 6, 0, 0);
  const a = parseCommand('remind me at 7:15a to run', now);
  assert.strictEqual(a.title, 'run');
  assert.strictEqual(a.when.getHours() * 60 + a.when.getMinutes(), 7 * 60 + 15);
  assert.strictEqual(parseCommand('remind me at 5p to leave', now).when.getHours(), 17);
});

test('commands: "remember me as Sam" saves a name and "don\'t remember anything from now on" flips privacy', () => {
  assert.deepStrictEqual(parseCommand('remember me as Sam'), { action: 'remember', text: 'Call me Sam' });
  assert.strictEqual(parseCommand("don't remember anything from now on").privacy, true);
  assert.strictEqual(parseCommand('never remember anything anymore').privacy, true);
});

test('commands: a bare "at 8" asked at 10am means tonight, not tomorrow morning', () => {
  const now = new Date(2026, 10, 23, 10, 0);
  const day = (q) => parseCommand(q, now).when;
  assert.deepStrictEqual([day('remind me at 8 to call mom').getDate(), day('remind me at 8 to call mom').getHours()], [23, 20]);
  assert.strictEqual(day('remind me at 11 to eat').getHours(), 11);
  assert.strictEqual(day('remind me at 8am to call mom').getDate(), 24);
  assert.strictEqual(day('remind me tomorrow at 8 to call mom').getDate(), 24);
  assert.strictEqual(day('wake me up at 8').getDate(), 24);
  const early = parseCommand('remind me at 8 to call mom', new Date(2026, 10, 23, 6, 0)).when;
  assert.deepStrictEqual([early.getDate(), early.getHours()], [23, 8]);
});

test('"dnd for 30 minutes" and "quiet mode for an hour" start focus, and the event title drops "calendar event"', () => {
  assert.deepStrictEqual(parseCommand('dnd for 30 minutes', NOW), { action: 'focus', minutes: 30 });
  assert.deepStrictEqual(parseCommand('quiet mode for an hour', NOW), { action: 'focus', minutes: 60 });
  assert.strictEqual(parseCommand('create a calendar event team sync tomorrow at 10am', NOW).title, 'team sync');
});

test('"do not disturb for 30 minutes" starts focus and "remind me that" drops the filler', () => {
  assert.deepStrictEqual(parseCommand("don't disturb me for 30 minutes", NOW), { action: 'focus', minutes: 30 });
  assert.deepStrictEqual(parseCommand('do not disturb for an hour', NOW), { action: 'focus', minutes: 60 });
  assert.deepStrictEqual(parseCommand('quiet for 20 minutes', NOW), { action: 'focus', minutes: 20 });
  assert.strictEqual(parseCommand('remind me that i need milk', NOW).title, 'i need milk');
});

test('note phrasings: add to my notes, put in notes, note down, new note', () => {
  const note = (text) => ({ action: 'note', text });
  assert.deepStrictEqual(parseCommand('add to my notes: dentist wants x-rays', NOW), note('dentist wants x-rays'));
  assert.deepStrictEqual(parseCommand('add buy milk to my notes', NOW), note('buy milk'));
  assert.deepStrictEqual(parseCommand('put this in my notes: call bob', NOW), note('call bob'));
  assert.deepStrictEqual(parseCommand('note down call plumber', NOW), note('call plumber'));
  assert.deepStrictEqual(parseCommand('new note: buy milk', NOW), note('buy milk'));
  assert.deepStrictEqual(parseCommand('write a note to self: stretch', NOW), note('stretch'));
  assert.deepStrictEqual(parseCommand('take a note about the meeting', NOW), note('the meeting'));
  assert.deepStrictEqual(parseCommand('notes: eggs', NOW), note('eggs'));
  assert.deepStrictEqual(parseCommand('noted: milk', NOW), note('milk'));
  assert.strictEqual(parseCommand('notes on chapter 3', NOW), null);
  // A bare "this" means the selection, so it must not become a note called "this".
  assert.strictEqual(parseCommand('save this to notes', NOW), null);
});

test('notes: show and search ask for the saved notes, open still means the Notes app', async () => {
  for (const t of ['show my notes', 'list my notes', 'what notes do i have', 'show me my saved notes']) assert.deepStrictEqual(parseCommand(t, NOW), { action: 'notes', query: '' }, t);
  assert.deepStrictEqual(parseCommand('search my notes for taxes', NOW), { action: 'notes', query: 'taxes' });
  assert.deepStrictEqual(parseCommand('find my note about taxes', NOW), { action: 'notes', query: 'taxes' });
  assert.strictEqual(parseCommand('open my notes', NOW).kind, 'app');
  const dir = tmp();
  const notes = new Notes(path.join(dir, 'notes'));
  const actions = new Actions({ auditFile: path.join(dir, 'audit.jsonl'), notes, memory: new Memory(path.join(dir, 'memory.json')), executors: {} });
  assert.match((await actions.execute({ action: 'notes', query: '' })).message, /haven't saved any notes/);
  notes.save({ title: 'Quick note', text: 'file taxes by friday' });
  assert.match((await actions.execute({ action: 'notes', query: '' })).message, /Quick note[\s\S]*file taxes by friday/);
  assert.match((await actions.execute({ action: 'notes', query: 'taxes' })).message, /Notes about "taxes"/);
  assert.match((await actions.execute({ action: 'notes', query: 'zebra' })).message, /couldn't find "zebra"/);
});

test('a quoted app name with "the" and "app" around it opens the bare name, and "fire up" opens apps', () => {
  assert.deepStrictEqual(parseCommand("open the 'Notes' app", NOW), { action: 'open', target: 'Notes', kind: 'app' });
  assert.deepStrictEqual(parseCommand('launch the "Slack" app', NOW), { action: 'open', target: 'Slack', kind: 'app' });
  assert.deepStrictEqual(parseCommand('fire up chrome', NOW), { action: 'open', target: 'Google Chrome', kind: 'app' });
  assert.deepStrictEqual(parseCommand('start up spotify', NOW), { action: 'open', target: 'spotify', kind: 'app' });
  assert.strictEqual(parseCommand('open downloads app', NOW).kind, 'app');
});

test('commands: "stop remembering that X" and "erase what you know about X" forget one fact', () => {
  assert.deepStrictEqual(parseCommand('stop remembering that I like tea'), { action: 'forget', text: 'I like tea', all: false });
  assert.deepStrictEqual(parseCommand('un-remember my address'), { action: 'forget', text: 'my address', all: false });
  assert.deepStrictEqual(parseCommand('erase what you know about my job'), { action: 'forget', text: 'my job', all: false });
  assert.strictEqual(parseCommand('stop remembering my stuff').privacy, true);
});

test('commands: cancelling or pausing a timer does not start a new one', () => {
  for (const t of ['cancel the 5 minute timer', 'cancel timer 5 minutes', 'stop my 10 min timer', 'pause the egg timer', 'delete the timer for 5 minutes']) assert.strictEqual(parseCommand(t, NOW), null, t);
  assert.strictEqual(parseCommand('stop the focus timer', NOW).action, 'focus');
  assert.strictEqual(parseCommand('5 minute timer', NOW).action, 'reminder');
});

test('commands: "ping me" with a time is a reminder, and "again" is not a title', () => {
  const ping = parseCommand('alert me in 10 minutes to check the oven', NOW);
  assert.strictEqual(ping.action, 'reminder');
  assert.strictEqual(ping.title, 'check the oven');
  assert.strictEqual(parseCommand('ping me at 5pm', NOW).title, 'Reminder');
  assert.strictEqual(parseCommand('notify me when the price drops', NOW), null);
  assert.strictEqual(parseCommand('remind me again in 10 minutes', NOW).title, 'Reminder');
});

test('history searches drop the leftover "from" after a date phrase', () => {
  assert.deepStrictEqual(parseCommand('history from last week'), { action: 'recall', query: '' });
  assert.deepStrictEqual(parseCommand('find chat about java from last week'), { action: 'recall', query: 'java' });
  assert.deepStrictEqual(parseCommand('chats about python'), { action: 'recall', query: 'python' });
  assert.deepStrictEqual(parseCommand('what was that thing about css'), { action: 'recall', query: 'css' });
  for (const q of ['show older chats', "show me yesterday's chats"]) assert.deepStrictEqual(parseCommand(q), { action: 'recall', query: '' }, q);
  for (const q of ['my chats', 'show my last 3 chats', 'show my 5 last questions', 'chats from last week', 'chats today']) assert.deepStrictEqual(parseCommand(q), { action: 'recall', query: '' }, q);
  for (const q of ['chats this week', 'show my chats from monday', 'show conversations from yesterday']) assert.deepStrictEqual(parseCommand(q), { action: 'recall', query: '' }, q);
  for (const q of ['delete my last chat', 'clear the last question', 'erase my previous conversation']) assert.deepStrictEqual(parseCommand(q), { action: 'forget', text: 'history', all: true, history: true }, q);
});

test('typed asks to resize, mute, re-mode or quit the cat point at the real switches instead of reaching the model', async () => {
  const dir = tmp();
  const brain = { modelId: () => 'fake', hasSmart: () => false, chat: async (_p, { onText }) => onText('[mood:happy] Sure, done!') };
  const resolver = new Resolver({ brain, settings: { privacy: true }, cacheFile: path.join(dir, 'c.json'), countsFile: path.join(dir, 'n.json') });
  const ask = (q, firstInThread = true) => resolver.ask(q, { onText: () => {}, firstInThread });
  for (const [q, want] of [['make the cat bigger', /Small.*Medium.*Large/], ['be a little smaller', /Small.*Medium.*Large/], ['switch to shopping cat', /Mode/], ['developer cat mode', /Mode/], ['stop being judgy', /Judgmental/], ['turn off sounds', /Retro sounds/], ['quit', /Quit Loon/], ['be quiet', /Focus mode/], ['go to sleep', /Focus mode/], ['what mode are you in', /Mode/]]) {
    const out = await ask(q);
    assert.strictEqual(out.tier, 'code', q);
    assert.match(out.text, want, q);
  }
  // Mid-conversation, a bare "quit" or "mute" is about the topic, not the cat.
  assert.strictEqual((await ask('quit', false)).tier, 'local');
  assert.strictEqual((await ask('how do I quit vim')).tier, 'local');
});

test('typed asks for sounds off, cat style, duo mode and costumes point at Settings instead of reaching the model', async () => {
  const dir = tmp();
  const brain = { modelId: () => 'fake', hasSmart: () => false, chat: async (_p, { onText }) => onText('[mood:happy] Sure, done!') };
  const resolver = new Resolver({ brain, settings: { privacy: true }, cacheFile: path.join(dir, 'c.json'), countsFile: path.join(dir, 'n.json') });
  const ask = (q, firstInThread = true) => resolver.ask(q, { onText: () => {}, firstInThread });
  for (const [q, want] of [['turn the sound off', /Retro sounds/], ['stop the sounds', /Retro sounds/], ['sounds off', /Retro sounds/], ['switch to the pixel cat', /Cat style/], ['use the classic look', /Cat style/], ['turn on duo mode', /Bring the other cat along/], ['switch to soju', /Companion/], ['put a santa hat on', /Wardrobe/]]) {
    const out = await ask(q);
    assert.strictEqual(out.tier, 'code', q);
    assert.match(out.text, want, q);
  }
  assert.strictEqual((await ask('sounds off', false)).tier, 'local');
});

test('typed asks for voice, hey loon, smarter answers and dark mode point at the real switch instead of reaching the model', async () => {
  const dir = tmp();
  const brain = { modelId: () => 'fake', hasSmart: () => false, chat: async (_p, { onText }) => onText('[mood:happy] Sure, done!') };
  const resolver = new Resolver({ brain, settings: { privacy: true }, cacheFile: path.join(dir, 'c.json'), countsFile: path.join(dir, 'n.json') });
  const ask = (q, firstInThread = true) => resolver.ask(q, { onText: () => {}, firstInThread });
  for (const [q, want] of [['turn on voice', /Speak replies/], ['turn off hey loon', /Hey Loon/], ['enable the wake word', /Hey Loon/], ['turn on speak replies', /Speak replies/], ['dark mode', /Appearance/], ['turn on dark mode', /Appearance/], ['use gemini', /Smarter answers/], ['switch to claude', /Smarter answers/], ['turn on smarter answers', /Smarter answers/]]) {
    const out = await ask(q);
    assert.strictEqual(out.tier, 'code', q);
    assert.match(out.text, want, q);
  }
  assert.strictEqual((await ask('dark mode', false)).tier, 'local');
});

test('typed asks for focus mode, privacy mode, hotkeys and Settings point at the real switch instead of reaching the model', async () => {
  const dir = tmp();
  const brain = { modelId: () => 'fake', hasSmart: () => false, chat: async (_p, { onText }) => onText('[mood:happy] Sure, done!') };
  const resolver = new Resolver({ brain, settings: { privacy: true }, cacheFile: path.join(dir, 'c.json'), countsFile: path.join(dir, 'n.json') });
  const ask = (q, firstInThread = true) => resolver.ask(q, { onText: () => {}, firstInThread });
  for (const [q, want] of [['turn on focus mode', /Focus mode/], ['turn off focus mode', /Focus mode/], ['enable privacy mode', /Privacy mode/], ['privacy mode on', /Privacy mode/], ['open loon settings', /Settings…/], ['where are the settings', /Settings…/], ['change the hotkey', /fixed/], ['how do i change the shortcut', /⌥Space/]]) {
    const out = await ask(q);
    assert.strictEqual(out.tier, 'code', q);
    assert.match(out.text, want, q);
  }
  assert.strictEqual((await ask('privacy mode on', false)).tier, 'local');
});

test('typed asks to pair the browser, find History or manage Memory point at the real place instead of reaching the model', async () => {
  const dir = tmp();
  const brain = { modelId: () => 'fake', hasSmart: () => false, chat: async (_p, { onText }) => onText('[mood:happy] Sure, done!') };
  const resolver = new Resolver({ brain, settings: { privacy: true }, cacheFile: path.join(dir, 'c.json'), countsFile: path.join(dir, 'n.json') });
  const ask = (q, firstInThread = true) => resolver.ask(q, { onText: () => {}, firstInThread });
  for (const [q, want] of [['how do i pair the browser', /Pair browser/], ['pair my browser', /Pair browser/], ['how do I connect chrome', /Pair browser/], ['how do I install the extension', /Load unpacked/], ['where is the history', /History…/], ['how do I delete my memory', /Settings → \*\*Memory/], ['where is my memory', /Memory/]]) {
    const out = await ask(q);
    assert.strictEqual(out.tier, 'code', q);
    assert.match(out.text, want, q);
  }
  assert.strictEqual((await ask('open history', false)).tier, 'local');
});

test('"forget X and remember Y" is a swap, not one long forget topic', () => {
  assert.deepStrictEqual(parseCommand("forget i'm vegetarian and remember i'm vegan"), { action: 'forget', text: "i'm vegetarian", all: false, remember: "i'm vegan" });
  assert.deepStrictEqual(parseCommand('please forget my old address, remember that I live in Oslo now'), { action: 'forget', text: 'my old address', all: false, remember: 'I live in Oslo now' });
  assert.strictEqual(parseCommand('forget everything about pork').remember, undefined);
});

test('menus with Swiss "13.-" prices and bullet separated dishes keep every dish', () => {
  const swiss = extractMenu('Rösti 13.-\nGrilled Salmon 24.–\nSalat 9.-');
  assert.deepEqual(swiss.map((i) => [i.name, i.price]), [['Rösti', 13], ['Grilled Salmon', 24], ['Salat', 9]]);
  const bullets = extractMenu('Burger 12 • Salad 9 • Grilled Chicken 14');
  assert.deepEqual(bullets.map((i) => [i.name, i.price]), [['Burger', 12], ['Salad', 9], ['Grilled Chicken', 14]]);
});

test('a dash before the calories does not hide a bare price', () => {
  const items = extractMenu('Burger 12 - 850 cal\nSalad 9 – 320 cal\nWrap 10 | 540 cal');
  assert.deepEqual(items.map((i) => [i.name, i.price, i.calories]), [['Burger', 12, 850], ['Salad', 9, 320], ['Wrap', 10, 540]]);
});

test('a price on its own line under the dish name belongs to that dish', () => {
  const items = extractMenu('Mushroom Risotto\n$15\nArborio rice, mushrooms and parmesan\nGrilled Salmon\n24\nTable 4\n3');
  assert.deepEqual(items.map((i) => [i.name, i.price, i.description]), [['Mushroom Risotto', 15, 'Arborio rice, mushrooms and parmesan'], ['Grilled Salmon', 24, '']]);
});

test('a price under a dish name and its description goes to the name, not the description', () => {
  const items = extractMenu('Mushroom Risotto\nArborio rice, wild mushrooms, parmesan\n$15\nGrilled Salmon\nLemon butter, seasonal greens\n$22');
  assert.deepEqual(items.map((i) => [i.name, i.price, i.description]), [['Mushroom Risotto', 15, 'Arborio rice, wild mushrooms, parmesan'], ['Grilled Salmon', 22, 'Lemon butter, seasonal greens']]);
});

test('calendar events without a verb and with a leading length are parsed', () => {
  for (const [q, title] of [['calendar: gym tomorrow 6am', 'gym'], ['new event dentist friday 2pm', 'dentist'], ['event: standup tomorrow at 9:30', 'standup'], ['set up a meeting with the team tomorrow at 10', 'meeting with the team']]) {
    const c = parseCommand(q, NOW);
    assert.strictEqual(c && c.action, 'event', q);
    assert.strictEqual(c.title, title, q);
  }
  const long = parseCommand('schedule a 90 minute meeting tomorrow at 3pm', NOW);
  assert.strictEqual(long.title, 'meeting');
  assert.strictEqual(long.end - long.start, 90 * 60 * 1000);
  assert.strictEqual(parseCommand('make a note tomorrow at 3', NOW).action, 'note');
});

test('commands: changing the name by typing saves it, and a bare statement or a back-call does not', () => {
  for (const t of ['change my name to Sam', 'update my name to Sam', 'set my name to Sam', 'from now on my name is Sam', 'actually call me Sam']) {
    assert.deepStrictEqual(parseCommand(t), { action: 'remember', text: 'Call me Sam' }, t);
  }
  assert.strictEqual(parseCommand('change my name to'), null);
  assert.strictEqual(parseCommand('actually call me back'), null);
});

test('commands: "on christmas" and other holidays set the date and leave the title clean', () => {
  const now = new Date(2026, 11, 23, 10, 0);
  const r = parseCommand('remind me on christmas to call mom', now);
  assert.strictEqual(r.title, 'call mom');
  assert.deepStrictEqual([r.when.getMonth(), r.when.getDate(), r.when.getFullYear()], [11, 25, 2026]);
  const eve = parseCommand('remind me on xmas eve to wrap', now);
  assert.deepStrictEqual([eve.title, eve.when.getDate()], ['wrap', 24]);
  const next = parseCommand("remind me on new year's day to call", now);
  assert.deepStrictEqual([next.when.getFullYear(), next.when.getMonth(), next.when.getDate()], [2027, 0, 1]);
  assert.strictEqual(parseCommand('remind me to buy christmas gifts', now).title, 'buy christmas gifts');
  const forDay = parseCommand('remind me for christmas to wrap presents', now);
  assert.deepStrictEqual([forDay.title, forDay.when.getMonth(), forDay.when.getDate()], ['wrap presents', 11, 25]);
  assert.strictEqual(parseCommand('remind me to buy gifts for christmas', now).title, 'buy gifts for christmas');
});

test('commands: typed remember typos still save, and "forget what you know about X" searches X', () => {
  assert.deepStrictEqual(parseCommand('remeber I like tea', NOW), { action: 'remember', text: 'I like tea' });
  assert.deepStrictEqual(parseCommand("rember that I'm vegan", NOW), { action: 'remember', text: "I'm vegan" });
  assert.deepStrictEqual(parseCommand('forget what you know about my sister', NOW), { action: 'forget', text: 'my sister', all: false });
});

test('commands: a bare "tomorrow" reminder rings at 9am, not at the time of day it was typed', () => {
  const late = new Date(2026, 11, 26, 1, 6);
  const r = parseCommand('remind me tomorrow to email sam', late);
  assert.strictEqual(r.title, 'email sam');
  assert.strictEqual(new Date(r.when).getTime(), new Date(2026, 11, 27, 9, 0).getTime());
  assert.strictEqual(new Date(parseCommand('remind me tomorrow at 3 to run', late).when).getTime(), new Date(2026, 11, 27, 15, 0).getTime());
});

test('"what was my first question" lists the oldest history instead of going to the model', () => {
  const { parseCommand } = require('../brain/commands');
  const { formatHistory } = require('../main/actions');
  for (const t of ['what was my first question', 'what was the first thing i asked you', 'my oldest search']) {
    assert.deepStrictEqual(parseCommand(t), { action: 'recall', query: '', oldest: true }, t);
  }
  assert.match(formatHistory([{ at: 0, title: 'hi', text: '' }], '', 0, true), /^\*\*Oldest\*\*/);
});
