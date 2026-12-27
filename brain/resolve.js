// Resolver ladder (DESIGN.md §2.10): try the cheapest tier that can answer, stop at the first hit.
// Tiers per task: code (templates, WordNet, offline translator, TextRank) → cache (exact, then same meaning) → model.
// brain/router.js picks the model: fast local, smart local, or the cloud tier when the user turned on "Smarter answers"
// (§3.17): their Claude/ChatGPT plan via the official CLI, or their own API key. A weak answer gets one automatic upgrade.
const fs = require('fs');
const path = require('path');
const { ResponseCache } = require('./cache');
const { TASKS, MAX_CONTEXT_CHARS, buildPrompt, historyBlock, followUpContext, memoryGroup } = require('./tasks');
const { define, dictionaryTerm, synonymTerm, synonyms, antonymTerm, antonyms } = require('./define');
const { calc } = require('./calc');
const { worldTime, dateMath } = require('./worldtime');
const { scopeOf } = require('./memory');
const { domainForTask } = require('./graph');
const { cleanPersonal, instructionsBlock, maxTokensFor, sensesFor } = require('./personal');
const { keySentences, trimForModel } = require('./textrank');
const { languageName } = require('./translate');
const { fingerprint } = require('./errors');
const shopping = require('./shopping');
const food = require('./food');
const { redact } = require('./redact');
const { SYSTEM_PROMPT } = require('./ai');
const { estimate, pickTier, check, thinkingFor, EscalationLog } = require('./router');

const PROMPT_VERSION = 'v2';
const QUICK_LABEL = '_Quick take from your Mac while your plan thinks…_\n\n';
const MOODS = ['happy', 'curious', 'judgy', 'sleepy', 'suspicious', 'focused', 'protective', 'confused'];

