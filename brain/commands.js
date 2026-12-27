// Everyday commands without a model (DESIGN.md §3.13): chrono-node reads dates, a few patterns read the intent.
// Anything unmatched falls through to the normal question path.
const chrono = require('chrono-node');

// Pulls the first date/time phrase out of text: { date, text-without-it } or { date: null }.
function extractWhen(text, now = new Date(), { morning = false } = {}) {
  text = holiday(dayOfMonth(text, now), now)
    .replace(/\b(?:end of (?:the )?(?:work ?)?day|eod|close of business|cob)\b/gi, 'at 5pm')
    .replace(/\b(\d+)\s*secs?\b/gi, '$1 seconds')
    // "at 9 tomorrow evening" is 9pm; chrono reads the 9 as morning and leaves "evening" in the title.
    .replace(/\b(1[01]|[1-9])(:\d{2})?(?!\s*(?:[ap]m?\b|:))((?:\s+(?:tomorrow|today))?)(?:\s+in the)?\s+(morning|afternoon|evening|night)\b/gi, (all, h, min = '', day, part) => `${h}${min}${/^morning$/i.test(part) ? 'am' : 'pm'}${day}`)
    // "in the evening" and "tmw" leave "the" or the abbreviation behind in the title.
    .replace(/\bin the (?=(?:morning|afternoon|evening)\b)/gi, '')
    .replace(/\b(?:tmw|tmr|tmrw|tmrrw|2morrow|2moro|tomorow|tommorow|tommorrow|tomorrrow)\b/gi, 'tomorrow')
    // chrono reads only "tomorrow" in "day after tomorrow", so the reminder would ring a day early.
    .replace(/\b(?:the )?day after tomorrow\b/gi, 'in 2 days')
    // "7:15a" and "5p" are common shorthand; chrono only reads "am" and "pm".
    .replace(/\b(\d{1,2}(?::\d{2})?)([ap])\b(?!\.)/gi, '$1$2m')
    // chrono reads "weekend" but leaves "on the" or "at the" behind in the title. "at 1730" is a 24-hour time, not a year.
    .replace(/\b(?:on|at) the weekend\b/gi, 'this weekend')
    .replace(/\b(at|by|until) ([01]\d|2[0-3])([0-5]\d)\b/gi, '$1 $2:$3')
    // "in 10 to check oven" is how people type minutes.
    .replace(/\bin (\d+)(?=\s+(?:to|and(?! a half)|so|that)\b|\s*$)/gi, 'in $1 minutes')
    .replace(/\b(quarter|half) (past|after) (\d{1,2})\b/gi, (all, part, _w, h) => `${h}:${part.toLowerCase() === 'half' ? '30' : '15'}`)
    .replace(/\bquarter to (\d{1,2})\b/gi, (all, h) => `${(Number(h) + 10) % 12 + 1}:45`)
    // "in 1h30" is hours and minutes, not "1h" and a stray "30".
    .replace(/\b(\d+)h(?:ours?|rs?)?\s*(\d{1,2})(?![\d:.]|\s*(?:am|pm|[ap]\b))(?:\s*m(?:in(?:ute)?s?)?\b)?/gi, '$1 hours $2 minutes')
    .replace(/\b(\d+) and a half (hour|minute|day|week)/gi, '$1.5 $2')
    .replace(/\ban? (hour|minute|day|week) and a half\b/gi, '1.5 $1s');
  // "the 5pm meeting at 4:30" holds two times; the one after a preposition is the reminder time.
  const parsed = chrono.parse(text, now, { forwardDate: true });
  const found = parsed.find((r) => /^(?:at|on|by|in|for)\s/i.test(r.text) || /\b(?:at|on|by|in|for)\s+$/i.test(text.slice(0, r.index))) || parsed[0];
  if (!found) return { date: null, rest: text.trim() };
  const rest = (text.slice(0, found.index) + text.slice(found.index + found.text.length))
    .replace(/\s+(at|on|by|for|in)\s*$/i, '')
    .replace(/^\s*(at|on|by|for|in)\s+/i, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
  const date = found.start.date();
  const DAY = 24 * 60 * 60 * 1000;
  // "at 5" with no am/pm means 5pm, the next sensible waking-hours time. chrono may already have pushed 5am to
  // tomorrow, so after switching to pm, pull it back to today if today's 5pm is still ahead.
  // An alarm for "6:45" is never 6:45pm, so alarms skip this, and neither is "midnight".
  if (!morning && !/midnight/i.test(found.text) && !found.start.isCertain('meridiem') && found.start.isCertain('hour') && date.getHours() < 7) {
    date.setHours(date.getHours() + 12);
    if (!found.start.isCertain('day') && !found.start.isCertain('weekday') && date.getTime() - DAY > now.getTime()) date.setTime(date.getTime() - DAY);
  }
  // At 10am, "remind me at 8" can't mean 8am today and chrono pushes it to tomorrow; tonight's 8pm is what was meant.
  if (!morning && !found.start.isCertain('meridiem') && found.start.isCertain('hour') && !found.start.isCertain('day') && !found.start.isCertain('weekday')
    && date.getHours() >= 7 && date.getHours() < 12 && date.getTime() - DAY < now.getTime()) {
    const evening = new Date(date.getTime() - DAY + 12 * 60 * 60 * 1000);
    if (evening > now) date.setTime(evening.getTime());
  }
  // "morning" is 6am in chrono; 9am is a kinder reminder time.
  if (/morning/i.test(found.text) && !found.start.isCertain('hour')) date.setHours(9, 0, 0, 0);
  // chrono keeps the current time of day for a bare "tomorrow" or "in 2 days", so a reminder typed at 1am would ring at 1am.
  if (/^(?:tomorrow|in 2 days)$/i.test(found.text.trim()) && !found.start.isCertain('hour')) date.setHours(9, 0, 0, 0);
  if (date < now && !found.start.isCertain('day')) date.setTime(date.getTime() + DAY);
  return { date, rest, end: found.end ? found.end.date() : null };
}

// chrono does not read "on the 1st" or "the 15th"; rewrite it to the next such day as "Nov 1".
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
function dayOfMonth(text, now) {
  // "the 1st of next month" names its month, so "of next month" must not stay behind in the title.
  text = text.replace(/\b(?:on )?the (\d{1,2})(?:st|nd|rd|th) of (this|next) month\b/i, (all, d, which) => {
    const c = new Date(now.getFullYear(), now.getMonth() + (/next/i.test(which) ? 1 : 0), Number(d));
    return c.getDate() === Number(d) ? `${MONTHS[c.getMonth()]} ${Number(d)} ${c.getFullYear()}` : all;
  });
  // "the 3rd of march" names its month; chrono reads "3rd of march" but would leave "the" in the title.
  text = text.replace(/\b(?:on )?the (\d{1,2}(?:st|nd|rd|th) of [a-z]{3,9})\b/i, (all, rest) => (/of (?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)/i.test(rest) ? rest : all));
  return text.replace(/\b(?:on )?the (\d{1,2})(?:st|nd|rd|th)\b/i, (all, d) => {
    const day = Number(d);
    for (let i = 0; i < 13 && day >= 1; i++) {
      const c = new Date(now.getFullYear(), now.getMonth() + i, day);
      if (c.getDate() === day && (i > 0 || day >= now.getDate())) return `${MONTHS[c.getMonth()]} ${day}`;
    }
    return all;
  });
}

// chrono does not know holidays. Only "on <holiday>" and "for <holiday> to ..." are rewritten, so "buy christmas gifts" keeps its title.
const HOLIDAYS = { '(?:christmas|xmas) eve': [11, 24], '(?:christmas|xmas)': [11, 25], 'new year\'?s eve': [11, 31], 'new year\'?s day': [0, 1], halloween: [9, 31], 'valentine\'?s day': [1, 14] };
function holiday(text, now) {
  return text.replace(new RegExp(`\\b(?:on|for(?= (?:${Object.keys(HOLIDAYS).join('|')}) to\\b)) (${Object.keys(HOLIDAYS).join('|')})\\b`, 'i'), (all, name) => {
    const [month, day] = HOLIDAYS[Object.keys(HOLIDAYS).find((k) => new RegExp(`^${k}$`, 'i').test(name))];
    const d = new Date(now.getFullYear(), month, day, 12);
    if (d < now) d.setFullYear(d.getFullYear() + 1);
    return `${MONTHS[month]} ${day} ${d.getFullYear()}`;
  });
}

const tidy = (s) => s.replace(/^[\s,:\u2013\u2014-]+|[\s,.!?]+$/g, '');

// Speech-to-text writes numbers as words ("at five thirty", "in twenty minutes"); chrono needs digits.
const UNITS_WORDS = { zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19 };
const TENS_WORDS = { twenty: 20, thirty: 30, forty: 40, fifty: 50 };
const NUMBER = new RegExp(`\\b(?:(${Object.keys(TENS_WORDS).join('|')})(?:[-\\s](${Object.keys(UNITS_WORDS).slice(1, 10).join('|')}))?|(${Object.keys(UNITS_WORDS).join('|')}))\\b`, 'gi');
function normalizeSpoken(text) {
  let out = text.replace(/\bo'?clock\b/gi, '').replace(/[.!?]+$/, '');
  out = out.replace(NUMBER, (m, tens, unit, single) => String(tens ? TENS_WORDS[tens.toLowerCase()] + (unit ? UNITS_WORDS[unit.toLowerCase()] : 0) : UNITS_WORDS[single.toLowerCase()]));
  // "at 5 30" → "at 5:30"
  out = out.replace(/\b(at|by|until)\s+(\d{1,2})\s+(\d{2})\b/gi, (m, prep, h, mm) => `${prep} ${h}:${mm}`);
  return out.replace(/\s{2,}/g, ' ').trim();
}

// Politeness doesn't change the command: "please remind me…", "can you open Spotify", "…, thanks".
function stripPoliteness(input) {
  return String(input).trim()
    .replace(/^(?:(?:hey|ok|okay) )?loon[,\s]+(?=\S)/i, '')
    .replace(/^(?:(?:hey|ok|okay) )?(?:loon[,\s]+)?(?:(?:please|pls|plz|can you|could you|would you|will you)\s+)+/i, '')
    .replace(/^(?:(?:i (?:want|need|would like)|i'?d like) you to|you (?:should|must|need to|have to|ought to|can|could|may|will|better|gotta)(?: also)?|you['’](?:ll|d better)(?: also)?|(?:from now on|also|and|oh and|btw),?)\s+(?=(?:always )?(?:remember|forget|memori[sz]e)\b)/i, '')
    .replace(/[,\s]+(?:please|pls|plz|thanks|thank you)[.!?]*$/i, '')
    // Typed "remeber" or "rember" would otherwise reach the model, which may claim it saved the fact.
    .replace(/^(?:remeber|rember|remmeber|remembr|rememeber)\b/i, 'remember')
    .trim();
}

function parseCommand(input, now = new Date()) {
  const text = stripPoliteness(input);
  let m;
  // "what did you say about it" refers to the chat, not to a topic in the history.
  if (/^what (?:did|have) (?:you|we|i) (?:say|said|tell|told|talk|talked|discuss|discussed)(?: me)? (?:about|on) (?:it|that|this|them|those|these)\??$/i.test(text)) return null;
  // Before the timer rules below, which would read "stop the focus timer" as a timer and give up.
  if (/^(?:(?:stop|end|cancel|exit|quit|disable|leave)|(?:turn|switch) off) (?:the )?focus(?: mode| timer| session)?$|^focus(?: mode| timer| session)? off$|^(?:dnd|do not disturb|don'?t disturb(?: me)?)(?: mode)? off$|^(?:(?:turn|switch) off|stop|end|disable) (?:dnd|do not disturb|don'?t disturb)(?: mode)?$/i.test(text)) return { action: 'focus', minutes: 0 };
  // "don't disturb me for 30 minutes" is how people ask for focus mode.
  if ((m = text.match(/^(?:(?:do not|don'?t) disturb(?: me)?|dnd|(?:be )?quiet(?: mode)?)(?: for)? (?!(?:me|mode)$)(.+)$/i))) return parseCommand(/^(?:until|till|til) /i.test(m[1]) ? `focus ${m[1]}` : `focus for ${m[1]}`, now);
  // Loon has no alarm clock of its own. Timers, alarms and "wake me" become Reminders, which the confirm card names.
  // Loon cannot cancel a Reminder it made, so "cancel the 5 minute timer" must not start another one.
  if (/^(?:cancel|stop|end|pause|delete|remove|clear|kill|reset) /i.test(text) && /\b(?:timers?|countdowns?)\b/i.test(text)) return null;
  // "egg timer 5 minutes" names the timer before its length.
  if ((m = text.match(/^(?:set |start )?(?:an? )?(?!(?:an?|the|my|set|start) )([a-z]+) timer (?:for |of )?(\d.*)$/i))) {
    const { date } = extractWhen(`in ${m[2].replace(/^\d+$/, '$& minutes')}`, now);
    return date > now ? { action: 'reminder', title: `Timer is up for ${m[1]}`, when: date } : null;
  }
  if ((m = text.match(/^(?:set |start )?(?:an? )?(?:timer|countdown)(?: for| of)? (?:in )?(.+)$/i)) || (m = text.match(/^(?:set |start )?(?:an? )?(.+?)[\s-](?:timer|countdown)(?: for (.+))?$/i))) {
    // "timer 1h30" and "timer 5" (minutes) are how people type it.
    const length = m[1].replace(/^in /i, '').replace(/^(\d+):(\d{2})$/, '$1 minutes $2 seconds').replace(/^(\d+)$/, '$1 minutes').replace(/^(\d+(?:\.\d+)?)-(second|minute|hour)s?$/i, '$1 $2s');
    const { date } = extractWhen(`in ${length}`, now);
    return date > now ? { action: 'reminder', title: m[2] ? `Timer is up for ${tidy(m[2])}` : 'Timer is up', when: date } : null;
  }
  if ((m = text.match(/^(?:(?:set |make )?(?:(?:an?|my) )?alarm(?: clock)?(?: for| at| to)?|wake me(?: up)?) (.+)$/i))) {
    const { date } = extractWhen(m[1].replace(/^(\d{1,2})$/, 'at $1'), now, { morning: true });
    return date ? { action: 'reminder', title: 'Wake up', when: date } : null;
  }
  if ((m = text.match(/^(?:(?:set|create|add|make)(?: me)? (?:an? )?)?reminder(?: for| to| about|:)?\s+(.+)$/i))) return parseCommand(`remind me ${m[1]}`, now);
  // "show me what I asked about css" and "remind me what we discussed about docker" want the history too.
  if (/^what (?:did|was) (?:i|we) just (?:ask(?: you)?|say|said)\??$/i.test(text)) return { action: 'recall', query: '' };
  if ((m = text.match(/^(?:show|tell|remind|find|remember)(?: me)?(?: of)? (?:what|(?:the|that|a) (?:question|thing|chat|conversation)(?: that)?) (?:i|we) (?:asked|searched(?: for)?|looked up|read|talked|chatted|discussed|said)(?: about| on| for)? (.+?)\??$/i)) || (m = text.match(/^what did (?:we|i) (?:say|talk|chat|discuss)(?: about| on) (.+?)\??$/i)) || (m = text.match(/^what (?:did|have) you (?:tell|told|say|said)(?: me)?(?: (?:last time|earlier|before|yesterday))?(?: about| on) (.+?)\??$/i)) || (m = text.match(/^(?:what was )?that thing (?:i|we) (?:asked|looked up|searched(?: for)?|talked|discussed)(?: you)?(?: about| on| for)? (.+?)\??$/i)) || (m = text.match(/^(?:recent|past|previous|old) (?:questions|searches|lookups|chats|conversations) (?:about|on|for) (.+?)\??$/i)) || (m = text.match(/^recall:? (.+?)\??$/i))) return { action: 'recall', query: recallQuery(m[1]) };
  // "remember when I asked about kafka" is a question about the past. Without this it saved a memory.
  if ((m = text.match(/^remember when (?:i|we) (?:asked|searched(?: for)?|looked up|talked|chatted|discussed|said)(?: you)?(?: about| on| for)? (.+?)\??$/i))) return { action: 'recall', query: recallQuery(m[1]) };
  if ((m = text.match(/^(?:did we|have we) (?:ever )?(?:talk(?:ed)?|chat(?:ted)?|discuss(?:ed)?) (?:about |on )?(.+?)(?: before)?\??$/i))) return { action: 'recall', query: recallQuery(m[1]) };
  // The model cannot reopen a chat, so say where Continue lives instead of letting it promise to.
  if (/^(?:continue|resume|reopen|re-open|go back to|pick up) (?:my |our |the )?(?:last|latest|previous|recent|old|earlier) (?:chat|conversation)\??$/i.test(text)) return { action: 'recall', query: '', resume: true };
  if (/^(?:continue|resume|carry on|pick (?:it )?up|go back)(?: from)? where (?:we|i) (?:left off|stopped)\??$/i.test(text)) return { action: 'recall', query: '', resume: true };
  // "continue the docker chat" names the chat by topic; the history search finds it.
  if ((m = text.match(/^(?:continue|resume|reopen|re-open|go back to|pick up) (?:my |our |the )(?!(?:last|latest|previous|recent|old|earlier)\b)(.+?) (?:chat|conversation)\??$/i))) return { action: 'recall', query: recallQuery(m[1]), resume: true };
  // "open the docker chat" names a saved chat, not an app called "docker chat".
  if ((m = text.match(/^open (?:my |our |the )(?!(?:last|latest|previous|recent|old|earlier)\b)(.+?) (?:chat|conversation)\??$/i))) return { action: 'recall', query: recallQuery(m[1]), resume: true };
  if ((m = text.match(/^(?:let'?s )?(?:continue|resume|reopen|re-open|go back to|pick up|back to) (?:my |our |the )?(?:(?:last|latest|previous|recent|old|earlier) )?(?:chat|conversation) (?:about|on|regarding) (.+?)\??$/i))) return { action: 'recall', query: recallQuery(m[1]), resume: true };
  if ((m = text.match(/^(?:anything|something|stuff) (?:about|on) (.+?) in (?:my |the )?history\??$/i))) return { action: 'recall', query: recallQuery(m[1]) };
  if ((m = text.match(/^what (?:questions|chats|conversations|searches) (?:did|have) (?:i|we) (?:ask|had?|search|look up)(?:ed)?(?: you)? (?:about|on|for) (.+?)\??$/i))) return { action: 'recall', query: recallQuery(m[1]) };
  if (/^(?:what (?:were|are) we (?:talking|chatting|discussing)(?: about)?|(?:what was )?(?:the )?(?:last|latest) thing (?:we|i) (?:talked|chatted|discussed|spoke)(?: about)?)(?: (?:today|yesterday|earlier|lately|recently|last (?:week|month)))?\??$/i.test(text)) return { action: 'recall', query: '' };
  // "find the chat where we talked about spring boot" and "any chats about python" are history searches, not file searches.
  if ((m = text.match(/^(?:find|pull up|show me) (?:the |that |my )?(?:chat|conversation|question) (?:where|in which|when) (?:i|we) (?:asked|talked|chatted|discussed|spoke)(?: you)?(?: about| on)? (.+?)\??$/i)) || (m = text.match(/^(?:any|got any|do i have any) (?:chats?|conversations?|questions?|searches) (?:about|on|for) (.+?)\??$/i))) return { action: 'recall', query: recallQuery(m[1]) };
  // "remind me what I asked" wants the history, not a reminder titled "what I asked".
  if (/^remind me (?:of )?what (?:i|we) (?:asked|searched(?: for)?|looked up|discussed|talked(?: about)?|chatted(?: about)?)(?: you)?\??$/i.test(text)) return { action: 'recall', query: '' };
  if (/^remind me (?:of )?what (?:we|i) (?:were|was) (?:talking|chatting|discussing)(?: about)?\??$/i.test(text)) return { action: 'recall', query: '' };
  // "in 10 minutes remind me to stretch" puts the time first. Only a head that is purely a time counts.
  if ((m = text.match(/^(.+?),?\s+remind ?me (?:to |about )?(.+)$/i)) && !extractWhen(m[1], now).rest && extractWhen(m[1], now).date) return parseCommand(`remind me to ${m[2]} ${m[1]}`, now);
  // "ping me in 20 min to leave" is a reminder. Without a time ("notify me when it ships") Loon can't watch for it, so it is left alone.
  if ((m = text.match(/^(?:ping|alert|notify|nudge|buzz) me (.+)$/i)) && extractWhen(m[1], now).date) return parseCommand(`remind me ${m[1]}`, now);
  if ((m = text.match(/^remind ?(?:me|myself) (?:to |about |of )?(.+)$/i))) {
    const { date, rest } = extractWhen(m[1], now);
    // "remind me tomorrow to buy milk" and "next friday about the dentist" leave the "to"/"about" in front of the task.
    // "remind me on friday" has no task; a reminder titled "on friday" would be noise.
    // "remind me about this tomorrow" has no task text either; "this" alone says nothing when the reminder fires.
    const task = tidy(rest.replace(/^(?:to|about|of|that)\s+/i, ''));
    const title = task && !/^(?:this|that|it|again)$/i.test(task) ? task : (date ? 'Reminder' : tidy(m[1]));
    // A time already gone ("yesterday", "last friday") would fire at once or never; leave it blank so the card shows "no time".
    return /^(?:to|about|of)$/i.test(title) ? null : { action: 'reminder', title, when: date && date > now ? date : null };
  }
  // "calendar: gym tomorrow 6am", "event: ..." and "new event ..." name the event without a verb.
  if ((m = text.match(/^(?:(?:add|create|schedule|put|book|set up|block off) (?:an? )?|new (?=event|meeting|appointment)|(?:calendar|event):\s*|calendar event\s+)(.+)$/i))) {
    // "for 30 minutes" is a length; chrono would read it as a start time ("in 30 minutes").
    let length = null;
    const lead = m[1].replace(/^(?:an? )?(\d+(?:\.\d+)?|an?)[ -]?(hours?|hrs?|h|minutes?|mins?)(?:[ -]long)? (?=\w)/i, (all, n, unit) => {
      length = (/^an?$/i.test(n) ? 1 : Number(n)) * (/^h/i.test(unit) ? 60 : 1) * 60 * 1000;
      return '';
    });
    const withoutLength = lead.replace(/\s+for (an?|\d+(?:\.\d+)?)\s*(hours?|hrs?|h|minutes?|mins?)\b/i, (all, n, unit) => {
      length = (/^an?$/i.test(n) ? 1 : Number(n)) * (/^h/i.test(unit) ? 60 : 1) * 60 * 1000;
      return '';
    });
    const { date, rest, end } = extractWhen(withoutLength, now);
    if (date) {
      // "a meeting on my calendar called standup" is named standup, and "flight to nyc on jan 3 to my calendar" leaves a dangling "on".
      const title = tidy(rest.replace(/\s*\b(?:to|on|in) (?:my )?calendar\b\s*/i, ' ').replace(/^(?:an? )?(?:calendar )?event:?\s+/i, '').replace(/^(?:(?:an? )?(?:meeting|event|call|appointment) )?(?:called|named|titled) /i, '').replace(/\s+(?:at|on|by|for|in|to)\s*$/i, ''));
      return { action: 'event', title: title || 'Event', start: date, end: end || new Date(date.getTime() + (length || 60 * 60 * 1000)) };
    }
  }
  if (/^(?:(?:show|list|open|pull up)(?: me)? |what(?:'?s| is) in )?(?:my )?(?:(?:recent|past|previous|old) (?:questions|searches|lookups|history|chats|conversations)|(?:(?:chat|conversation|search|question) )?history(?: of (?:my )?(?:questions|searches|chats|conversations))?|recent activity)\??$/i.test(text) || /^(?:show|list)(?: me)? (?:my )?(?:questions|searches|chats|conversations) from (?:today|yesterday|last (?:week|month))\??$/i.test(text) || /^(?:(?:what(?:'?s| is| was| were| are)?|show me|show|pull up) )?(?:my (?:(?:last|latest|recent|previous)(?: \d+)? )?|(?:last|latest|recent|previous)(?: \d+)? )(?:questions?|searches|lookups?|history)\??$/i.test(text) || /^(?:what(?:'?s| is| was) )?(?:my |the )?(?:last|latest|previous) (?:thing i (?:asked(?: you)?|searched(?: for)?|looked up)|search|question|lookup)\??$/i.test(text) || /^(?:show me |tell me )?what (?:(?:have|did) )?i (?:been )?(?:ask(?:ed)?|asking|look(?:ed|ing)? up|search(?:ed|ing)?|google[d]?|googling)(?: you| for)*(?: (?:so far|lately|recently|earlier|today|yesterday|last (?:week|month|time)))?\??$/i.test(text) || /^(?:(?:look (?:at|through)|go (?:through|over)|show(?: me)?) )(?:my |our )?(?:past|previous|old|earlier) (?:questions|chats|conversations|searches)\??$/i.test(text) || /^show(?: me)? (?:my )?(?:chat |conversation |search )?history from (?:today|yesterday|last (?:week|month))\??$/i.test(text) || /^(?:show(?: me)?|tell me) everything i (?:asked|searched)(?: (?:today|yesterday|earlier|lately|recently|so far))?\??$/i.test(text) || /^what (?:did|have) we (?:talk(?:ed)?|chat(?:ted)?|discuss(?:ed)?)(?: about)?(?: (?:today|yesterday|earlier|lately|recently|last (?:week|month)))?\??$/i.test(text)) return { action: 'recall', query: '' };
  // "my chats", "show my last 3 chats" and "chats from last week" list the history; the model cannot see past chats.
  if (/^(?:(?:show|list|pull up)(?: me)? )?my (?:(?:last|latest|recent|previous) )?(?:\d+ )?(?:(?:last|latest|recent|previous) )?(?:questions|searches|chats|conversations)\??$/i.test(text) || /^(?:(?:show|list)(?: me)? )?(?:my )?(?:chats|conversations|questions|searches) (?:from |on )?(?:today|yesterday|(?:this|last) (?:week|month)|(?:mon|tues|wednes|thurs|fri|satur|sun)day)\??$/i.test(text)) return { action: 'recall', query: '' };
  // "what was my first question" wants the oldest entries; the model cannot see past chats and would invent one.
  if (/^(?:(?:what|wat) (?:was|is) )?(?:my|the) (?:first|earliest|oldest) (?:question|search|thing i (?:asked(?: you)?|searched(?: for)?|looked up))\??$/i.test(text)) return { action: 'recall', query: '', oldest: true };
  // Looser wordings of the same ask: "wat did i ask", "what did you tell me earlier", "repeat my last question", "last conversation".
  if (/^(?:recall|(?:what|wat|wut) did (?:i|you) (?:ask|say|tell me|told me)(?: you| me)?(?: (?:earlier|before|last time|yesterday|today))?|(?:repeat|show|pull up|open)(?: me)?(?: my| our)? (?:last|latest|previous) (?:question|chat|conversation|search)|(?:show me |pull up |open )?(?:my |our )?(?:last|latest|previous) (?:chat|conversation)|show me (?:my|our) (?:chats|conversations))\??$/i.test(text)) return { action: 'recall', query: '' };
  if ((m = text.match(/^(?:open(?: up)?|launch|fire up|boot up|start up|bring up) (.+)$/i))) {
    // "the Calculator app" is a name macOS doesn't know. Files like "notes.txt" and "Node.js" are not websites.
    const raw = tidy(m[1].replace(/(?:\s*(?:\p{Extended_Pictographic}|\uFE0F))+$/u, '').replace(/ (?:for me|now|right now|real quick|quickly|asap)$/i, '')).replace(/^(["'“‘])(.+)["'”’]$/, '$2').replace(/^(?:the|my) /i, '');
    const target = raw.replace(/ app$/i, '').replace(/^(["'“‘])(.+)["'”’]$/, '$2').replace(/^(?!web )(\w+) browser$/i, '$1').replace(/^(\w+) window$/i, '$1');
    // Two-step requests ("open youtube and search cats") are not an app name, so the chat gets them.
    if (!target || /(?:,| and| then| &) (?:then )?(?:search|go|message|text|play|type|write|send|find|look|click|show|make|create|start|open|launch|take|ask|check)\b/i.test(target)) return null;
    if (/^(?:https?:\/\/)?(?:localhost|\d{1,3}(?:\.\d{1,3}){3})(?::\d+)?(?:\/\S*)?$/i.test(target)) return { action: 'open', target: /^https?:/i.test(target) ? target : `http://${target}`, kind: 'url' };
    if (/^(?:it|that|this|them)(?: \w+)?$/i.test(target)) return null;
    // mailto:, file: and friends are not apps or websites, and "the trash" or "home folder" have no app to launch.
    if (/^(?!https?:)[a-z][a-z0-9+.-]*:\/?\/?/i.test(target) && !/^[\w.-]+:\d+/.test(target) || /^(?:trash|bin|home(?: folder| directory)?)$/i.test(target)) return null;
    // Not app names: "a new tab", "the file report.pdf", "the link", and two apps in one request. The chat explains what Loon can open.
    if (/^(?:an? |file |link$|app$|page$|website$|site$)| (?:and|&) /i.test(target)) return null;
    // "maps for pizza" and "chrome incognito" are an app plus a request, not an app name, so `open -a` would fail after the confirm card.
    if (/ (?:for |with |in |to |at |on |from )\S| (?:incognito|private)$/i.test(target)) return null;
    // "settings" is not an app name on macOS, and a pane like "wifi settings" has no app to launch, so the chat explains.
    if (/^.+ settings$/i.test(target) && !/^system settings$/i.test(target) || /^(?:wi-?fi|bluetooth|vpn|network|sound|battery|displays?|trackpad|keyboard|notifications)$/i.test(target)) return null;
    const alias = { settings: 'System Settings', 'system settings': 'System Settings', 'system preferences': 'System Settings', preferences: 'System Settings', vscode: 'Visual Studio Code', code: 'Visual Studio Code', vs: 'Visual Studio Code', 'vs code': 'Visual Studio Code', email: 'Mail', calc: 'Calculator', 'task manager': 'Activity Monitor', keychain: 'Keychain Access', cmd: 'Terminal', 'command prompt': 'Terminal', explorer: 'Finder', 'control panel': 'System Settings', notepad: 'TextEdit', chrome: 'Google Chrome', edge: 'Microsoft Edge', word: 'Microsoft Word', 'ms word': 'Microsoft Word', 'microsoft word': 'Microsoft Word', excel: 'Microsoft Excel', 'ms excel': 'Microsoft Excel', powerpoint: 'Microsoft PowerPoint', 'ms powerpoint': 'Microsoft PowerPoint', outlook: 'Microsoft Outlook', teams: 'Microsoft Teams', 'ms teams': 'Microsoft Teams', 'ms outlook': 'Microsoft Outlook', quicktime: 'QuickTime Player', imessage: 'Messages', 'apple music': 'Music', itunes: 'Music', 'docker desktop': 'Docker', browser: 'Safari', 'web browser': 'Safari', iterm: 'iTerm' }[target.toLowerCase()];
    if (alias) return { action: 'open', target: alias, kind: 'app' };
    // A bare "music" means the Music app, the folder needs "folder" or a path.
    if (/^music$/i.test(target)) return { action: 'open', target, kind: 'app' };
    const folder = target.match(/^(?:~\/|(?:my )?(?:the )?)(downloads|documents|desktop|pictures|movies|music|applications)(?: folder)?$/i);
    if (folder && raw === target) return { action: 'open', target: `~/${folder[1][0].toUpperCase()}${folder[1].slice(1).toLowerCase()}`.replace('~/Applications', '/Applications'), kind: 'folder' };
    // These are websites with no Mac app, so `open -a` would only fail after the confirm card.
    const site = { gmail: 'mail.google.com', youtube: 'www.youtube.com', netflix: 'www.netflix.com', 'google drive': 'drive.google.com', drive: 'drive.google.com', 'google meet': 'meet.google.com', 'google sheets': 'sheets.google.com', 'google slides': 'slides.google.com', 'google photos': 'photos.google.com', 'google docs': 'docs.google.com', 'google maps': 'maps.google.com', 'google calendar': 'calendar.google.com', reddit: 'www.reddit.com', twitter: 'x.com', instagram: 'www.instagram.com', facebook: 'www.facebook.com', linkedin: 'www.linkedin.com', amazon: 'www.amazon.com', wikipedia: 'www.wikipedia.org', wiki: 'www.wikipedia.org', github: 'github.com', stackoverflow: 'stackoverflow.com', 'stack overflow': 'stackoverflow.com', chatgpt: 'chatgpt.com', google: 'www.google.com', bing: 'www.bing.com', duckduckgo: 'duckduckgo.com', 'duck duck go': 'duckduckgo.com', quora: 'www.quora.com', imdb: 'www.imdb.com', twitch: 'www.twitch.tv', tiktok: 'www.tiktok.com', pinterest: 'www.pinterest.com', ebay: 'www.ebay.com', paypal: 'www.paypal.com', yt: 'www.youtube.com', insta: 'www.instagram.com', ig: 'www.instagram.com', fb: 'www.facebook.com' }[target.toLowerCase()];
    if (site) return { action: 'open', target: `https://${site}`, kind: 'url' };
    // A link with a space in it, or a dotfile like ".env", is not something Loon can launch.
    if (/^https?:\/\/\S*\s|^\./i.test(target)) return null;
    // Paths and file names aren't apps either, and Loon doesn't open files it can't name safely.
    if (/^[/~]|^[\w. -]+\.(?:js|ts|txt|md|py|json|java|pdf|png|jpe?g|csv|zip|docx?|xlsx?|html?|dmg|sh|app)$/i.test(target)) return null;
    const isUrl = /^(https?:\/\/)?[\w-]+(\.[\w-]+)+([/?#]\S*)?$/i.test(target) && (/^https?:|[/?#]|^www\./i.test(target) || !/\.(?:js|ts|txt|md|py|json|java|pdf|png|jpe?g|csv|zip|docx?|xlsx?|html?)$|^v?\d+(?:\.\d+)+$/i.test(target) || /^\d+(?:\.\d+){3}$/.test(target));
    return { action: 'open', target: isUrl && !/^https?:/i.test(target) ? `https://${target}` : target, kind: isUrl ? 'url' : 'app' };
  }
  if ((m = text.match(/^(?:(?:search|look (?:through|in)|find in|pull up)(?: my)? history(?: for)?|(?:(?:show|pull up)(?: me)? )?(?:my )?(?:(?:chat|conversation|search) )?history (?:for|on|about)) (.+?)\??$/i)) || (m = text.match(/^(?:find|search for|look for|look up) (.+?) in (?:my )?history\??$/i))) return { action: 'recall', query: recallQuery(m[1]) };
  // "show my chats about python" lists the history; without "my" "show questions about python" is a quiz ask.
  if ((m = text.match(/^(?:show|list)(?: me)? (?:my|our) (?:chats|conversations|searches|questions) (?:about|on|for) (.+?)\??$/i))) return { action: 'recall', query: recallQuery(m[1]) };
  // "chats about python" and "what was that thing about css" have no other meaning than a history search.
  if ((m = text.match(/^(?:(?:show|list)(?: me)? (?:my |our |the )?)?(?:chats|conversations) (?:about|on|for) (.+?)\??$/i)) || (m = text.match(/^what was that (?:thing|chat|conversation) (?:about|on) (.+?)\??$/i))) return { action: 'recall', query: recallQuery(m[1]) };
  if (/^(?:show|list|open|pull up)(?: me)? (?:(?:my|our) )?(?:older|earlier|old|yesterday'?s|today'?s) (?:chats|conversations|questions|searches)\??$/i.test(text)) return { action: 'recall', query: '' };
  // "find my chat about docker" and "history docker" are history searches, not file searches.
  if ((m = text.match(/^(?:find|search for|search|look for|pull up)(?: me)?(?:(?: my| our| the| that| a) (?:chats?|conversations?|questions?|searches)| (?:chats?|conversations?|questions|searches)) (?:about|on|for|with|regarding) (.+?)\??$/i)) || (m = text.match(/^what was (?:that|the) (?!(?:thing|stuff|question|chat|conversation|search|one|last|first|next|time)\b)(\w+(?: \w+)?) (?:i|we) (?:looked up|searched(?: for)?|asked(?: you)? about|read about)\??$/i)) || (m = text.match(/^(?:what(?:'?s| is) )?(?:in )?my (?:chat |conversation |search )?history (?:about|on|for) (.+?)\??$/i)) || (m = text.match(/^history (?!(?:please|thanks|thank you|of|is|was|and|in|the|class|books?)\b)(?:(?:for|on|about) )?(.+?)\??$/i))) return { action: 'recall', query: recallQuery(m[1]) };
  if ((m = text.match(/^(?:(?:show|find|look up|pull up)(?: me)? )?(?:(?:my |all my )(?:past|previous|recent) (?:searches|questions|lookups)|everything i (?:asked|searched|looked up)) (?:about|for|on) (.+?)\??$/i))) return { action: 'recall', query: recallQuery(m[1]) };
  // Notes Loon saved. "open my notes" still means the Notes app, so only show, list, read and search words count here.
  if (/^(?:(?:show|list|read|pull up)(?: me)?(?: all)?|what(?:'?s| is) in|what notes (?:do i|have i got|did i (?:save|write))(?: have)?)(?: my| the)?(?: (?:saved|recent|latest))? notes\??$|^what notes do i have\??$/i.test(text)) return { action: 'notes', query: '' };
  if ((m = text.match(/^(?:find|search|look (?:through|in)|search through)(?: for)?(?: in)? (?:my )?notes? (?:for|about|on) (.+?)\??$|^(?:find|search for|look for)(?: me)? (?:my|the) notes? (?:for|about|on) (.+?)\??$/i))) return { action: 'notes', query: tidy(m[1] || m[2]) };
  if (!/^find my (?:question|search)\b/i.test(text) && (m = text.match(/^(?:find|search for|look for|where is|where's)(?: my)? (.+?)(?: files?)?\??$/i))) {
    return { action: 'find', query: tidy(m[1]) };
  }
  if ((m = text.match(/^(?:where did i leave off|what was i (?:working on|doing)|catch me up)(?: (?:in|on|with) (.+?))?\??$/i))) {
    return { action: 'briefing', project: m[1] ? tidy(m[1]) : null };
  }
  if (/^(?:show |list )?my projects\??$/i.test(text)) return { action: 'briefing', project: null };
  if (/^(?:what do (?:you|u) (?:know|remember) about|what have you (?:learned|learnt) about) (?:me|myself)(?: (?:so far|then))?[?!.]*$/i.test(text) || /^what (?:have|did) i (?:told|tell) you(?: so far)?[?!.]*$/i.test(text) || /^what do (?:you|u) remember[?!.]*$/i.test(text) || /^(?:what(?:'?s| is) (?:in|saved in|stored in) (?:your|my) memor(?:y|ies)|(?:show|list|open) (?:me )?(?:my |your )?(?:memory|memories|saved facts)|what (?:have|did) you (?:saved?|stored?|remembered?)(?: about me)?)\??$/i.test(text)) return { action: 'recall', facts: true };
  if ((m = text.match(/^(?:what do you (?:know|remember) about (?:my |the )?|do you (?:remember|know) (?:my |the ))(.+?)\??$/i))) return { action: 'recall', about: tidy(m[1]) };
  if ((m = text.match(/^what(?:'?s| is) my (name|diet|allerg(?:y|ies)|job|birthday|favou?rite \w+)\??$/i))) return { action: 'recall', about: m[1].toLowerCase() };
  if (/^what (?:did|have) i (?:ask(?:ed)?|look(?:ed)? up|search(?:ed)?(?: for)?|do(?:ne)?) (?:today|recently|lately)\??$/i.test(text) || /^what (?:questions|things|searches) (?:did|have) i (?:ask(?:ed)?|search(?:ed)?(?: for)?|look(?:ed)? up) (?:today|yesterday|recently|lately|earlier|this (?:morning|afternoon|evening|week))\??$/i.test(text)) return { action: 'recall', query: '' };
  if ((m = text.match(/^(?:(?:what|wat|wut) (?:did|have) i (?:ask(?:ed)?|look(?:ed)? up|search(?:ed)?(?: for)?|google[d]?|read|learn(?:ed)?|find out)|when did i (?:ask|look up|read)|find my (?:question|search)) (?:about |on |for )?(.+?)\??$/i))) {
    return { action: 'recall', query: recallQuery(m[1]) };
  }
  if ((m = text.match(/^(?:did i|have i) (?:ever )?(?:look(?:ed)? up|search(?:ed)?(?: for)?|google[d]?|ask(?:ed)?(?: about)?|read about) (.+?)(?: before)?\??$/i))) {
    return { action: 'recall', query: recallQuery(m[1]) };
  }
  if ((m = text.match(/^run (?:the |my )?(?:shortcut )?(.+?)(?: shortcut)?$/i))) return { action: 'shortcut', name: tidy(m[1]) };
  // "add to my notes: dentist", "put eggs in my notes". A bare "this" or "it" means the selection, so it is left to the note chip.
  if ((m = text.match(/^(?:add|put|save|write)\s+(?:(?:(?:this |it )?(?:to|in|into|on)) (?:my |the )?notes?[:\s]+(.+)|(.+?) (?:to|in|into|on) (?:my |the )?notes?)$/i))) {
    const body = tidy(m[1] || m[2]);
    if (body && !/^(?:this|that|it|these|those)$/i.test(body)) return { action: 'note', text: body };
  }
  // A bare "note" needs a cue ("note: ...", "note that ..."), so "note taking tips" still goes to the model.
  if ((m = text.match(/^(?:(?:take|save|make|add|write|new) (?:a |this )?note(?: to self)?|jot (?:this )?down|write (?:this )?down|save this(?= *:)|note[sd]?(?= *:)|note(?= that\b| this\b| to self\b| down\b))(?:\s+(?:of|about|that|this|to self))?(?:\s+down)?[:\s]+(.+)$/i)) && !/^(?:that|this|of|to self|down)$/i.test(tidy(m[1])) && tidy(m[1])) return { action: 'note', text: tidy(m[1]) };
  // "remember to buy milk" is a to-do, so it becomes a reminder. A bare "remember to" or "remember me" saves nothing.
  if ((m = text.match(/^(?:remember|(?:do not|don'?t|never) (?:let me )?forget) to\s+(.+)$/i))) return parseCommand(`remind me to ${m[1]}`, now);
  if (/^(?:remember|(?:do not|don'?t|never) forget)(?: to| me| that| this)?[:,]?$/i.test(text)) return null;
  // "remember the milk" is a short noun phrase, so it is a to-do, not the fact "the milk".
  if ((m = text.match(/^(?:remember|(?:do not|don'?t|never) forget) ((?:the|a|an) \p{L}+(?: \p{L}+)?)$/iu)) && !/\b(?:is|are|was|were|am|has|have|had|will|means|does|do)\b/i.test(m[1])) return parseCommand(`remind me to get ${m[1]}`, now);
  // History is wiped in Settings only, like memory. Without this "forget my history" searched memories and the others reached the model, which might claim it cleared them.
  // Privacy mode is a Settings switch. Without this "stop remembering my stuff" reached the model, which might claim it had stopped.
  if (/^(?:(?:stop|quit) (?:remembering|saving|storing|keeping)(?: (?:anything|everything|(?:my )?(?:stuff|things|facts)))?(?: (?:about|on) me| of mine)?|(?:do not|don'?t|never) (?:remember|save|store|keep) (?:anything|everything)(?: (?:about|on) me)?(?: (?:from now on|anymore|any more|going forward))?|(?:turn|switch) (?:off|on) (?:your |my )?(?:memory|privacy mode)|(?:memory|privacy mode|private mode) (?:on|off)|(?:pause|disable) (?:your |my )?memory|(?:go|be|stay) private|(?:enable|start|use|turn on) (?:private|privacy) mode)[.!]?$/i.test(text)) {
    // "turn off privacy mode" and "turn on memory" ask for the opposite switch, so the reply must say which way to flip it.
    const off = /^(?:(?:turn|switch) off (?:your |my )?privacy mode|(?:privacy|private) mode off|(?:turn|switch) on (?:your |my )?memory)[.!]?$/i.test(text);
    return { action: 'forget', text: 'privacy', all: true, privacy: true, ...(off ? { off: true } : {}) };
  }
  // Notes are markdown files Loon never deletes itself. Without this "delete my notes" reached the model (or, with "forget", searched memories) and could claim it was done.
  if (/^(?:delete|remove|erase|forget|clear|wipe|trash|reset) (?:all |every )?(?:of )?(?:(?:my|the|your) )?(?:saved )?notes?(?: (?:about|on|for) .+)?$/i.test(text)) return { action: 'forget', text: 'notes', all: true, notes: true };
  if (/^(?:delete|remove|erase|forget|clear|wipe|reset) (?:all )?(?:of )?(?:my |the |your )?(?:(?:chat |conversation |search )?history|(?:chats|conversations|searches|questions|past (?:chats|conversations|questions))|(?:(?:last|latest|previous|recent|first) )(?:chat|conversation|search|question))$/i.test(text)) return { action: 'forget', text: 'history', all: true, history: true };
  if (/^(?:delete|remove|erase|forget|clear|wipe) (?:absolutely )?(?:everything|all|what) (?:that )?you (?:know|remember|have saved|saved)(?: (?:about|on) me)?$/i.test(text)) return { action: 'forget', text: 'everything', all: true };
  if ((m = text.match(/^(?:delete|remove|erase|clear) (?:the |my |your )?(?:memory|memories|saved facts?) (?:about|of|on) (.+)$/i)) && tidy(m[1])) return { action: 'forget', text: tidy(m[1]), all: false };
  if ((m = text.match(/^(?:delete|remove|erase|clear|take) (?!(?:all|everything)\b)(.+?) (?:out )?(?:of|from) (?:my |your |the )?(?:memory|memories)$/i)) && tidy(m[1])) return { action: 'forget', text: tidy(m[1]), all: false };
  if (/^(?:(?:delete|clear|wipe|erase|reset) (?:all )?(?:of )?(?:my |your |the )?(?:memory|memories)(?: (?:of|about|on) (?:me|myself))?|(?:delete|remove|erase|clear|wipe) (?:everything|all(?: of it)?) (?:out of|from) (?:my |your |the )?(?:memory|memories))$/i.test(text)) return { action: 'forget', text: 'everything', all: true };
  // "remember me as Sam" is a name, not the fact "me as Sam".
  if ((m = text.match(/^remember me as (\p{L}[\p{L}'-]*(?: \p{L}[\p{L}'-]*)?)$/iu))) return { action: 'remember', text: `Call me ${tidy(m[1])}` };
  if ((m = text.match(/^(?:(?:always )?remember|memori[sz]e|(?:do not|don'?t|never) forget|keep (?:that |this |it )?in mind|(?:save|add|put|store) (?:this |it )?(?:to|in|into) (?:my |your )?memory)(?: this)?[:,]?\s+(?:(?:about me )?that )?(.+)$/i)) && tidy(m[1]) && !(/\?$/.test(text) && /^(?:what|where|who|whom|why|how|whether|which)\b/i.test(tidy(m[1]))) && !/^(?:nothing|it|this|that|things?|stuff|for later|for next time|everything|all of (?:it|this)|me|us|you|(?:everything|anything|all) (?:that )?(?:i|we) (?:say|said|tell you|told you)|what (?:i|we) (?:just )?(?:said|told you)|the (?:last|previous) thing(?: i (?:said|told you))?)\??$/i.test(tidy(m[1]))) return { action: 'remember', text: tidy(m[1]) };
  // "save that I like dark mode to memory" puts the destination last.
  if ((m = text.match(/^(?:save|add|put|store) (?:that )?(.+?) (?:to|in|into) (?:my |your )?memory$/i)) && tidy(m[1])) return { action: 'remember', text: tidy(m[1]) };
  // "for the record I'm 30" states a fact about the user. Other FYIs ("fyi the meeting moved") are not saved.
  if ((m = text.match(/^(?:for the record|fyi|just so you know)[:,]?\s+((?:i|i'm|i’m|my|we|our)\s.+)$/i))) return { action: 'remember', text: tidy(m[1]) };
  if ((m = text.match(/^(.+?),?\s+(?:please )?remember (?:that|this|it)$/i)) && !/^(?:do not|don'?t|never|stop)$/i.test(tidy(m[1]))) return { action: 'remember', text: tidy(m[1]) };
  // "call me back" and "call me when you can" are not names. Only one or two plain words count.
  // "change my name to Sam" and "from now on my name is Sam" set the name too. Without this they reached the model, which could claim it was saved.
  if ((m = text.match(/^(?:(?:actually|from now on|going forward|in future),?\s+)?(?:(?:you can |you should |just )?call me|(?:change|update|set) my name to) (\p{L}[\p{L}'-]*(?: \p{L}[\p{L}'-]*)?)$/iu) || text.match(/^(?:from now on|going forward|in future),?\s+my name is (\p{L}[\p{L}'-]*(?: \p{L}[\p{L}'-]*)?)$/iu)) && !/^(?:back|later|maybe|tomorrow|tonight|today|now|soon|anytime|sometime|whenever|if|when|at|on|crazy|names)\b/i.test(m[1])) return { action: 'remember', text: `Call me ${tidy(m[1])}` };
  // "forget it" and "forget about it" are idioms, not a request to delete a memory.
  // "stop remembering that I like tea" and "erase what you know about my job" are forgets. Without this the model might claim it had forgotten.
  if ((m = text.match(/^(?:stop remembering|un-?remember|(?:delete|erase|remove|clear) what you (?:know|remember) about) (?:that )?(?!(?:anything|everything|me|my (?:stuff|things|facts))$)(.+)$/i)) && tidy(m[1])) return parseCommand(`forget ${tidy(m[1])}`, now);
  if ((m = text.match(/^(?:(?:you can|you may|feel free to) )?forget[:,]?\s+(?:that )?(.+)$/i)) && !/^(?:about )?(?:it|that|this|me not)$/i.test(tidy(m[1]))) {
    const all = /^(?:about )?(?:everything|all|all of it|it all)$/i.test(tidy(m[1])) || /^(?:everything|all) about (?:me|myself)$/i.test(tidy(m[1]));
    // "forget I'm vegetarian and remember I'm vegan" is a swap. Without the split the whole sentence was searched as one topic and nothing was saved.
    const swap = !all && tidy(m[1]).match(/^(.+?)[,;]?\s+(?:and |then |& )?(?:also )?remember (?:that )?(.+)$/i);
    if (swap && tidy(swap[1]) && tidy(swap[2])) return { action: 'forget', text: tidy(swap[1]).replace(/^about /i, ''), all: false, remember: tidy(swap[2]) };
    // "forget everything about pork" is one topic, not a wipe.
    const topic = tidy(m[1]).replace(/^(?:(?:everything|all) )?about (?=\S)/i, '').replace(/^what (?:i|we) (?:said|told you|mentioned) (?:about|on) (?=\S)/i, '').replace(/^what you (?:know|remember|have saved) (?:about|on) (?=\S)/i, '');
    // "forget what I asked today" means the chat history, not a saved fact.
    if (!all && /^(?:what (?:i|we) (?:asked|searched|looked up|talked|chatted|discussed)\b|(?:my|the) (?:(?:last|latest|recent|previous) )?(?:questions?|searches|chats?|conversations?)\b)/i.test(topic)) return { action: 'forget', text: 'history', all: true, history: true };
    // "forget me" or "forget the last thing" names nothing to match, so the action asks instead of reporting an empty search.
    const vague = !all && /^(?:me|myself|(?:the )?(?:last|previous) (?:thing|one)(?: (?:i|we) (?:said|told you))?|what (?:i|we) (?:just )?(?:said|told you)|i (?:just )?(?:said|told you)(?: that)?)$/i.test(topic);
    return vague ? { action: 'forget', text: topic, all: false, vague: true } : { action: 'forget', text: all ? tidy(m[1]) : topic, all };
  }
  if (/^(?:good morning|(?:what'?s|what is) (?:on )?my (?:day|schedule|agenda)(?: (?:like )?today)?|my day|plan my day|what do i have today)\??$/i.test(text)) return { action: 'today' };
  // Voice writes "focus for one hour" and "thirty minutes"; the rules below read digits.
  const spoken = /\b(?:focus|pomodoro)\b/i.test(text) ? normalizeSpoken(text) : text;
  // "focus until 3pm" and "dnd till noon" end at a clock time; the session length is the minutes from now.
  if ((m = spoken.match(/^focus(?: mode| timer| session)? (?:until|till|til) (.+)$/i))) {
    const { date } = extractWhen(`at ${m[1].replace(/^at /i, '')}`, now);
    return date && date > now ? { action: 'focus', minutes: Math.min(Math.ceil((date - now) / 60000), 240) } : null;
  }
  if ((m = spoken.match(/^(?:(?:help me|let me|i (?:want|need) to) )?(?:start (?:a )?)?focus(?: mode| timer| session)?(?: for)? (\d+(?:\.\d+)?|an?)\s*(m|mins?|minutes?|h|hrs?|hours?)?$/i)) || (m = spoken.match(/^(?:start |set )?(?:a |an )?(\d+(?:\.\d+)?)[\s-]*(m|mins?|minutes?|h|hrs?|hours?)? (?:focus(?: mode| timer| session)?|pomodoro)$/i)) || (m = spoken.match(/^(?:start |set )?(?:a )?pomodoro (\d+)\s*(m|mins?|minutes?)?$/i))) {
    const n = /^an?$/i.test(m[1]) ? 1 : Number(m[1]);
    if (/^an?$/i.test(m[1]) && !/^h/i.test(m[2] || '')) return null; // "focus a" is not a duration
    return { action: 'focus', minutes: Math.min(Math.round(n * (/^h/i.test(m[2] || '') ? 60 : 1)), 240) };
  }
  // Compound spans the single-number rule above cannot read: "half an hour", "an hour and a half", "1h30", "1 hour 15 min".
  if ((m = spoken.match(/^(?:(?:help me|let me|i (?:want|need) to) )?(?:start )?focus(?:ing)?(?: mode| timer| session)?(?: for)? (half an hour|an hour and a half|(\d+)\s*h(?:ours?|rs?)?(?: and)?\s*(\d+)\s*(?:m|mins?|minutes?)?)$/i))) {
    const mins = /^half/i.test(m[1]) ? 30 : /^an hour/i.test(m[1]) ? 90 : Number(m[2]) * 60 + Number(m[3]);
    return { action: 'focus', minutes: Math.min(mins, 240) };
  }
  if (/^(?:(?:start|enable|turn on|switch on) (?:a )?)?focus(?: mode| timer| session)?(?: on)?$|^(?:start |set )?(?:a )?pomodoro$|^(?:(?:turn on|switch on|enable) )?(?:dnd|do not disturb|don'?t disturb me|focus time)(?: mode)?$/i.test(spoken)) return { action: 'focus', minutes: 25 };
  return null;
}

// History search has no date filter, so "yesterday" or "last week" as a search word only finds nothing. Drop the
// time words and the "you (about)" of "what did I ask you about X".
function recallQuery(raw) {
  return tidy(raw.replace(/\p{Extended_Pictographic}/gu, ' ').replace(/\b(?:today|yesterday|recently|lately|earlier|before(?: this)?|just now|(?:in|during|back in) (?:january|february|march|april|may|june|july|august|september|october|november|december)|the (?:other|previous) day|the day before yesterday|(?:last|this) (?:week|month|night|morning|time)|last|(?:(?:on|last) )?(?:monday|tuesday|wednesday|thursday|friday|saturday|sunday)|\d+ (?:minutes?|hours?|days?|weeks?|months?) ago)\b/gi, ' ').replace(/\b(?:at|around|about) \d{1,2}(?::\d{2})? ?(?:am|pm)\b|\b(?:this|yesterday) (?:afternoon|evening)\b|\blast night\b/gi, ' ').replace(/\s+/g, ' ')
    .replace(/\s+(?:from|since|during)\s*$|^\s*(?:from|since|during)\s*$/i, ' ').replace(/\s+/g, ' ')
    .replace(/^\s*(?:the )?(?:thing|stuff|something|anything)s?\b(?= (?:about|on|for)\b)/i, ' ').replace(/\s+/g, ' ')
    .replace(/^\s*(?:(?:you|u|loon)(?: (?:about|on|for))?|about|on|for|regarding|concerning)\b/i, ' ').replace(/\s+/g, ' '));
}

// Plain-language summary for confirm cards and voice ("Reminder to call mom, today at 5:00 PM").
function describe(command) {
  const at = (d) => d.toLocaleString([], { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
  switch (command.action) {
    case 'reminder': return `Reminder: ${command.title}${command.when ? `, ${at(command.when)}` : ' (no time)'}`;
    case 'event': return `Calendar event: ${command.title}, ${at(command.start)}`;
    case 'open': return `Open ${command.kind === 'url' ? command.target : command.kind === 'folder' ? `your ${command.target.replace(/^.*\//, '')} folder` : `the ${command.target} app`}`;
    case 'find': return `Find files matching "${command.query}"`;
    case 'briefing': return command.project ? `Catch up on ${command.project}` : 'Catch up on your projects';
    case 'shortcut': return `Run the Shortcut "${command.name}"`;
    case 'note': return `Save a note: ${command.text}`;
    case 'notes': return command.query ? `Search your notes for "${command.query}"` : 'Show your recent notes';
    case 'remember': return `Remember: ${command.text}`;
    case 'forget': return command.remember ? `Forget "${command.text}" and remember: ${command.remember}` : `Forget memories about "${command.text}"`;
    default: return command.action;
  }
}

module.exports = { parseCommand, extractWhen, describe, normalizeSpoken, stripPoliteness };