// T1: answers that need no model. Time/date change, so these never go in the cache.
const CODE_ANSWERS = [
  {
    match: /^(what('?s| is) the |tell me the |the )?(current )?time( is it)?( now)?$|^what time(?: (?:is it|it is))?$/,
    // A bare "time" inside a conversation is a follow-up ("time complexity?"), not a clock question.
    openingOnly: /^(?:the |current )*time$/,
    answer: () => ({ mood: 'happy', text: `It's ${new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}.` }),
  },
  {
    match: /^(what('?s| is) (the |today'?s )?(current )?date|(today'?s |current |the )?date|what day is (it|today)|what'?s (the )?day|what is today|what'?s today)( today)?$/,
    openingOnly: /^(?:the |current |today'?s )*date$/,
    answer: () => ({ mood: 'happy', text: `It's ${new Date().toLocaleDateString([], { weekday: 'long', month: 'long', day: 'numeric' })}.` }),
  },
  {
    match: /^(?:what(?:'s| is) )?(?:the )?(?:current )?date and time$/,
    answer: () => {
      const now = new Date();
      return { mood: 'happy', text: `It's ${now.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })} on ${now.toLocaleDateString([], { weekday: 'long', month: 'long', day: 'numeric' })}.` };
    },
  },
  {
    match: /^what (year|month) is it( now)?$|^what('?s| is) the (year|month)$/,
    answer: (key) => {
      const year = /year/.test(key);
      return { mood: 'happy', text: `It's ${new Date().toLocaleDateString([], year ? { year: 'numeric' } : { month: 'long' })}.` };
    },
  },
  {
    // The model cannot know where the Mac is, and a small one guesses a zone.
    match: /^what(?:'s| is) (?:my|the|our) (?:current |local )?time ?zone$|^what time ?zone (?:am i|are we) in$|^which time ?zone (?:am i|are we) in$/,
    answer: () => {
      const zone = new Intl.DateTimeFormat([], { timeZoneName: 'long' }).formatToParts(new Date()).find((p) => p.type === 'timeZoneName')?.value;
      const id = Intl.DateTimeFormat().resolvedOptions().timeZone;
      return { mood: 'happy', text: `Your Mac is on ${zone ? `${zone} (${id})` : id}.` };
    },
  },
  {
    // Leap years are arithmetic, so code answers them, for this year or a named one.
    match: /^(?:is|was) (?:it |\d{4} )a leap year(?: this year)?$/,
    answer: (key) => {
      const named = key.match(/\d{4}/);
      const year = named ? +named[0] : new Date().getFullYear();
      const leap = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
      return { mood: 'happy', text: `${year} ${year < new Date().getFullYear() ? 'was' : 'is'}${leap ? '' : ' not'} a leap year.` };
    },
  },
  {
    match: /^what (?:day|date) (?:is|was|will it be)(?: it)? (?:tomorrow|yesterday)$|^(?:what(?:'s| is| was) )?(?:the )?(?:(?:date|day) (?:tomorrow|yesterday)|(?:tomorrow|yesterday)'?s date)$|^what(?:'s| is| was) (?:tomorrow|yesterday)$/,
    answer: (key) => {
      const when = key.match(/tomorrow|yesterday/)[0];
      const d = new Date();
      d.setDate(d.getDate() + (when === 'tomorrow' ? 1 : -1));
      return { mood: 'happy', text: `${when.replace(/^./, (c) => c.toUpperCase())} ${when === 'tomorrow' ? 'is' : 'was'} ${d.toLocaleDateString([], { weekday: 'long', month: 'long', day: 'numeric' })}.` };
    },
  },
  {
    match: /^what(?:'s| is) the (?:weekday|day of the week)$|^what day of the week is (?:it|today)$/,
    answer: () => ({ mood: 'happy', text: `It's ${new Date().toLocaleDateString([], { weekday: 'long' })}.` }),
  },
  {
    match: /^(?:how (?:many days|long)|days) (?:is it |are there )?(?:until|till|to|before) (christmas|new year'?s?(?: day)?|halloween|valentine'?s(?: day)?)$/,
    answer: (key) => {
      const [month, day] = /christmas/.test(key) ? [11, 25] : /halloween/.test(key) ? [9, 31] : /valentine/.test(key) ? [1, 14] : [0, 1];
      const now = new Date();
      const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
      let target = new Date(now.getFullYear(), month, day);
      if (target < today) target = new Date(now.getFullYear() + 1, month, day);
      const days = Math.round((target - today) / 864e5);
      const name = key.match(/(christmas|new year|halloween|valentine)/)[1].replace(/^./, (c) => c.toUpperCase());
      const label = name === 'New year' ? "New Year's Day" : name === 'Valentine' ? "Valentine's Day" : name;
      return { mood: 'happy', text: days === 0 ? `${label} is today.` : `${days} day${days === 1 ? '' : 's'} until ${label}.` };
    },
  },
  {
    match: /^(what can (you|u) do( for me)?|help( me)?|what do you do|how do (i|you) use (you|this))$/,
    // A bare "help" inside a conversation asks for help with that conversation, not for this list.
    openingOnly: /^help( me)?$/,
    answer: () => ({
      mood: 'happy',
      text: [
        "Here's what I can do, all on your Mac:",
        '- **Highlight text** in Chrome: define, translate, explain, rewrite',
        '- **"Summarize this page"**, shopping tables, menu picks, error help',
        '- **"Remind me to… at 5"**, "add … Friday 3pm", "open Spotify", "find my resume"',
        '- **"Where did I leave off?"** on projects you allow in Settings',
        '- **⌥⇧S** read a screenshot · **⌥⇧V** talk to me · **drop a file** on me',
        '- **⌥⇧T** or **"where is the … button?"**: I point at it on your screen, and follow along with video tutorials',
        '- **"Remember that…"** so I get to know you (Settings to edit)',
      ].join('\n'),
    }),
  },
  {
    match: /^(?:(?:hi+|hey+|hello+|hiya|heya|howdy|yo+)(?: there)?|hola|bonjour|ciao|hallo|sup|what'?s up|whats up|wassup|(?:good )?morning|gm|good (?:morning|afternoon|evening))(?: again)?(?: loon)?$/,
    answer: () => ({ mood: 'happy', text: 'Hi! Highlight something, or ask me anything.' }),
  },
  {
    match: /^how(?: are|'?s| r) (?:you|u|ya)(?: doing| today)?(?: loon)?$/,
    answer: () => ({ mood: 'happy', text: 'Purring, thanks. *tail flick* What are we looking at?' }),
  },
  {
    match: /^(?:(?:ok|okay|alright|great|perfect|cool|awesome|nice|got it|gotcha|makes sense|that makes sense|i see|i get it|very helpful|that helped|lol|haha|oh+|ah+)[ ,]+){0,2}(?:(?:many )?thanks+|thank you|thank u|thankyou|thanku|tnx|thanks a million|much obliged|(?:muchas )?gracias|merci(?: beaucoup)?|danke(?: sch[oö]n)?|grazie|obrigad[oa]|arigato|thx|thnx|thanx|tysm|tyvm|ty+|cheers|(?:much )?appreciated?(?: it)?)(?:[ ,]+(?:a lot|a ton|a bunch|so much|very much|again|kindly|mate|man|buddy|bud|bro|ty|thanks|friend|pal|that helps|that helped|that was (?:really |very )?helpful|loon|cat|for (?:that|this|the (?:help|answer|explanation)|your help|helping|explaining)))*$/,
    answer: () => ({ mood: 'happy', text: 'Anytime. *purrs*' }),
  },
  {
    match: /^(?:(?:wow|aw+|ok|okay)[ ,]+)?(?:(?:that(?:'s| was| is)|this is|you(?:'re| are)|u r|ur|it(?:'s| was)) )?(?:(?:so|very|really|super|pretty) )?(?:great|awesome|amazing|perfect|brilliant|helpful|wonderful|clever|smart|excellent|fantastic|the best|nice|good|cool|neat|sweet|wow)(?: (?:one|job|work|answer|help|cat|kitty|bot))?(?: (?:loon|kitty))?$|^(?:well done|you (?:rock|rule)|(?:i )?love (?:it|that|this|you))(?: loon)?$/,
    answer: () => ({ mood: 'happy', text: 'Aw, thanks. *purrs*' }),
  },
  {
    match: /^(?:(?:ha){2,}h?|(?:he){2,}h?|lol+|lmao|lmfao|rofl|(?:that(?:'s| is) )?(?:funny|hilarious)|(?:ok |okay |ah+ |oh+ )?(?:got it|gotcha|(?:that )?makes sense(?: now)?|i see|i get it|understood|understand|noted|np|no problem|no worries|(?:you(?:'re| are) |ur )?welcome|yw)|(?:that(?:'s| is) )?(?:interesting|true|exactly|fair(?: enough)?|bet)|k+|okie|okey dokey|haha nice|(?:that was |very )?helpful)(?: (?:lol|loon))?$/,
    answer: () => ({ mood: 'happy', text: '*tail flick* Ask away whenever.' }),
  },
  {
    // Petting and calling the cat are not questions; the small model answers them with a paragraph about felines.
    match: /^(?:(?:me+o+w+|mrr+p+|prr+|purr+|mew|ps+(?:ps)+|here kitty(?: kitty)?|kitty kitty|nya+n?)|(?:(?:you(?:'re| are) )?(?:a )?good (?:boy|girl|cat|kitty|kitten|loon))|(?:you there|are you (?:there|awake|alive)|hello\?? anyone there))(?: loon)?$/,
    answer: () => ({ mood: 'happy', text: '*purrs and blinks slowly* I\'m here. Highlight something, or ask me anything.' }),
  },
  {
    // Only warm reactions; "❓" or "🤔" after an answer asks for more and goes to the model.
    match: /^(?:[👍👌🙏😂🤣😊😄😀😁🥰😍❤💖💯✅🔥🙌👏😸😻]\uFE0F?[\s]*)+$/u,
    answer: () => ({ mood: 'happy', text: '*purrs*' }),
  },
  {
    // A lone thumbs-down is feedback, not a question. The model has nothing to answer and would guess; asking what was off gets a real retry.
    match: /^(?:[👎😒🙄😕😞]\uFE0F?[\s]*)+$/u,
    answer: () => ({ mood: 'protective', text: "Sorry, that missed. Tell me what was off (too long, wrong, not what you meant) and I'll redo it." }),
  },
  {
    match: /^(?:(?:oops|whoops|ah|oh|ok|okay)[ ,]+)?(?:sorry|sry|my bad|my apologies|apologies|i(?:'m| am) sorry|sorry about that)(?: loon)?$/,
    answer: () => ({ mood: 'happy', text: 'No worries. *tail flick* Ask away.' }),
  },
  {
    match: /^(?:(?:k|ok|okay|alright|right|(?:many )?thanks|thank you|thx|ty)[ ,]+){0,2}(?:good ?night|night night|nighty night|night|gn|bye|bye bye|goodbye|see (?:you|ya)(?: later| soon| tomorrow| around)?|cya(?: later| soon)?|catch you later|ttyl|laters?|adios|bye for now|talk to you later|talk soon|take care|have a (?:good|great|nice) (?:one|day|night|evening|weekend)|sleep tight|gtg|gotta go|got to go|brb|that(?:'s| is) all(?: for now)?)(?: loon)?$/,
    answer: () => ({ mood: 'sleepy', text: "Night! I'll keep watch. *curls up*" }),
  },
  {
    // A dismissal needs no model, and the goodbye reply to it was wrong. Bare "stop" and "cancel" stay with the model since they can mean a timer.
    match: /^(?:(?:ok|okay|alright)[ ,]+)?(?:never ?mind(?: thanks)?|nvm|nm|forget (?:it|that)|drop it|no thanks|no thank you|nah thanks|(?:nope |no )?(?:all|i'?m|we'?re) good(?: thanks| thank you)?|that'?s enough|enough)(?: loon)?$/,
    answer: () => ({ mood: 'happy', text: "Okay, dropped. Ask me when you're ready." }),
  },
  {
    // The model cannot copy, save or speak; it would claim it did. Point at the real buttons instead.
    match: /^(?:(?:can|could|would) (?:you|u) )?(?:(?:copy|save|read|speak)(?: (?:that|this|it|(?:the |this |that )?(?:answer|reply|response|code|text)))?(?: (?:to (?:my )?(?:clipboard|notes)|(?:as|to|in) (?:a |my )?notes?|out loud|aloud|to me))?|say (?:that|this|it) (?:out loud|aloud)|(?:add|put) (?:that|this|it) (?:to|in) my notes|note (?:that|this|it) down)$/,
    answer: (key) => ({
      mood: 'happy',
      text: /^(?:(?:can|could|would) (?:you|u) )?copy/.test(key)
        ? 'Use the **Copy** button under my answer.'
        : /^(?:(?:can|could|would) (?:you|u) )?(?:save|add|put|note)/.test(key)
          ? 'Use **Save to notes** under my answer, or the ⋯ menu for **Save this chat**.'
          : 'I read answers aloud when you ask by voice with ⌥⇧V, and Settings → Speak replies turns that on.',
    }),
  },
  {
    // Loon has no way to send, print or share an answer; the model would say it did. Copy is the real route out.
    match: /^(?:(?:can|could) you )?(?:e-?mail|mail|text|message|send|share|print|airdrop|forward|post)(?: (?:that|this|it|the answer))(?: (?:to|with) .+)?$/,
    answer: () => ({ mood: 'happy', text: "I can't send, print or share things myself. Use the **Copy** button under my answer and paste it where you want it, or **Save to notes**." }),
  },
  {
    // There is no reset command, so the model would pretend to clear the thread. Closing the bubble is the real reset.
    match: /^(?:(?:can|could) you )?(?:start (?:over|again|fresh)|(?:start|begin) a? ?(?:new|fresh) (?:chat|conversation|thread)|(?:new|fresh) (?:chat|conversation|thread)|(?:clear|reset|wipe)(?: (?:the|this|our))? (?:chat|conversation|thread)|reset)$/,
    answer: () => ({ mood: 'happy', text: 'Close my bubble (**Esc** or the ✕) and ask again for a fresh start. To wipe what I remember about you, open Settings → Memory.' }),
  },
  {
    // Loon has no live data. A small model asked for the weather or a price would invent a number.
    match: /^(?:(?:what(?:'?s| is)|how(?:'s| is)|check|show me|tell me|get) (?:the |today'?s |tomorrow'?s )?)?(?:(?:weather|forecast|temperature)(?: (?:today|tonight|tomorrow|this week|outside|like))?(?: (?:in|for|at) [\p{L} .,'-]+)?|(?:latest |today'?s |top )?(?:news|headlines)|(?:bitcoin|btc|ethereum|eth|stock|share) price)$|^(?:is it|will it|is it going to) (?:rain|snow|be (?:sunny|cold|hot|raining))(?: (?:today|tonight|tomorrow|outside))?$/u,
    answer: () => ({ mood: 'happy', text: "I can't look up live things like weather, news or prices. I only know what's on your screen and what you tell me. Open a weather or news page and highlight it, and I'll explain it." }),
  },
  {
    // Loon cannot browse, control media or read mail and calendars; the model would say it did.
    match: /^(?:(?:can|could) you )?(?:(?:search|browse|look (?:it |that )?up|google(?: it| that| this)?)(?: (?:on )?the (?:web|internet)| online)(?: for .+)?|google (?:it|that|this)|(?:play|pause|resume|skip|mute|unmute)(?: (?:the |some |my |a )?(?:music|song|songs|playlist|podcast))|(?:next|previous) (?:song|track)|(?:turn |set )?(?:the )?volume (?:up|down)|(?:turn|set) (?:the )?(?:volume|sound|music) (?:up|down)|(?:turn|crank|bump) (?:up|down) (?:the )?(?:volume|sound|music)|(?:check|read|open) my (?:e-?mail|emails|inbox|calendar|messages)|what(?:'s| is) on my (?:calendar|schedule)(?: (?:today|tomorrow|this week))?)$/,
    answer: () => ({ mood: 'happy', text: "I can't search the web, control music or volume, or read your email and calendar. I only see what you highlight or share. I can set a reminder, open an app, or explain a page you open." }),
  },
  {
    // Calls, texts, orders, system controls, browser tabs and live scores are all out of reach; the model would say it did them.
    match: /^(?:(?:can|could) you )?(?:(?:call|phone|facetime|text|whatsapp|dm) (?!(?:me|us|it|that|this|them|back|out|up)\b)(?:my )?[\p{L}]+|(?:text|whatsapp|dm|message) (?:my )?(?:mom|mum|dad|mother|father|wife|husband|boss|brother|sister|girlfriend|boyfriend|partner) .+|send (?:an? |the )?(?:e-?mail|email|text|message|dm|whatsapp)(?: message)? to (?:my )?[\p{L}]+(?: (?:saying|that says|about|asking|telling) .+)?|(?:order|get|book) (?:me |us )?(?:an? |some |the )?(?:pizza|food|coffee|burger|sushi|takeout|dinner|lunch|groceries|uber|taxi|cab|ride|flight)|(?:lock|sleep|shut ?down|restart|reboot|log ?out)(?: my| the)? (?:screen|mac|computer|laptop)|(?:open|close|switch to)(?: a| the| my)?(?: new| next| previous| this)? (?:tab|window)s?|play .+ (?:on|in) (?:spotify|youtube|apple music)|who won(?: the)? .+(?: last night| yesterday| today)|(?:what(?:'s| is) )?the score(?: of the .+)?)$/u,
    answer: () => ({ mood: 'happy', text: "I can't make calls or texts, place orders, lock or restart your Mac, control your browser tabs, play music or look up scores. I only see what you highlight or share. I can set a reminder, open an app, or explain a page you open." }),
  },
  {
    // Trust questions. A small model would guess, and "yes, I see everything" or "no" would both be wrong.
    match: /^(?:(?:can|could) you (?:see|hear)(?: me| my screen| what(?:'s| is) on my screen)?|what can you (?:see|hear)|(?:are|r) you (?:watching|listening|recording|spying)(?: (?:to )?(?:me|my screen))?|do you (?:watch|read|record|see|hear|listen to)(?: (?:me|my screen|everything))?|(?:are|r) you (?:always )?(?:on|reading my screen))(?: (?:right now|all the time|always))?$/,
    answer: () => ({ mood: 'protective', text: "I only see text you highlight, or a page when you ask me about it. I read the screen only when you press **⌥⇧S** or **⌥⇧T**. The mic is off unless you press **⌥⇧V** or switch on \"Hey Loon\" in Settings. Private pages make me look away." }),
  },
  {
    // The History list is where chats are deleted; the model would claim it deleted this one.
    match: /^(?:(?:can|could) you )?(?:delete|remove|erase|forget)(?: (?:this|our|the|that))? (?:chat|conversation|thread)$/,
    answer: () => ({ mood: 'protective', text: 'I can\'t delete chats myself. Open Settings → History to remove one, or **Clear all history** to wipe them all.' }),
  },
  {
    match: /^(?:(?:can|could) you )?(?:take|grab|capture) (?:a |the )?(?:screenshot|screen ?shot|screen capture)$/,
    answer: () => ({ mood: 'happy', text: 'Press **⌥⇧S** and I read your screen. I keep nothing I don\'t need.' }),
  },
  {
    // Nothing Loon says changes the screen, so the model would pretend to take a reply back.
    match: /^(?:undo|undo (?:that|it|this)|go back|revert(?: that| it)?|take (?:that|it) back|reverse (?:that|it))$/,
    answer: () => ({ mood: 'happy', text: "I can't undo things. My answers don't change your screen. If I saved a memory, tap **Undo** on its toast or delete it in Settings → Memory. Reminders live in your **Reminders** app." }),
  },
  {
    // Size, mode, judgment, sounds and quitting are menu and Settings switches. The model said "sure, done!" and changed nothing.
    match: /^(?:(?:can|could) you )?(?:(?:make (?:the cat|yourself|you|loon) |be |get )(?:a (?:bit|little) )?(?:bigger|larger|smaller)|(?:(?:switch|change|go) to |be |become |use )?(?:the )?(?:(?:study|developer|dev|shopping|food|research|work) (?:cat|mode)(?: mode)?|auto mode)|(?:stop being|be less|be more|no more|no) judg(?:y|mental|ing)|(?:turn|switch) (?:off|on) (?:the )?(?:judg(?:y|mental)(?: mode)?|(?:retro )?sounds?)|(?:mute|unmute)(?: (?:yourself|the sounds?))?|(?:be (?:quiet|silent)|shush|hush|go to sleep|take a nap|nap time)|(?:what|which) mode (?:are you|am i) in|(?:go away|quit|exit|close|hide)(?: (?:loon|yourself))?)$/,
    openingOnly: /^(?:mute|unmute|quit|exit|close|hide|go away|auto mode|shush|hush|nap time)$/,
    answer: (key) => ({
      mood: 'happy',
      text: /bigger|larger|smaller/.test(key)
        ? 'I can\'t resize myself. Right-click me and pick **Small**, **Medium** or **Large**.'
        : /quiet|silent|shush|hush|sleep|nap/.test(key)
          ? 'Right-click me and tick **Focus mode** and I stay asleep and quiet. **Retro sounds** in Settings controls my blips.'
          : /what|which/.test(key)
            ? 'Right-click me → **Mode** shows which one is pinned. **Auto** picks from what you\'re doing.'
            : /judg/.test(key)
              ? 'Right-click me and tick or untick **Judgmental** to change how much sass I add.'
              : /sound|mute/.test(key)
                ? 'Settings → **Retro sounds** switches my chiptune blips on or off.'
                : /cat|mode/.test(key)
                  ? 'Right-click me → **Mode** to pin one. **Auto** picks it from what you\'re doing.'
                  : 'Right-click me and choose **Quit Loon**. I can\'t close myself from here.',
    }),
  },
  {
    // Cat style, costumes, duo mode and "sounds off" are Settings switches. The model said "done, switching now!" and changed nothing.
    match: /^(?:(?:can|could) you )?(?:(?:(?:turn|switch) (?:the )?sounds? (?:off|on)|(?:turn|switch) (?:off|on) (?:the )?sounds?|(?:stop|silence|disable|enable) (?:the |your )?(?:sounds?|blips|beeps|chiptune)|sounds? (?:off|on)|no (?:more )?sounds?)|(?:(?:switch|change|go) to |use |be |become |turn into )(?:the |a )?(?:pixel|classic|retro) (?:cat|style|look|version)|(?:(?:turn|switch) (?:on|off)|enable|disable|start|stop) (?:the )?(?:duo|two cats?)(?: mode)?|(?:bring|get) (?:the )?other cat(?: along| out)?|(?:put|wear|put on|wear a|put on a|wear an|take off) (?:a |an |the |your )?(?:santa |witch |party |top |pirate |wizard )?(?:hat|costume|outfit)(?: on| off)?|(?:switch|change) (?:to )?(?:luna|soju))$/,
    openingOnly: /^(?:sounds? (?:off|on)|no (?:more )?sounds?)$/,
    answer: (key) => ({
      mood: 'happy',
      text: /sound|blip|beep|chiptune/.test(key)
        ? 'Settings → **Retro sounds** switches my chiptune blips on or off.'
        : /luna|soju|other cat|duo|two cat/.test(key)
          ? 'Settings → **Your cat** has **Companion** to pick Luna or Soju, and **Bring the other cat along** for both on screen.'
          : /pixel|classic|retro/.test(key)
            ? 'Settings → **Your cat** → **Cat style** switches between Pixel and Classic.'
            : 'Settings → **Your cat** → **Wardrobe** has the costumes. They are for the pixel cat.',
    }),
  },
  {
    // Voice, wake word, smarter answers and dark mode are Settings or system switches. The model said "done!" and changed nothing.
    match: /^(?:(?:can|could) you )?(?:(?:turn|switch) (?:on|off) (?:the )?(?:voice|speak(?:ing)? replies|wake word|hey loon|smarter answers)|(?:enable|disable|stop|start) (?:the )?(?:voice|speak(?:ing)? replies|wake word|hey loon|smarter answers)|(?:turn on |enable )?(?:dark|light) mode(?: on| off)?|(?:turn|switch) (?:on|off) (?:dark|light) mode|(?:use|switch to|connect) (?:my )?(?:claude|chatgpt|codex|gemini|openai|anthropic)(?: plan| account| key)?|(?:read|speak) (?:your |my )?(?:answers|replies) (?:out loud|aloud))$/,
    openingOnly: /^(?:dark mode|light mode|use (?:claude|chatgpt|codex|gemini))$/,
    answer: (key) => ({
      mood: 'happy',
      text: /dark|light/.test(key)
        ? 'I follow your Mac\'s appearance, so switch Light or Dark in System Settings → Appearance and I match.'
        : /claude|chatgpt|codex|gemini|openai|anthropic|smarter/.test(key)
          ? 'Settings → **Smarter answers** is where you pick your Claude or ChatGPT plan, or paste an API key (Gemini has a free tier). Everything stays on this Mac until you do.'
          : /hey loon|wake/.test(key)
            ? 'Settings → **Voice** has the **"Hey Loon"** switch. It is off by default.'
            : 'Settings → **Voice** has **Speak replies** and the **"Hey Loon"** switch. ⌥⇧V talks to me either way.',
    }),
  },
  {
    // Focus and Privacy mode are menu checkboxes, the hotkeys are fixed and Settings opens from the menu. The model said "done!" and changed nothing.
    match: /^(?:(?:can|could) you )?(?:(?:turn|switch|go) (?:on|off|into|out of|to) (?:the )?(?:focus|privacy) mode|(?:enable|disable|start|stop|exit|leave|end) (?:the )?(?:focus|privacy) mode|(?:focus|privacy) mode (?:on|off)|(?:open|show|find|where(?:'?s| is| are)) (?:loon'?s |your |the |my )?(?:loon )?(?:settings|preferences)|(?:how (?:do i|to) )?(?:change|set|rebind|customi[sz]e|edit|remap) (?:the |your |loon'?s )?(?:hotkeys?|shortcuts?|keyboard shortcuts?)|how (?:do i|to) (?:open|find|get to) (?:the |loon'?s |your )?(?:loon )?settings)$/,
    openingOnly: /^(?:focus mode (?:on|off)|privacy mode (?:on|off))$/,
    answer: (key) => ({
      mood: 'happy',
      text: /focus/.test(key)
        ? 'Right-click me and tick **Focus mode** and I stay asleep and quiet. Untick it and I\'m back.'
        : /privacy/.test(key)
          ? 'Right-click me and tick **Privacy mode** and I won\'t recall or learn anything. Untick it to go back.'
          : /hotkey|shortcut|rebind|remap/.test(key)
            ? 'My shortcuts are fixed. **⌥Space** asks me, **⌥⇧S** explains a screenshot, **⌥⇧T** teaches on screen and **⌥⇧V** talks to me.'
            : 'Right-click me and pick **Settings…**. **History…** is right above it.',
    }),
  },
  {
    // Pairing, History and Memory each have one place. The model said "done!" to "pair my browser" and paired nothing.
    match: /^(?:(?:can|could) you )?(?:(?:how (?:do i|to|can i) )?(?:pair|connect|link) (?:the |my |loon (?:to |with )?(?:the |my )?)?(?:browser|chrome|extension|loon extension)|how (?:do i|to|can i) (?:install|add|set up|get) (?:the |loon'?s )?(?:loon )?(?:chrome |browser )?extension|(?:where(?:'?s| is) (?:the |my )?|(?:open|show|find) (?:the |my )?)(?:loon )?(?:history|chat history|past chats|old chats|memory|memories|pairing code)|how (?:do i|to|can i) (?:see|find|open|view|delete|clear|edit|reset) (?:the |my )?(?:loon )?(?:history|chat history|past chats|old chats|memory|memories))$/,
    openingOnly: /^(?:open|show) (?:the |my )?(?:history|memory)$/,
    answer: (key) => ({
      mood: 'happy',
      text: /extension|browser|chrome|pairing|pair\b/.test(key)
        ? 'Right-click me and pick **Pair browser…** to copy the code. Then click the Loon icon in Chrome and paste it. Install the extension first from chrome://extensions → Developer mode → Load unpacked.'
        : /memor/.test(key)
          ? 'Settings → **Memory** lists everything I remember. Edit a line, delete one, or press **Forget everything**.'
          : 'Right-click me and pick **History…**. It lists your chats from the last 90 days, and you can search, continue or clear them.',
    }),
  },
  {
    // Reminders and timers live in the Reminders app. Loon cannot list, cancel or snooze them, and the model would say it did.
    match: /^(?:(?:can|could|would) you )?(?:(?:(?:cancel|delete|remove|clear|turn off|dismiss|stop|end)(?: all)?(?: (?:my|the|that|this))?(?: \d+[ -]?(?:min(?:ute)?s?|sec(?:ond)?s?|hours?|hrs?))? (?:timer|alarm|reminder)s?(?: (?:to|for|about) .+)?)|snooze(?: (?:it|that|the (?:timer|alarm|reminder)))?(?: (?:for )?\d+ ?(?:min(?:ute)?s?|hours?|hrs?))?|(?:what|which|show(?: me)?|list)(?: (?:are|is))?(?: my| the)? (?:timer|alarm|reminder)s?(?: (?:do i have|are (?:set|left|pending)|i have|is set))?(?: (?:today|tomorrow|right now))?|do i have any (?:timer|alarm|reminder)s?(?: (?:set|today|tomorrow|pending))?|how (?:much time|long) (?:is )?left (?:on|for) (?:my|the) (?:timer|alarm)|(?:is|are) (?:my|the) (?:timer|alarm|reminder)s? (?:still )?(?:running|set|on)|what time is (?:my|the) (?:timer|alarm|reminder)(?: set(?: for)?)?)$/,
    answer: () => ({ mood: 'happy', text: 'My timers and reminders go into your **Reminders** app, so I can\'t list, cancel or snooze them. Open Reminders to change them. I can set a new one: "remind me in 10 minutes to stretch".' }),
  },
  {
    // The model cannot change settings, so it must not be left to promise "okay, I'll stop remembering".
    match: /^(?:stop (?:remembering|saving|learning)(?: (?:things|stuff|anything|everything|about me))?|(?:do not|don'?t) (?:remember|save|learn)(?: (?:things|stuff|anything|everything|about me|that|this|it))?|(?:turn|switch) off (?:your )?(?:memory|learning)|(?:disable|pause) (?:your )?memory)$/,
    answer: () => ({
      mood: 'protective',
      text: 'I only keep what you tell me with "Remember that…". For none at all, turn on **Privacy mode** and I won\'t recall or learn anything. You can also delete memories in Settings → Memory.',
    }),
  },
  {
    // Without this the model may claim to be ChatGPT or invent a maker.
    match: /^(?:are (?:you|u) (?:an? )?(?:ai|a\.i\.|bot|robot|human|real|real cat|really a cat|chatgpt|gpt|claude|gemini|siri|alexa|person|cat)|who (?:made|built|created|programmed) (?:you|u)|what (?:model|llm|ai) are (?:you|u)|what (?:model|llm) (?:do you|are you) (?:use|running|on))$/,
    answer: () => ({ mood: 'happy', text: "I'm an AI, not a real cat, though I try. I'm Loon, a screen companion. My answers come from a language model on your Mac, unless you switched on Smarter answers in Settings." }),
  },
  {
    match: /^(?:(?:who|what) are you|what(?:'s| is|s) (?:your|ur) name(?: again)?|who are you again)$/,
    answer: () => ({ mood: 'happy', text: "I'm Loon, a small black cat who lives on your screen. I run on your Mac, and nothing you ask leaves it unless you switch on Smarter answers in Settings." }),
  },
];

function normalize(text) {
  return text.trim().replace(/\s+/g, ' ').toLowerCase();
}

// Typed questions arrive with smart quotes, "?!", "hey loon," and "right now"; strip those so the instant answers match.
// "Say that again" and "what did I just ask?" are answered from the thread itself. A model asked to repeat would
// paraphrase, and a small one sometimes answers the old question again.
function recapFromThread(key, history) {
  const last = history[history.length - 1];
  if (!last || !last.answer) return null;
  if (/^(?:(?:(?:sorry|wait),? )?(?:can|could) you )?(?:say|repeat|read|tell me)(?: (?:that|it|this))?(?: (?:again|back(?: to me)?|one more time|once more))$|^(?:(?:(?:sorry|wait),? )?(?:can|could) you )?(?:say|repeat|read) (?:that|it|this)$|^(?:repeat|say|show|read) (?:me )?(?:the |your )(?:last |previous )?(?:answer|reply)$|^(?:repeat|say again|come again|pardon(?: me)?|huh|eh|(?:sorry|wait),? what|what|what was that|(?:(?:sorry|wait),? )?what did (?:you|u) (?:just )?say|what (?:was|is) (?:your|the) (?:last )?(?:answer|reply)|one more time|once more|again|i (?:didn'?t|did not) (?:catch|hear|get) that|i missed that)$/.test(key)) return last.answer;
  if (/^what (?:was|is) my (?:last|previous) (?:question|message)$|^what was (?:my|the) (?:(?:last|previous) )?question$|^what did i (?:just )?(?:ask|say)(?: (?:you|u))?(?: (?:just )?(?:now|before))?$/.test(key) && last.question) return `You asked: "${last.question}"`;
  if (/^what (?:was|is) my (?:first|1st|original) (?:question|message)$|^what did i (?:ask|say)(?: you)? first$/.test(key) && history[0].question) return `You asked: "${history[0].question}"`;
  return null;
}

function instantKey(text) {
  return normalize(text)
    .replace(/[’‘]/g, "'")
    // Typed fast or by voice, the apostrophe is often missing, and these stems are rarely real words.
    .replace(/\b(what|how|that|who|there|here)s\b/g, "$1's")
    .replace(/\b(you|they)re\b/g, "$1're")
    .replace(/\b(don|can|didn|isn|doesn)t\b/g, "$1't")
    .replace(/^(?:(?:hey |hi |ok |okay )?loon|please|pls)[,:]?\s+/, '')
    .replace(/^(?:(?:can|could|would) you (?:please )?(?:tell|show) me|do you know|i (?:need|want) to know|tell me)\s+(?=what|the )/, '')
    .replace(/\bxmas\b/, 'christmas')
    .replace(/(?:\s+(?:right now|rn|please|pls))+(?=[\s?!.]*$)/, '')
    // A reply that is only an emoji keeps it, so "👍" can be told from an empty message.
    .replace(/(?<=[^\s?!.\p{Extended_Pictographic}\uFE0F])[\s?!.\p{Extended_Pictographic}\uFE0F]+$/u, '');
}

function isoWeek(date = new Date()) {
  const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const day = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - day);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  return `${d.getUTCFullYear()}-W${String(Math.ceil(((d - yearStart) / 86400000 + 1) / 7)).padStart(2, '0')}`;
}

function couldBeMoodTag(head) {
  const start = head.trimStart().toLowerCase();
  const tag = '[mood:';
  return start.length <= tag.length ? tag.startsWith(start) : start.startsWith(tag);
}

// Praise and agreement fillers a reply must not open with ("Great question!", "You're absolutely right."). Only a whole
// phrase followed by punctuation counts, so "You're right that…" or "Certainly not" stay as written.
const FLATTERY = new RegExp(`^\\s*(?:${[
  "(?:what an?|that['’]?s an?|that is an?|such an?)?\\s*(?:really |very |super )?(?:great|good|excellent|fantastic|wonderful|awesome|brilliant|amazing|interesting|insightful|thoughtful|smart|fair) (?:question|point|observation|catch|idea|thought)",
  "you(?:'re| are|’re) (?:absolutely |totally |completely |so |exactly |100% )?(?:right|correct)",
  '(?:absolutely|exactly|definitely|certainly|of course|sure thing|sure|totally|great|awesome|perfect)',
  'i (?:love|like) (?:this|that|your) (?:question|idea)',
].join('|')})(?: to ask| there)?\\s*[!.,:;—–]+\\s*`, 'i');

// Drops leading flattery (repeatedly, for "Great question! You're absolutely right."), capitalizing what follows.
// A reply that is nothing but filler is left alone.
function stripFlattery(text) {
  return dropFlattery(text).trim() ? dropFlattery(text) : text;
}

function dropFlattery(text) {
  let out = String(text || '');
  for (let m = out.match(FLATTERY); m; m = out.match(FLATTERY)) out = out.slice(m[0].length);
  return out === text ? text : out.charAt(0).toUpperCase() + out.slice(1);
}

// Holds a reply's first clause until it can tell whether it is flattery, then streams the rest straight through.
function createLeadFilter(onText) {
  let raw = '';
  let done = false;
  const boundary = (t) => /[.!?,;:—–]\s|\n/.test(t) || t.length >= 120;
  const flush = (text) => { done = true; if (text) onText(text); };
  return {
    push(chunk) {
      if (done) return onText(chunk);
      raw += chunk;
      if (!boundary(raw)) return;
      const rest = dropFlattery(raw);
      if (rest === raw || boundary(rest)) flush(rest); // otherwise another filler may follow: keep waiting
    },
    finish() {
      if (!done) flush(stripFlattery(raw));
    },
  };
}

// Streams model text while pulling the leading "[mood:x]" tag (and any <think> block) and leading flattery out of it.
function createMoodParser(onAnswer) {
  const lead = createLeadFilter(onAnswer);
  const onText = (text) => lead.push(text);
  let head = '';
  let decided = false;
  let mood = null;
  let inThink = false;
  const emit = (text) => {
    if (inThink || text.includes('<think>')) {
      inThink = !text.includes('</think>');
      text = text.split('</think>').pop();
      if (inThink) return;
    }
    if (text) onText(text);
  };
  return {
    push(chunk) {
      if (decided) return emit(chunk);
      head += chunk;
      const tag = head.match(/^\s*(?:<think>[\s\S]*?<\/think>\s*)?\[mood:\s*([a-z]+)\s*\]\s*/i);
      if (tag) {
        mood = MOODS.includes(tag[1].toLowerCase()) ? tag[1].toLowerCase() : null;
        decided = true;
        const rest = head.slice(tag[0].length);
        if (rest) emit(rest);
      } else if (!head.includes('<think>') && (head.length > 60 || !couldBeMoodTag(head))) {
        decided = true;
        emit(head.trimStart());
      }
    },
    finish() {
      if (!decided && head) emit(head.trimStart());
      lead.finish();
      return mood;
    },
  };
}

// Qwen3 thinking must never reach the bubble or the cache, whatever the runtime streamed.
const stripThink = (text) => String(text || '').replace(/<think>[\s\S]*?(<\/think>|$)/g, '');

const EMPTY_TIERS = () => ({ code: 0, cache: 0, local: 0 }); // plus cloud (plan CLI) and api (own key) once used

class Resolver {
  constructor({ brain, cacheFile, countsFile, translator = null, skills = null, memory = null, notes = null, embedder = null, settings = {}, cli = require('./cli-provider'), api = null }) {
    this.brain = brain;
    this.cli = cli;
    this.api = api; // { route(settings) } from brain/api-provider.js; null = no API backend
    this.memory = memory;
    this.notes = notes;
    this.settings = settings;
    this.translator = translator;
    this.skills = skills;
    this.cache = new ResponseCache(cacheFile, { embedder });
    this.escalations = new EscalationLog(path.join(path.dirname(cacheFile), 'escalations.json'), { embedder });
    this.countsFile = countsFile;
    this.counts = this.loadCounts();
    this.lastPrompt = null; // exactly what the model saw last, for the "[view]" footer and tests
  }

  loadCounts() {
    try {
      const saved = JSON.parse(fs.readFileSync(this.countsFile, 'utf8'));
      if (saved.week === isoWeek()) return saved;
    } catch {
      // first run or unreadable: start a fresh week
    }
    return { week: isoWeek(), tiers: EMPTY_TIERS() };
  }

  count(tier) {
    if (this.counts.week !== isoWeek()) this.counts = { week: isoWeek(), tiers: EMPTY_TIERS() };
    this.counts.tiers[tier] = (this.counts.tiers[tier] || 0) + 1;
    fs.writeFileSync(this.countsFile, JSON.stringify(this.counts));
  }

  // Typed question with no screen context (M1 path).
  ask(question, opts) {
    return this.run('ask', { source: 'typed', question }, opts);
  }

  // Runs a task (brain/tasks.js) on a context packet, cheapest tier first.
  // onText streams answer text; returns { text, mood, tier, target, detail? } (target: fast | smart | cloud for a model
  // answer, so the next follow-up can stay on it).
  // history: the bubble thread's earlier turns [{ question, answer, target }] for a follow-up (main/companion.js), empty
  // on a thread's first turn. A follow-up prefers the tier that answered the previous turn (sticky, never downgraded).
  // domain: the context mode's area of life (brain/modes.js), boosting those memories when the task names none.
  // image: PNG bytes of the window the user asked about, only when they allowed screenshots for a route that takes them
  // (brain/vision.js imageRoute); it goes to the cloud tier with the prompt and is never cached.
  async run(taskId, packet, { onText, onRestart = () => {}, signal, firstInThread = true, deeper = false, question, sensitive = false, history = [], domain = '', image = null } = {}) {
    const task = TASKS[taskId];
    if (!task) throw new Error(`Unknown task: ${taskId}`);
    const tiers = task.tiers || [];
    // Privacy mode (§3.15): no memory in prompts, no cache reads or writes.
    const privacy = Boolean(this.settings.privacy);
    const request = question || packet.question || String(packet.text || '').slice(0, 500);
    if (!privacy) await this.memory?.warm?.(request); // embeds the request so recall can match by meaning
    const scope = scopeOf(packet);
    const recalled = privacy || !this.memory ? [] : this.memory.recall({ group: memoryGroup(taskId), query: request, scope, domain: domainForTask(taskId, scope) || domain });
    const memory = recalled.map((r) => r.text);
    this.lastMemory = recalled; // [{ id, text }]: the bubble's "Forget what you used" lists these
    // Custom instructions and reply style (Settings): a fixed block right after the system prompt; length also sets
    // the token cap and how many dictionary senses a definition shows.
    const personal = cleanPersonal(this.settings.personal);
    const instructions = instructionsBlock(personal, { privacy });
    let prefix = '';

    if (taskId === 'ask' && !packet.text) {
      const key = instantKey(packet.question);
      const template = CODE_ANSWERS.find((c) => c.match.test(key) && !(!firstInThread && c.openingOnly?.test(key)));
      if (template) {
        const { text, mood } = template.answer(key);
        onText(text);
        this.count('code');
        return { text, mood, tier: 'code' };
      }
      const recap = history.length ? recapFromThread(key, history) : null;
      if (recap) {
        onText(recap);
        this.count('code');
        return { text: recap, mood: 'happy', tier: 'code' };
      }
      const abroad = worldTime(key);
      if (abroad) {
        onText(abroad);
        this.count('code');
        return { text: abroad, mood: 'happy', tier: 'code' };
      }
      const dated = dateMath(key);
      if (dated) {
        onText(dated);
        this.count('code');
        return { text: dated, mood: 'happy', tier: 'code' };
      }
      const sum = calc(packet.question);
      if (sum) {
        onText(sum);
        this.count('code');
        return { text: sum, mood: 'focused', tier: 'code' };
      }
      const synonymFor = firstInThread && synonymTerm(packet.question);
      const synonymList = synonymFor && await synonyms(synonymFor);
      if (synonymList) {
        onText(synonymList);
        this.count('code');
        return { text: synonymList, mood: 'curious', tier: 'code', detail: 'WordNet dictionary' };
      }
      const antonymFor = firstInThread && antonymTerm(packet.question);
      const antonymList = antonymFor && await antonyms(antonymFor);
      if (antonymList) {
        onText(antonymList);
        this.count('code');
        return { text: antonymList, mood: 'curious', tier: 'code', detail: 'WordNet dictionary' };
      }
      const term = firstInThread && dictionaryTerm(packet.question);
      const entry = term && await define(term, { maxSenses: sensesFor(personal.length) });
      if (entry) {
        onText(entry);
        this.count('code');
        return { text: entry, mood: 'curious', tier: 'code', detail: 'WordNet dictionary' };
      }
    }

    if (!deeper && !question && tiers.includes('define')) {
      const text = await define(packet.text, { maxSenses: sensesFor(personal.length) });
      if (text) {
        onText(text);
        this.count('code');
        return { text, mood: 'curious', tier: 'code', detail: 'WordNet dictionary' };
      }
    }

    if (!deeper && !question && tiers.includes('translate') && this.translator) {
      try {
        const result = await this.translator.translate(packet.text);
        if (result?.sameLanguage) {
          const text = `This already looks like ${languageName(result.from)}.`;
          onText(text);
          this.count('code');
          return { text, mood: 'curious', tier: 'code', detail: 'language check' };
        }
        if (result) {
          onText(result.text);
          this.count('code');
          return { text: result.text, mood: 'happy', tier: 'code', detail: `offline translator · ${result.fromName} → ${result.toName}` };
        }
      } catch (err) {
        console.warn('[translate] falling back to the local model:', err.message);
      }
    }

    // M3 code tiers: shopping, reviews, basket, food, known errors, DTOs, grammar.
    if (!deeper && !question && this.skills) {
      for (const tier of tiers.filter((t) => !['define', 'translate', 'keypoints'].includes(t))) {
        const result = await this.skills.run(tier, taskId, packet, { memory, judgmental: this.settings.judgmental !== false });
        if (!result) continue;
        onText(result.text);
        // Honest labels: a one-time model call (e.g. writing a site extractor) counts as on-device, not instant.
        this.count(result.usedModel ? 'local' : 'code');
        return { ...result, tier: result.usedModel ? 'local' : 'code' };
      }
    }

    // Some model tasks work on computed data instead of raw page text (the model never recomputes numbers).
    if (task.contextFrom === 'shopping' && this.skills) {
      const { items } = await this.skills.products(packet);
      packet = { ...packet, text: items.length ? shopping.renderTable(shopping.analyze(items, packet.text)) : packet.text };
    } else if (task.contextFrom === 'notes' && this.notes) {
      const entries = this.notes.entries(60);
      if (!entries.length) {
        const text = "You haven't saved any notes yet. Tap \u201cSave to notes\u201d under any answer to start.";
        onText(text);
        return { text, mood: 'curious', tier: 'code', detail: 'notes' };
      }
      packet = { ...packet, source: 'notes', text: entries.map((e) => `- ${e.heading}: ${e.body.replace(/\s+/g, ' ').slice(0, 400)}${e.source ? ` (${e.source})` : ''}`).join('\n') };
    } else if (task.contextFrom === 'menu') {
      const items = food.extractMenu(packet.text || '');
      if (items.length) packet = { ...packet, text: items.map((i) => `- ${i.name}${i.description ? `: ${i.description}` : ''}`).join('\n') };
    }

    // Instant key points from TextRank, then the model writes the summary under them.
    if (!deeper && !question && tiers.includes('keypoints')) {
      const points = keySentences(packet.text, 4);
      if (points.length) {
        prefix = `**Key points**\n${points.map((p) => `- ${p}`).join('\n')}\n\n**Summary**\n`;
        onText(prefix);
      }
    }

    // The cloud tier is opt-in ("Smarter answers": plan CLI or own API key). Privacy mode and sensitive pages turn it off.
    // The API key route is only used when picked; it is never a fallback for the plan CLI or the other way round.
    const offline = privacy || sensitive;
    const cli = !offline && ['claude', 'codex'].includes(this.settings.cloudCli) ? this.settings.cloudCli : null;
    const api = !offline && this.settings.cloudCli === 'api' && this.api ? this.api.route(this.settings) : null;
    const cloud = Boolean(cli || api);
    const viaCloud = cloud && deeper;
    // Plan-first ("Answer with: Your plan", the default once a plan CLI is set up): medium and hard questions go to the
    // plan, easy ones stay on the fast local model. "This Mac" keeps the plan for hard questions and "Go deeper" only.
    const planFirst = Boolean(cli) && this.settings.answerWith !== 'mac';
    // A follow-up carries the conversation in the prompt (the same text for every tier) and a shorter copy of the
    // context; "Go deeper" keeps the whole context, since it redoes the task on it.
    const followUp = history.length > 0;
    const contextText = packet.text && (followUp && !deeper ? followUpContext(packet.text) : trimForModel(packet.text, MAX_CONTEXT_CHARS));
    const prompt = buildPrompt(taskId, { ...packet, text: contextText }, { deeper, question, memory, instructions, history });
    // A first turn caches as before (not a typed question about a selection). A follow-up is only cacheable under a key
    // that includes its conversation, so it can never get a first turn's answer, and never by meaning.
    const thread = followUp ? ResponseCache.key(historyBlock(history)) : null;
    const cacheable = !privacy && !image && (followUp || (firstInThread && !question));
    // Errors cache by fingerprint so the same error with different paths/values reuses one answer.
    const identity = task.cacheByFingerprint ? fingerprint(packet.text || '').hash : normalize(prompt);
    // Routed and upgraded answers share the plain key, so a question that needed a stronger tier is instant next time.
    // Cache keys name the provider and model, never the key.
    const model = !viaCloud ? this.brain.modelId() : api ? `api:${api.provider}:${api.model(true)}` : `cli:${cli}`;
    const key = cacheable ? ResponseCache.key(taskId, identity, String(deeper), model, PROMPT_VERSION, ...(thread ? [`thread:${thread}`] : [])) : null;
    // A typed question may also match an earlier one with the same meaning, never across different context or memory.
    const similar = key && !followUp && packet.question && !task.cacheByFingerprint
      ? { group: ResponseCache.key(taskId, packet.text || '', memory.join('\n'), String(deeper), model, PROMPT_VERSION, ...(instructions ? [instructions] : [])), question: packet.question }
      : null;
    const exact = key && this.cache.get(key);
    const hit = exact || (similar && await this.cache.findSimilar(similar));
    if (hit) {
      onText(hit.text);
      this.count('cache');
      return { text: prefix + hit.text, mood: hit.mood, tier: 'cache', target: hit.target, detail: exact ? undefined : 'remembered a similar question', estimated: Boolean(task.estimated), replaceText: task.replaceable ? hit.text : undefined };
    }

    // Router (§2.10): model tiers weakest first; "Go deeper" keeps its own rule (plan if on, else the smart model).
    // Plan-first skips the slower smart local model; it stays the fallback for hard questions when the plan fails.
    const local = ['fast', this.brain.hasSmart?.() && 'smart'].filter(Boolean);
    const ladder = planFirst ? ['fast', 'cloud'] : [...local, cloud && 'cloud'].filter(Boolean);
    const typed = taskId === 'ask' || Boolean(question);
    const asked = typed ? question || packet.question : task.instruction(packet);
    const route = deeper ? null : estimate({ taskId, request: asked, context: packet.text });
    // kNN escalation memory: typed first turns only (a chip's instruction alone says nothing, and neither does "why?" out
    // of its thread), never in Privacy mode.
    const learn = typed && !privacy && !followUp;
    const maxTokens = deeper ? 900 : maxTokensFor(task.maxTokens, personal.length);

    this.lastPrompt = prompt;
    let streamed = false;
    const thinking = thinkingFor({ taskId, route });
    let quick = null; // the instant local answer shown while the plan works (Settings: "Quick take")
    const attempt = async (target) => {
      let text = '';
      let confidence = null;
      const parser = createMoodParser((piece) => { streamed = true; text += piece; onText(piece); });
      const onChunk = (chunk) => { quick?.stop(); parser.push(chunk); };
      // Redaction already ran on screen context (main/context.js); this pass also covers typed text and memory
      // before anything leaves the Mac.
      // The API's hard model is for "Go deeper" and hard questions; upgrades and fallbacks use the normal one.
      const hard = target === 'cloud' && Boolean(deeper || route?.level === 'hard');
      if (target === 'cloud') {
        const request = { system: SYSTEM_PROMPT, prompt: redact(prompt).text, onText: onChunk, signal, ...(image ? { image } : {}) };
        if (api) await api.ask({ ...request, hard });
        // Normal questions get the plan's fast model, hard ones and "Go deeper" its strongest; a warm process waits.
        else await this.cli.ask(cli, { ...request, level: hard ? 'hard' : 'medium', models: this.settings.planModels?.[cli], warm: planFirst });
      } else await this.brain.chat(prompt, { onText: onChunk, signal, maxTokens, smart: target === 'smart', thinking, onConfidence: (c) => { confidence = c; } });
      const mood = parser.finish(); // flushes the held first clause into `text`
      return { text: stripThink(text).trim(), mood, target, confidence, hard };
    };
    // Clears the streamed answer so a different one can take its place.
    const restart = () => {
      onRestart();
      streamed = false;
      if (prefix) onText(prefix);
    };

    // Quick take: streams the fast local answer under a label; the plan's first words replace it. Local only, so
    // it is shown even when the plan is slow, and it is never cached or counted.
    const startQuick = () => {
      const controller = new AbortController();
      const cancel = () => controller.abort();
      signal?.addEventListener('abort', cancel, { once: true });
      let shown = false;
      const q = { live: true };
      q.stop = ({ clear = true } = {}) => {
        if (!q.live) return;
        q.live = false;
        cancel();
        signal?.removeEventListener('abort', cancel);
        if (shown && clear) restart();
      };
      const parser = createMoodParser((piece) => {
        if (!q.live) return;
        if (!shown) onText(QUICK_LABEL);
        shown = true;
        onText(piece);
      });
      this.brain.chat(prompt, { onText: (c) => parser.push(c), signal: controller.signal, maxTokens }).then(() => parser.finish()).catch(() => {});
      return q;
    };

    let target = deeper ? (viaCloud ? 'cloud' : 'smart') : pickTier(route.level, ladder, { planFirst });
    let note = route && target !== 'fast' ? `routed: ${route.level === 'hard' ? 'hard' : 'trickier'} question` : '';
    // Sticky tier: a follow-up stays on the tier that answered the previous turn ("and in Python?" after a plan answer
    // reads as easy, but belongs on the plan), unless the router rates it harder or that tier is unavailable now.
    const previous = followUp && !deeper && history[history.length - 1].target;
    if (previous && ladder.includes(previous) && ladder.indexOf(previous) > ladder.indexOf(target)) {
      target = previous;
      note = 'follow-up: same model as the last answer';
    }
    const stronger = ladder[ladder.indexOf(target) + 1];
    const preRouted = Boolean(route && stronger && learn && await this.escalations.likelyHard(asked));
    if (preRouted) {
      target = stronger;
      note = 'routed: similar questions needed a stronger model';
    }
    // A picture the user chose to send only helps a model that can see it.
    if (image && cloud && target !== 'cloud') {
      target = 'cloud';
      note = '';
    }
    if (image && target === 'cloud') note = [note, 'with the screenshot'].filter(Boolean).join(' · ');
    if (planFirst && target === 'cloud' && !deeper && this.settings.quickTake) quick = startQuick();
    let answer;
    let fallback = false;
    try {
      answer = await attempt(target);
    } catch (err) {
      // A failed local model falls back to the plan; a routed (not chosen) plan call falls back to the Mac
      // (plan-first: the smart model for hard questions, else the fast one).
      const backup = planFirst ? (route?.level === 'hard' ? local[local.length - 1] : 'fast') : ladder[ladder.length - 2];
      const other = target === 'cloud' ? !deeper && backup : cloud && 'cloud';
      quick?.stop({ clear: false });
      if (!other || signal?.aborted || streamed) throw err;
      console.warn(`[resolve] ${target} model failed, using ${other}:`, err.message);
      fallback = true;
      note = '';
      if (target === 'cloud') {
        // Honest label: say the plan didn't answer and why (login, model, rate limit, offline), then answer locally.
        note = 'your plan didn’t answer, so this came from your Mac';
        prefix = `_Your plan didn’t answer (${String(err.message || 'unknown error').replace(/\s+/g, ' ').slice(0, 200)}), so this one is from your Mac._\n\n${prefix}`;
        restart(); // clears any quick take and key points, then shows the notice with them
      }
      target = other;
      answer = await attempt(target);
    }
    quick?.stop();

    // Self-check: a weak answer gets one automatic try on the next tier up. Never twice, never after a fallback.
    const next = ladder[ladder.indexOf(answer.target) + 1];
    const checkOpts = { request: asked, typed, level: route?.level, maxTokens: maxTokens || 400, taskId };
    let flags = deeper || fallback ? [] : check(answer.text, { ...checkOpts, confidence: answer.confidence });
    const upgrading = Boolean(flags.length && next && !signal?.aborted);
    if (upgrading) {
      const first = answer;
      restart();
      try {
        answer = await attempt(next);
        note = `upgraded: ${flags[0].label}`;
        flags = check(answer.text, { ...checkOpts, confidence: answer.confidence });
      } catch (err) {
        if (signal?.aborted) throw err;
        console.warn('[resolve] upgrade failed, keeping the first answer:', err.message);
        restart();
        onText(first.text);
        answer = first;
      }
    }

    const tier = answer.target === 'cloud' ? 'cloud' : 'local';
    this.count(tier === 'cloud' && api ? 'api' : tier); // "via your API key" is counted apart from "your plan"
    // "Go deeper" and a self-check upgrade both mean this question wanted a stronger tier. A pre-routed answer says
    // nothing about the weaker tier, so it leaves the log as it was.
    if (learn && !preRouted && !fallback && !signal?.aborted) this.escalations.record(asked, deeper || upgrading).catch(() => {});
    // Fallback answers and answers that still look weak are not cached.
    if (key && answer.text && !signal?.aborted && !fallback && !flags.length) this.cache.set(key, { text: answer.text, mood: answer.mood, target: answer.target }, similar);
    const planModel = tier === 'cloud' && !api && this.cli.modelFor?.(cli, answer.hard ? 'hard' : 'medium', this.settings.planModels?.[cli]);
    const detail = [tier === 'cloud' && (api ? api.label(answer.hard) : this.cli.label(cli)), planModel, note].filter(Boolean).join(' · ') || undefined;
    const { text, mood } = answer;
    return { text: prefix + text, mood, tier, target: answer.target, detail, smart: answer.target === 'smart', estimated: Boolean(task.estimated), replaceText: task.replaceable ? text : undefined, difficulty: route?.level || (deeper ? 'deeper' : undefined) };
  }
}

module.exports = { Resolver, createMoodParser, stripFlattery, normalize, isoWeek };
