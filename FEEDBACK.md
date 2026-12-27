# Feedback loop log

## 2026-10-25 — typed questions and instant answers

Tried 32 phrasings of the time, date, help and identity questions, including smart quotes, "?!", "right now", a "hey loon" prefix, "tell me the time", "today's date", "what can u do" and "help me!".

As a user, the biggest annoyance was that many natural phrasings missed the instant code answers and went to the language model. The model cannot know the time, so it could guess or stall. The worst case was the curly apostrophe that macOS autocorrect types in "what's the time?".

Fixed: the instant answers now match on a cleaned key (smart quotes, trailing punctuation, "right now", "please" and a leading "hey loon" removed). Added "tell me the time", "today's date", "date", "what can u do" and "help me". Test added in test/brain.test.js.

Left for later: small talk such as "hi", "thanks" and "what's up" still goes to the model. A short canned reply could save a model call.

Note for the next run: `npm test` shows 2 failures on main in this sandbox (WordNet and demo tests) because `npm install --ignore-scripts` skips building the wordnet data. They are not caused by the fixes.

## 2026-10-25 — reminders, calendar and focus commands

Tried 34 phrasings such as "please remind me…", "can you remind me to stretch at 4", "remind me tomorrow to buy milk", "remind me to", "set a timer for 10 minutes", "focus 90", "wake me at 7" and "book a table for 2 tonight at 8".

As a user, the worst problems were that a polite prefix ("please", "can you", "could you") made every command fall through to the model, and that "remind me tomorrow to buy milk" produced a reminder titled "to buy milk". A bare "remind me to" made a reminder titled "to".

Fixed: parseCommand now drops polite prefixes and a trailing "please" or "thanks" before matching, strips the leftover "to" from reminder titles, and returns null for an empty reminder. Tests added in test/assistant.test.js.

Left for later: "set a reminder for 3pm to call bob", "reminder: dentist friday 2pm", "set an alarm" and "wake me at 7" are not matched. "focus 90" and "focus mode" are not matched either. "remind me … every day" creates a one-time reminder with "every day" in the title, which is quietly dishonest and should either ask or say it is not recurring.

## 2026-10-26 — memory and privacy, redaction

Tried 27 snippets a person might select or paste, such as passwords in several shapes, card numbers with dashes, SSNs, API keys, connection strings, IBANs, bearer headers and .env lines.

As a user, the worst miss was .env style lines. `DB_PASSWORD=supersecret`, `AWS_SECRET_ACCESS_KEY=...` and `GEMINI_API_KEY=...` went to the model untouched, because the secret rule needed a word boundary before the name and an underscore is a word character. `Authorization: Bearer <token>` was also left alone.

Fixed: the secret rule now accepts prefixes and suffixes around the name (`DB_PASSWORD`, `api_key_prod`), and a new rule redacts bearer tokens. Test added in test/browser.test.js. Other failures in `npm test` are the same ones as on main in this sandbox (missing built data and dependencies).

Left for later: prose like "my password is swordfish", quoted values with spaces, "pw:", "passphrase:", SSNs written with spaces, and "cvv 123" are still not redacted. They need a looser rule that risks hiding normal sentences, so they should be decided deliberately.

## 2026-10-26 — translation and definitions

Tried 30 phrasings such as "define ephemeral", "define: ephemeral", "what does ephemeral mean?", "meaning of the word ephemeral", "what's the definition of serendipity", "translate this to spanish", "how do you say thank you in french" and "define mice".

As a user, the dictionary only worked when I highlighted a word or said "define X" out loud. Typing the same thing, or asking "what does X mean", went to the language model, which is slower and can invent senses. The offline WordNet lookup already handled these words.

Fixed: typed dictionary questions on the first turn of a thread now use the WordNet lookup through a shared `dictionaryTerm` in brain/define.js. Pronouns and phrases like "what does this error mean" still go to the model, and so does "what is python", so tech terms do not get an animal definition. Test added in test/brain.test.js. The two failures noted in earlier entries went away once I built the wordpos index locally, so they come from the sandbox install.

Left for later: "translate this to spanish" and "translate hello to spanish" are not parsed, so they go to the model, and the offline translator only ever goes to English (or Spanish from English). "define the word X" by voice passes "the word X" to WordNet and finds nothing. "define: x" with a colon is not matched.

## 2026-10-26 — developer help, error table

Tried 26 pasted errors such as Node stack traces, Python tracebacks, Java exceptions, Rust borrow errors, npm failures, git errors, shell "command not found" and bare HTTP codes.

As a user, the worst problem was a wrong answer given with confidence. Any error containing a number like 404 or 500 in a line reference (`app.js:404:3`, "at line 500") was explained as an HTTP 404 or 500. `Permission denied (publickey)` from git was explained as a file permission problem. `AttributeError: 'NoneType' ...`, the most common Python error, was not recognized.

Fixed: the 401, 403, 404 and 500 rules now use a shared `status` helper that skips line numbers. The permission rule skips SSH key failures. The NoneType rule also matches AttributeError. Tests added in test/modes.test.js and checked to fail before the change.

Left for later: no table entries for ValueError, ZeroDivisionError, Rust borrow errors, segfaults, npm ELIFECYCLE, React key warnings, 429 and 503, "Cannot set properties of null" and "command not found". The 3 failing tests in `npm test` here are the WordNet and demo ones from the sandbox install.

## 2026-10-26 — shopping and unit price

Tried 34 size strings and 11 price strings such as "16 oz (1 lb)", "Total 1kg (2 x 500g)", "8 oz x 3", "500 grams", "1 liter", "1 gallon", "1.299,99 €" and "1 299,00 €".

As a user, the worst problem was wrong numbers stated with confidence. "16 oz (1 lb)" was read as 907 g because both sizes were added. "1kg (2 x 500g)" became 2 kg. "8 oz x 3" ignored the 3. Spelled-out units like "grams", "kilograms", "liter" and "ounces" were not read at all, so those products dropped out of the unit price ranking. A European price like "1.299,99 €" was read as 1.29.

Fixed: parseQuantity now adds two sizes only when they sit side by side ("2 lb 4 oz"), takes the size after the x in a multipack, reads a trailing "x 3", and knows spelled-out units plus gallon and quart. parsePrice handles a thousands separator before a decimal comma. Tests added in test/modes.test.js and checked to fail before the change.

Left for later: "1 pint", "1 dozen", "100 sheets" and "500 gr" are not parsed. A price range ("$5.00 - $7.00") uses the low end and "Was $20 Now $15" uses the old price, which should be decided deliberately. The 3 failures in `npm test` are the WordNet and demo ones from the sandbox install.

## 2026-10-26 — food and menu

Tried a 14 item menu with euro prices, prices without a symbol, "Hamburger", "Cheeseburger", stock-based dishes and "free of" wording.

As a user, the worst problems were a euro price like "€11,50" turning into an item called "Margherita Pizza ,50" costing 11, and "Hamburger" and "Cheeseburger" being listed as likely vegetarian because only the word "burger" on its own was treated as meat.

Fixed: the menu price reader accepts a decimal comma, and the meat list knows hamburger, cheeseburger, hot dogs, brisket, pastrami and ribs. Test added in test/modes.test.js.

Left for later: lines with a price but no currency symbol ("Grilled Chicken Wrap - 13.50") are dropped. Promo lines like "$5 off today" become menu items. "Chicken-free" and "no beef" count as meat, which errs on the safe side. The 3 failures in `npm test` are the WordNet and demo ones from the sandbox install.

## 2026-10-26 — writing tools, fix grammar

Tried 25 texts such as "i has a apple", "their going to the store tomorow", "can u send me teh report asap", "Hola, como estas?", a letter with a doubled word, "ok", "alot of people" and "Could of been worse".

As a user, the worst problem was a wrong edit on text that was not English. "Hola, como estas?" became "Hold, coco etas?" and the cat would offer to replace my selection with that. Chat shorthand also broke. "can u send me teh report" became "can send me the report", because the checker turned "u" into "uh" and then dropped it.

Fixed: fixGrammar leaves a text of three or more words alone when it has no common English word, and the bubble says the checker only knows English. Lone "u" is skipped. Test added in test/modes.test.js and checked to fail before the change.

Left for later: "Me and him goes to school", "you're" used for "your" and "your welcome" are not caught. "ok" is changed to "okay" and "asap" is spelled out, which some people will not want. The 3 failures in `npm test` are the WordNet and demo ones from the sandbox install.

## 2026-10-26 — selection chips and classification

Tried 33 selections such as single words, short phrases, URLs, emails, prices, stack traces, shell commands, SQL, numbered lists, abbreviations like "Mr." and "p.m.", Japanese, Chinese, Russian and emoji.

As a user, the worst problem was that Chinese and Japanese selections were always a "word", because the classifier counted words by spaces. A whole sentence in Chinese got the Define chip instead of Explain, Summarize and Translate.

Fixed: classifySelection counts about one word per two CJK characters and knows the full-width sentence marks 。！？. Test added in test/browser.test.js and checked to fail before the change.

Left for later: abbreviations such as "Mr. Jones ... 5 p.m." count as several sentences, so a short sentence is offered paragraph chips. Shell commands like "git commit -m 'fix'" and SQL are not seen as code. Each needs care to avoid misclassifying plain prose. The `npm test` run here was limited to the browser tests because dependencies are not installed.

## 2026-10-26 — follow-up conversations and reply feedback

Tried 25 follow-up and feedback messages such as "no more emoji", "talk less", "less words", "can you be shorter next time", "ELI5", "simpler" and "too long didnt read", plus odd conversation histories (empty answers, a very long first answer, an answer that contains a closing conversation tag).

As a user, the worst problem was that style feedback phrased slightly differently was not understood. "No more emoji" and "can you be shorter next time" went to the language model, which may say it will remember while Loon changes nothing.

Fixed: the feedback parser accepts "no more emoji", "talk less", "less words" and ignores "next time". Test added in test/personal.test.js and checked to fail before the change.

Left for later: "simpler", "ELI5" and "explain it simply" are not style settings, so they go to the model as a follow-up, which is fine. An answer that contains the text of a closing conversation tag can end the history block early in the prompt, which is low impact since the model wrote it. Inside a thread, a short follow-up such as "date" or "help" returns the instant answer instead of continuing the thread. The 3 failures in `npm test` are the WordNet and demo ones from the sandbox install.

## 2026-10-26 — routines

Tried 32 routine phrasings such as "every weekday at 8:30 summarize my calendar", "everyday at 8 remind me to take meds", "every 2 hours remind me to stand up", "every mon, wed, fri at 6:30am tell me to run", "twice a day remind me to take pills" and "every day at 9 remind me to".

As a user, the worst problem was that "everyday" as one word, a very common spelling, was not read as a schedule, so the request fell through to the language model instead of making a routine card. A bare "remind me to" made a reminder named "To" that looked valid and would fire with the text "to".

Fixed: parseSchedule reads "everyday" like "every day". A reminder with no text after "to" now keeps an empty message and is marked not understood, so the confirm card asks what to say. Tests added in test/routines.test.js and checked to fail before the change.

Left for later: "twice a day" is not parsed. "every 1st of the month" gives a card with no time. "stop the gym reminder" and "cancel my routines" are not routine commands, only pause, delete and remove are. "delete all routines" looks for a routine named "all". The 3 failures in `npm test` are the WordNet and demo ones from the sandbox install.

## 2026-10-26 — page kinds

Tried menu, shop and bank pages such as a euro menu with "11,50 €", a euro shop with "9,99 €" and an Add to cart button, and the home pages of HSBC, TD Bank, Ally, login.gov, a hospital MyChart and Anthem.

As a user, the worst problem was that Loon did not look away on several bank, identity and health sites, so it would offer to read them. Prices written with the symbol after the number, common in Europe, were not counted, so menus and shops there were never recognized.

Fixed: more sensitive domains, and any host with a mychart, myhealth or patientportal label, are treated as sensitive. The price pattern accepts "11,50 €" and "9,99 €". Test added in test/browser.test.js. The 3 failures in `npm test` are the WordNet and demo ones from the sandbox install.

Left for later: the sensitive list is still a short fixed list, so a local bank not on it is only caught by a password field. Pages in other languages score low on food words, so non-English menus stay "other".

## 2026-10-26 — developer help, JSON to DTO

Tried 16 JSON inputs such as an empty object, a top-level array of objects, plain numbers and strings, trailing commas, single quotes, keys like "first-name" and "2fa", nested objects, dates, nulls, and JSON inside a markdown fence.

As a user, the worst problem was that pasting an API response (a top-level array) and asking for a Java DTO gave an empty code block, as did a plain value. That looks like a broken answer. Java with nested objects also left `// Item.java` headers followed by `package io.quicktype;` lines in the middle of the code. JSON copied from a README with a ``` fence was refused as invalid.

Fixed: top-level arrays are typed from their elements and say so, plain values get an honest "no fields" message, all package lines are removed, and a code fence around the JSON is ignored. Test added in test/modes.test.js and checked to fail before the change.

Left for later: trailing commas, single quotes and comments are rejected as invalid JSON, which is correct but unhelpful. The Kotlin entry in DTO_LANGUAGES uses an option value quicktype rejects, but no chip reaches it. The 3 failures in `npm test` are the WordNet and demo ones from the sandbox install.

## 2026-10-26 — history

Tried 25 phrasings such as "what did I ask yesterday", "what did I search for last week", "what did I ask you about the laptop", "show my history", "did I look up kubernetes" and "clear my history".

As a user, the worst problem was that time words became the search term. "What did I ask yesterday" searched the history for the word "yesterday" and said it had nothing, even with a full history. "What did I ask you about the laptop" searched for "you about the laptop". "show my history" and "history" were not understood.

Fixed: history questions now drop time words and the leading "you", and "show my history" lists recent items. History search has no date filter, so a time-only question shows the most recent items instead. Test added in test/assistant.test.js.

Left for later: a real date filter for "yesterday" and "last week". "Did I look up X", "have I looked up X before" and "what was my last question" are not matched. There is no spoken command to clear history, only Settings. "forget everything" goes to the memory forget action, which looks for a fact named "everything" and finds nothing, which may surprise a user who expects a wipe.

## 2026-10-27 — memory commands, remember and forget

Tried 19 phrasings such as "forget it", "forget about it", "forget everything", "forget everything you know about me", "forget me not", "Remember: my name is Sam", a bare "remember" and "remember my wifi password is hunter2".

As a user, the worst problem was that "Remember: my name is Sam" with a colon was not understood and went to the language model, which may claim it saved something. "forget it" and "forget about it" were treated as a request to delete memories. "forget everything" searched for a fact named "everything" and said it had nothing saved, which is untrue to what the user wanted.

Fixed: remember and forget accept a colon or comma after the verb, the idioms "forget it", "forget about it" and "forget that" fall through to normal chat, and "forget everything" or "forget all" now says to use Settings → Memory instead of word matching. Test added in test/assistant.test.js and checked to fail before the change.

Left for later: "remember my wifi password is hunter2" stores the secret as plain text in memory, because prose passwords are not redacted (see the 2026-10-26 redaction entry). "remember to buy milk" saves a fact "to buy milk" where a reminder is more likely meant. The 3 failures in `npm test` are the WordNet and demo ones from the sandbox install.

## 2026-10-27 — onboarding, "Get to know you"

Tried 22 answers such as names with accents, emoji, CJK and punctuation, allergies typed as "none", "No", "n/a" and "idk", a typed "I'm allergic to peanuts", interests with "rock and roll", and a long interest list, plus 15 style feedback phrases.

As a user, the worst problem was that answering "none" to the allergy question saved a pinned fact "I'm allergic to none" (same for "No" and "n/a"). That fact goes to the model with every food question. Typing "I'm allergic to peanuts" saved "I'm allergic to I'm allergic to peanuts".

Fixed: the shared list reader in brain/personal.js drops empty answers and a leading "allergic to" or "interested in". Test added in test/conversations.test.js and checked to fail before the change.

Left for later: "rock and roll" splits on "and" into two interests. A list of more than six items is cut silently. "speak french", "make it longer", "be casual" and "respond in hinglish" are not understood as style feedback. The 3 failures in `npm test` are the WordNet and demo ones from the sandbox install.

## 2026-10-27 — voice intents

Tried 40 spoken phrasings such as "yes, do it", "no thanks", "not now", "turn off focus", "go to sleep, Loon", "define: ephemeral", "define the word ephemeral", "explain this to me", "make this shorter" and "translate this to spanish".

As a user, the worst problem was that a natural spoken yes did not count as a yes. "Yes, do it" while a confirm card was waiting went to the language model as a question, so the action never ran. "No thanks" and "not now" had the same problem. "Turn off focus" and a trailing "Loon" ("go to sleep, Loon") also missed, and "define the word X" looked up "the word X".

Fixed: the yes and no lists accept "yes do it", "yes please", "no thanks" and "not now". Focus on and off accept "focus" without "mode". A trailing "Loon" is ignored, and define accepts a colon and "the word". Test added in test/voice.test.js and checked to fail before the change.

Left for later: "explain this to me", "explain it", "make this shorter", "simplify it" and "translate this to spanish" are not templates, so they go to the model as plain questions. "Which one is the cheapest one" is missed too. The 3 failures in `npm test` are the WordNet and demo ones from the sandbox install.

## 2026-10-27 — typed questions, math and conversions

Tried 24 inputs such as "2+2", "what is 15% of 80?", "what's 12 x 12", "(3+4)*2", "2^10", "5 miles in km", "100 f to c", "convert 3 cups to ml", "555-1234", "1/0" and "what is 3 in".

As a user, the worst problem was that arithmetic and unit conversions went to the local model. That breaks the house rule that code handles numbers, and a small model can get "15% of 80" or a Fahrenheit conversion wrong while sounding sure.

Fixed: a new brain/calc.js answers plain arithmetic, "X% of Y" and length, mass, volume and temperature conversions, and the resolver tries it before the dictionary and the model. It uses a small parser, not eval. Phone-like "555-1234", division by zero and unknown units still fall through. Test added in test/brain.test.js.

Left for later: tip splitting, "sqrt(4)", currency conversion (needs live rates), "1 pint" style mixed units like "5 ft 3 in", and small talk such as "hi" still go to the model. The 3 failures in `npm test` are the WordNet and demo ones from the sandbox install.

## 2026-10-27 — voice intents, edits on a selection

Tried 26 spoken phrasings such as "explain this to me", "explain it", "make this shorter", "shorten it", "simplify it", "make it easier", "rewrite this", "make this more professional", "make it warmer", "summarize this" and "translate this to spanish".

As a user, the worst problem was that the same edits that exist as chips did not work by voice. Saying "make this shorter" or "explain this to me" with text selected went to the language model as a plain question with no selection attached, so the answer had nothing to work on.

Fixed: new voice templates route shorter, rewrite, professional, warmer, summarize and the "it" and "to me" forms of explain and simplify to the matching selection tasks. They say "Select some text first" when nothing is selected. "Summarize this page" still goes to the page summary. Test added in test/voice.test.js.

Left for later: "translate this to spanish" still goes to the model, because the translate task only targets English and a template would promise more than it does. "eli5", "tl;dr" and "give me examples" are not templates. The 3 failures in `npm test` are the WordNet and demo ones from the sandbox install.

## 2026-10-27 — reminders, timers and focus (second pass)

Tried 30 phrasings such as "set a timer for 1 hour 30 minutes", "timer 10 min", "set an alarm for 7am", "wake me at 7", "set a reminder for 3pm to call bob", "reminder: dentist friday 2pm", "focus 90" and "remind me tmrw to pay rent".

As a user, the worst problem was that timers and alarms matched nothing, so they went to the language model, which cannot start a timer and may say it did. "Reminder: …" and "set a reminder for 3pm to …" also fell through, and "focus 90" did nothing.

Fixed in parseCommand. Timers and alarms become a timed Reminder ("Timer is up", "Wake up") that shows the usual confirm card, so the user sees exactly what will happen. "reminder …" and "set a reminder …" reuse the "remind me" path. "focus 90" now means 90 minutes. Tests added in test/assistant.test.js.

Left for later. "cancel my timer" and "what timers do I have" are not matched, since timers are plain Reminders. "start a 25 minute focus" and "remindme to…" are not matched. Three WordNet tests fail in this cloud sandbox because `npm install --ignore-scripts` skips the wordnet-db index step. They fail the same way on main.

## 2026-10-27 — developer help, error table (second pass)

Tried 27 pasted errors such as "ValueError: invalid literal for int()", ZeroDivisionError, "zsh: command not found: nvm", 429 and 503 responses, "Cannot set properties of null", ELIFECYCLE, RecursionError, FileNotFoundError, ETIMEDOUT and Rust or React warnings.

As a user, most of the common beginner errors missed the table and waited on the language model. "command not found" and "Too Many Requests" are the kind of thing I want answered at once.

Fixed: added table entries for non-numeric text conversions, division by zero, infinite recursion, file not found, setting a property of null, command not found, ELIFECYCLE, network timeout or reset, 429 and 503. Tests added in test/modes.test.js.

Left for later: segfaults, Rust borrow errors, React key warnings, ClassCastException, UnicodeDecodeError, "x is not iterable", EMFILE and certificate errors still go to the model. The 3 failures in `npm test` are the WordNet and demo ones from the sandbox install.

## 2026-10-27 — typed questions, small talk

Tried 24 openers and closers such as "hi", "Hello!", "hey loon", "yo", "what's up", "good morning", "thanks!", "thank you so much", "thx" and "cheers".

As a user, saying hi or thanks to a cat on my screen made it spin up the language model for a greeting, which is slow and sometimes brings a long, chatty answer.

Fixed: greetings and thanks now get a short instant reply from code. The test in test/brain.test.js covers them. I replaced "hello" with "banana" in the existing list of inputs that must reach the model, because "hello" is now an instant answer and the list only needs a non-math word.

Left for later: "bye" and "good night" still go to the model. "hello there" is left alone because an existing CLI test uses it as an arbitrary prompt. The 3 failures in `npm test` are the WordNet and demo ones from the sandbox install.

## 2026-10-27 — memory and privacy, redaction

Tried 25 inputs such as "my password is hunter2", "PIN: 4829", "passcode 884213", a card with CVV, a bare SSN, an AWS secret key, an "Authorization: Basic" header, a Mongo connection string and "the password reset link is fine".

As a user, the worst problem was that a sentence like "my password is hunter2" went through unredacted. Redaction only matched "password:" or "password=", but people type and speak "is". PINs, CVVs and Basic auth headers also passed through to the model.

Fixed: redaction now covers password, passcode, passphrase, PIN, CVV and CVC followed by "is", a colon or an equals sign, and "Basic" auth credentials. "password reset link" is left alone. Test added in test/browser.test.js.

Left for later: a bare nine digit SSN, "pw: …", short values like "token: abc", cookie values such as "sessionid=…", bank account numbers, passport numbers and dates of birth are not redacted. Email addresses and phone numbers are also kept on purpose, which may need a decision. The 3 failures in `npm test` are the WordNet and demo ones from the sandbox install.

## 2026-10-27 — translation, spoken commands

Tried 10 spoken and typed phrasings such as "translate it", "translate this for me", "translate that into French", "translate hello to spanish" and "translate this page".

As a user, "translate it" and "Loon, translate this for me" went to the language model as a plain question with no selection attached, even though "translate this" worked.

Fixed: the voice template now accepts "it", a trailing "for me" and "into english". Test added in test/voice.test.js and checked to fail before the change.

Left for later: "translate this to spanish" and "translate hello to spanish" still go to the model, because the translate task only targets English, so routing them there would promise something Loon cannot do. A target language slot would need the offline translator to take one. The 3 failures in `npm test` are the WordNet and demo ones from the sandbox install.

## 2026-10-27 — food and menu (second pass)

Tried a 13 line menu with promos, fees, add-ons, a bare price ("Grilled Chicken Wrap - 13.50"), a trailing euro sign ("Pad Thai 14.00 €") and dot leaders.

As a user, the worst problems were that "$5 off any entree today", "Free delivery over $25" and "Add bacon +$2" showed up as dishes, and one promo swallowed the next real dish as its description. Dishes priced without a leading symbol were dropped, so the cat recommended from a partial menu.

Fixed: extractMenu now reads a bare price at the end of a line and a currency sign after the number, and skips promo, fee and add-on lines. Test added in test/modes.test.js.

Left for later: two prices on one line ("$15.99 / $18.99") keep a slash in the name, "Soup $6 | Bowl $8" is one item, and a bare whole number without a symbol is still ignored.

## 2026-10-27 — shopping and unit price (second pass)

Tried 31 size strings and 12 price strings such as "32-oz", "1 pint", "500 gr", "12 fl. oz.", "2-pack 16 oz", "12-pack of 12 oz cans", "Was $20 Now $15", "5 for $10" and "$5.00 - $7.00".

As a user, the worst problems were that "32-oz bottle" was not read at all, so that product dropped out of the unit price ranking, and that "Was $20 Now $15" used the old price, which makes a sale item look more expensive than it is. Pints and "gr" were also unknown.

Fixed: parseQuantity accepts a hyphen between number and unit, and knows pints and "gr". parsePrice takes the price after "Now". Test added in test/modes.test.js.

Left for later: "12 cans x 12 fl oz" ignores the 12 cans, "1 dozen" and "100 sheets" are not parsed, and "5 for $10" reads as 5. A price range uses the low end. The 3 failures in `npm test` are the WordNet and demo ones from the sandbox install.

## 2026-10-28 — history (second pass)

Tried 14 phrasings such as "did I look up kubernetes", "have I looked up docker before", "what did I ask last", "what did I search for", "clear my history", "wipe history" and "what was my last question".

As a user, the worst problem was that "what did I search for" searched the history for the word "for" and "what did I ask last" searched for "last", so both said nothing was found. "Did I look up X" and "have I looked up X before" were not understood at all.

Fixed: both yes/no forms now search for X, and a stray "for" or "last" is dropped so the question lists recent items. Tests added in test/assistant.test.js. The 3 failures in `npm test` are the WordNet and demo ones from the sandbox install.

Left for later: no spoken "clear my history" or "wipe history", "what was my last question" is not matched, and there is still no real date filter.

## 2026-10-28 — routines (second pass)

Tried 29 routine phrasings such as "each morning remind me to stretch", "every other day…", "hourly remind me to stand", "every 2 weeks on friday remind me to submit timesheet", "biweekly…", "every first monday of the month…", "delete all routines" and "cancel my routines".

As a user, the worst problem was that "every 2 weeks on friday remind me to submit timesheet" became a weekly Friday routine with the message "2 weeks remind me to submit timesheet". The card looked valid and would have fired twice as often as asked.

Fixed: parseSchedule now reads "every N weeks", "every other week", "biweekly" and "fortnightly" for a single weekday, starting on the next such day, and describes it as "every other Friday". Two weekdays with a multi-week cycle are not understood, so the card asks instead of drifting. Test added in test/routines.test.js.

Left for later: "twice a day", "every first monday of the month", "stop the gym reminder" and "cancel my routines" are not routine commands. "delete all routines" answers that no routine is named "all routines", which is honest but not helpful. The 3 failures in `npm test` are the WordNet and demo ones from the sandbox install.

## 2026-10-28 — selection chips and classification (second pass)

Tried 28 selections such as "npm install express", "git commit -m 'fix'", "sudo apt-get update", "ls -la /tmp", SQL queries, "git is great", "Mr. Jones arrived at 5 p.m. today.", URLs, emails, prices and emoji.

As a user, the worst problem was that shell commands and SQL were treated as plain words or sentences. Selecting "npm install express" offered Define, and a SQL query got prose chips instead of the code ones. A short sentence with "Mr." and "p.m." was offered paragraph chips.

Fixed: classifySelection now treats SQL statements and lines that start with a known tool plus a flag, path or subcommand as code. Common abbreviations no longer count as sentence ends. Tests added in test/browser.test.js.

Left for later: a lone "x = 5" is still a word. Spanish questions starting with "¿" count as a word when short. The 3 failures in `npm test` are the WordNet and demo ones from the sandbox install.

## 2026-10-28 — writing tools, fix grammar (second pass)

Tried 23 texts such as "Dear Sam, I hope your well.", "They're going to there house", "Ill be there at 5 and im bringing cake", "Wich one is better?", "lol thx 4 the help", "I recieved the package" and "He dont know".

As a user, the worst problems were wrong edits on good text. A name like Sam was changed to SAM and later to something else. "im bringing cake" lost its "am" because the checker offered the single letter "i". "They're going to there house" cycled through 40 changes before it stopped.

Fixed: fixGrammar tries each span once, skips turning a capitalized word into all caps, and skips cutting a word to one letter. Test added in test/modes.test.js and checked to fail before the change.

Left for later: the first suggestion is sometimes wrong ("Wich" becomes "Wish", "adress" becomes "a dress", "untill" becomes "distill", "thx" becomes "the"). "your welcome" and "Ill" are not flagged. These need a better way to pick among suggestions. The 3 failures in `npm test` are the WordNet and demo ones from the sandbox install.

## 2026-10-28 — follow-up conversations (second pass)

Tried 17 typed messages inside a bubble thread, such as "thanks", "help", "ok", "yes", "date", "2+2", "what is 15% of 80", "shorter", "explain more" and "cheers", with and without a selection as context.

As a user, the worst problem was that typing "help" or "help me!" after an answer returned the list of Loon features instead of helping with the conversation. With a selection every message correctly went to the model with the thread.

Fixed: a bare "help" or "help me" only gets the feature list on the first turn of a thread. Later it goes to the model with the history. "what can you do" still shows the list. Test added in test/brain.test.js and checked to fail before the change.

Left for later: "ok", "yes" and "no" mid-thread cost a full model call. Time, date, sums and greetings still answer instantly mid-thread, which seems right. The 3 failures in `npm test` are the WordNet and demo ones from the sandbox install.

## 2026-10-28 — developer help, JSON to DTO (second pass)

Tried 8 JSON inputs such as keys like "first-name", "created_at", "2fa" and "userId", nested arrays with optional fields, mixed types, nulls only, empty arrays, empty objects and large ids, as Java and TypeScript.

As a user, the worst problem was that a Java DTO from an API response with snake_case keys had no way to bind them. `created_at` became `createdAt` with plain getters, so in Spring Boot the field would stay null with no error. The same went for `userId`, whose getter is `getUserID`.

Fixed: when any key is not a plain lowercase word, Java output uses Jackson `@JsonProperty` names and the generated Converter class is dropped. Simple keys still give the short plain classes. Test added in test/modes.test.js and checked to fail before the change.

Left for later: the `// Address.java` separators stay between classes, "2fa" becomes `the2Fa`, and mixed-type arrays give an odd class in Java. The 3 failures in `npm test` are the WordNet and demo ones from the sandbox install.

## 2026-10-28 — page kinds (second pass)

Tried 19 pages such as a look-alike host (chase.com.evil.com), citibank.com, wellsfargo.com.au, a checkout with a card field, an uppercase password type, and login forms that hide the password behind a text input with autocomplete hints.

As a user, the worst problem was that Loon did not look away on a login form whose password box is a plain text input marked `current-password` or `one-time-code`, and on citibank.com. The look-alike host was correctly not treated as the bank.

Fixed: password detection also matches `type="PASSWORD"`, `autocomplete=*-password` and `one-time-code`, and a few more banks are on the sensitive list. Test added in test/browser.test.js and checked to fail before the change.

Left for later: country variants such as wellsfargo.com.au and login.gov.uk are still not on the list, and non-English menus stay "other". The 3 failures in `npm test` are the WordNet and demo ones from the sandbox install.

## 2026-10-28 — CI repair, sign-up pages were treated as private

CI on the PR failed four screen-control checks because the Tea Club sign-up fixture was treated as a private page. An earlier change made any `autocomplete="...-password"` field mark the whole page sensitive, which also caught `new-password` on sign-up forms. The page-kind rule now only looks at `current-password` (a login form) next to `type="password"` and one-time codes. A test now keeps sign-up pages non-sensitive.

## 2026-10-28 — translation and definitions (third pass)

Tried 25 dictionary phrasings such as "define: ennui", "define ephemeral please", "ephemeral meaning", "ephemeral definition", "DEFINE Ephemeral!", "what does 'ephemeral' mean in this context" and "what do you mean".

As a user, "define ephemeral please" looked up the term "ephemeral please" and found nothing, and the one-word forms "X meaning" and "X definition" went to the model although WordNet answers them offline.

Fixed: dictionaryTerm in brain/define.js now drops a trailing "please", "pls" or "for me", accepts "define:" with a colon, and matches "X meaning" and "X definition". Pronoun forms such as "this meaning" still go to the model. Test added in test/brain.test.js.

Left for later: "pls define X" with a leading polite word, "what does X mean in english" and "synonym for X" still go to the model. The 3 failures in `npm test` are the WordNet and demo ones from the sandbox install.

## 2026-10-28 — settings UI (custom instructions and API settings)

Tried 20 inputs on the Settings validators in plain Node, such as a long "About you" with newlines, a reply language typed as "Español 🇪🇸", "pt-BR", "Brazilian   Portuguese", non-string values, model names with spaces or a leading dash, and custom base URLs with and without a scheme.

As a user, typing a region code like "pt-BR" in the reply language box saved "ptBR", and an emoji after the language left a trailing space so the prompt read "Reply in Español .".

Fixed: cleanPersonal in brain/personal.js now keeps hyphens, collapses spaces and trims the language. Test added in test/personal.test.js.

Left for later: a base URL typed without a scheme such as "localhost:11434/v1" gets an https:// message that does not suggest adding http://. A corrupted settings file with an object in "about" would save "[object Object]". The 3 failures in `npm test` are the WordNet and demo ones from the sandbox install.

## 2026-10-28 — reminders, timers and focus (third pass)

Tried 32 phrasings such as "remind me every day at 9 to take meds", "remind me in half an hour", "remind me on friday", "remindme to call bob", "timer 1h30", "start a 25 minute focus", "focus for an hour" and "cancel my timer". I also ran the recurring ones through the routine parser.

As a user, recurring reminders are handled well by routines, so the earlier worry about "every day" was already solved. The annoyances were that "remind me on friday" made a reminder titled "on friday", and that "start a 25 minute focus" and "focus for an hour" did nothing.

Fixed in parseCommand. A reminder with a time but no task is titled "Reminder", and focus accepts the length before the word or "an hour". Test added in test/assistant.test.js.

Left for later. "remindme to…", "timer 1h30", "set timer 5" and "cancel my timer" are not matched. The 3 failures in `npm test` are the WordNet and demo ones from the sandbox install.

## 2026-10-28 — memory and privacy, redaction (third pass)

Tried 31 snippets such as "password: 'my secret phrase'", "my password is: hunter2", "pw: hunter22", "pin 4829", "cvv 123", "Cookie: sessionid=…", "passport number: X1234567" and "enter your password to continue".

As a user, the worst problem was that a quoted password with spaces went through whole, because the value stopped at the first space. "password is: x", "pw: x" and a PIN or CVV typed without a colon were also left in place, and so was a session cookie value.

Fixed: the password, PIN and CVV rule now reads quoted values with spaces, accepts "is:" and "pw", and a second rule covers "pin 4829" and "cvv 123". The secret-name rule also knows sessionid. Test added in test/browser.test.js. The 3 failures in `npm test` are the WordNet and demo ones from the sandbox install.

Left for later: a bare nine digit SSN, SSNs with spaces, "token: abc" and other short values, Set-Cookie with "session=", bank account and routing numbers, and passport numbers are still not redacted.

## 2026-10-28 — food and menu (third pass)

Tried a 16 line menu with "Soup $6 | Bowl $8", a veggie burger, a hamburger, pound and euro prices, "Chicken-free Pad Thai", "MP" prices and a price with a note after it.

As a user, the worst problems were that the Veggie Burger was left out of the vegetarian picks because "burger" counts as meat, that a euro or pound price was shown with a dollar sign, and that "Soup $6 | Bowl $8" became one dish named "Soup | Bowl $8".

Fixed: meat-free qualifiers such as veggie, vegan, plant-based and meatless before burger, sausage and similar words no longer count as meat. Menu items keep their currency sign and the recommendation shows it. A line with two prices names the dish from the text before the first price. Test added in test/modes.test.js and checked to fail before the change.

Left for later: "Soup $6 | Bowl $8" should really be two dishes, "Margherita 12 / 16" is dropped, and "MP" lines are taken as the description of the dish above. The 3 failures in `npm test` are the WordNet and demo ones from the sandbox install.

## 2026-10-29 — shopping and unit price (third pass)

Tried 37 size strings and 13 price strings such as "1/2 gallon", "12 cans x 12 fl oz", "12-ct", "Pack of 12, 8 oz each", "2.5 kg / 5.5 lb", "5 for $10", "Save $5 $20" and "From $9.99".

As a user, the worst problems were wrong numbers stated with confidence. "1/2 gallon" was read as 2 gallons, so a half gallon looked four times bigger and won the unit price ranking. "12 cans x 12 fl oz" ignored the 12 cans. "12-ct" was not read. "5 for $10" was priced at $5 instead of $2 each.

Fixed: parseQuantity reads simple fractions before a unit, a count noun before the x in a multipack, and a hyphen in "12-ct". parsePrice divides "N for $P". Test added in test/modes.test.js.

Left for later: "1 dozen", "half gallon", "Set of 4" and "100 sheets" are not parsed. "Save $5 $20" takes the saving, "$5.00 - $7.00" takes the low end, and Indian lakh grouping ("₹1,29,999") reads as 1.29. The 3 failures in `npm test` are the WordNet and demo ones from the sandbox install.

## 2026-10-29 — developer help, error table (third pass)

Tried 30 pasted errors such as segfaults, Rust borrow errors, React key and hydration warnings, ClassCastException, UnicodeDecodeError, "x is not iterable", EMFILE, ENOSPC, certificate failures, ERESOLVE, rejected git pushes and "cannot find symbol".

As a user, the errors I hit most in a normal week still waited on the language model. An npm ERESOLVE wall of text, a full disk and a rejected push are all quick lookups.

Fixed: added table entries for ERESOLVE, disk full, too many open files, segmentation fault, untrusted certificates, rejected git push and Java "cannot find symbol". Test added in test/modes.test.js and checked to fail before the change.

Left for later: Rust borrow errors, React key and hydration warnings, ClassCastException, UnicodeDecodeError and "x is not iterable" still go to the model. The 3 failures in `npm test` are the WordNet and demo ones from the sandbox install.

## 2026-10-29 — onboarding and style feedback (second pass)

Tried 15 allergy answers such as "no allergies", "I have no allergies", "nothing really", "not that I know of", "rock and roll", "R&B, jazz" and a list of eight items, plus 25 style feedback phrases such as "make it longer", "be casual", "less detail", "answer in more detail" and "explain like I'm five".

As a user, the worst problem was that a natural "no" answer to the allergy question saved a pinned fact such as "I'm allergic to no allergies" or "I'm allergic to not that I know of". That fact goes to the model with every food question. Telling Loon "make it longer", "answer in more detail" or "be casual" did nothing and went to the model as a normal question.

Fixed: the no-answer check in brain/personal.js now accepts the longer phrasings, and the feedback rules accept "make it longer", "answer in more detail" and plain "be casual". Tests added in test/conversations.test.js and test/personal.test.js and checked to fail before the change.

Left for later: "rock and roll" and "R&B, jazz" style names still split on "and". A list of more than six items is cut silently. "less detail", "respond in hinglish" and "explain like I'm five" are not understood as style feedback. The 3 failures in `npm test` are the WordNet and demo ones from the sandbox install.

## 2026-10-29 — typed questions, math in words

Tried 39 inputs such as "15 percent of 80", "what's 8 times 9", "100 minus 37", "100 divided by 4", "what is 2 to the power of 10", "what's 7 squared", "how many cups in a gallon", "tip on 45 at 18%" and "20% off 80".

As a user, the worst problem was that people type and say math in words. "What's 8 times 9" and "15 percent of 80" went to the language model, which is slower and can get arithmetic wrong.

Fixed: calc now reads percent, times, plus, minus, divided by, to the power of and squared between numbers. Cases added in test/brain.test.js. The 3 failures in `npm test` are the WordNet and demo ones from the sandbox install.

Left for later: "how many cups in a gallon" and "how many ounces in a pound" are not parsed, "3 ft 2 in to cm" is not supported, and sqrt, "half of 50", "20% off 80", tip questions and "$20 - $5.50" with currency signs still go to the model.

## 2026-10-29 — routines (third pass)

Tried 29 routine phrasings such as "every weekday at 8:30am open github", "remind me every monday to water plants", "every 30 minutes remind me to stand", "on the 15th of every month remind me to pay bills", "twice a day remind me to drink water", "every day at 9am and 5pm remind me to stretch" and "every last friday remind me to x".

As a user, most phrasings gave the right card. The worst problem was "every day at 9am and 5pm remind me to stretch". The card showed a daily 9:00 AM routine with the message "5pm remind me to stretch", so the 5pm run was silently lost and the text was garbled.

Fixed: parseSchedule now refuses a schedule with a second time of day, so the card asks for the missing piece instead of showing a wrong one. Test added in test/routines.test.js and checked to fail before the change.

Left for later: a routine holds one time of day, so "twice a day" and "9am and 5pm" need either two routines or multi-time support. "every last friday" is not understood. The 3 failures in `npm test` are the WordNet and demo ones from the sandbox install.

## 2026-10-29 — writing tools by voice

Tried 36 spoken edit phrasings such as "make this a bit shorter", "tighten this up", "make it sound professional", "rewrite this more professionally", "fix the grammar", "proofread this", "rephrase this", "say this differently", "make it concise" and "fix typos".

As a user, the worst problem was that Fix grammar exists as a chip but could not be asked for by voice. "Fix the grammar" and "proofread this" went to the model as plain questions with no selection attached. Small variations of the edits that did work ("a bit shorter", "sound professional", "more professionally") missed their templates for the same reason.

Fixed: new voice templates send grammar, spelling and proofread requests to the fix grammar task, and the shorter, rewrite and professional templates accept the common variations. Test added in test/voice.test.js.

Left for later: "eli5", "tl;dr", "give me examples", "make this longer", "make this more polite" and "less formal" have no task behind them, so they still go to the model. The 3 failures in `npm test` are the WordNet and demo ones from the sandbox install.

## 2026-10-29 — page kinds (third pass)

Tried 26 hosts such as wellsfargo.com.au, chase.co.uk, hsbc.co.uk, barclays.com, login.gov.uk, medicare.gov, rabobank.nl, hdfcbank.com, signin.aws.amazon.com, a look-alike (bankofamerica.com.evil.com) and github.com/login.

As a user, the worst problem was that the cat did not look away on the country sites of banks it already knew. wellsfargo.com.au, chase.co.uk, hsbc.co.uk and barclays.com were all treated as ordinary pages. The same went for medicare.gov and a few Google and AWS sign-in hosts.

Fixed: a brand pattern now matches the big banks and payment sites with any two or three letter country suffix, and a few more sensitive hosts are on the list. The look-alike host still does not match. Test added in test/browser.test.js and checked to fail before the change.

Left for later: smaller national banks outside the list stay "other" unless they show a password field, and a plain page on github.com/login is classed as code, which is fine while the password field makes it private. The 3 failures in `npm test` are the WordNet and demo ones from the sandbox install.

## 2026-10-29 — selection chips and classification (third pass)

Tried 42 selections such as "ephemeral", "x = 5", "¿Cómo estás?", URLs, emails, prices, emoji, JSON, stack frames, Windows paths, CJK and Korean sentences, quoted text, SQL, shell commands and one-line imports.

As a user, the worst problem was that a selected "import React from "react"" got sentence chips and "#include <stdio.h>" got word chips. One-line imports have too few symbols to pass the code density check.

Fixed: classifySelection now treats one-line import, include, using and package statements as code. Test added in test/browser.test.js and checked to fail before the change.

Left for later: a lone "x = 5" and "x => x*2" are still words, a bare stack frame line such as "at Object.<anonymous> (/a/b.js:1:1)" is a word, and URLs, emails and Windows paths get word chips with no link or copy action.

## 2026-10-29 — history (third pass)

Tried 22 phrasings such as "what was my last question", "show me my history", "what have I asked", "recent searches", "my recent questions", "what did I ask earlier about spring boot" and "what did I ask about".

As a user, the worst problem was that several natural ways to ask for recent history were not understood and went to the language model, which cannot see my history. "what did I ask earlier about spring boot" also searched for "about spring boot", and a bare "what did I ask about" searched for the word "about".

Fixed: more recent-history phrasings now open the history list, and a leading "about" or "on" is dropped from the search words. Tests added in test/assistant.test.js.

Left for later: "clear my history" and "wipe history" are still not spoken commands, since deleting needs a confirm card. "what did we talk about" is not matched.

## 2026-10-29 — memory commands (second pass)

Tried 32 phrasings such as "remember to buy milk", "remember to", "remember me", "remember my wifi password is hunter2", "clear your memory", "delete my memories", "wipe memory" and "don't forget I'm vegan".

As a user, the worst problem was that "remember my wifi password is hunter2" saved the password as a memory, and memories go into later prompts. "remember to" and "remember me" saved a fact called "to" or "me". "clear your memory" and "delete my memories" went to the language model, which may say it cleared them when it did nothing.

Fixed: the remember action refuses text the redactor flags as a secret. "remember to buy milk" becomes a reminder. Bare "remember to", "remember me" and "remember:" save nothing. "clear your memory", "delete my memories" and "wipe memory" now point to Settings → Memory, like "forget everything". Tests added in test/assistant.test.js.

Left for later: "don't forget I'm vegan", "I'm vegetarian, remember that", "call me Sam" and "what did I tell you about food" are not parsed and go to the model, which may claim it saved something. The 3 failures in `npm test` are the WordNet and demo ones from the sandbox install.

## 2026-10-29 — settings UI (second pass)

Tried 18 inputs on the Settings validators in plain Node, such as base URLs typed as "localhost:11434/v1", "127.0.0.1:1234", "openrouter.ai/api/v1", "[::1]" with a port and "localhost.evil.com", plus damaged settings values (an object or array in "about", an object in the reply language, control characters).

As a user, pasting "localhost:11434/v1" for a local model server was rejected with a message about https, and "127.0.0.1:1234" said the URL did not look right. Both are the most common way to type a local address. A damaged settings file turned an object into "[object Object]" in the prompt, and an object in the language box saved "object Object".

Fixed: checkBaseUrl in brain/api-provider.js now assumes http for this Mac and https for any other host when no scheme is typed. cleanPersonal in brain/personal.js keeps only strings. Tests added in test/api-provider.test.js and test/personal.test.js.

Left for later: a base URL with a query string such as "?key=abc" is accepted and the key would sit in a stored setting outside the key store. Control characters and bidi marks in "About you" are kept. The 3 failures in `npm test` are the WordNet and demo ones from the sandbox install.

## 2026-10-29 — translation and definitions (fourth pass)

Tried 30 dictionary phrasings such as "pls define ephemeral", "could you define ephemeral", "hey loon define ennui", "whats ephemeral mean", "what does ephemeral mean in english", "define ephemeral 🤔", "definition: ephemeral" and "ephemeral means?".

As a user, a polite opener, a greeting, an emoji or an "in english" tail made the instant WordNet lookup miss, so a one-word question went to the language model.

Fixed: dictionaryTerm in brain/define.js now drops leading "please", "pls", "can you", "hey loon" and similar, trailing emoji and tails such as "in english", "exactly" and "lol". It also accepts "whats X mean", "X means" and "definition:". Pronoun forms such as "what does it mean" still go to the model. Test added in test/brain.test.js and checked to fail before the change.

Left for later: "what's X" and "what is X" alone are ambiguous with general questions, so they still go to the model. "wat does X mean" with a typo and "synonym for X" are not handled. The 3 failures in `npm test` are the WordNet and demo ones from the sandbox install.

## 2026-10-30 — follow-up conversations (third pass)

Tried 60 messages inside and outside a bubble thread, such as "ok thanks", "Thanks, that helps", "hello again", "lol", "half of that", "and 10% of it", "shorter", "tl;dr" and a single emoji.

As a user, the most common annoyance was a thank-you with a small extra word. "ok thanks" or "Thanks, that helps" cost a full model call and came back as a wordy answer, while plain "thanks" got the instant purr.

Fixed: the thanks reply also matches a leading "ok", "great" or "perfect" and trailing "that helps", "so much" or "loon". Thanks followed by a real request ("thanks, now translate it") still goes to the model. Tests added in test/brain.test.js and checked to fail before the change.

Left for later: "ok", "yes", "no" and "lol" mid-thread still cost a model call. "half of that" and "and 10% of it" need the previous number, so they go to the model, which is right but means arithmetic on an earlier answer is not done by code. The 3 failures in `npm test` are the WordNet and demo ones from the sandbox install.

## 2026-10-30 — developer help, JSON to DTO (third pass)

Tried 10 JSON inputs as Java and TypeScript, such as plain objects, nested objects, empty arrays and objects, trailing commas, single quotes, reserved words like "class" and "new", dates, nulls and arrays of differing objects.

As a user, the worst problem was that JSON copied from JavaScript code with a trailing comma (`{"a": 1,}`) was refused as "not valid JSON". That is a common shape when copying from a config file or a log line. Reserved words and dates already came out fine.

Fixed: a shared `parseJson` in brain/devtools.js strips the code fence and retries once without trailing commas. Both the validity check in skills.js and jsonToDto use it. Test added in test/modes.test.js and checked to fail before the change.

Left for later: single quoted keys and unquoted keys (JS object literals) are still refused. A null-only field becomes `Object`, "2fa" becomes `the2Fa`, and arrays of differing objects give an odd class. The 3 failures in `npm test` are the WordNet and demo ones from the sandbox install.

## 2026-10-30 — reminders, timers and focus (fourth pass)

Tried 31 phrasings such as "timer 1h30", "set a timer for 5", "set timer 5", "remindme to call bob", "remind me to pay rent on the 1st", "remind me in 10 to check oven", calendar bookings with a weekday and time, and shouted text like "REMIND ME TO CALL BOB AT 5".

As a user, the worst problem was "remind me to pay rent on the 1st". The date was not read, so I got a reminder with no time and "on the 1st" stuck in the title. Timers with a bare number or "1h30" matched nothing and went to the model, which cannot start a timer.

Fixed: extractWhen now reads "on the 1st" and "the 15th" as the next such day, and timers read "1h30" and a bare number as minutes. The confirm card still shows the exact time. Tests added in test/assistant.test.js.

Left for later. "remindme to…", "cancel my timer" and "remind me in 10 to check oven" (a bare number with no unit) are not handled. A date with no time of day lands at noon. The 3 failures in `npm test` are the WordNet and demo ones from the sandbox install.

## 2026-10-30 — food and menu (fourth pass)

Tried 40 menu lines such as "Egg-free Mayo Wrap $9", "Gluten-free Pasta $14", "Chicken-free Pad Thai $12", "Margherita Pizza $14 (V)", "Caesar Salad $9.50 GF", wing sizes with two prices and a full 20 dish menu for the three goals.

As a user, the worst problem was that any dish with "-free" in its name was thrown away as a promo, so "Gluten-free Pasta $14" never showed up. "Chicken-free Pad Thai" also counted as meat. Notes after the price left a double space in the dish name.

Fixed: "free" only counts as a promo when it is not part of a "-free" word, "-free" words no longer count as meat, and extra spaces in dish names are collapsed. Test added in test/modes.test.js and checked to fail before the change.

Left for later: "(V)" and "VEGAN" tags are kept in the name but not used to judge vegetarian. Prices written as a bare whole number ("Burger — 13") and "Fish & Chips 12.5" are not read. "Wings 6pc $8 | 12pc $14" is one dish. The 3 failures in `npm test` are the WordNet and demo ones from the sandbox install.

## 2026-10-30 — memory and privacy, redaction (fourth pass)

Tried 32 snippets such as "SSN 123 45 6789", "ssn: 123456789", "Set-Cookie: session=…", "my api key is …", "token: abc", "routing number …", "mot de passe: …", "password: p@ss word" and ordinary sentences like "the password must be at least 8 characters".

As a user, the worst problem was a labelled SSN being sent to the model when it was typed with spaces or without dashes, and a session cookie named `session` or a spoken "my api key is …" passing through untouched.

Fixed: labelled SSNs ("ssn", "social security number") are redacted in any digit grouping, "api key is/: X" is redacted, and every name=value pair in a Cookie or Set-Cookie header is redacted while attributes like Path stay. Test added in test/browser.test.js. The 3 failures in `npm test` are the WordNet and demo ones from the sandbox install.

Left for later: a bare nine digit number with no label, bank account and routing numbers, passport numbers, passwords labelled in other languages ("mot de passe", "contraseña"), unquoted passwords with spaces (the part after the first space leaks), and one time codes.

## 2026-10-30 — writing tools by voice (second pass)

Tried 42 spoken phrasings such as "fix my grammar", "check my spelling", "proofread", "summarize this for me", "sum this up", "give me examples", "rewrite this warmer", "make it short", "make it more polite" and "tldr this".

As a user, the worst problem was that natural short forms of tasks Loon already has went to the model as plain questions with no selection attached. "Fix my grammar" and "proofread" did nothing useful, and "give me examples" had a chip but no voice route.

Fixed: the voice templates now accept "my" grammar and spelling, a bare "proofread", "sum this up" and "for me" tails, "rewrite this warmer", "make it short" and "give me examples". Test added in test/voice.test.js and checked to fail before the change.

Left for later: "make this longer", "more polite", "less formal", "eli5" and "tl;dr" have no task behind them. "Translate this to Spanish" only has an English target. The 3 failures in `npm test` are the WordNet and demo ones from the sandbox install.

## 2026-10-30 — typed questions and instant answers (third pass)

Tried 42 typed questions such as "what year is it", "what month is it", "what day is tomorrow", "what's the day", "current date", "thanks 🙏", "what time is it? 🕐", "bye", "good night", "what's your name" and "what time is it in tokyo".

As a user, the worst problem was date questions going to the language model. A model cannot know today's date, so "what year is it" or "what day is tomorrow" could come back stale or invented. A trailing emoji also broke the instant answers for thanks and the time.

Fixed: year, month, tomorrow, yesterday, "what's the day", "current date" and "what is today" are now answered by code. Trailing emoji are ignored when matching instant answers. Test added in test/brain.test.js and checked to fail before the change.

Left for later: time in another city ("what time is it in tokyo") goes to the model, which cannot know it, and needs a timezone lookup in code. "bye", "good night", "what's your name", "who made you" and "how do i use loon" still go to the model. The 3 failures in `npm test` are the WordNet and demo ones from the sandbox install.

## 2026-10-30 — shopping and unit price (fourth pass)

Tried 27 size strings and 13 price strings such as "1 dozen", "half gallon", "Set of 4", "100 sheets", "500 gr", "Pack of 3 (6 oz each)", "₹1,29,999", "$.99" and "$5.00 - $7.00".

As a user, the worst problem was a price off by a factor of 100000. "₹1,29,999" read as 1.29, so a laptop looked almost free and won every ranking. "$.99" read as 99. "1 dozen" and "half gallon" were not read, so those products dropped out of the unit price ranking.

Fixed: parsePrice removes Indian grouping commas and reads a bare ".99". parseQuantity reads dozen, "a dozen", "half dozen" and "half gallon" style sizes. Test added in test/modes.test.js and checked to fail before the change.

Left for later: "Set of 4", "100 sheets", "$5.00 - $7.00" (takes the low end) and "Save $5 $20" are still not handled. The 3 failures in `npm test` are the WordNet and demo ones from the sandbox install.

## 2026-10-30 — routines (fourth pass)

Tried 27 routine phrasings, including "every mon wed fri at 7am remind me to run", "every day at 7.30pm remind me to read", "every other day remind me to floss", "every month on the 1st", "every day at noon", emoji messages, and Spanish.

As a user, two things were wrong. "every mon wed fri" kept only Monday and turned the rest into the reminder text. "7.30pm" was read as 7:00 with ".30pm" in the message.

Fixed: day lists may be separated by spaces, and a dotted time before am/pm is read as a colon time. Test added in test/routines.test.js and checked to fail before the change.

Left for later: "0730" style times, "mornings at 7", and non-English routines are not understood. The 3 WordNet and demo failures in `npm test` are the usual sandbox ones.

## 2026-10-30 — developer help, error table (fourth pass)

Tried 40 error lines such as "Cannot read property 'length' of undefined", "Module not found: Can't resolve 'react'", "java.net.BindException: Address already in use", "Port 8080 was already in use", ClassCastException, Rust borrow errors, Go nil pointer panics, TypeScript TS2345, Docker daemon errors and 502 and 504 responses.

As a user, the worst problem was the old Node wording "Cannot read property 'x' of undefined", still very common in logs, missing the table and going to the model. Webpack "Can't resolve" errors and Spring Boot "port already in use" messages also missed. The table also held a second npm conflict entry that could never match.

Fixed: the read and set property entries accept the quoted property name, the module entry accepts webpack's wording, and the port entry accepts BindException and Spring Boot messages. The dead duplicate npm entry is removed. Test added in test/modes.test.js and checked to fail before the change.

Left for later: ClassCastException, ImportError, AttributeError for types other than NoneType, Rust, Go and TypeScript errors, Docker daemon errors, SQL constraint errors, and 502 and 504 responses are not in the table. The 3 failures in `npm test` are the WordNet and demo ones from the sandbox install.

## 2026-10-30 — onboarding and style feedback (third pass)

Tried 32 style feedback phrases such as "less detail", "stop being so wordy", "answers too long", "stop the emojis", "no emoji please 🙏", "you're too chatty", "go back to english" and "respond in hinglish", plus 20 "remember this" statements.

As a user, the worst problem was that common ways of asking for shorter answers did nothing and went to the model as a normal question. "less detail", "stop being so wordy", "answers too long" and "you're too chatty" all missed. "stop the emojis" missed, and so did any emoji request that ended with an emoji character. "go back to english" did not undo a reply language.

Fixed: the feedback rules in brain/personal.js now accept these phrasings, and emoji characters are ignored while matching. Test added in test/personal.test.js and checked to fail before the change.

Left for later: "im vegetarian" without the apostrophe is saved as "Im vegetarian". "I have a peanut allergy", "I'm on a keto diet" and "I'm trying to lose weight" are not offered as memories. "respond in hinglish", "explain like I'm five" and "keep it simple" are not understood as style feedback. The 3 failures in `npm test` are the WordNet and demo ones from the sandbox install.

## 2026-10-30 — voice intents (third pass)

Tried 47 spoken phrasings such as "turn focus off", "turn on private mode", "go private", "what's the cheapest", "uh yes", "yeah sure", "um, make this shorter please", "tl;dr", "eli5" and "what does serendipity mean".

As a user, the worst problem was that "turn focus off" went to the model while "stop focus mode" worked. The same happened with "private mode". A filler like "um," or "uh" in front of a command or a yes also broke the match, and "what's the cheapest" missed the shopping answer.

Fixed: leading fillers are dropped, "turn focus off" and "private mode" on and off are accepted, "go private" turns privacy on, "what's the cheapest" routes to the value answer and "yeah sure" counts as a yes. Test added in test/voice.test.js and checked to fail before the change.

Left for later: "tl;dr", "eli5", "explain this page", "what does X mean" and "translate this to french" still go to the model. "do not disturb" and "quiet mode" are not mapped to focus. The 3 failures in `npm test` are the WordNet and demo ones from the sandbox install.

## 2026-10-31 — selection chips and classification (fourth pass)

Tried 32 selections such as a bare "Error: ENOENT…" line, prose that starts with "select", "x => x * 2", Windows and Unix paths, bullet lists, "Dr. Smith…" sentences, "5 p.m." and "U.S." sentences, SQL, shell commands and a Rust one-liner.

As a user, the worst problem was that a plain sentence like "select a nice option from the list below please" got code chips, because the SQL rule matched any text starting with "select" and containing "from". A plain "Error: ENOENT: no such file or directory" line only got sentence chips, so no error help was offered.

Fixed: the SQL rule now needs a column list (a star or comma separated names) between select and from. A line starting with "Error:" or "Exception:" now counts as an error. Tests added in test/browser.test.js and checked to fail before the change.

Left for later: "fn main() { println!(…) }" and "x => x * 2" are called sentences, "Segmentation fault" and "npm ERR! code ELIFECYCLE" get sentence chips, and a bullet list of four short items is a sentence. A one-column "select name from users" still counts as SQL, which is fine. The 3 failures in `npm test` are the WordNet and demo ones from the sandbox install.

## 2026-10-31 — memory commands (third pass)

Tried 22 phrasings such as "don't forget I'm vegan", "I'm vegetarian, remember that", "keep in mind I'm allergic to nuts", "remember this: I prefer short answers", "dont forget that i like oat milk" and "forget that I said vegan".

As a user, the worst problem was that the most natural ways to ask Loon to remember a fact fell to the language model, which may say it saved something when it did not. "remember this: X" also saved the text "this: X".

Fixed: "don't forget X", "keep in mind X", "X, remember that" and "remember this: X" now save the fact. "don't forget to call mom at 5" becomes a reminder, and a bare "don't forget" saves nothing. Test added in test/assistant.test.js.

Left for later: "call me Sam", "my name is Sam", "you should know I'm vegan" and "what did I tell you about food" still go to the model. The 3 failures in `npm test` are the WordNet and demo ones from the sandbox install.

## 2026-10-31 — typed questions, money and "how many" conversions

Tried 46 inputs such as "15% of $80", "$45 * 1.08", "20% off 80", "tip on 45 at 18%", "how many cups in a gallon", "how many oz in a lb", "what's 3 cubed", "sqrt(16)", "half of 50", "5'10 in cm" and "100 km/h in mph".

As a user, the worst problem was that anything with a price went to the language model. A currency symbol broke "15% of $80" and "$45 * 1.08", which are the most common sums while shopping. "20% off 80" and "how many cups in a gallon" were missed too.

Fixed: calc ignores a currency symbol while calculating and puts it back on the answer with two decimals, answers "N% off M", and reads "how many X in a Y". Cases added in test/brain.test.js and checked to fail before the change.

Left for later: "tip on 45 at 18%", "what's 3 cubed", "sqrt(16)", "half of 50", "7 mod 3", "5'10 in cm" and speed units are not parsed. The 3 failures in `npm test` are the WordNet and demo ones from the sandbox install.

## 2026-10-31 — page kinds (fourth pass)

Tried 27 hosts such as mail.proton.me, app.hey.com, icloud.com/mail, tiaa.org, ameriprise.com, login.yahoo.com, dashboard.stripe.com, nerdwallet.com, gist.github.com and docs.google.com, plus a few small pages with prices, menu words and many form fields.

As a user, the worst problem was that the cat did not look away on retirement and brokerage sites like tiaa.org and ameriprise.com, on Yahoo sign-in and on the Stripe dashboard. Proton Mail and HEY were also treated as ordinary pages, so I got no email actions there.

Fixed: those hosts are now on the sensitive list, and Proton, HEY, AOL and Zoho mail are on the email list. Test added in test/browser.test.js and checked to fail before the change.

Left for later: iCloud Mail lives at icloud.com/mail, so it needs a path check. Small national banks outside the list still rely on a password field. The 3 failures in `npm test` are the WordNet and demo ones from the sandbox install.

## 2026-10-31 — translation and definitions (fifth pass)

Tried 33 dictionary and translation phrasings such as "wat does ephemeral mean", "whats the meaning of ennui", "what does ephemeral even mean", "what does ephemeral mean again", "what does ephemeral mean thanks", "translate this to spanish" and "translate hello to spanish".

As a user, small typos and filler words in a dictionary question made the instant WordNet lookup miss, so a one-word question went to the language model. "what does ephemeral even mean" was read as the two word term "ephemeral even".

Fixed: dictionaryTerm in brain/define.js accepts "wat", "wut" and "whats the meaning of", drops "even", "actually", "really" and "exactly" before "mean", and drops "again", "thanks", "thx", "btw" and "tho" at the end. Test added in test/brain.test.js and checked to fail before the change.

Left for later: "translate this to spanish" and "translate hello to spanish" still go to the model, since the translate task only targets English. "synonym for X", "opposite of X" and "what does X stand for" are not handled. The 3 failures in `npm test` are the WordNet and demo ones from the sandbox install.

## 2026-10-31 — writing tools by voice (third pass)

Tried 40 spoken edit phrasings such as "make it way shorter", "cut this down", "make it more polite", "rewrite this to be more polite", "rewrite it in a friendlier tone", "proofread this for me", "check this for typos", "make this longer" and "eli5".

As a user, ordinary variations of the edit commands missed the templates and went to the language model as a question, so nothing was offered to replace my selection. "proofread this for me" and "make it way shorter" were the most annoying.

Fixed: the shorter, professional, warmer and fix grammar templates in brain/intents.js accept "way" and "much", "cut this down", "polite", "friendly", "in a friendlier tone", "proofread this for me" and "check this for typos". Test added in test/voice.test.js and checked to fail before the change.

Left for later: "make this longer", "expand this", "make it more casual", "make this clearer", "improve this", "polish this", "reply to this" and "eli5" still go to the model because there is no task for them. The 3 failures in `npm test` are the WordNet and demo ones from the sandbox install.

## 2026-10-31 — history (fourth pass)

Tried 25 phrasings such as "what did I ask", "what have I asked you", "what's my history", "what are my recent questions", "recent history", "what did we talk about yesterday", "find my question about redis" and "show me what I looked up".

As a user, the worst problem was that the plainest forms, "what did I ask" and "what have I asked you", were not understood and went to the language model, which cannot see my history. "find my question about redis" searched my files instead of my history.

Fixed: those forms and "what's my history", "what did we talk about" now open the recent history list, and "find my question/search about X" searches the history. Test added in test/assistant.test.js and checked to fail before the change.

Left for later: "show me what I looked up" is still not matched, and "remind me what I asked" becomes a reminder. The 3 failures in `npm test` are the WordNet and demo ones from the sandbox install.

## 2026-10-31 — reminders, timers and focus (fourth pass)

Tried 40 phrasings such as "wake me up at 6:45 tomorrow", "set a timer for 1 hour 30 minutes", "10 minute timer", "set a 5 minute timer for tea", "remind me next friday about the dentist", "reminder: dentist friday 2pm", "focus mode", "snooze 10 minutes" and "remind me end of day to submit report".

As a user, the worst problem was a wrong time stated with confidence. "Wake me up at 6:45 tomorrow" made a reminder for 6:45 PM, because the rule that reads a bare small hour as the afternoon also applied to alarms. A labeled timer such as "set a 5 minute timer for tea" was not understood, and "remind me next friday about the dentist" got the title "about the dentist".

Fixed: alarms and "wake me" no longer move a bare hour to the afternoon, a timer can carry a "for …" label that shows in the reminder title, and a leading "about" is dropped from reminder titles. Test added in test/assistant.test.js and checked to fail before the change.

Left for later: "end of day" is not a time and stays in the title with no time set. "snooze 10 minutes", "cancel my timer", "focus mode" and a bare "set a timer" are not matched. "Every day" in a one-time reminder is still not flagged. The 3 failures in `npm test` are the WordNet and demo ones from the sandbox install.

## 2026-10-31 — settings UI (third pass)

Tried 11 base URLs on the custom provider check in plain Node, such as a query string with a key, a fragment, a bare "?", a trailing slash, a full chat completions path, an upper case scheme, a private network address, an IPv6 localhost and a bad port.

As a user, pasting a URL like "https://x.ai/v1?key=abc" was accepted. The key would sit in a stored setting outside the key store, and requests append paths after the base, so the call would also break in a confusing way.

Fixed: checkBaseUrl in brain/api-provider.js now rejects anything after a "?" or "#" and says to use the key field. Test added in test/api-provider.test.js and checked to fail before the change.

Left for later: a pasted full endpoint such as ".../v1/chat/completions" is kept as the base, so requests go to a doubled path. A private network address like 192.168.1.5 is refused with the https message, which is correct but does not say why. The 3 failures in `npm test` are the WordNet and demo ones from the sandbox install.

## 2026-10-31 — onboarding and style feedback (second pass)

Tried 28 style feedback phrases and 8 allergy and interest answers, including "speak french", "stop being so formal", "respond in hinglish", "rock and roll", "R&B, hip-hop", "none" and a name with HTML tags.

As a user, "speak french" and "stop being so formal" did nothing and went to the model as a normal question. The list answers held up, since "rock and roll" is joined back together when saved.

Fixed: parseFeedback accepts "speak <language>" and "stop being (so) formal, serious or stiff". Test added in test/personal.test.js and checked to fail before the change.

Left for later: "Call me" names keep the letters of HTML tags ("José <b>María</b>" becomes "José bMaríab"). "simpler words", "less jargon", "be nicer" and "respond in hinglish" have no setting to map to. The 3 failures in `npm test` are the WordNet and demo ones from the sandbox install.

## 2026-10-31 — developer help, JSON to DTO (fourth pass)

Tried 15 inputs such as JS object literals with single quotes and bare keys, comments, a string that contains ",}", a fenced block, NaN, two JSON documents on separate lines, an empty array, an empty object and text around the JSON.

As a user, the worst problem was that an object copied from JavaScript source (`{name: 'Ann', age: 3}`) was refused as "not valid JSON". That is what most code snippets look like.

Fixed: the retry in `parseJson` now rewrites single quotes, bare keys, comments and trailing commas outside of strings. It replaces the old comma regex, which could also have changed a string such as "a,}". The old test that expected single quotes to be rejected now checks a truly broken input, and a new test covers the literal case.

Left for later: JSON lines (one object per line), NaN, Python-style True/None, and JSON with text around it are still refused. A null-only field becomes `Object`. The 3 failures in `npm test` are the WordNet and demo ones from the sandbox install.

## 2026-10-31 — developer help, error table (fifth pass)

Tried 38 pasted errors such as Python ImportError and ValueError, Rust "borrow of moved value", Go nil pointer panics, TypeScript TS2345, a Docker daemon error, Node "heap out of memory", ClassCastException, 502 and 504 responses, React key and hydration warnings and SQL duplicate key errors.

As a user, the common production errors were still going to the model. The Node heap out of memory crash, a 502 or 504 from a proxy, "Cannot connect to the Docker daemon", Java ClassCastException, Go nil pointer panics and the Rust moved value error all missed the table, so a simple lookup cost a model call.

Fixed: added seven table entries for these. The 502 and 504 entries skip line numbers like the other status codes. Tests added in test/modes.test.js.

Left for later: TypeScript errors, AttributeError for types other than NoneType, "TypeError: 'int' object is not subscriptable", React key and hydration warnings, SQL constraint errors, NoSuchMethodError and UnsupportedClassVersionError are still not in the table. The 3 failures in `npm test` are the WordNet and demo ones from the sandbox install.

## 2026-11-01 — memory and privacy, redaction (fifth pass)

Tried 26 snippets such as "routing number 021000021", "account #: 00123456789", "passport no. X1234567", "my verification code is 482913", "your OTP: 554433", "mot de passe: …", "contraseña: …", "Passwort: …", a quoted DB_PASSWORD with spaces and ordinary sentences about accounts and passports.

As a user, labelled bank, routing and passport numbers and one-time codes went to the model untouched, and so did a password labelled in French, Spanish or German.

Fixed: a new rule redacts a value that has a digit after labels such as account, routing, sort code, passport, verification code and OTP. The password rule also knows mot de passe, mdp, contraseña, clave, passwort and kennwort. Test added in test/browser.test.js and checked to fail before the change.

Left for later: three digit codes in groups ("2FA code 123 456"), recovery codes without digits, `DB_PASSWORD="correct horse"` (quoted with spaces), bare "token: abc" and "bearer token eyJ…" without the word Bearer in front. The 3 failures in `npm test` are the WordNet and demo ones from the sandbox install.

## 2026-11-01 — food and menu (fifth pass)

Tried three menus with 30 lines such as "Side salad $4.5", "Cheese pizza $9.5 (vegetarian)", "Tofu Stir-fry — $13", "Veg Burger $12", dot leaders, a euro price with a comma, kids items and tax and tip lines.

As a user, the worst problem was a one-digit cent price. "Side salad $4.5" became a dish called "Side salad .5" at $4.00, so the price and the name were both wrong. "Veg Burger" counted as meat and could be shown with protein from the next line. An em dash before the price stayed in the dish name.

Fixed: prices accept one or two decimals, em dashes are trimmed from names, and "veg" counts as a meat-free word like "veggie". Test added in test/modes.test.js and checked to fail before the change.

Left for later: a bare whole number price ("Soup of the Day 6") is still ignored, and the dish line is then used as the description of the dish above it, which can give a wrong protein. A range such as "$11 - 14" keeps the dash in the name. The 3 failures in `npm test` are the WordNet and demo ones from the sandbox install.

## 2026-11-01 — follow-up conversations (fourth pass)

Tried 30 short messages typed mid-thread or alone, such as "thanks a ton", "tysm", "got it thanks", "many thanks", "thanks again", "hi again", "ok", "yes", "lol", "perfect", "good night" and "what time is it in tokyo".

As a user, the annoying part was that ordinary ways of saying thanks still cost a full model call and came back wordy, while "thanks" got the instant purr. "tysm", "thanks a ton", "got it thanks" and "hi again" were the common ones.

Fixed: the thanks reply now also matches "tysm", "many thanks", "a ton", "again", "kindly", "mate" and a leading "got it", "gotcha" or "makes sense". The greeting also takes "again". Test cases added in test/brain.test.js and checked to fail before the change. One test in test/cli-provider.test.js used "hello again" as a stand-in for a model question, so I changed that input to "tell me a story" and kept the assertion.

Left for later: "ok", "yes", "lol", "gm" and "good night" still go to the model. "what time is it in tokyo" goes to the model, which cannot know the time, so it may guess. "tip on 45 at 18%" and "how many km is 10 miles" are not handled by the calculator. The 3 failures in `npm test` are the WordNet and demo ones from the sandbox install.

## 2026-11-01 — routines (fifth pass)

Tried 30 routine phrasings such as "every day at 0:15", "every hour on the hour remind me to drink", "every first monday of the month", "every weekday at 9am and 5pm", "twice a day", "every day except sunday", "every 1st of the month" and "every other friday at 4".

As a user, two things were wrong. "every day at 0:15" was scheduled for 12:15 PM, noon instead of just after midnight. "every hour on the hour remind me to drink" became a plain message reading "The hour remind me to drink".

Fixed: hour 0 is no longer pushed to the afternoon, and "on the hour" is dropped with the interval. Test added in test/routines.test.js and checked to fail before the change.

Left for later: "every day except sunday" quietly becomes every day, which is dishonest. "every first monday of the month", "every 1st of the month", "every other friday at 4" and "twice a day" are not understood, though the first three at least show a card to fix. The 3 failures in `npm test` are the WordNet and demo ones from the sandbox install.

## 2026-11-01 — shopping and unit price (fifth pass)

Tried 39 size strings and 22 price strings such as "1,000 g", "6x330ml", "12 x 12 fl oz", "Net wt 12 oz", "Pack of 2", "1/2 lb", "CA$ 12.50", "Rs. 1,299", "1 299,00 €" and "Was $20 Now $15".

As a user, the worst problem was a size with a thousands comma. "1,000 g" was read as 1 g, so that product looked a thousand times too expensive per gram and fell to the bottom of the ranking.

Fixed: parseQuantity drops a thousands comma when exactly three digits follow it, and leaves "0,125 l" and "1,5 l" as decimals. Test added in test/modes.test.js and checked to fail before the change.

Left for later: "Set of 4", "three pack", "a pound", lengths such as "25 ft", "Save $5 $20" (takes 5) and "$5.00 - $7.00" (takes the low end) are still not handled.

## 2026-11-01 — typed questions, tips and quick maths (fourth pass)

Tried 35 inputs such as "tip on 45 at 18%", "15% tip on $80", "half of 50", "sqrt(16)", "square root of 144", "what's 3 cubed", "7 mod 3", "5'10 in cm", "100 usd to eur" and "1,5 + 2".

As a user, the worst problem was that tip questions, which come up at every restaurant, went to the language model. Roots, "half of" and "cubed" did too.

Fixed: calc answers "tip on N at P%", "P% tip on N" (with the currency symbol kept), "half / a third / a quarter of N", sqrt and "square root of N", and "N cubed". Cases added in test/brain.test.js and checked to fail before the change.

Left for later: "7 mod 3", "5'10 in cm", speed units, "5 factorial", "how many days in a year" and currency conversion (needs live rates, so it should say so). "10 / 0" falls through to the model. The 3 failures in `npm test` are the WordNet and demo ones from the sandbox install.

## 2026-11-01 — writing tools by voice (fourth pass)

Tried 41 spoken phrasings on a selection such as "make this less formal", "make it casual", "make this longer", "expand this", "tldr", "tl;dr this", "summarize", "eli5", "translate this to spanish", "draft a reply", "make this clearer" and "improve my writing".

As a user, the plain word "summarize" and "tldr" are what I would say after selecting a paragraph, and both went down the slow question path instead of the summarize task.

Fixed: "summarize", "tldr" and "tl;dr this" now route to the summarize task. Cases added in test/voice.test.js and checked to fail before the change.

Left for later: there is no task for "make it more casual", "make this longer", "make it clearer" or "improve this", so they reach the model as free questions. "Translate this to spanish" ignores the language because the translate task only goes to English. The 3 failures in `npm test` are the WordNet and demo ones from the sandbox install.

## 2026-11-01 — voice intents (fourth pass)

Tried 45 spoken phrasings such as "explain this page", "tell me what this page is about", "what's the cheapest one", "which one is cheaper", "eli5", "explain like I'm five", "dumb it down", "do not disturb", "translate this to french" and "what does this word mean".

As a user, the worst problem was that page questions like "explain this page" went to the model, which has no page text unless the page task fetches it. "what's the cheapest one" and "which one is cheaper" also missed the shopping answer. "eli5" and "dumb it down" are common ways to ask for a simpler version and all went to the model.

Fixed: those phrasings now route to the page summary, shopping value and simplify tasks. Test added in test/voice.test.js and checked to fail before the change.

Left for later: "translate this to french" still ends up as a plain question because the translate task only targets English. "do not disturb", "quiet mode" and "stop listening" are not mapped to anything. The 3 failures in `npm test` are the WordNet and demo ones from the sandbox install.

## 2026-11-01 — selection chips and classification (fifth pass)

Tried 38 selections such as "Segmentation fault (core dumped)", "npm ERR! code ELIFECYCLE", "bash: foo: command not found", `console.log("hi")`, `print("hello")`, `x => x * 2`, `fn main() { println!("hi"); }`, a bullet list, bare URLs, emails, prices, a shebang script and Japanese and German sentences.

As a user, the worst problem was that a one-line code snippet with three words or fewer got the word chips, so selecting `console.log("hi")` offered Define. Short arrow functions and Rust `fn` lines were called sentences. Common crash lines such as a segfault, an npm error and "command not found" got sentence chips, so no error help was offered.

Fixed: a single line that is a function call, an arrow function or an `fn` definition now counts as code. The npm, segfault and "command not found" lines now count as errors. Tests added in test/browser.test.js and checked to fail before the change.

Left for later: a bullet list of four short items is still a word, a shebang script with two lines is a word, and `mvn clean install` or `cargo run` are words because the shell rule only knows a fixed tool list. The 3 failures in `npm test` are the WordNet and demo ones from the sandbox install.

## 2026-11-01 — translation and definitions (sixth pass)

Tried 33 phrasings such as "define the word ephemeral", "whats ephemeral mean", "what does 'ephemeral' mean", "synonym for happy", "another word for big", "opposite of happy", "what does NASA stand for", "pronounce ephemeral" and "what does break a leg mean".

As a user, the dictionary phrasings were already solid. The gap was "synonym for X" and "another word for X", which went to the language model even though WordNet already holds the answer. That is slow and the model can list words that do not fit.

Fixed: a new `synonymTerm` and `synonyms` in brain/define.js answer those questions from WordNet in code, before the model, on the first turn of a thread. Tests added in test/brain.test.js, including the resolver ladder.

Left for later: antonyms ("opposite of happy") need the WordNet pointer chase. "what does NASA stand for", idioms like "break a leg", "pronounce X" and typos such as "definiton" still go to the model. "translate hello to spanish" is still not parsed.

## 2026-11-01 — memory commands (fourth pass)

Tried 32 phrasings such as "don't remember this", "remember i'm vegan pls", "pls forget everything", "what's in your memory", "show my memories", "stop remembering things" and "can you remember that I'm vegan?".

As a user, the worst problem was "don't remember this" saving a memory that said "don't", the opposite of what I asked. "pls" was not treated as polite, so "pls forget everything" and "remember i'm vegan pls" went wrong or saved the "pls". Asking "what's in your memory" went to the language model, which can invent a list.

Fixed: a leading "don't", "never" or "stop" before a trailing "remember this" saves nothing. "pls" and "plz" count as polite words. "what's in your memory", "show my memories" and "what have you saved about me" now show the real list of facts. Test added in test/assistant.test.js.

Left for later: "call me Sam", "my name is Sam" and "you should know I'm vegan" still go to the model. "delete memory about food" and "list what you know" are not matched. The 4 failures in `npm test` are the WordNet and demo ones from the sandbox install and fail the same way without this change.

## 2026-11-01 — page kinds (fifth pass)

Tried 31 hosts such as icloud.com/mail, outlook.com, mail.live.com, mail.yandex.com, td.com, rbc.com, santander.co.uk, onlinesbi.sbi, zerodha.com, hmrc.gov.uk, cigna.com, aetna.com and healthequity.com.

As a user, the worst problem was that the cat did not look away on Canadian, Indian and UK banks, the UK tax site and big health insurers, so it would offer to read an account page. iCloud Mail, outlook.com and Yandex Mail were treated as ordinary pages, so no email actions showed up.

Fixed: those hosts are now on the sensitive list, the common webmail hosts are on the email list, and iCloud Mail is detected by its /mail path so iCloud Photos stays an ordinary page. Test added in test/browser.test.js and checked to fail before the change.

Left for later: many smaller national banks (ing.nl, other regional banks) still rely on a password field. Insurer marketing pages now go quiet too, which errs on the safe side. The failures in `npm test` here are the WordNet and demo ones from the sandbox install (4 this run).

## 2026-11-02 — developer help, JSON to DTO (fifth pass)

Tried 16 inputs such as a Python dict with True, False and None, JSON lines from a log, a response with a sentence before and after it, a fenced block with prose around it, two objects on separate lines and plain prose with two lines.

As a user, the worst problem was that anything copied from a terminal or a chat was refused as "not valid JSON". A Python dict, a log with one object per line and "Here is the response: {...}" all failed, though the data was fine.

Fixed: parseJson now reads True, False and None, cuts prose before the first and after the last bracket, and turns JSON lines into an array. Plain prose is still refused. Test added in test/modes.test.js and checked to fail before the change.

Left for later: NaN and Infinity are still refused. A null-only field becomes `Object`. The failures in `npm test` here are the WordNet and demo ones from the sandbox install.

## 2026-11-02 — reminders, timers and focus (fifth pass)

Tried 33 phrasings such as "remind me at midnight", "remind me in 90 minutes", "remind me tmrw to buy milk", "set a reminder for 3pm to call bob", "timer for 45 seconds", "wake me at 7", "focus", "focus mode", "snooze 10 minutes" and "remind me end of day to submit report".

As a user, the worst problem was a wrong time stated with confidence. "Remind me at midnight" made a reminder for 12 noon, because the rule that moves a bare small hour to the afternoon also hit midnight. A plain "focus" or "focus mode" went to the model instead of starting a session.

Fixed: midnight now means the next 00:00, and "focus", "focus mode" and "start focus" start the default 25 minute session. Test added in test/assistant.test.js and checked to fail before the change.

Left for later: "snooze 10 minutes", "cancel my timer", "stop timer" and a bare "set a timer" are not matched. "End of day" stays in the title with no time. "Remind me to drink water every hour" is still a one-time reminder with "every hour" in the title. The 4 failures in `npm test` here are the WordNet and demo ones from the sandbox install.

## 2026-11-02 — history (fifth pass)

Tried 30 phrasings such as "what did I look up", "show me what I looked up", "what was the last thing I asked", "my last search", "what did I google", "open my history", "search my history for docker" and "what did I ask you earlier about docker".

As a user, the worst problem was that "open my history" tried to open an app called "my history". "Search my history for docker" was not understood, and "find in my history redis" searched my files. "What did I look up" and "what was the last thing I asked" went to the language model, which cannot see my history. "What did I ask you earlier about docker" searched for "about docker".

Fixed: "open my history" now lists recent history, "search my history for X" searches it, more recent-history phrasings are understood, and the leftover "about" after a time word is dropped. Test added in test/assistant.test.js and checked to fail before the change.

Left for later: "remind me what I asked" still becomes a reminder, "what have I been looking at" is not matched, and typos such as "wat did i ask" go to the model. There is still no spoken "clear my history". The 4 failures in `npm test` are the WordNet and demo ones from the sandbox install.

## 2026-11-02 — developer help, error table (sixth pass)

Tried 38 pasted errors such as TypeScript TS2345 and TS2304, Python "'int' object is not subscriptable" and AttributeError on a str, the React missing key warning, a Postgres duplicate key error, NoSuchMethodError, UnsupportedClassVersionError, git "local changes would be overwritten" and LazyInitializationException.

As a user, everyday TypeScript, Python type and SQL errors still cost a model call, and the model can drift on them. Git refusing to merge over local edits is a daily annoyance and was not covered.

Fixed: seven new table entries for these (TypeScript mismatch and unknown name, Python wrong type, React key, SQL duplicate value, Java class version, git local changes). Test added in test/modes.test.js, it fails without the entries.

Left for later: NoSuchMethodError, "refusing to merge unrelated histories", LazyInitializationException, UnicodeDecodeError and the React hydration warning are still not in the table. The 4 failures in `npm test` are the WordNet and demo ones from the sandbox install.

## 2026-11-02 — onboarding name and settings base URL (sixth pass)

Tried the "Call me" name with markup ("José <b>María</b>", "Ada <script>") and base URLs pasted from provider docs, including a full ".../v1/chat/completions" endpoint with and without a trailing slash.

As a user, a name with a tag kept the tag's letters ("José bMaríab"). That fact is pinned and sent to the model with every question. A pasted full endpoint was accepted as the base, so every request went to a doubled path and failed with a confusing error.

Fixed: onboardingResult drops whole tags before it filters characters. checkBaseUrl trims a trailing "/chat/completions". Tests added in test/personal.test.js and test/api-provider.test.js. The existing onboarding test expected "Call me Ada script" for "Ada <script>", so I changed it to "Call me Ada", since the tag is now removed as a whole.

Left for later: "simpler words", "less jargon" and "be nicer" still have no setting to map to. A private network address in the base URL is refused without saying why. The 4 other failures in `npm test` are the WordNet and demo ones from the sandbox install.

## 2026-11-02 — writing tools, fix grammar (third pass)

Tried 40 texts and messages such as "omg that was fun", "thx for the help", "lol that is funny", "ok see you", "brb in a sec", "ty so much", links and email addresses, backtick code, mixed German and English, and tabs and doubled spaces.

As a user, the worst problem was chat shorthand rewritten into other words and offered as a replacement. "thx" became "the", "omg" became "om", "lol" became "loll", "ok" became "okay", "pls" became "plus" and "brb in a sec" became "barb in a second".

Fixed: the shorthand skip in fixGrammar was only for "u". It is now a small list (u, ur, ok, k, lol, omg, ty, thx, pls, plz, idk, imo, brb, sec, ya). Test extended in test/modes.test.js, it fails without the list.

Left for later: a text that mixes one English clause into another language still passes the English check and gets mangled ("Ich habe einen Hund und it is nice"). Doubled spaces and "I seen it" are not flagged. The 4 failures in `npm test` are the WordNet and demo ones from the sandbox install.

## 2026-11-02 — food and menu (sixth pass)

Tried a 24 line menu with a price range ("Pizza $11 - 14"), "Margherita 12 / 16", "Soup of the Day 6", a vegan burger, a fish and chips with "beer-battered cod", kids items and a long description under a salad.

As a user, the worst problem was the protein ranking. Fish and Chips came out on top because "fish" and "cod" counted as two proteins for one piece of fish, ahead of the grilled salmon. A price range also left the dish named "Pizza - 14".

Fixed: a range such as "$11 - 14" is read as one price (the lower one) and no longer leaks into the name. "fish" is dropped when a specific fish (salmon, tuna, cod) is named. Test added in test/modes.test.js and checked to fail before the change.

Left for later: "Margherita 12 / 16" and "Soup of the Day 6" are still ignored because a bare whole number is too risky to read as a price. The 4 failures in `npm test` are the WordNet and demo ones from the sandbox install and fail the same way on main.

## 2026-11-02 — memory and privacy, redaction (sixth pass)

Tried 24 snippets such as `DB_PASSWORD="correct horse battery"`, `client_secret: "abc def ghi"`, "authorization: bearer …", "2FA code 123 456", "recovery code: abcd-efgh-ijkl", a Chinese password label and plain sentences about accounts and passports.

As a user, a quoted secret with spaces in an env-style line only lost nothing, because the rule stopped at the first space or never matched the quoted form. A lowercase "bearer" header went to the model untouched.

Fixed: the name=value secret rule now reads a quoted value with spaces as one value, and the Bearer rule ignores case. Test added in test/browser.test.js and checked to fail before the change.

Left for later: spaced digit codes ("2FA code 123 456", "login code 12 34 56"), recovery codes without digits, "my pass is …", the Chinese label 密码 and a bare "Your code is 482913". An unquoted password with spaces still keeps everything after the first word. This sandbox still shows 29 failures in `npm test` from missing install steps (WordNet, quicktype, Harper and others), and the same ones fail without my change.

## 2026-11-02 — settings UI, reply language (fourth pass)

Tried 12 reply language names in plain Node, such as "हिन्दी", "தமிழ்", "ଓଡ଼ିଆ", "العربية", "日本語", "中文 (简体)", "Español 🇪🇸", "Português (Brasil)" and "tiếng Việt". Also confirmed that the pasted full endpoint case from the last pass is already handled.

As a user, typing Hindi, Tamil or Odia in the reply language box saved a broken word ("हनद" for "हिन्दी"), so the prompt told the model to reply in a language that does not exist. All three are on Loon's own language list. The cause is that vowel signs in these scripts are combining marks, not letters.

Fixed: cleanPersonal in brain/personal.js now keeps combining marks. Test added in test/personal.test.js and checked to fail before the change.

Left for later: parentheses are dropped, so "Português (Brasil)" becomes "Português Brasil". It still reads fine. The 4 failures in `npm test` are the WordNet and demo ones from the sandbox install.

## 2026-11-02 — typed questions, time units and divide by zero (fifth pass)

Tried 30 inputs such as "how many days in a year", "how many minutes in a day", "how many seconds in an hour", "7 mod 3", "5 factorial", "10/0", "80 with 20% off", "percent change from 50 to 75" and "1e3 + 5".

As a user, "how many days in a year" is an everyday question and it went to the language model, as did every other time conversion. "1/0" also went to the model, which can invent an answer for something that has none.

Fixed: calc now knows seconds, minutes, hours, days, weeks and years (a year is 365 days), and "how many X in N Y" accepts a number, not only "a" or "one". A divide by zero gets a plain answer from code. The old test expected "1/0" to fall through to the model, so I moved it to the answered cases. Tests added in test/brain.test.js and checked to fail before the change.

Left for later: "7 mod 3", "5 factorial", "80 with 20% off", "percent change from 50 to 75", number words ("twelve plus five") and "1e3". Month conversions are skipped because a month has no fixed length. The 4 failures in `npm test` are the WordNet and demo ones from the sandbox install.

## 2026-11-02 — routines (sixth pass)

Tried 26 routine phrasings such as "every day except sunday", "every weekday except friday at 9am", "every monday wednesday and friday at 7", "twice a day", "every other friday at 4", "every day at 9am and 5pm", "evry day at 7" and "everyday at 6".

As a user, the worst problem was that "every day except sunday remind me to stretch" got a card that said every day, with the reminder titled "Except sunday remind me to stretch". The exception was kept in the text and not in the schedule.

Fixed: "except", "but not", "excluding" and "other than" followed by day names now remove those days from the schedule. Test added in test/routines.test.js and checked to fail before the change.

Left for later: "every other friday", "every 1st of the month", "twice a day", "every day at 9am and 5pm" and a typo like "evry day" are still not understood. The 4 failures in `npm test` are the same WordNet and demo ones that fail on main in this sandbox.

## 2026-11-02 — shopping and unit price (sixth pass)

Tried 29 size strings and 24 price strings such as "Save $5 $20", "$20 (save $5)", "$15 off $60", "$20.00 $15.00", "Sale $12 reg $18", "Set of 4", "a pound", "1 Kilo", "12 ct (2 x 6)" and "$5.00 - $7.00".

As a user, the worst problem was a saving read as the price. "Save $5 $20" and "You save 25%" next to a price gave 5, so a $20 item looked almost free and won the ranking.

Fixed: parsePrice removes "save N", "you save N" and "N off" phrases before reading the price. Test added in test/modes.test.js and checked to fail before the change.

Left for later: "$20.00 $15.00" (struck-through price then sale price) takes the first number, "$5 - $7" takes the low end, "12 ct (2 x 6)" reads as 24, and "Set of 4", "a pound", "1 Kilo", "25 ft" and "100 sheets" are not parsed. The 4 failures in `npm test` are the WordNet and demo ones from the sandbox install.

## 2026-11-03 — follow-up conversations and typed questions, time in another city (fifth pass)

Tried "what time is it in tokyo", "what's the time in London?", "time in NYC", "current time in new york right now" and an unknown place, as a first message and mid-thread.

As a user, asking for the time somewhere else cost a model call and the model cannot know the time, so it would guess. This was left open by the last run.

Fixed: a small city and country table in brain/worldtime.js answers these in code with the local time, and adds the weekday when it differs from today. Unknown places still go to the model. Test added in test/brain.test.js and checked to fail before the change.

Left for later: "ok", "yes", "lol" and "good night" mid-thread still cost a model call. "time difference between X and Y" and zone names like "PST" are not handled. The 4 failures in `npm test` are the WordNet and demo ones from the sandbox install.

## 2026-11-03 — selection chips and classification (sixth pass)

Tried 50 selections such as `mvn clean install`, `cargo run`, `python3 script.py`, `go build ./...`, "Exception in thread "main" java.lang.NullPointerException", "fatal: not a git repository", "error: cannot find module", "FATAL: password authentication failed", URLs, emails, prices, emoji, lists and Windows paths.

As a user, the worst problem was that common build commands and crash lines were treated as plain words or sentences, so selecting them offered Define instead of the code and error help. Java "Exception in thread" lines, git and rustc style "fatal:" and "error:" lines and database "FATAL:" lines all got sentence chips.

Fixed: those error line shapes now count as stack traces, and mvn, gradle, cargo, go, make, python, node and java commands count as code when they have a flag, a path or a build subcommand. Prose such as "go home early today" and "make sure it works" stays a sentence. Tests added in test/browser.test.js and checked to fail before the change.

Left for later: a bullet list of four short items is still read as a sentence, a two-line shebang script is a word, and `{a:1}` and bare Windows or Unix paths are words. The 4 failures in `npm test` are the WordNet and demo ones from the sandbox install.

## 2026-11-03 — translation and definitions (seventh pass)

Tried 30 phrasings such as "define Ephemeral!", "synonyms for happy 😊", "words like happy", "a word for sad", "opposite of happy", "what is the opposite of hot", "antonym of big", "meaning of life" and "define dog's".

As a user, the dictionary and synonym phrasings held up. The visible gap was "opposite of X" and "antonym of X", which went to the language model even though WordNet has the answer. This was left open in the last two passes.

Fixed: new `antonymTerm` and `antonyms` in brain/define.js follow the WordNet antonym links from the matching word, and the resolver answers in code on the first turn of a thread. Test added in test/brain.test.js, including the resolver ladder.

Left for later: "words like happy", "a better word for good", "synonym angry" and "angry synonym" still go to the model. "translate hello to spanish" is still not parsed. "meaning of life" is defined as the word "life". `npm test` passes after building the wordpos index with its postinstall script.

## 2026-11-03 — voice intents (fifth pass)

Tried 50 spoken phrasings such as "stop talking", "shut up", "stop listening", "quiet mode", "mute", "cancel the timer", "what are my reminders", "repeat that", "louder", "read this to me", "thanks loon", "google cat food", "tell me a joke" and "where is the file menu".

As a user, the worst problem was that "stop talking", "shut up" and "stop speaking" did not stop Loon. They went to the model as a question, so Loon kept speaking and then answered with more text. Only "stop", "quiet" and "be quiet" worked. "where is the file menu" looks like a file search in the router but the teach check runs first in the companion, so it is fine.

Fixed: the stop words now include "stop talking", "stop speaking", "shut up", "that's enough", "okay stop" and "stop it". Test added in test/voice.test.js and checked to fail before the change.

Left for later: "mute", "quiet mode", "do not disturb" and "stop listening" are not mapped to anything. "repeat that", "louder", "cancel the timer", "what are my reminders" and "thanks" have no handler and go to the model. The 5 failures in `npm test` are the WordNet and demo ones from the sandbox install.

## 2026-11-03 — memory commands (fifth pass)

Tried 37 phrasings such as "remember that", "never forget that I'm vegan", "delete memory about food", "remove the memory about dogs", "delete everything you know about me", "call me Sam" and "remembr that i like tea".

As a user, the worst problem was that a bare "remember that" saved a memory that said "that". "never forget that I'm vegan" and "delete memory about food" were not understood and went to the language model, which can claim it forgot something when nothing was deleted.

Fixed: a bare "remember that" or "remember this" saves nothing. "never forget" works like "don't forget". "delete", "remove", "erase" or "clear" followed by "memory about X" forgets X, and "delete everything you know about me" points to the wipe-all path. Test added in test/assistant.test.js and checked to fail before the change.

Left for later: "call me Sam", "my name is Sam", "you should know I'm vegan" and "from now on call me Boss" still go to the model. "forget me" tries to forget the word "me". Typos such as "remembr" are not matched. The failures in `npm test` here are the WordNet and demo ones from the sandbox install.

## 2026-11-03 — page kinds (sixth pass)

Tried 22 pages such as a card form with a plain `name="cardnumber"` field, a CVV box, eBay and Shopify product pages, mail hosts with www, look-alike bank domains, 3-price pages with "Buy it now" and menus with euro prices.

As a user, the worst problem was privacy. A checkout form whose card field has no `autocomplete` or `inputmode` attribute was treated as an ordinary page, so the cat would offer to read it. Pages that mark their products as `ProductGroup` in JSON-LD (eBay, Shopify variants) were not seen as shopping pages.

Fixed: card number and CVV/CVC field names make a page sensitive, and `ProductGroup` counts as a product. Test added in test/browser.test.js and checked to fail before the change. I tried making `autocomplete="new-password"` sensitive too, but an earlier run kept sign-up pages open on purpose, so I left that alone.

Left for later: "Buy it now" alone is not a buy signal. A password field shown as plain text after a "show password" toggle is only caught if it keeps an autocomplete hint. The 5 failures in `npm test` are the WordNet and demo ones from the sandbox install.

## 2026-11-03 — spoken answers (sentence splitting)

Tried 10 answers read aloud, such as "It costs $3.50 per lb.", "Version 3.2 is out.", "The U.S. price is lower.", "Use e.g. the 24-pack.", a markdown link followed by a full stop, and streamed chunks that split a price in the middle.

As a user, the spoken answer cut off at the decimal point. "It costs $3.50 per lb." was spoken as "It costs $3." and a version number or star rating was chopped the same way. Abbreviations such as "Dr." and "e.g." ended the sentence too, and the streaming splitter spoke "Dr." on its own. Shopping answers are full of prices, so this hit the main use case.

Fixed: speakable and the streaming splitter in brain/intents.js now end a sentence only at punctuation followed by a space, and skip common abbreviations and single letters. Links are removed before brackets are stripped, so no stray parenthesis is left. Test added in test/voice.test.js and checked to fail before the change.

Left for later: "..." is treated as one sentence end, which is fine. Numbered list prose such as "1. Do this" in a paragraph is not handled.

## 2026-11-03 — developer help, error table (seventh pass)

Tried 24 pasted errors such as NoSuchMethodError, LazyInitializationException, "refusing to merge unrelated histories", UnicodeDecodeError, the React hydration warning, EADDRINUSE, CORS, ERESOLVE and an SSH publickey failure.

As a user, the five leftovers from the last pass still cost a model call. These are everyday errors and the model can drift on them. Most other common errors already answered from the table.

Fixed: five new table entries for NoSuchMethodError, Hibernate lazy loading, unrelated histories, UnicodeDecodeError and hydration mismatch. Test added in test/modes.test.js. The tests fail without the entries.

Left for later: "Permission denied (publickey)" is still not in the table on purpose, an older test says it must not match the file permission entry, and a dedicated SSH entry would need that test rethought. "Failed to load ApplicationContext" in Spring Boot also goes to the model. The 5 failures in `npm test` are the WordNet and demo ones from the sandbox install.

## 2026-11-03 — writing tools, fix grammar (fourth pass)

Tried 22 texts such as a formal letter, "i dont know whether its going to work", a name in a sign-off, a phone number, a list with a doubled word, "me and him goes", a link containing "teh", and an empty string.

As a user, the worst problem was a name swapped for another word. "my name is akankshya" became "My name is Changsha" and a sign-off of "Akankshya" became "Changsha", offered as a replacement of my selection. A phone number "555-1234" got an en dash.

Fixed: fixGrammar now skips spelling suggestions that are far from the original word (an unknown name has no near match) and skips Harper's formatting lints. Real typos such as "recieve" still get fixed. Test added in test/modes.test.js, it fails without the change.

Left for later: "cancelled" is changed to the American "canceled" without asking. "Me and him goes" and doubled spaces are not flagged. The 5 failures in `npm test` are the WordNet and demo ones from the sandbox install.

## 2026-11-03 — history (sixth pass)

Tried 30 phrasings such as "what did i ask u", "show me my last question", "pull up my history", "history for docker", "clear my history", "wat did i ask", "my last 5 searches" and "remind me what I asked".

As a user, the worst problem was that "what did i ask u" searched my history for the word "u". "Show me my last question" and "pull up my history" were not understood and went to the language model, which cannot see my history.

Fixed: "u" is dropped like "you" in a history search, and "show me my last question", "pull up my history" and "pull up history for X" now work. Test added in test/assistant.test.js and checked to fail before the change.

Left for later: "history for docker" without a verb, "my last 5 searches", "what have I been looking at", typos such as "wat did i ask" and "remind me what I asked" (still becomes a reminder) are not handled. There is still no spoken "clear my history". The 5 failures in `npm test` are the WordNet and demo ones from the sandbox install.

## 2026-11-03 — reminders and routines, monthly wording (sixth pass)

Tried 31 reminder, timer and alarm phrasings, then 15 recurring ones such as "every hour", "every weekday at 8", "every other day", "every 2 weeks", "yearly" and "monthly".

As a user, routines already handled hourly, daily, weekday, weekly and every-N-days wording well. The problem was "remind me monthly to pay rent" and "every month remind me to pay rent". Routines did not read them, so the first became a one-time reminder titled "monthly to pay rent" with no time, and the second matched nothing.

Fixed: "monthly" and "every month" with no day now mean today's date each month, the same way a bare "weekly" means today's weekday. The confirm card shows the day so it can be changed. Test added in test/routines.test.js and checked to fail before the change.

Left for later: "yearly" and "every year on March 3" still fall through to a one-time reminder with the recurrence words in the title. Routines have no yearly schedule. "Snooze 10 minutes", "cancel my timer" and a bare "set a timer" are still not matched. The 5 failures in `npm test` here are the WordNet and demo ones from the sandbox install.

## 2026-11-03 — food and menu (seventh pass)

Tried a 24 dish menu with burgers, bowls, dumplings, tempura, pho, poke, a Caesar salad and a chicken-fried steak, and asked for the lightest, highest protein and vegetarian picks.

As a user, the worst problem was that "Chicken-fried Steak" was listed as protein from chicken and steak, and it ranked first for protein. There is no chicken in that dish.

Fixed: score no longer counts "chicken-fried" or "country-fried" as a protein word. Test added in test/modes.test.js and checked to fail before the change.

Left for later: "Caesar Salad" is called likely vegetarian though the classic dressing has anchovy. "Cobb Salad" is also called vegetarian though it usually has bacon and chicken. Both need a deliberate list of dishes with hidden meat. The 5 failures in `npm test` are the WordNet and demo ones from the sandbox install and fail the same way on main.

## 2026-11-04 — typed questions, math and conversions (sixth pass)

Tried 40 phrasings such as percentages, tips, temperatures, length and mass conversions, "how many" questions, "percent change from 50 to 75", "20 degrees c in f" and "18% of 250 dollars".

As a user, three things annoyed me. "Percent change from 50 to 75" went to the language model, which is bad because it is a numbers question. "20 degrees c in f" was not understood because of the word "degrees". "18% of 250 dollars" answered "45." with no money sign.

Fixed: percent change (up or down, with a clear answer when starting from zero), the word "degrees" before a temperature unit, and a trailing "dollars", "bucks" or "euros" now formats the answer as money. Tests added in test/brain.test.js.

Left for later: currency conversion ("100 usd to eur") needs rates and still goes to the model. "5'10 in cm", "7 mod 3", "double 45" and "3 dozen" are not handled. `npm test` still shows the 5 WordNet and demo failures that come from skipping the native build in this sandbox.

## 2026-11-04 — shopping and unit price (seventh pass)

Tried 32 size strings and 16 price strings such as "12 ct (2 x 6)", "Set of 4", "1 Kilo", "250gm", "a pound", "25 ft", "Pack of 6, 8 oz each", "$20.00 $15.00", "$5 - $7" and "5 for $10".

As a user, the worst problem was a wrong count stated with confidence. "12 ct (2 x 6)" was read as 24 items, so its unit price looked half as good as it is. "1 Kilo", "250gm" and "Set of 4" were not read at all, so those products dropped out of the ranking.

Fixed: a count that is spelled out again as a grid ("12 ct (2 x 6)") is no longer multiplied, while "12 count (pack of 2)" still is. Added kilo, gm and "set of N". Test added in test/modes.test.js.

Left for later: "a pound", "25 ft" and "100 sheets" are not parsed. "$20.00 $15.00" takes the first number and "$5 - $7" takes the low end. The 5 failures in `npm test` are the WordNet and demo ones from the sandbox install.

## 2026-11-04 — memory and privacy, redaction (seventh pass)

Tried 31 snippets such as card numbers in several shapes, connection strings, .env lines, bearer headers, curl commands with credentials, and passwords written in French, Spanish and German.

As a user, the worst problem was a password left in plain text in a curl command. `curl -u admin:hunter2 https://x.com` went to the model untouched. "Mon mot de passe est azerty123" was also left alone, because only the English "is" was accepted after the label.

Fixed: curl `-u` and `--user` credentials are redacted, and "est", "es" and "ist" now work like "is" after a password label. Test added in test/browser.test.js.

Left for later: an unquoted password with a space ("password: p@ss w0rd") leaks the second word. "pass:" and "login with username bob password bob123" are not matched. Emails and phone numbers are not redacted, which may be intended. The 5 failures in `npm test` are the WordNet and demo ones from the sandbox install.

## 2026-11-04 — developer help, JSON to DTO (sixth pass)

Tried 18 inputs such as NaN, Infinity, undefined, a 20-digit id, duplicate keys, hyphenated and reserved-word keys, an empty array, an empty object, nested arrays with mixed types, single-quoted strings with escapes and pretty-printed objects one after another.

As a user, the worst problem was that a JS or Python dump with NaN, Infinity or undefined in one field was refused as "not valid JSON", though every other field was fine.

Fixed: those values now read as null, so the rest of the object converts. Test added in test/modes.test.js and checked to fail before the change.

Left for later: a number written as 10.0 loses its decimal when the sample is re-serialized, so a price field can become `long` and break on 10.5 later. Pretty-printed objects pasted one after another (not one per line) are still refused. The 5 failures in `npm test` here are the WordNet and demo ones from the sandbox install.

## 2026-11-04 — settings UI and reply feedback (fifth pass)

Tried 27 feedback phrases such as "be nicer", "simpler words", "no more jokes", "respond in spanish", "back to English" and "lol too formal", and 18 personal statements such as "im vegetarian", "I'm not vegetarian" and "I live in Berlin and I like hiking".

As a user, "no more jokes" did nothing, although "no jokes" works. Typing "im vegetarian" without the apostrophe offered to remember "Im vegetarian", which then sits in the pinned facts with the typo.

Fixed: the tone rule accepts "no more jokes", and a remembered fact starting with "im" is written as "I'm". Test added in test/personal.test.js.

Left for later: "be nicer", "simpler words", "less jargon", "explain like I'm five" and "use bullet points" have no setting to map to. Feedback in other languages ("más corto") is not understood. The 5 failures in `npm test` are the same ones as without my change (sandbox install).

## 2026-11-04 — onboarding first run, name and lists (seventh pass)

Tried 22 answers for the "Get to know you" form, such as "my name is Ada", "I'm Ada", "call me Ada", an emoji in a name, a Chinese name, a name with a line break, allergies with "&" and "/", "none" and "N/A", repeated items, a 300 character interest and "rock and roll".

As a user, typing "my name is Ada" into the name box saved "Call me my name is Ada". That fact is pinned and sent with every question. Repeating an allergy in a different case saved "Peanuts and peanuts".

Fixed: onboardingResult strips a leading "my name is", "call me", "I'm" and similar from the name. The list answers drop repeats ignoring case. Test added in test/personal.test.js, it fails without the change.

Left for later: "rock and roll" is split into "rock, roll" because "and" separates list items. "peanuts & shellfish" is kept as one allergy. The 5 failures in `npm test` are the WordNet and demo ones from the sandbox install.

## 2026-11-04 — routines (seventh pass)

Tried 34 routine phrasings such as "every 2 hours until 6pm remind me to drink water", "every fortnight on monday", "each night at 11:30pm", "every other day at 8", "twice a day take pills", "every year on march 3" and "every thursday morning".

As a user, the worst problem was "every 2 hours until 6pm remind me to drink water". The card showed an all-day schedule titled "Until remind me to drink water", so the reminders would also fire overnight. "every fortnight on monday" quietly became a weekly routine.

Fixed: an interval with "until" or "till" and no start time is no longer turned into an all-day schedule, so the model path asks instead. "fortnight" and "every fortnight" now mean every 14 days. Test added in test/routines.test.js and checked to fail before the change.

Left for later: "until 6pm" could start at the current time. "twice a day", "every year on march 3" and "every first monday of the month" are still not understood. The 5 failures in `npm test` are the WordNet and demo ones from the sandbox install.

## 2026-11-04 — selection chips and classification (seventh pass)

Tried 41 selections such as a bare word, a price, a URL, an email, "ReferenceError", "ECONNREFUSED 127.0.0.1:3000", "500 Internal Server Error", "HTTP 500", SQL, shell lines, a bullet list, CJK text and a sentence with "error" in prose.

As a user, the worst problem was that short error lines got the wrong chips. "ECONNREFUSED 127.0.0.1:3000" was a word and offered Define. "500 Internal Server Error" was a sentence. These are the lines people select most often from a terminal or browser.

Fixed: Node system error codes (ECONNREFUSED, ENOENT, EADDRINUSE and similar) and a lone HTTP 4xx or 5xx status line now count as stack traces, so the error help chips appear. Prose like "the file was not found yesterday" stays a sentence. Tests added in test/browser.test.js and checked to fail before the change.

Left for later: "ReferenceError" and "HTTP 500" alone are still words. "What is this?" is a word because it has three words, so it offers Define. "x = 5" is a word. The 5 failures in `npm test` are the WordNet and demo ones from the sandbox install.

## 2026-11-04 — writing tools by voice (fifth pass)

Tried 43 spoken edit phrasings such as "simplify this paragraph", "rewrite this email", "explain this sentence", "make this a lot shorter", "rewrite this in a professional tone", "explain this in simple terms", "fix grammer" and "summarize in 3 bullets".

As a user, naming the thing I selected is natural ("this paragraph", "this email"). Every one of those went to the slow question path with no selection attached, so nothing was offered to replace my text.

Fixed: route in brain/intents.js now reads "this paragraph", "this email" and similar as "this" before matching templates, and also accepts "a lot shorter", "in a professional tone" and "in simple terms". Cases added in test/voice.test.js and checked to fail before the change.

Left for later: "make it less wordy", "fix grammer" (typo), "make it shorter and more professional", "summarize this in one sentence" and "summarize in 3 bullets" still go to the model. The 5 failures in `npm test` are the WordNet and demo ones from the sandbox install.

## 2026-11-04 — follow-up conversations, goodbyes and short greetings (sixth pass)

Tried 45 short messages typed alone or mid-thread, such as "good night", "gn", "bye", "see ya", "tyvm", "thnx", "thankyou", "hiya", "howdy", "wassup", "ok", "yes", "lol", "nice", "how are you" and "are you there".

As a user, ending a session with "good night" or "bye" cost a full model call and came back as a paragraph. Common spellings of thanks and hello ("thnx", "thankyou", "tyvm", "hiya", "howdy") did too.

Fixed: goodbyes get an instant sleepy reply, and the thanks and greeting patterns take those spellings. Cases added in test/brain.test.js and checked to fail before the change.

Left for later: "ok", "yes", "lol" and "nice" still go to the model on purpose, since "yes" can answer a question Loon just asked. "how are you", "are you there" and "who made you" still go to the model. The 5 failures in `npm test` are the WordNet and demo ones from the sandbox install.

## 2026-11-04 — developer help, Spring Boot errors (eighth pass)

Tried 22 Java and Spring errors such as UnsatisfiedDependencyException, DataIntegrityViolationException, MismatchedInputException, HttpMediaTypeNotSupportedException, the Whitelabel error page, OutOfMemoryError, ClassCastException and a few JavaScript, Python and HTTP ones.

As a user, the worst miss was the most common Spring startup failure. A "Error creating bean" stack trace went to the model, as did a Jackson 400 body error and a database constraint exception.

Fixed: three new table entries for bean creation failures, database constraint exceptions and unreadable request bodies. The constraint entry sits after the SQL duplicate entry so that one keeps its own answer. Tests added in test/modes.test.js.

Left for later: HttpMediaTypeNotSupportedException and the Whitelabel error page are still not in the table. The 5 failures in `npm test` are the WordNet and demo ones from the sandbox install.

## 2026-11-04 — translation by voice (eighth pass)

Tried 20 spoken phrasings such as "translate the selection", "what does this say in english", "what's this in english", "translate this to spanish", "translate hello to spanish", "how do you say hello in french", "traduce esto" and "what language is this".

As a user, asking what a selected foreign sentence says is natural. "What does this say in English" and "translate the selection" both went to the slow question path with no selection attached.

Fixed: the translate template in brain/intents.js now also accepts "the selection", "what does this say in english", "what's this in english" and "this in english". Cases added in test/voice.test.js and checked to fail before the change.

Left for later: "translate this to spanish", "translate hello to spanish" and "how do you say hello in french" still go to the model, since the on-device translator only goes into English. "what language is this" also goes to the model. The 5 failures in `npm test` are the WordNet and demo ones from the sandbox install.

## 2026-11-05 — food and menu (eighth pass)

Tried 12 dishes whose names hide meat or fish, such as Caesar Salad, Cobb Salad, Spaghetti Carbonara, Ragù Pappardelle, Pasta Bolognese, Pancetta Flatbread and French Onion Soup, and asked which ones are vegetarian.

As a user, every one of them came back as likely vegetarian. A vegetarian following that advice would have eaten anchovy, bacon, guanciale or beef stock.

Fixed: the meat check now knows caesar, cobb, carbonara, bolognese, ragu, pancetta, guanciale, mortadella, bresaola, fish sauce and french onion, and it ignores accents so "Ragù" matches. Test added in test/modes.test.js and checked to fail before the change.

Left for later: Pad Thai (fish sauce is common but tofu versions exist), risotto (often made with chicken stock) and Worcestershire sauce are still called vegetarian when the menu text does not say otherwise. The 5 failures in `npm test` are the WordNet and demo ones from the sandbox install.

## 2026-11-05 — memory and privacy, redaction (first pass)

Tried 30 messy snippets such as passwords in prose and in Spanish, card numbers with dashes, AWS and OpenAI env lines, SSNs, bearer tokens, connection strings, private keys, PINs and verification codes.

As a user, the redactor held up well. The gap was keys with an underscore prefix. A Stripe key like sk_live_... and an npm token went through to the model untouched.

Fixed: two rules in brain/redact.js for Stripe style keys and npm tokens. Test added in test/browser.test.js and checked to fail before the change.

Left for later: "passcode 8842" without "is" or a colon is not hidden. SSH public key lines and dates of birth are not hidden. A bare "the code is 482913" is left alone because it is too ambiguous. The 5 failures in `npm test` are the WordNet and demo ones from the sandbox install.

## 2026-11-05 — reminders, timers and focus (seventh pass)

Tried 33 phrasings such as "set a timer for 2 and a half minutes", "remind me in an hour and a half to eat", "remind me tonight to lock up", "remind me on dec 25", calendar bookings with weekdays and dates, "remind me in 2h", "remind me after lunch to call" and "cancel my reminder".

As a user, the worst problem was a wrong time stated with confidence. "2 and a half minutes" became a 30 second timer, "2 and a half hours" became 30 minutes, and "an hour and a half" gave one hour with "and a half to eat" as the title.

Fixed: extractWhen now rewrites "N and a half <unit>" and "an hour and a half" to a decimal amount before parsing, so every caller benefits. Test added in test/assistant.test.js and checked to fail before the change.

Left for later: "remind me after lunch to call" makes a reminder with no time and "after lunch to call" as the title. "cancel my reminder" and "snooze 10 minutes" are not understood. The 5 failures in `npm test` are the WordNet and demo ones from the sandbox install.

## 2026-11-05 — page kinds (seventh pass)

Tried 22 pages such as login forms with odd field names, bank and health hosts, a Social Security number form, a routing and account number form, a one-time-code field, German shop pages and mail hosts.

As a user, the worst problem was privacy. A government or payment form asking for an SSN, or for a bank routing and account number, was treated as an ordinary page, so the cat would offer to read it.

Fixed: input names such as ssn, social security, iban, routing number and account number now make a page sensitive. The short names must match exactly, so a field called classname stays ordinary. Test added in test/browser.test.js.

Left for later: a field called passcode is not caught. German "In den Warenkorb" pages are not seen as shopping because the buy signal is English only. Hosts such as web.whatsapp.com and walgreens.com/pharmacy are not treated as sensitive. The 5 failures in `npm test` are the WordNet and demo ones from the sandbox install.

## 2026-11-05 — history (seventh pass)

Tried 30 phrasings such as "history for docker", "my last 5 searches", "show last 10 searches", "remind me what I asked", "wat did i ask", "clear my history", "history of docker" and "what were we talking about".

As a user, the worst problem was that "remind me what I asked" created a reminder titled "what I asked". "History for docker" and "my last 5 searches" were not understood and went to the language model, which cannot see my history.

Fixed: "history for/on/about X" searches history, a number in "my last 5 searches" is accepted, and "remind me what I asked" shows history. Bare words such as "searches" still do nothing. Test added in test/assistant.test.js and checked to fail before the change.

Left for later: typos such as "wat did i ask", "what have I been looking at", "history of docker" and "what were we talking about" are not matched. There is still no spoken "clear my history". The 5 failures in `npm test` are the WordNet and demo ones from the sandbox install.

## 2026-11-05 — reminders, calendar, timers, focus (eighth pass)

Tried 35 typed and spoken-style inputs. Earlier passes had already fixed polite prefixes, stray "to" in titles, timers and most focus phrasings.

As a user, "create a reminder to email bob on friday" still made a calendar event, not a reminder. "add a reminder…" did the same.

Fixed: the reminder pattern now accepts "create", "add" and "make" before "a reminder". Test added in test/assistant.test.js.

Left for later: "remind me about the 5pm meeting at 4:30" uses 5pm instead of 4:30. "focus 1.5 hours" and "remindme to…" are not matched.

## 2026-11-05 — writing tools, fix grammar (fifth pass)

Tried 17 texts such as "i has a apple", "Thx for ur help, i'll send it tmrw", "LOL that was sooo funny", "using useState hook in react", "I would of gone", "he dont know" and a short email with a sign-off.

As a user, the worst problem was informal words and code names rewritten into other words. "tmrw" became "thaw", "sooo" became "solo" and "useState" became "use State", each offered as a replacement of my selection.

Fixed: fixGrammar now skips spelling suggestions for camelCase identifiers, words with a letter repeated three times and words with no vowel. Real typos such as "recieve" still get fixed. Test added in test/modes.test.js, it fails without the change.

Left for later: "I seen him" and "Their going home" are not flagged, "bring you're laptop" is not caught, and "cancelled" still becomes "canceled". The 5 failures in `npm test` are the WordNet and demo ones from the sandbox install.

## 2026-11-05 — developer help, error table (eighth pass)

Tried 50 errors from Java, Python, JavaScript, TypeScript, Rust, Go, git, Docker and SQL, pasted as a user would copy them from a terminal or console.

As a user, the worst misses were the most common beginner errors. A Python NameError, a Python SyntaxError, an ImportError "cannot import name" and the browser's "Unexpected token '<'" all went to the language model.

Fixed: four new table entries. The "Unexpected token '<'" entry skips the "in JSON" wording so the Invalid JSON entry keeps its own answer. Tests added in test/modes.test.js.

Left for later: Maven compilation failures, Rust borrow errors, Go "imported and not used", Docker name conflicts, exit code 137 and SSL handshake failures are still not in the table. The 5 failures in `npm test` are the WordNet and demo ones from the sandbox install.

## 2026-11-05 — shopping and unit price (eighth pass)

Tried 35 size strings and 16 price strings such as "a pound", "25 ft", "100 sheets", "Case of 24", "3 pairs", "12 x 1 L", "500 g (17.6 oz)", "half gallon", "US $12.99", "From $5" and "$.99".

As a user, the worst problem was products dropping out of the unit price ranking without a word. "Case of 24", "a pound", "3 pairs" and "100 sheets" were not read, so those items never got a price per unit. The other sizes and prices I tried came out right.

Fixed: "case of", "box of" and "bundle of" count like "pack of". "A pound", "one gallon" and similar spelled-out single units read as one. Pairs, sheets and wipes count as pieces. Test added in test/modes.test.js and checked to fail before the change.

Left for later: lengths such as "25 ft" have no base unit yet. "$20.00 $15.00" takes the first number and "$5 - $7" takes the low end. The 5 failures in `npm test` are the WordNet and demo ones from the sandbox install.

## 2026-11-05 — memory commands (sixth pass)

Tried 55 phrasings such as "forget what you know about me", "delete everything you remember", "wipe everything you know about me", "forget it all", "erase everything", "remember 🍕 is my favourite", "please forget that I like tea" and "remembr that i like tea".

As a user, the worst problem was that "forget what you know about me" was read as forgetting facts that contain the word "know". "forget it all" did nothing and "delete everything you remember" went to the language model, which can claim it wiped memory when nothing was deleted.

Fixed: "what" and "wipe" join "everything" and "all" in the wipe-all phrasing, the "about me" tail is optional, and "forget it all" counts as wipe-all. All of them now point to Settings → Memory. Test added in test/assistant.test.js and checked to fail before the change.

Left for later: bare "erase everything" and "delete all my data" are ambiguous, so they still go to the model. "call me Sam", "you should know I'm vegan", "stop remembering things" and the typo "remembr" are still not matched. "note that I prefer metric" keeps the word "that" in the saved note. `npm test` shows 5 failures here, all WordNet and demo tests from the sandbox install.

## 2026-11-05 — voice intents (sixth pass)

Tried 40 spoken phrasings such as "summarise this article", "tell me what this says", "what's cheapest", "what is the cheapest one", "turn private mode off", "stop listening", "turn on do not disturb", "un-focus", "Loon, make it more casual" and "translate this to spanish".

As a user, the worst problem was "turn private mode off" going to the language model as a question. The cat could answer that privacy is off while nothing changed. "summarise this article" and "what's cheapest" also missed their instant tasks.

Fixed: "turn private mode off" and "turn privacy mode off" now switch privacy off. The page summary template also takes article, webpage and site. The shopping template accepts "what's cheapest" without "the" and "what is the cheapest one". Test added in test/voice.test.js and checked to fail before the change.

Left for later: "stop listening", "do not disturb", "un-focus", "make it more casual" and "translate this to spanish" have no template and go to the model. "what does this word mean" and "explain this code" also go to the model without using the selection. The 5 failures in `npm test` are the WordNet and demo ones from the sandbox install.

## 2026-11-05 — translation and definitions (ninth pass)

Tried 40 typed phrasings such as "definition for ephemeral", "meaning for ephemeral", "what does ephemeral mean in english", "def ephemeral", "happy synonym", "happy antonyms", "wat does ephmeral mean" and "what does carpe diem mean".

As a user, "definition for ephemeral" was read as the two-word term "for ephemeral", so the lookup failed and the question went to the model. "meaning for X", "X synonym" and "X antonym" were not recognised at all.

Fixed: dictionaryTerm accepts "definition for" and "meaning for", and synonymTerm and antonymTerm accept the short "X synonym(s)" and "X antonym(s)" forms in brain/define.js. Test added in test/brain.test.js and checked to fail before the change.

Left for later: "what is ennui", "def ephemeral" and "tell me what ephemeral means" still go to the model. "meaning of life" is defined as the word "life". "what does ephemeral mean in spanish" has no translate-out path. The 5 failures in `npm test` are the WordNet and demo ones from the sandbox install.

## 2026-11-06 — typed questions, math and bill splitting (seventh pass)

Tried 42 inputs such as "7 mod 3", "5 factorial", "double 45", "3 dozen", "$50 split 3 ways", "5 squared plus 3", "2 ** 3", "60 mph in kph" and a spread of conversions and percentages.

As a user, the worst problem was bill splitting, which comes up at every group dinner. "$50 split 3 ways" went to the language model. "5 squared plus 3" and "2 ** 3" also fell through, and "7 mod 3" was not understood.

Fixed: calc answers "N split K ways" and "split N between K" (keeping the money symbol), "A mod B", "**" as a power, and "squared plus". Cases added in test/brain.test.js.

Left for later: "5 factorial", "double 45", "3 dozen", speed units such as mph and kph, and "split the bill" wording with a tip. `npm test` still shows the 5 WordNet and demo failures that come from skipping the native build in this sandbox.

## 2026-11-06 — routines (eighth pass)

Tried 28 routine phrasings such as "every weekday at 9am summarize my notes", "every day @ 9pm journal", "every month on the 1st pay rent", "evry day at 9am drink water", "every day at 9am and 5pm take pills", "nightly at 10 remind me to lock up" and "every other week on friday report".

As a user, the worst problem was "@" as a time marker. "every day @ 9pm journal" got the right time but the card message read "@ journal". Most other phrasings were read correctly.

Fixed: "@ 9pm" is now read like "at 9pm" in parseSchedule. Tests added in test/routines.test.js and checked to fail before the change.

Left for later: "every last friday of the month" and the typo "evry day" are not understood and go to the model. "every day at 9am and 5pm" is refused on purpose, but the card could say why. The 5 failures in `npm test` are the WordNet and demo ones from the sandbox install.

## 2026-11-06 — selection chips and classification (eighth pass)

Tried 41 selections such as bare exception names, "Cannot read properties of undefined", TypeScript compiler errors, "zsh: command not found", Windows and Unix paths, prices, emails, URLs, SQL, HTML and a Python traceback line.

As a user, the worst problem was that a selected exception name like "NullPointerException" or "java.lang.IllegalStateException" got the Define chip. The browser console message "Cannot read properties of undefined" and TypeScript lines starting with "error TS2322:" were treated as plain sentences, so no error help was offered.

Fixed: bare exception and error class names, the browser console messages for undefined, null and "is not a function", and TypeScript compiler lines now count as errors. A lone word "Error" stays a word. Tests added in test/browser.test.js and checked to fail before the change.

Left for later: file paths, "exit code 1", "BUILD FAILURE" and "FAILED tests/test_a.py::test_b" are still words or sentences. The 5 failures in `npm test` are the WordNet and demo ones from the sandbox install.

## 2026-11-06 — follow-up conversations (seventh pass)

Tried instant answers both as the first message and mid-thread after "explain big o", with "time", "date", "2+2", "and times 3", "20% of 80", "hi", "who are you", "help" and "what can you do".

As a user, typing just "time" in a thread about complexity got the clock ("It's 6:08 AM") instead of a follow-up about time complexity. "date" did the same.

Fixed: a bare "time" or "date" only answers the clock as the first message of a thread, like bare "help" already did. Test added in test/brain.test.js and checked to fail before the change.

Left for later: "and times 3" after a calculation goes to the model, since Loon keeps no running result for code answers. The 5 failures in `npm test` are the WordNet and demo ones from the sandbox install.

## 2026-11-06 — onboarding first run, name box (eighth pass)

Tried 20 things a person types into the "Call me" box, such as "Hi, I'm Ada", "Hi! My name is Ada", "hey its Ada", "My name’s Ada" with a curly apostrophe, "you can call me Ada", "everyone calls me Ada", "call me Ada please", a bare "my name is", and names like Imani and Itsuki. I also reran allergy answers such as "none", "nope" and "peanuts, ,shellfish.".

As a user, a greeting in front of the intro defeated the earlier fix. "Hi, I'm Ada" was saved as "Call me Hi I'm Ada", and that fact is pinned and sent with every question. "you can call me Ada", "my name's Ada" and "hey its Ada" had the same problem, and a bare "my name is" saved a fact made of those words.

Fixed: onboardingResult now strips greetings and intro phrases before it filters characters, understands the curly apostrophe, drops a trailing "please" or "thanks", and saves nothing when no name is left. Names that start like an intro (Imani, Itsuki) are kept. Test added in test/personal.test.js, it fails without the change.

Left for later: "peanuts & shellfish" and "dairy/gluten" are still kept as one allergy. "Ada Lovelace (Ada)" becomes "Ada Lovelace Ada". The 5 failures in `npm test` are the WordNet and demo ones from the sandbox install.

## 2026-11-06 — developer help, JSON to DTO (seventh pass)

Tried 16 inputs such as JSON with comments, a BOM, a fenced block, text before the object, JS and Python literals, a curl command, a scalar, an empty string, a 20-digit id and JSON with curly quotes.

As a user, the worst problem was JSON pasted from Notes, Slack or a word processor. Curly quotes (“id”: 1) were refused with a raw parser message, though the content was fine.

Fixed: the loose reader now treats curly double quotes as string delimiters, opening and closing with either glyph. Test added in test/modes.test.js and checked to fail before the change.

Left for later: a number written as 10.0 still becomes `long` (the decimal is lost when the sample is parsed), and a 20-digit id becomes `double`. An empty paste shows a raw "Unexpected end of JSON input". The 5 failures in `npm test` here are the WordNet and demo ones from the sandbox install.

## 2026-11-06 — settings UI, reply style feedback (sixth pass)

Tried 34 style requests such as "be serious", "stop the jokes", "be funny", "be more brief", "reply only in spanish", "answer me in french" and "in spanish please", and 10 custom base URLs.

As a user, the base URL checks held up. Plenty of natural style requests did nothing and went to the model as a normal question, so the setting never changed. "be serious", "stop the jokes", "be more brief" and "reply only in Spanish" were the common ones.

Fixed: parseFeedback in brain/personal.js now accepts those wordings, plus "be funny" and "answer me in X". A bare "serious?" is still left alone. Test added in test/personal.test.js.

Left for later: "in spanish please" with no verb and "explain more" are not matched. "be nicer" and "simpler words" still have no setting to map to. The 5 failures in `npm test` are the WordNet and demo ones from the sandbox install.

## 2026-11-06 — memory and privacy, redaction (eighth pass)

Tried 30 snippets such as `"password": "hunter2"`, `{"apiKey":"..."}`, URLs with `?api_key=` and `?access_token=`, "passcode 8842", "pass: abc12345", "login code 123 456", an ssh public key line and plain sentences about passwords.

As a user, the worst problem was pasted JSON. A config like `{"password": "hunter2"}` went to the model untouched, because the closing quote of the key sat between the name and the colon. This is the most common way people paste settings.

Fixed: the name=value secret rule in brain/redact.js accepts a closing quote after the name. Test added in test/browser.test.js and checked to fail before the change.

Left for later: "passcode 8842" with no verb, "pass: x", "my pass is x", the Chinese label 密码, "Your code is 482913", spaced codes and recovery codes. An unquoted password with a space still leaks the second word. The 5 failures in `npm test` are the WordNet and demo ones from the sandbox install.

## 2026-11-06 — shopping and unit price (ninth pass)

Tried 48 size strings and 15 price strings such as "six pack", "Dozen eggs", "1 pt", "Pack of 2, 16 oz each", "8 oz (Pack of 3)", "1 kg 200 g", "454g/16oz", "$5 – $7" and "Save $5! $15".

As a user, most sizes came out right. The misses were products dropping out of the unit price ranking without a word. "six pack", "ten pack", "Dozen eggs" and "1 pt" were not read.

Fixed: spelled-out pack counts (two to ten and twelve) read like digits, a bare "dozen" counts as twelve, and "pt" is a pint. Test added in test/modes.test.js, it fails without the change.

Left for later: lengths such as "25 ft" still have no base unit. "$20.00 $15.00" takes the first number and "$5 – $7" takes the low end. "$0.99/oz" is returned as a plain price. The 5 failures in `npm test` are the WordNet and demo ones from the sandbox install.

## 2026-11-06 — history (eighth pass)

Tried 38 phrasings such as "find docker in my history", "show me history for docker", "what did i ask loon", "what was the last thing I asked you", "clear my history", "history of docker" and "what did we discuss".

As a user, the worst problem was that "find docker in my history" started a file search for "docker in my history". "What did i ask loon" searched history for the word "loon", and "show me history for docker" went to the language model, which cannot see my history.

Fixed: "find X in history", "show me history for X" and "what was the last thing I asked you" now open history, and "loon" is dropped from the search words like "you". Test added in test/assistant.test.js and checked to fail before the change.

Left for later: "history of docker", "what did we discuss" and "wat did i ask" are still not matched. "Clear my history" has no spoken command. The 5 failures in `npm test` are the WordNet and demo ones from the sandbox install.

## 2026-11-06 — food and menu (ninth pass)

Tried about 85 dish names and asked which ones are vegetarian, including gyro, doner, schnitzel, Nicoise, tonkotsu ramen, Philly cheesesteak, BLT, meat lovers pizza, paella, surf and turf, sloppy joe, pho, banh mi, carnitas, poke and lox.

As a user, 30 of them came back as likely vegetarian. A vegetarian would have been steered to meat, fish or shellfish dishes that do not name the animal.

Fixed: the meat check now knows those dishes and the word "meat" itself ("Meat-free Chili" stays vegetarian). Test added in test/modes.test.js and checked to fail before the change.

Left for later: dishes that are often meat but have common vegetarian versions (fajitas, tikka masala, dim sum, gyoza, katsu curry, eggs benedict) and dishes with hidden stock (Pad Thai, risotto, Tom Yum, miso soup) are still called vegetarian when the menu text is silent. A "Vegetarian Pho" is now wrongly called meat. The other `npm test` failures are from the sandbox install without dependencies.

## 2026-11-06 — developer help, error table (ninth pass)

Tried 30 terminal errors such as "command not found: pnpm", EADDRINUSE, ERESOLVE, KeyError, "Permission denied (publickey)", a docker container name conflict, a git pathspec error and an ssh connection timeout.

As a user, the table covered nearly everything. The git "pathspec 'main' did not match any file(s)" error fell through to the model, though it is a common one after cloning or switching branches.

Fixed: added a table entry for the pathspec error with a fetch and branch check. Test added in test/modes.test.js.

Left for later: the docker "container name already in use" error and "ssh ... Connection timed out" still go to the model. The SSH publickey error stays with the model on purpose, an earlier test requires it. The 5 failures in `npm test` are the WordNet and demo ones from the sandbox install.

## 2026-11-07 — writing tools, fix grammar (sixth pass)

Tried 20 texts such as a formal email with "cancelled", "meet at 3pm on friday", "send me the report by EOD? thx", "an apple and a orange", "Their going to the store", "colour and favourite", emails, URLs and file names.

As a user, the worst problem was that fix grammar changed things that were not mistakes. "by EOD" became "by End", and British spellings such as "cancelled", "colour" and "favourite" were switched to American ones without asking. Both change my meaning or voice and show up as a replacement of my selection.

Fixed: fixGrammar now skips spelling suggestions for all-caps abbreviations, skips spelling suggestions that only differ by regional convention, and skips expanding initialisms such as ASAP. Real fixes such as "friday" to "Friday" and "a orange" to "an orange" still work. Test added in test/modes.test.js, it fails without the change.

Left for later: "Me and him goes to school" and "I don't no what to do" are not flagged.

## 2026-11-07 — translation and definitions (tenth pass)

Tried 38 typed phrasings such as "def ephemeral", "look up ephemeral", "tell me what ephemeral means", "tell me the meaning of ephemeral", "what ephemeral means", "define: serendipity", "what does ephemeral mean 🤔", "what does it mean" and "what does e.g. mean".

As a user, "def ephemeral", "look up ephemeral" and the "tell me ..." forms skipped the WordNet lookup and went to the model, which is slower and can invent a definition. This was already listed as left for later.

Fixed: dictionaryTerm in brain/define.js accepts "def" and "look up", a "tell me" or "give me" lead-in, "the meaning of X" and "what X means". Pronouns such as "what this means" still go to the model. Test added in test/brain.test.js.

Left for later: "what is ennui", "explain the word X", "what does X mean in simple terms", "how do you spell X" and "meaning of life" (read as the word "life") are unchanged. The 5 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-11-07 — page kinds (eighth pass)

Tried 17 pages such as passcode, pin, pwd and security code fields, web.whatsapp.com, a pharmacy path, German, French and Spanish shop buttons, a look-alike mail host and German and Indian bank hosts.

As a user, the worst problem was privacy. A form with a passcode, pin or plain text "pwd" field, or a card form whose field is called security code, was treated as an ordinary page. WhatsApp Web, which shows private chats, was also ordinary. Shops with "In den Warenkorb" or "Ajouter au panier" buttons were not seen as shopping.

Fixed: those field names now make a page sensitive (short names match exactly), WhatsApp Web, Telegram Web, Signal, Sparkasse and Axis Bank hosts are sensitive, and the buy signal knows German, French, Spanish and Italian cart buttons. Test added in test/browser.test.js and checked to fail before the change.

Left for later: walgreens.com/pharmacy paths, a field called routing or ssn4, and api_secret fields are still not caught. The 5 failures in `npm test` are the WordNet and demo ones from the sandbox install.

## 2026-11-07 — memory commands and notes (seventh pass)

Tried 38 phrasings such as "note that I prefer metric", "note to self: call mom", "make a note that the meeting moved", "write this down: ping Bob", "note taking tips", "remember my wifi password is hunter2", "call me Sam" and "stop remembering things".

As a user, the worst problem was that "note taking tips" was read as a command and saved "taking tips" as a note instead of answering my question. "note that I prefer metric" kept the word "that" in the saved note, and "make a note…" and "write this down…" were not understood at all. Saving a password with "remember" is already refused, which is good.

Fixed: the note command now accepts "make/add/save a note", "write (this) down" and "jot (this) down", drops "that", "this", "of" and "to self" from the saved text, and needs a cue after a bare "note". Test added in test/assistant.test.js and checked to fail before the change.

Left for later: "call me Sam", "my name is Sam", "stop remembering things" and "you should know I'm vegan" still go to the model, which may claim it saved something. "add to my notes: milk" is not matched. The 5 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-11-07 — reminders, timers and focus (ninth pass)

Tried 30 inputs such as "remind me about the 5pm meeting at 4:30", "remindme to call mom at 6pm", "focus 1.5 hours", "remind me in half an hour", "set an alarm for 6:30am", "remind me every day to take pills" and "remind me end of day to submit".

As a user, "remind me about the 5pm meeting at 4:30" set the reminder for 5pm and left "at 4:30" in the title. Reminding me at the time of the thing I asked to be reminded about is the wrong way round. "focus 1.5 hours" was ignored and went to the model.

Fixed: when a sentence holds two times, extractWhen now prefers the one introduced by at, on, by, in or for. Focus accepts decimal lengths and rounds to whole minutes. Test added in test/assistant.test.js.

Left for later: "remindme to…" and "cancel timer" are not matched. "remind me every day…" and "end of day" produce a reminder with no time and the phrase in the title, which should ask or say it is not recurring. The 5 failures in `npm test` are the WordNet and demo ones from the sandbox install and also fail on a clean checkout.

## 2026-11-07 — typed questions, math and conversions (eighth pass)

Tried 40 inputs such as "sqrt of 144", "$80 with 18% tip", "250 minus 10%", "60 mph in kph", "5 factorial", "3 dozen", "1 gb in mb" and "100 usd in eur".

As a user, the worst problems were everyday shop and road maths going to the language model. "250 minus 10%" and "$80 with 18% tip" fell through, as did speed units and "sqrt of 144" when "square root of 144" worked.

Fixed: calc now answers "N plus/minus P%", "N with P% tip", "sqrt of N" and speed conversions (mph, kph, kmh, mps, knots). Cases added to the ladder test in test/brain.test.js and checked to fail before the change.

Left for later: factorials, "3 dozen", data sizes such as gb and mb, and currency (needs live rates, so the cat should say it cannot know them). `npm test` still shows the 5 WordNet and demo failures from the sandbox install.

## 2026-11-07 — open and launch commands (first pass)

Tried 32 phrasings such as "open the calculator", "open the notes app", "launch chrome", "open Node.js", "open file.txt", "open v1.2", "open it", "open that link", "open localhost:3000" and "open reddit.com/r/cats".

As a user, "open the calculator" asked macOS for an app called "the calculator", which does not exist. "launch chrome" did nothing. "open file.txt" and "open Node.js" would have opened a made-up website, and "open it" tried to launch an app named "it".

Fixed: "the" and a trailing "app" are dropped from app names, "launch" works like "open", file names and version numbers are no longer treated as web addresses, and "open it" or "open that link" fall through to the chat. Test added in test/assistant.test.js and checked to fail before the change.

Left for later: "open youtube and search cats" still tries to open an app with that whole name, and "open localhost:3000" is treated as an app. The 5 failures in `npm test` are the WordNet and demo ones from the sandbox install.

## 2026-11-07 — voice intents (seventh pass)

Tried 50 spoken phrasings such as "turn private mode on", "enable privacy mode", "exit focus mode", "disable focus mode", "explain this page to me", "what's this page", "summarize page", "which one's the cheapest" and "what's the cheapest option".

As a user, the worst problem was that turning private mode on by voice only worked for a few exact words. "turn private mode on" and "enable privacy mode" went to the model, which could say privacy was on while nothing changed. "exit focus mode" and "disable focus mode" had the same problem.

Fixed: the privacy and focus toggle templates accept turn, switch, enable, disable and exit wordings. The page summary and shopping templates take "to me", "what's this page", "summarize page" and "which one's the cheapest". Test added in test/voice.test.js.

Left for later: "stop listening", "do not disturb", "un-focus", "make it more casual", "translate to spanish", "explain this code" and "what does this word mean" still go to the model. The 5 failures in `npm test` are the same ones as on main in this sandbox.

## 2026-11-07 — routines (ninth pass)

Tried 30 routine phrasings such as "every 1st of the month pay rent", "every day at half past 8 tea", "every sunday evening plan the week", "every 45 min take a break", "every mon wed fri at 7am gym", "every weekday at 9am except fridays standup" and "todos los días a las 9 beber agua".

As a user, the worst problem was that "every day at half past 8 tea" gave a card at 9:00 AM with the message "Half past 8 tea". The time was wrong and nothing warned about it. "every 1st of the month pay rent" was not understood at all.

Fixed: "half past 8" and "quarter to 9" are read as clock times in parseSchedule, and "every 1st" or "every 15th" now means that date of the month. Test added in test/routines.test.js and checked to fail before the change.

Left for later: "evry day", "every last friday of the month" and Spanish phrasing are not understood. The 5 failures in `npm test` are the WordNet and demo ones from the sandbox install.

## 2026-11-07 — follow-up conversations (eighth pass)

Tried 60 inputs inside an open thread such as "ok", "why?", "double it", "thanks for that", "thanks a bunch", "much appreciated", "appreciate it", "that helped, thanks", "tell me more" and "what about udp?".

As a user, the worst problem was that polite closers went to the model. "thanks for the help" and "appreciate it" cost a full model call and came back as a long reply, while "thanks!" was instant.

Fixed: the thanks reply also matches "thanks for that/this/the help/helping", "a bunch", "appreciate it", "much appreciated" and a leading "that helped". Thanks followed by a real request still goes to the model. Cases added in test/brain.test.js and checked to fail before the change.

Left for later: "nice one", "good kitty", "love it" and "you are great" go to the model, and "10% of that" or "double it" depend on the model reading the previous answer. The 5 failures in `npm test` are the WordNet and demo ones from the sandbox install.

## 2026-11-07 — developer help, JSON to DTO (eighth pass)

Tried 17 inputs such as an empty paste, `{}`, `[]`, `{"price": 10.0}`, keys with dashes, spaces and digits, a 20-digit id, an empty array, null values, an ISO date, duplicate keys, truncated JSON and plain prose.

As a user, the worst problem was money. `{"price": 10.0}` produced `private long price`, so a Java class built from it would fail or truncate a real price like 10.99. Quicktype only sees the parsed value, and JSON.parse drops the `.0`.

Fixed: a decimal written with a zero fraction (10.0, -3.00) is now kept as a decimal before parsing, skipping anything inside quoted strings. Test added in test/modes.test.js and checked to fail before the change.

Left for later: a 20-digit id still becomes `double`, and exponent numbers like 1e3 become `long`. Empty objects produce an empty class with no note. The 5 failures in `npm test` here are the WordNet and demo ones from the sandbox install.

## 2026-11-07 — food and menu (tenth pass)

Tried a 24 line menu with starters, bowls, a vegan burger, euro prices, a bare price, "Plant-based nuggets, $8", falafel, tom yum, beef pho and "Bacon Cheeseburger + fries", then ran the lightest, protein and vegetarian picks.

As a user, the picks were sensible. Small misses were a dish name that kept a trailing comma, falafel showing no protein, and tom yum (fish sauce, often shrimp) and lard being listed as likely vegetarian.

Fixed: the menu reader drops a trailing comma from the dish name, falafel counts as a protein, and tom yum, lard, Worcestershire and bone broth count as meat. Test added in test/modes.test.js. I tried adding pad thai too, but an existing test treats "Chicken-free Pad Thai" as vegetarian, so I left it.

Left for later: a bare whole-number price ("Caesar Salad 11") is dropped, and protein ranking only counts keywords, so a dish with two proteins beats a bigger single one. The 5 failures in `npm test` are the WordNet and demo ones from the sandbox install.

## 2026-11-08 — memory and privacy, redaction (ninth pass)

Tried 25 snippets such as "passcode 8842", "pass: abc12345", "my pass is hunter22", "密码：abc12345", "Your code is 482913", recovery codes, DB_PASSWORD=abc, wifi passwords, PINs, Basic auth headers, card plus cvv and German and Spanish labels.

As a user, the short labels were the gap. "pass: x", a bare "passcode 8842" and the Chinese label 密码 all went to the model untouched, even though "password: x" and "pin 4821" were hidden.

Fixed: brain/redact.js hides the value after "pass:" or "pass=" and after 密码 or 密碼 (full-width colon too), and "passcode" followed by digits. "bypass: allowed" is left alone. Test added in test/browser.test.js and checked to fail before the change.

Left for later: "my pass is x" is not hidden because "the pass is closed" would be hurt. Recovery codes, SSH public key lines, dates of birth and "Your code is 482913" are not hidden. An unquoted password with a space still leaks the second word. The 5 failures in `npm test` are the WordNet and demo ones from the sandbox install.

## 2026-11-08 — selection chips and classification (ninth pass)

Tried 42 selections such as file paths, "exit code 1", "BUILD FAILURE", pytest "FAILED tests/test_a.py::test_b", a single Java stack frame, "HTTP 500", "Failed to compile.", "undefined reference to", shell lines, prices, emails and short questions.

As a user, the worst problem was that build and test failure lines got the Define chip or the sentence chips instead of error help. "Process finished with exit code 1", "BUILD FAILURE", a failed pytest line and a lone stack frame are what people select right after something breaks.

Fixed: non-zero exit codes, BUILD FAILURE or FAILED, pytest failure lines, "Failed to compile", "Compilation error", linker "undefined reference to", a lone stack frame and a bare "HTTP 4xx or 5xx" now count as errors. "exit code 0" stays a sentence. Test added in test/browser.test.js and checked to fail before the change.

Left for later: file paths, "What is this?", "x = 5" and a short bullet list are still words or sentences. The 5 failures in `npm test` are the WordNet and demo ones from the sandbox install.

## 2026-11-08 — shopping and unit price (tenth pass)

Tried 44 size strings such as "Pack of 12 x 355 ml cans", "1 lb 8 oz", "3 Count (Pack of 4)", "Pack of 2 - 32 fl oz each", "half dozen eggs" and "1/2 lb", plus 25 price strings in dollars, euros, krona, rupees and rubles.

As a user, sizes were solid. The price reader was not for Central European and Nordic shops, where thousands are grouped with a space. "1 000 Kč" was read as 1 and "12 500 Ft" as 12, so a unit price would come out a thousand times too small and a cheap-looking item would win.

Fixed: parsePrice joins digit groups separated by a space or a non-breaking space when each group after the first has three digits and no decimals follow. Test added in test/modes.test.js and checked to fail before the change.

Left for later: "12 eggs" has no size, "x2 500ml" ignores the multiplier, and a price split as "$12 99" reads as 12. The 5 failures in `npm test` are the WordNet and demo ones from the sandbox install.

## 2026-11-08 — history (ninth pass)

Tried 36 phrasings such as "what did we discuss", "look up my past searches about rust", "show me everything I asked about python", "history of docker", "wat did I ask", "hisotry", "history docker" and "clear my history".

As a user, the worst problem was that "what did we discuss" and "look up my past searches about X" returned nothing from Loon's history and went to the language model, which cannot see it.

Fixed: "what did we discuss" now opens history like "what did we talk about", and "past/previous/recent searches/questions about X" and "everything I asked about X" search history for X. Test added in test/assistant.test.js and checked to fail before the change.

Left for later: "history of docker" is left alone on purpose, because "history of Rome" is a normal question. Typos like "wat did i ask" and "hisotry", and "clear my history" by typing, are still not matched. The 5 failures in `npm test` are the WordNet and demo ones from the sandbox install.

## 2026-11-08 — writing tools by voice (sixth pass)

Tried 41 spoken edit phrasings such as "make it less wordy", "make it brief", "improve this", "polish this", "make this better", "fix grammer", "make it more casual", "expand this" and "summarize in 3 bullets".

As a user, the plain asks for a shorter or better version of my selection went to the slow question path, so nothing was offered to replace my text. "make it less wordy" and "fix grammer" are things people actually say.

Fixed: brain/intents.js now reads "less wordy", "less verbose", "brief" and "briefer" as shorter, "improve", "polish" and "make it better" as rewrite, and the "grammer" typo as fix grammar. Cases added in test/voice.test.js and checked to fail before the change.

Left for later: "make it more casual", "make it longer", "expand this" and "say it nicer" have no matching task or template. "make it shorter and more professional" and "summarize in 3 bullets" still go to the model. The 5 failures in `npm test` are the WordNet and demo ones from the sandbox install.

## 2026-11-08 — onboarding first run, allergies and name (ninth pass)

Tried 33 answers for the "Get to know you" boxes, such as "Ada.", "Ada Lovelace (Ada)", emoji only, a very long name, "lactose intolerant", "peanuts & shellfish", "dairy/gluten", "I'm allergic to peanuts", "AI/ML & cats" and a free-text role.

As a user, the worst problem was that "lactose intolerant" was saved as the pinned fact "I'm allergic to lactose intolerant", which is wrong and goes with every question. "peanuts & shellfish" and "dairy/gluten" were kept as one allergy. A name typed with a full stop, "Ada.", was saved with the stop.

Fixed: onboardingResult splits allergies on "/" and "&", words intolerances as "I'm intolerant to X", and trims a trailing full stop from the name. Interests only split on "&" so "AI/ML" stays whole. Test added in test/personal.test.js.

Left for later: "Ada Lovelace (Ada)" becomes "Ada Lovelace Ada". A free-text role is ignored without telling the user. The 5 failures in `npm test` are the WordNet and demo ones from the sandbox install.

## 2026-11-08 — settings UI, reply style feedback (seventh pass)

Tried 38 style requests such as "tone down the jokes", "less sass", "stop being so sassy", "be nicer", "simpler words", "in spanish please", "talk like a pirate", "answer in one sentence" and the length, emoji, formal and language wordings from earlier passes.

As a user, the length, emoji, formal and language requests all worked. Asking Loon to tone down the sass or the humor did nothing and went to the model as a normal question, so the setting never changed.

Fixed: parseFeedback in brain/personal.js now reads "tone down the jokes", "less sass", "no attitude" and "stop being so snarky" as the plain tone. Test added in test/personal.test.js.

Left for later: "in spanish please" with no verb is ambiguous with a translation request, so it is left alone. "be nicer", "simpler words" and "answer in one sentence" have no matching setting.

## 2026-11-08 — developer help, error table (tenth pass)

Tried 30 terminal errors such as Python ValueError and ZeroDivisionError, npm ELIFECYCLE, Rust borrow errors, segfaults, 429 and 503, React key warnings, git push rejections, a Postgres socket failure, a docker name conflict and an ssh timeout.

As a user, the table covered almost all of them. Three gaps were left. A psql "connection to server on socket ... failed: No such file or directory" was answered as a missing file, which sends me to check paths when the server is simply not running. The docker "container name is already in use" and "ssh: connect to host ... Connection timed out" errors went to the model.

Fixed: added table entries for the Postgres connection failure (placed before the file-not-found rule), the docker name conflict and the ssh timeout. Test added in test/modes.test.js, it fails without the change.

Left for later: the SSH publickey error still goes to the model on purpose. The 5 failures in `npm test` are the WordNet and demo ones from the sandbox install.

## 2026-11-08 — reminders, timers and focus (tenth pass)

Tried 22 inputs such as "remind me every monday to water plants", "remind me end of day to submit", "remindme to call mom at 6pm", "cancel timer", "remind me at 25:00 to x" and "remind me yesterday to x".

As a user, recurring wording is fine in the app because routines run before the reminder parser. The gaps were "remind me end of day to submit", which made a reminder with no time and the phrase in the title, and "remindme to…", which was not matched at all.

Fixed: extractWhen reads "end of day", "end of the work day", "eod", "close of business" and "cob" as 5pm. The reminder pattern accepts "remindme". Test added in test/assistant.test.js and checked to fail before the change.

Left for later: "cancel timer" and "stop the timer" are not matched. "remind me yesterday…" sets a time in the past and "at 25:00" leaves the phrase in the title. The 5 failures in `npm test` are the WordNet and demo ones from the sandbox install.

## 2026-11-08 — open and launch commands (second pass)

Tried 28 phrasings such as "open youtube and search cats", "launch safari and go to apple.com", "open WhatsApp and message mom", "open localhost:3000", "open 127.0.0.1:8080", "open "Visual Studio Code"", "open my downloads folder" and "open ~/Documents".

As a user, two-step requests tried to launch an app with the whole sentence as its name, so macOS would show an error instead of Loon helping. "open localhost:3000" was also treated as an app, which is the first thing a developer would type. Quotes around an app name were passed on to macOS.

Fixed: two-step requests now fall through to the chat, local addresses with a port or "localhost" open as http links, and quotes around an app name are dropped. Test added in test/assistant.test.js and checked to fail before the change.

Left for later: "open my downloads folder" and "open ~/Documents" are still treated as apps. "open chrome, then spotify" only splits on a known list of verbs. The 5 failures in `npm test` are the WordNet and demo ones from the sandbox install.

## 2026-11-08 — typed questions and instant answers (ninth pass)

Tried 39 typed questions such as "whats 2+2", "how many days until christmas", "days till new year", "what is 7 factorial", "average of 4, 8, 15", "1e3 * 5", "what day was it yesterday" and the usual maths, units, date and small talk ones.

As a user, "whats 2+2" without the apostrophe went to the model, and so did "whats 15% of 80". People skip the apostrophe all the time. "how many days until christmas" also went to the model, which does not know today's date and can only guess.

Fixed: the calculator lead-in now accepts "whats". A new instant answer in brain/resolve.js counts the days to Christmas, New Year's Day, Halloween and Valentine's Day from the clock. Cases added in test/brain.test.js and checked to fail before the change.

Left for later: factorials ("7 factorial", "5!"), "average of 4, 8, 15", "1e3 * 5", "what is 1/3 as a percent", "pi" and countdowns to a named weekday or date still go to the model. The 5 failures in `npm test` are the WordNet and demo ones from the sandbox install.

## 2026-11-08 — memory commands (second pass)

Tried 33 phrasings such as "remember my name is Sam", "can you remember my dog is called Rex", "what do u know about me", "what do you remember", "save to memory: I work at Acme", "add to memory I'm left handed", "forget what I said about pork", "wipe my memory" and "remember my wifi password is hunter2".

As a user, "what do you remember" and "what do u know about me" went to the language model, which can only guess what is saved. "save to memory" and "add to memory" were not understood, so the model might say it saved something when nothing was stored. Passwords in "remember" are already refused by the action, so that earlier note is closed.

Fixed: parseCommand reads "what do you/u remember" and "u know about me" as a memory listing, and "save/add/put/store (this) to/in memory" as remember. Test added in test/assistant.test.js.

Left for later: "private mode on", "go private" and "don't save this conversation" are not commands, so they go to the model. "remember nothing" saves a fact "nothing". The 5 failures in `npm test` are the WordNet and demo ones from the sandbox install.

## 2026-11-09 — routines (tenth pass)

Tried 45 phrasings such as "every morning at 8 remind me to take vitamins", "every weekday except friday at 9", "twice a day remind me to stretch", "every tuesday at 7 am y 7 pm", "can you remind me every monday at 9 to email bob", "please every day at 9 remind me to stretch" and a routine with an emoji after the schedule.

As a user, the worst problem was that a polite word broke routines. "Can you remind me every monday at 9 to email bob" was not read as a routine, so it fell through to the one-time reminder code and made a single reminder titled "every to email bob". "Please every day at 9 remind me to stretch" became a plain message reading "Please remind me to stretch".

Fixed: parseRoutine now removes the same politeness words as parseCommand, through one shared stripPoliteness in brain/commands.js, and the action part drops a leading "please". Test added in test/routines.test.js and checked to fail before the change.

Left for later: "twice a day" and "3 times a day" are not routines, so "remind me to stretch twice a day" makes a one-time reminder titled "stretch twice", which is quietly wrong. "Every quarter" and "every first monday of the month" give a card with no schedule, which is honest. An emoji right after the schedule ("every morning ☀️ remind me to stretch") makes the action a plain message. "At 7 am y 7 pm" in Spanish keeps only the first time. The 5 failures in `npm test` are the WordNet and demo ones from the sandbox install.

## 2026-11-09 — page kinds (ninth pass)

Tried 40 pages such as login forms with odd field names, shop pages in euros and pounds, mail and code hosts, look-alike bank hosts and several banks and finance sites.

As a user, the worst problem was privacy. Most login pages have a "show password" toggle, which turns the field into plain text, so the page looked ordinary while I was typing my password. A field called ssn4 was also missed, and USAA, Navy Federal, Credit Karma, Mint and Zelle were treated as normal sites.

Fixed: a visible input whose name or id contains "password" (or is "passwd") now makes the page sensitive, as does a field starting with "ssn". Checkboxes, buttons and hidden inputs are skipped so a "show password" checkbox does not trigger it. Five more finance hosts were added. Test added in test/browser.test.js and checked to fail before the change.

Left for later: walgreens and cvs pharmacy paths, a field called routing or api_secret, and one-time code fields named otp or verification_code are still not caught. The 5 failures in `npm test` are the WordNet and demo ones from the sandbox install.

## 2026-11-09 — CI repair, sign-up pages were private again

Tried the failing `e2e-browser` run on 61a2de9. Four screen-control steps said "This is a private page, so I won't act on it" on the sign-up fixture.

What went wrong was the password-name check added in the ninth pass. The fixture has a field named "password" with `autocomplete="new-password"`, so the sign-up page counted as private and Loon refused to click Sign up or Buy now. That is the same mistake as the one fixed earlier for the autocomplete selector.

Fixed: a field marked `autocomplete="new-password"` is skipped by the name check. Real login fields and show-password toggles on login forms still make the page sensitive. Test added in test/browser.test.js and checked to fail before the change.

Left for later: the sign-up page rule is only as good as the autocomplete attribute, so a sign-up form without it still reads as private, which errs on the safe side. The 5 failures in `npm test` are the WordNet and demo ones from the sandbox install.

## 2026-11-09 — developer help, JSON to DTO (ninth pass)

Tried 24 inputs such as an empty object, nested empty objects, null-only fields, mixed-type arrays, keys with spaces, reserved words and emoji, exponent numbers, a 20-digit id, dates, UUIDs, snake_case keys, a key named Root, nested arrays of objects, matrices and name-keyed maps.

As a user, the worst problems were small but wrong. `{"rate": 1e3}` became a `long`, so a decimal rate would fail to bind. An empty `{}` produced an empty class with no explanation.

Fixed: keepDecimals now also keeps exponent numbers as decimals, and an input with only empty objects says it is empty instead of showing an empty class. Test added in test/modes.test.js and checked to fail before the change.

Left for later: a mixed-type array in Java produces a union class with public fields and an unused import. A map keyed by names (`{"alice": 1, "bob": 2}`) becomes a class rather than a Map. A 20-digit id still becomes `double`. The 5 failures in `npm test` are the WordNet and demo ones from the sandbox install.

## 2026-11-09 — follow-up conversations (ninth pass)

Tried 60 short replies inside an open thread such as "nice one", "good kitty", "love it", "you are great", "perfect", "that was helpful", "ok", "lol", "that's all", "never mind" and "take care".

As a user, the worst problem was that kind words cost a full model call. "nice one" or "love it" after an answer started the local model, which is slow and can reply with a long unrelated explanation.

Fixed: short praise now gets an instant reply from code. It covers "nice one", "good job", "good kitty", "love it", "you are great", "perfect", "that was helpful" and "well done". Praise followed by a request ("perfect but shorter", "nice, what about ports") still goes to the model. Test added in test/brain.test.js.

Left for later: "that's all", "never mind", "sorry", "thanks that was helpful", "night" and "take care" still go to the model. Plain "ok", "yes" and "no" are left alone on purpose because they can answer a question from the cat. The 5 failures in `npm test` are the WordNet and demo ones from the sandbox install.

## 2026-11-09 — translation and definitions (eleventh pass)

Tried 32 typed dictionary phrasings such as "what does ephemeral mean, loon", "explain the word ennui", "meaning of life", "what does ephemeral stand for", "what does it mean to be ephemeral" and "define ephemeral and ubiquitous".

As a user, "explain the word ennui" and a polite ", loon" tail skipped the offline WordNet lookup. "meaning of life" was read as a request to define the word "life", which is not what anyone asking that wants.

Fixed: dictionaryTerm accepts "explain the word X" and a ", loon" tail, and leaves the bare "meaning of life" to the model. Test added in test/brain.test.js.

Left for later: "what is ennui" still goes to the model, because it cannot be told apart from "what is python". "what does X stand for" and two-word lists also go to the model. The 5 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-11-09 — food and menu (eleventh pass)

Tried a 24 line menu with a bare "Caesar Salad 11", "Soup of the day 4 / 6", lamb kofta, dal makhani, chana masala, a "(v)" tag, "Table 5" and "Est. 1998", then ran the lightest, protein and vegetarian picks.

As a user, the picks were sensible, but any dish priced with a whole number and no currency symbol vanished from the menu, which is common on menus outside the US. Lamb, duck, paneer and lentil dishes never showed up in the protein pick.

Fixed: a trailing whole number of up to three digits counts as a price, except after words like table, page, serves or size, and a trailing slash is dropped from the dish name. Lamb, duck, paneer, dal and chana count as proteins. Test added in test/modes.test.js.

Left for later: protein ranking still counts keywords only, and a size list such as "Soup of the day 4 / 6" keeps the first size in the dish name. The 5 failures in `npm test` are the WordNet and demo ones from the sandbox install.

## 2026-11-09 — memory and privacy, redaction (tenth pass)

Tried 25 snippets such as an exported OpenAI key, a Wi-Fi password sentence, curl headers, connection strings, card numbers, ssh keys, JSON passwords, `mysql -p`, `--password=` and `--token` flags.

As a user, the gap was command lines pasted from a terminal. `deploy --token abc123def456` and `login --password "my pass"` went to the model untouched, and so did `private_key: "..."`.

Fixed: brain/redact.js hides the value after `--password`, `--token`, `--secret`, `--api-key` and similar flags written with a space, quoted or not, and treats `private_key` as a secret name. `--secret --verbose` is left alone. Test added in test/browser.test.js and checked to fail before the change.

Left for later: an unquoted password with spaces still leaks the words after the first ("password is: correct horse battery staple"). `mysql -p hunter22`, ssh public key lines and dates of birth are not hidden. The 5 failures in `npm test` are the WordNet and demo ones from the sandbox install.

## 2026-11-09 — writing tools, fix grammar (seventh pass)

Tried 21 texts such as "room 4B", "It's Dr. Smith's office", "Your the best", "Thanks for you're help", a French sentence, code in backticks, URLs and emails, "She dont like it" and "the the cat sat on on the mat".

As a user, the worst problem was edits that change what I meant. "room 4B" became "room 4 bytes", "It's Dr. Smith's office" became "Its Dr. Smith's office", and "Your the best" became "Your best".

Fixed: fixGrammar now skips word-choice suggestions that start with a space, skips repetition fixes where the two words differ, and skips the "it's" to "its" suggestion when a capitalized name follows. Real fixes such as "Its a nice day" still work. Test added in test/modes.test.js, it fails without the change.

Left for later: "writting" becomes "writhing" because Harper lists it first and it ties with "writing" on edit distance. "I seen him", "Me and him goes", "1 cats", "Lets meet" and "you're help" are not flagged. The 5 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-11-09 — shopping and unit price (eleventh pass)

Tried 28 size strings and 16 price strings such as "6 x 1.5L", "Case of 24 - 16.9 oz", "500g (17.6oz)", "x2 500ml", "99¢", "$5.00 - $7.00", "£1,000" and "C$10".

As a user, the worst problem was a wrong number stated with confidence. A price of "99¢" was read as 99 dollars, so a cheap item would look the most expensive on the page.

Fixed: parsePrice reads cents ("99¢", "75 cents") as a fraction of a dollar. Test added in test/modes.test.js and checked to fail before the change.

Left for later: "24-pack 12 oz cans" counts oz as weight, so cans of drinks cannot compare with bottles in ml. "x2 500ml" ignores the multiplier, "12 eggs" has no size and "$12 99" reads as 12. The 5 failures in `npm test` are the WordNet and demo ones from the sandbox install.

## 2026-11-09 — voice intents (eighth pass)

Tried 36 spoken phrasings such as "stop listening", "do not disturb", "unfocus", "leave private mode", "end privacy mode", "go back to normal", "translate to spanish", "explain this code" and "shorter".

As a user, the worst problem was that natural ways to leave private mode ("leave private mode", "end privacy mode") and to ask for quiet ("do not disturb", "unfocus") went to the model, which could say it was done while nothing changed.

Fixed: the privacy and focus toggle templates accept leave, end and stop for private mode, leave and "unfocus" for focus off, and "do not disturb" for focus on. Test added in test/voice.test.js.

Left for later: "stop listening", "make it more casual", bare "shorter", "translate to spanish", "explain this code", "what does this word mean" and "go back to normal" still go to the model. The 5 failures in `npm test` are the same WordNet and demo ones as on main in this sandbox.

## 2026-11-09 — reminders, timers and focus (eleventh pass)

Tried 33 inputs such as "remind me yesterday to call bob", "remind me at 25:00 to x", "timer 5 min", "set a timer for 1 hour 30 minutes", "remind me on the 15th to pay rent", "remind me in a couple of hours", "pause focus", "list my reminders" and "schedule a meeting friday at 10am".

As a user, "remind me yesterday to call bob" made a reminder dated yesterday, which would never fire or fire at once, and the card looked normal.

Fixed: a reminder whose parsed time is not in the future now has no time, so the card says "(no time)" like any reminder without a time. Test added in test/assistant.test.js and checked to fail before the change.

Left for later: "cancel timer", "stop the timer", "start a pomodoro", "pause focus", "list my reminders" and "what timers do i have" are not matched. "remind me 10 minutes before the meeting to prep" gives the title "the meeting to prep". "at 25:00" still leaves the phrase in the title. The 5 failures in `npm test` are the WordNet and demo ones from the sandbox install.

## 2026-11-09 — typed questions, math and conversions (ninth pass)

Tried 50 inputs such as "5 factorial", "3 dozen", "1 gb in mb", "100 usd in eur", "5 ft 10 in to cm", "100 mph in km/h", "5 - -3", "10 / -2" and "1.5k + 2k".

As a user, the worst problems were everyday questions going to the language model. Height in feet and inches was not understood, "km/h" and "m/s" were not units, factorials were missing, and a negative second number ("5 - -3", "10 / -2") was not read as maths.

Fixed: calc now reads feet and inches together, km/h and m/s, "N factorial" and "factorial of N", and a minus sign after an operator. Cases added to the ladder test in test/brain.test.js and checked to fail before the change.

Left for later: "5!" cannot work because trailing punctuation is stripped first. Data sizes (gb, mb) need a decision between 1000 and 1024. Also missing are "3 dozen", "1.5k", "1 ton", area units and currency (needs live rates, so the cat should say it cannot know them). `npm test` still shows the 5 WordNet and demo failures from the sandbox install.

## 2026-11-10 — onboarding first run, skipped boxes (tenth pass)

Tried 19 answers for the "Get to know you" boxes, such as "none", "N/A", "skip", "no allergies", "I have none", "peanuts, none", "Ada Lovelace (Ada)" and a name box left as "n/a".

As a user, the worst problem was that "N/A" in the allergy box was split on the slash and saved as "I'm allergic to N and A". "skip" in the interests box became "I'm interested in skip". A name of "none" or "n/a" was saved as "Call me none" and "Call me na". "Ada Lovelace (Ada)" became "Call me Ada Lovelace Ada".

Fixed: onboardingResult checks the whole answer for a "no answer" phrase before splitting, and the phrase list now knows "skip", "pass" and "prefer not to say". The name box uses the same check and drops a bracketed nickname. Test added in test/personal.test.js and checked to fail before the change.

Left for later: a free-text role is still ignored without telling the user.

## 2026-11-10 — selection chips and classification (tenth pass)

Tried 36 selections such as "What is this?", "¿Qué significa esto?", "x = 5", file paths, a short bullet list, prices, emails, URLs, dates, a lone "Traceback (most recent call last):" line, git and npm errors and single emoji.

As a user, the worst problem was that a short question like "What is this?" or "¿Qué significa esto?" got the Define chip, because it has three words or fewer. A copied "Traceback (most recent call last):" header on its own was treated as a sentence, so no error help was offered.

Fixed: classifySelection in extension/lib/classify.js now treats a multi-word selection that ends in a question mark (or starts with ¿) as a sentence, and counts a lone Traceback header as an error. A single word with a question mark stays a word. Test added in test/browser.test.js and checked to fail before the change.

Left for later: file paths, "x = 5" and a short bullet list are still words or sentences. The 5 failures in `npm test` are the WordNet and demo ones from the sandbox install.

## 2026-11-10 — history (tenth pass)

Tried 34 phrasings such as "what have I asked you about docker", "what have I looked up about react", "what did we talk about last week", "clear my history", "wat did i ask", "hisotry", "anything about rust in my history" and "show my recent questions" with an emoji.

As a user, the worst problem was that "what have I asked about docker" went to the language model, which cannot see Loon's history, while "what did I ask about docker" worked. "what did we talk about last week" had the same problem.

Fixed: "what have I asked/looked up/searched for/read about X" now searches history like the "did" form, and "last week" and "last month" are accepted after "what did we talk about".

Left for later: typos ("wat did i ask", "hisotry"), typed "clear my history", "what were we talking about", "anything about X in my history" and a trailing emoji are still not matched. The 5 failures in `npm test` are the WordNet and demo ones from the sandbox install.

## 2026-11-10 — open and launch commands (third pass)

Tried 28 phrasings such as "open my downloads folder", "open ~/Documents", "open downloads", "open my calendar", "open Chrome please", "open the app store", "open a new tab", "open file:///etc/hosts" and "open Slack and Teams".

As a user, "open my downloads folder" and "open ~/Documents" tried to launch an app with that name, so macOS showed an error. "open my calendar" and "open my notes" asked for apps called "my calendar" and "my notes".

Fixed: Downloads, Documents, Desktop, Pictures, Movies, Music and Applications open as folders in Finder (still behind the confirm card), and a leading "my" is dropped from app names. Test added in test/assistant.test.js.

Left for later: "open a new tab", "open the file report.pdf" and "open Slack and Teams" still try to launch an app with that whole text. The 5 failures in `npm test` are the WordNet and demo ones from the sandbox install.

## 2026-11-10 — writing tools by voice (seventh pass)

Tried 41 spoken edit phrasings such as "make it sound more professional", "say it nicer", "make it more casual", "make it sound better", "make it clearer", "tone it down", "fix grammar and spelling" and "turn this into bullet points".

As a user, "make it sound better" and "make it clearer" are very natural asks, and they went to the slow question path with no selection attached. So did "say it nicer" and "fix grammar and spelling".

Fixed: brain/intents.js now reads "make it sound better" and "make it clearer" as rewrite, "say it nicer" as warmer, and "fix grammar and spelling" as fix grammar. Cases added in test/voice.test.js and checked to fail before the change.

Left for later: "make it more casual", "make this less formal", "tone it down", "make it longer", "expand this" and "turn this into bullet points" have no matching task. "make this shorter and more professional" still goes to the model. The 5 failures in `npm test` are the WordNet and demo ones from the sandbox install.

## 2026-11-10 — developer help, error table (eleventh pass)

Tried 40 errors such as TypeError and ReferenceError from Node, Python import and type errors, Java memory errors, Rust moves, git conflicts, CORS, npm ERESOLVE, a Go index panic, a MySQL login failure, pip's externally-managed-environment message and a Python SSL certificate failure.

As a user, the table covered most of them. The gaps that would send me to the model were pip refusing to install on a system Python (very common on new Macs and Linux), the "Access denied for user" database login error, Python's SSL "certificate verify failed" in its lowercase form, and the Go "index out of range [3] with length 3" panic.

Fixed: added table entries for the pip message and the database login, widened the certificate rule to the lowercase wording and the index rule to the Go panic. Test added in test/modes.test.js, it fails without the change.

Left for later: "Unhandled Promise Rejection: fetch failed", an aborted request DOMException, Postgres `relation does not exist` and a bare "Connection refused" still go to the model. The 36 failures in `npm test` are the same ones as on main in this sandbox (missing built data and dependencies).

## 2026-11-10 — memory commands (third pass)

Tried 38 phrasings such as "forget everything about pork", "forget about pork", "remember nothing", "remember it", "remember everything", "stop remembering things", "do you remember my name?" and "forget I said that".

As a user, "forget everything about pork" was treated as a full wipe, so the cat told me to go to Settings instead of forgetting pork. "forget about pork" searched for the words "about pork". "remember nothing" and "remember it" saved a fact called "nothing" or "it".

Fixed: only a bare "forget everything" or "forget all" is a wipe, and "forget (everything/all) about X" forgets X. "remember nothing/it/everything" no longer save anything. Tests added in test/assistant.test.js.

Left for later: "stop remembering things", "don't remember that" and "do you remember my name?" go to the model, which may claim it did something. The 5 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-11-10 — settings UI, reply style feedback (eighth pass)

Tried 46 style requests such as "make answers shorter", "stop rambling", "answers too short", "remove the emojis", "emoji please", "switch to english", "be nicer", "just the answer" and "talk normally".

As a user, the plain wordings worked. A few natural ones did nothing and went to the model as normal questions, so the setting never changed. "Make answers shorter" missed because only "make it" and "make them" were read. "Remove the emojis" and "switch to english" were not read either.

Fixed: parseFeedback in brain/personal.js now reads "make answers/replies shorter", "stop rambling", "less rambling", "answers too short", "remove the emojis", "get rid of emojis" and "switch to / change to <language>". Test added in test/personal.test.js.

Left for later: "emoji please", "talk normally", "go back to normal" and "reset" have no clear meaning for a single setting. "Just the answer", "be nicer" and "use simple words" have no matching setting. The 5 failing tests in `npm test` are the WordNet and demo ones from the sandbox install.

## 2026-11-10 — routines (eleventh pass)

Tried 23 phrasings such as "remind me to stretch twice a day", "3 times a day", "once a day", "every 2 hours", "every other day", "hourly remind me to stand", "every month on the 1st", an emoji after the schedule and "every friday at 5 say have a good weekend".

As a user, the worst problem was that "remind me to stretch twice a day" quietly made a one-time reminder titled "stretch twice". "Once a day" did the same. Also, a day word inside the message changed the schedule, so "every friday at 5 say have a good weekend" ran on Sunday and Saturday.

Fixed: parseSchedule reads "once/twice/N times a day" (once is daily at 9, more is spread between 9am and 9pm, which the confirm card shows). A named day now wins over the words weekday and weekend. Tests added in test/routines.test.js and checked to fail before the change.

Left for later: "say …" is not a routine action, so that card still asks. An emoji right after the schedule still turns the action into a plain message. The 5 failures in `npm test` are the WordNet and demo ones from the sandbox install.

## 2026-11-10 — typed questions, math (tenth pass)

Tried 32 typed questions such as "5!", "average of 4, 8, 15", "mean of 2 and 4", "1e3 * 5", "pi", "double 45", "cube of 3", "abs(-4)", "log of 100" and the usual percent, root and unit ones.

As a user, "5!" and "average of 4, 8, 15" went to the model. Both are plain arithmetic, and the model can get them wrong. The calculator also stripped the "!" from "5!" before it could match.

Fixed: brain/calc.js now answers "N!" and "average of" or "mean of" a list of numbers (commas, "and" or "&"). A trailing "!" is kept only when the whole question is a number followed by "!", so "2+2!" still works. Cases added in test/brain.test.js.

Left for later: "1e3 * 5", "pi", "double 45", "cube of 3", "abs(-4)", "log of 100" and "1/3 as a percent" still go to the model. The 5 failures in `npm test` are the WordNet and demo ones from the sandbox install.

## 2026-11-10 — page kinds (tenth pass)

Tried 40 pages with sign-in, verification and developer forms, such as fields named otp, verification_code, routing, api_secret and client-secret, plus look-alike names like route-notes and otpion.

As a user, the worst problem was privacy. A page asking for my one-time code or a bank routing number looked like an ordinary form, so Loon stayed active while I typed it. Developer consoles showing a client secret field were also treated as normal pages.

Fixed: the identity and bank field rule now also covers fields named otp, routing, verification code, api secret and client secret. Names are matched exactly or by a specific phrase so ordinary fields stay normal. Test added in test/browser.test.js and checked to fail before the change.

Left for later: walgreens and cvs pharmacy paths are still not caught, because cvs.com is also a normal shop and a host rule would silence it. The 5 failures in `npm test` are the WordNet and demo ones from the sandbox install.

## 2026-11-10 — food and menu (twelfth pass)

Tried a 32 line menu with a size list ("Soup of the day 4 / 6"), a footnote star after a price, phone and opening hours lines, wraps, bowls, ramen and a set of dishes people often assume are vegetarian.

As a user, the picks were sensible. Two things annoyed me. The soup was listed as "Soup of the day 4" because the size list kept its first size in the name, and "Nachos Supreme *" kept the star. Mapo tofu, bibimbap, miso soup and tom kha were offered as likely vegetarian although they are usually made with pork, beef, dashi or fish sauce.

Fixed: a trailing "4 /" size is dropped from the dish name, footnote marks are trimmed, and those four dishes count as meat. Test added in test/modes.test.js. I changed one older expectation that had recorded the "Soup of the day 4" name as a known flaw.

Left for later: Pad Thai and mushroom risotto are still called vegetarian, since an existing test relies on Pad Thai and stock use varies. Protein ranking still counts keywords only. The 5 failures in `npm test` are the WordNet and demo ones from the sandbox install.

## 2026-11-11 — shopping and unit price (twelfth pass)

Tried 28 size strings and 14 price strings such as "x2 500ml", "500 gr", "1 pint", "16 fl. oz.", "Pack of 6, 8 oz each", "1 lb 4 oz", "2-pack 16 oz", "1,5 kg", "$5.00 - $7.00" and "US$ 12.50".

As a user, almost everything read correctly. The one wrong number was "x2 500ml", which gave 500 ml instead of 1 litre, so a two-pack looked twice as expensive per unit.

Fixed: parseQuantity reads a leading "x2" multiplier. Test added in test/modes.test.js and checked to fail before the change.

Left for later: "$12 99" (superscript cents flattened to text) reads as 12, a price range uses the low end, and "1.000 g" reads as 1 g. All three are ambiguous and need a deliberate decision. The 5 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-11-11 — follow-up conversations, goodbyes (tenth pass)

Tried 30 short closers inside an open thread such as "take care", "night", "that's all", "that is all for now", "never mind", "nvm", "thanks, that was helpful", "ok bye loon" and "talk to you later", plus near misses such as "never mind, explain udp", "that's all wrong" and "night mode in chrome".

As a user, the worst problem was that ending a conversation politely still cost a full model call. "take care" or "that's all" started the local model, which is slow and can answer with a long unrelated reply. "thanks, that was helpful" missed the thanks reply for the same reason.

Fixed: the goodbye reply also matches "night", "take care", "talk to you later", "that's all (for now)", "never mind", "nvm" and a leading "ok" or "alright". The thanks reply accepts "that was helpful" after the thanks. Closers followed by a request still go to the model. Test added in test/brain.test.js and checked to fail before the change.

Left for later: "sorry" and "my bad" still go to the model. "good morning" after a long thread gets the greeting reply. The 5 failures in `npm test` are the WordNet and demo ones from the sandbox install.

## 2026-11-11 — writing tools, fix grammar (eighth pass)

Tried 28 texts such as "I am writting a report", "dont be late", "This is a very very good idea", "I should of called you", an email address, a phone-style line, "Thx for ur help", "npm i" and "Its John's book".

As a user, the worst problems were edits that change my wording. "writting" became "writhing" because Harper lists it first. "This is a very very good idea" became "This is an excellent idea", which is a rewrite and not a fix.

Fixed: fixGrammar skips Harper's Enhancement suggestions, and for a misspelling it prefers the word with the doubled letter collapsed. Test added in test/modes.test.js and checked to fail before the change.

Left for later: "npm i" in running text becomes "npm I". Lowercase "asap" is still expanded to "as soon as possible". "I seen him", "1 cats" and "you're help" are not flagged. The 5 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-11-11 — translation and definitions (twelfth pass)

Tried 32 typed dictionary, synonym and antonym phrasings such as "other word for sad", "words like happy", "synonym happy", "opposite of 'cold'", "what does 'ubiquitous' mean?" and "does ubiquitous mean everywhere".

As a user, "other word for sad" (singular) and "words like happy" skipped the offline synonym lookup and went to the language model, even though "other words for" worked.

Fixed: synonymTerm accepts "other word", "words like" and a bare "synonym X" without for or of. Assertions added in test/brain.test.js.

Left for later: "contrary of", "reverse of" and "antonyms of X and Y" still go to the model. "does X mean Y" is a yes or no question and stays with the model. The 5 failures in `npm test` are the usual WordNet and demo ones from the sandbox install, the same on main.

## 2026-11-11 — memory and privacy, redaction (eleventh pass)

Tried 26 snippets such as an email plus password line, Basic auth headers, `.env` exports, `PGPASSWORD=...`, URLs with `?access_token=`, connection strings, `mysql -phunter22`, card with cvv, ssh public keys, recovery codes and a date of birth.

As a user, the one clear leak in a pasted terminal line was `mysql -u root -phunter22 mydb`, where the password is glued to `-p`. It went to the model untouched.

Fixed: brain/redact.js hides the value attached to `-p` on mysql, mysqldump, mysqladmin and mariadb command lines. `mysql -u root -p mydb` (where mydb is the database) is left alone. Test added in test/browser.test.js and checked to fail before the change.

Left for later: an unquoted password with spaces still leaks the later words. Recovery codes without digits, ssh public keys and dates of birth are not hidden. `password=abc&user=bob` hides `&user=bob` too, which is over-cautious but harmless. The 5 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-11-11 — voice intents (ninth pass)

Tried 40 spoken phrasings such as "turn on do not disturb", "which one is the cheapest option", "shorter please", "explain it to me like I'm five", "stop listening", "go back to normal", "make it more casual" and "thanks loon".

As a user, the worst problem was that "turn on do not disturb" went to the model, which could claim focus was on while nothing changed. "Which one is the cheapest option" and "explain it to me like I'm five" also missed their templates, and a bare "shorter" or "simpler" did nothing.

Fixed: the focus template accepts turn on, switch on and enable before "do not disturb" and an optional "mode". The cheapest template accepts "one" and "option" at the end. The simplify template accepts "to me" before "like I'm five", and bare "simpler" and "shorter" now route to their tasks. Test added in test/voice.test.js and checked to fail before the change.

Left for later: "stop listening", "go back to normal", "make it more casual", "explain this code", "what does this word mean", "give me a quick summary" and "thanks loon" still go to the model. The 5 failures in `npm test` are the WordNet and demo ones from the sandbox install.

## 2026-11-11 — page kinds (fifth pass)

Tried 32 pages such as Indian rupee and euro shops, CHF and "Rs." prices, lowercase and Spanish menus, Gmail and other mail hosts, bank look-alike domains, code hosts and plain articles.

As a user, the worst miss was privacy. ING and a few other banks were not treated as private pages, so Loon would read them. Fastmail, Tuta and the new outlook.cloud.microsoft address were not seen as mail, and shops priced in CHF or "Rs." were not seen as shops.

Fixed: extension/lib/page-kind.js lists ING, ABN AMRO, BBVA, Nubank and Itaú as sensitive, adds the three mail hosts, and reads CHF and Rs prices. Assertions added in test/browser.test.js and checked to fail before the change.

Left for later: Codeberg is not a code host, Google Docs and Wikipedia short pages are "other", and menus with only a Spanish word list and no known food words stay "other". The bank list will always be incomplete, so a generic check for banking words in the page title may be worth a look. The 5 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-11-11 — developer help, JSON to DTO (tenth pass)

Tried 15 inputs such as a mixed-type array, a map keyed by names, a 20-digit id, ISO dates, null-only fields, snake_case keys in TypeScript, Java keywords as keys, keys starting with a digit, trailing commas, single quotes, bare keys, comments, `$ref` and `@type` keys, and a BOM.

As a user, the worst problem was a silent null. A key such as `class`, `default`, `new` or `enum` was renamed to `rootClass` by the generator, and because the key looks like a simple lowercase word the output had plain getters with no `@JsonProperty`. Spring Boot would leave the field empty without any error.

Fixed: Java keywords now count as keys that need `@JsonProperty`, the same as `first-name` or `userId`. Test added in test/modes.test.js and checked to fail before the change.

Left for later: a mixed-type array still produces a union class with public fields. A 20-digit id still becomes `double`. A very large object with many keyword keys at once produced an empty code block, which I did not chase because it is an unlikely input. The 5 failures in `npm test` are the WordNet and demo ones from the sandbox install.

## 2026-11-11 — reminders, timers and focus (twelfth pass)

Tried 80 inputs such as "remind me thursday at 3 to pay", "remind me in 90 seconds to flip", "timer 45s", "remind me at quarter past 3", "remind me later", "in 10 minutes remind me to stretch", "remind me to x by 5" and "timer 1:30".

As a user, the worst problem was a wrong date with no warning. On a Wednesday, "remind me thursday at 3 to pay" made a reminder for today at 3pm, so the card looked fine and the reminder would fire a day early. The cause was the rule that moves a bare "at 3" to the afternoon, which pulled the date back a day whenever only the weekday was certain.

Fixed: the pull-back now skips dates where the weekday is given. Test added in test/assistant.test.js and checked to fail before the change.

Left for later: "timer 1:30" is read as 1:30pm instead of one and a half minutes. "remind me at quarter past 3" and "remind me by 5" keep the phrase in the title with no time. "in 10 minutes remind me to stretch" and "hey loon remind me …" are not matched. "egg timer 5 minutes" is not matched. The 5 failures in `npm test` are the WordNet and demo ones from the sandbox install.

## 2026-11-11 — memory commands (fourth pass)

Tried 39 phrasings such as "stop remembering things", "don't remember that", "turn off memory", "do you remember my name?", "remember that I'm vegetarian", "forget the pork thing", "I'm vegan, remember that" and "wipe your memory".

As a user, the save and forget phrasings all worked. The gap was "stop remembering things", "don't remember that" and "turn off memory". They went to the language model, which cannot change any setting and could easily answer "okay, I'll stop remembering".

Fixed: these phrasings now get a short code answer that says Loon only keeps what you tell it, and that Privacy mode turns recall and learning off. Test added in test/brain.test.js, it fails without the change.

Left for later: "do you remember my name?" still goes to the model, which has no view of the memory list unless recall picks it up. "from now on call me Sam" and "call me Sam" are not parsed as name changes. The 5 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-11-11 — typed questions and instant answers (tenth pass)

Tried 40 phrasings such as "what is the weekday", "what day of the week is it", "what's the date tomorrow", "what is tomorrow's date", "what's the time rn", "what's your name", "time in tokyo", "days till christmas" and "what year is it".

As a user, the worst problem was clock and calendar questions going to the language model, which cannot know today. "What is the weekday" and "what's the date tomorrow" are the kind of question where a guess looks believable and is wrong. "What's your name" also took a model call for a fixed answer.

Fixed: weekday questions and "tomorrow's date" or "the date yesterday" now get a code answer, "rn" counts like "right now", and "what's your name" gets the identity answer. Test extended in test/brain.test.js and checked to fail before the change.

Left for later: "what week is it", "how many days until easter" or "thanksgiving", "is it the weekend", "your name?" without a verb and "what month" still go to the model. The 5 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-11-11 — selection chips and classification (eleventh pass)

Tried 54 selections such as paths, prices, emails, URLs, dates, emoji, bullet lists, SQL, shell commands and a spread of error lines from JavaScript, Python, Rust, npm and git.

As a user, the worst problem was that real errors copied from the terminal were treated as plain sentences, so Loon offered Explain and Define instead of the error help. This hit "Cannot set properties of null", Rust's "thread 'main' panicked at ...", rustc's "error[E0382]: ..." and npm's "ERESOLVE unable to resolve dependency tree".

Fixed: the classifier in extension/lib/classify.js now recognizes these four shapes (and the ELIFECYCLE code) as errors. Test added in test/browser.test.js and checked to fail before the change.

Left for later: "Module not found: Error: Can't resolve ..." and React key warnings still read as sentences. File paths, "x = 5" and a short bullet list are still words or sentences. The 5 failures in `npm test` are the WordNet and demo ones from the sandbox install.

## 2026-11-12 — history (eleventh pass)

Tried 32 phrasings such as "what were we talking about", "did we talk about react", "anything about rust in my history", "show me what i asked about css", "remind me what we discussed about docker", "last thing we talked about" and "recall docker".

As a user, the worst problem was that "remind me what we discussed about docker" created a reminder titled "what we discussed about docker". The others ("did we talk about react", "what were we talking about", "anything about X in my history", "show me what I asked about X") went to the language model, which cannot see Loon's history.

Fixed: these five forms now open history, with the topic as the search word when there is one. Test added in test/assistant.test.js.

Left for later: "recall docker", "what was that thing I asked about docker", "last thing we talked about", typos ("wat did i ask") and a trailing emoji ending up as the search word ("what did I ask 🐱").

## 2026-11-12 — routines (twelfth pass)

Tried 25 phrasings such as "every morning remind me to take vitamins", "every sunday evening …", "every monday and thursday at 7pm …", "every 1st of the month …", "every other week …", "every two hours remind me to drink water", "every day at 9am and 9pm …" and "evry day at 9 …".

As a user, most forms parsed well. The worst problem was "every two hours remind me to drink water". The schedule was not read at all, so the card fell back to asking instead of making a routine. The same happened with "every thirty minutes" and "in two hours".

Fixed: counts spelled as words (two to ten, twelve, fifteen, twenty, thirty) now work for "every N hours or minutes" and "in N hours or minutes". Test added in test/routines.test.js and checked to fail before the change.

Left for later: "every day at 9am and 9pm" gives no schedule. A typo such as "evry day" gives no routine. "daily at 6" is read as 6pm. The 5 failures in `npm test` are the WordNet and demo ones from the sandbox install.

## 2026-11-12 — open and launch commands (fourth pass)

Tried 36 phrasings such as "open a new tab", "open an incognito window", "open the file report.pdf", "open Slack and Teams", "open chrome and slack", "open the link", "open the app", "open System Settings", "open www.apple.com" and "open /Applications/Safari.app".

As a user, the vague ones were the worst. Loon showed a confirm card to launch an app called "a new tab", "file report.pdf", "Slack and Teams" or "link", and macOS then failed.

Fixed: targets that start with "a" or "an", "file ...", or are just "link", "app", "page", "website" or "site", and targets joining two apps with "and" or "&", now go to the chat instead of a confirm card. Test added in test/assistant.test.js.

Left for later: opening a file by name ("open report.pdf") still tries to launch an app, and two apps in one request could be two confirm cards. The 5 failures in `npm test` are the WordNet and demo ones from the sandbox install.

## 2026-11-12 — developer help, error table (twelfth pass)

Tried 30 errors such as "fetch failed" rejections, an aborted request DOMException, Postgres "relation does not exist", curl and Chrome connection refused, Python ValueError and KeyError, npm ELIFECYCLE, EADDRINUSE and Spring bean errors.

As a user, most were answered instantly. The gaps were the leftovers from the last pass plus browser and curl wording for a refused connection, which only matched the Node ECONNREFUSED code.

Fixed: added table entries for failed fetches, aborted requests and missing SQL tables, and the connection refused entry now also matches the browser and curl wording. Test added in test/modes.test.js.

Left for later: more database dialect messages and Docker build errors. The 5 failures in `npm test` are the WordNet and demo ones from the sandbox install.

## 2026-11-12 — writing tools by voice (eighth pass)

Tried 30 spoken edit phrasings such as "say it shorter", "make this a bit more polite", "write it more formally", "tone it down", "make it punchier", "clean this up", "expand this" and "make this shorter and more professional".

As a user, small variations of asks Loon already handles fell through to the slow question path with no selection attached.

Fixed: brain/intents.js now reads "say it shorter" as shorter, "make this a bit more polite" as professional, and "write it more formally" or "say it politely" as professional. Cases added in test/voice.test.js and checked to fail before the change.

Left for later: casual, longer and bullet-point edits have no task, so "make it more casual" and "expand this" still go to the model. "clean this up" and "make it punchier" are not matched. The 5 failures in `npm test` are the WordNet and demo ones from the sandbox install.

## 2026-11-12 — food and menu (thirteenth pass)

Tried a 30 line menu with pizza, eggplant parmigiana, bacon-wrapped dates, tuna melt, bolognese, crab cakes, ceviche, shakshuka, ratatouille, "Chicken-free Nuggets", gnocchi in butter and lentil soup, then ran the lightest, protein and vegetarian picks.

As a user, the vegetarian and lightest picks were sensible. The protein pick listed "Chicken-free Nuggets" as "protein from chicken", which is plainly wrong. The vegetarian check already ignored "-free" words but the protein check did not.

Fixed: the protein check now skips "-free" words such as chicken-free and dairy-free. Test added in test/modes.test.js.

Left for later: plant-based dishes such as "vegan chicken wings" still say protein from chicken. Nasi goreng (often shrimp paste) and egg fried rice are still called likely vegetarian. The 5 failures in `npm test` are the WordNet and demo ones from the sandbox install.

## 2026-11-12 — follow-up conversations, apologies and thanks (eleventh pass)

Tried 45 short replies inside an open thread such as "sorry", "my bad", "oops sorry", "good morning", "ok thanks!", "thanks loon", "got it", "lol", "😂", "👍", "gracias", "merci", "danke" and "arigato".

As a user, the worst problem was that saying sorry to the cat cost a full model call, and so did thanks in another language. "sorry" or "my bad" started the local model, and "gracias" or "danke" got a model reply instead of the purr.

Fixed: an apology ("sorry", "my bad", "oops sorry", "I'm sorry loon") now gets an instant reply from code, and the thanks reply also knows gracias, merci, danke, grazie, obrigado and arigato. An apology followed by a request ("sorry, what about udp") still goes to the model. Test added in test/brain.test.js.

Left for later: "lol", "haha", "got it", "cool" and emoji-only replies still go to the model. "no thanks" and "yes" are left alone on purpose because they can answer a question from the cat. The 5 failures in `npm test` are the WordNet and demo ones from the sandbox install.

## 2026-11-12 — page kinds (eleventh pass)

Tried 30 pages such as pharmacy and code hosts, shops priced in kr, zł, R$ and pesos, and forms with fields named cc_number, ccnum, card_no, cc-exp, totp, mfa_code, seed_phrase, private_key and tax_id.

As a user, the worst problem was privacy. A card form using common field names like cc_number or ccnum, an authenticator code box, a wallet seed phrase and a private key box all looked like ordinary pages, so Loon stayed active while I typed them.

Fixed: extension/lib/page-kind.js treats those field names as card or identity fields. Names are matched exactly or by a specific phrase so ordinary fields like private_note stay normal. Test added in test/browser.test.js and checked to fail before the change.

Left for later: shops priced in kr, zł and R$ or with a word like MXN are not seen as shops. Codeberg is not a code host, Google Docs is "other", and a bank on an unknown domain is not caught by words in its title. The 5 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-11-12 — memory and privacy, redaction (twelfth pass)

Tried 33 snippets such as card numbers with dashes, SSNs, AWS secret keys, IBANs, connection strings, curl headers, spoken passwords, OTP codes, a seed phrase, private key blocks, reset URLs and `docker login -p`, `sshpass -p` commands.

As a user, three things leaked. `docker login -u bob -p mysecretpw` and `sshpass -p mysecretpw ssh host` sent the password to the model, and so did a bare `Authorization: <value>` header with no Bearer or token word.

Fixed: brain/redact.js hides the value after `-p` on docker login, podman login and sshpass, and hides any long value in an Authorization header. `docker run -p 8080:80` is left alone. Test added in test/browser.test.js.

Left for later: wallet seed phrases, emails and phone numbers are not hidden. A spoken password with spaces ("hunter two") leaks the later words. The 5 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-11-12 — shopping and unit price (thirteenth pass)

Tried 45 size strings such as "Pack of 2 - 16 oz each", "6 Count (Pack of 4)", "12 fl oz (Pack of 24)", "1 qt 14 fl oz", "Value pack 3 x 150 g", "24 cans", "60 softgels", "100 tea bags" and "Pack of 100 count", plus 20 price strings.

As a user, almost everything parsed well. The worst case was "Pack of 100 count", which came out as 10,000 items, so the unit price looked a hundred times too cheap. Cans, bottles, tabs, softgels and gummies with no other size gave no quantity at all, so those items dropped out of the comparison.

Fixed: brain/shopping.js reads "pack of N count" as N and counts cans, bottles, tabs, softgels and gummies. "6 Count (Pack of 4)" is still 24. Test added in test/modes.test.js and checked to fail before the change.

Left for later: "100 tea bags" and "1 stk" still give nothing. "2 × 6 × 330 ml" reads as 2 packs, and "$1 299.00" reads as 1. A price quoted per unit such as "$5.99/lb" is treated as the item price. The 5 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-11-12 — onboarding first run, interests and allergy lead-ins (eleventh pass)

Tried 28 answers for the "Get to know you" boxes, such as "peanuts, tree nuts", "Peanuts (severe)", "I like cooking", "my interests are chess", "dairy-free", "none 🙂", "Ada, but my friends say A" and "my name is Bob and I like pizza".

As a user, the worst problem was that natural sentences were saved word for word. "I like cooking" became "I'm interested in I like cooking" and "my interests are chess" became "I'm interested in my interests are chess".

Fixed: the shared list reader drops "I like", "I love", "I enjoy", "I'm into", "my interests are" and "my allergies are" before splitting. Test added in test/personal.test.js and checked to fail before the change.

Left for later: "dairy-free" is saved as "allergic to dairy-free", "none 🙂" is saved as an allergy, "nothing really, just dislike cilantro" is saved as an allergy, and a name with a trailing sentence ("Bob and I like pizza") is kept whole. Allergies are safety facts, so these need a deliberate wording decision.

## 2026-11-12 — settings UI, reply style feedback (ninth pass)

Tried 43 style requests such as "shorter please", "tl;dr", "more detail", "less formal", "no more emoji", "stop being so chatty", "reply in spanish", "drop the jokes", "no puns", "serious mode", "you talk too much" and "more professional tone".

As a user, most wordings worked. Five natural ones did nothing and went to the model as questions, so the setting never changed. They were "you talk too much", "drop the jokes", "no puns", "serious mode" and "more professional tone".

Fixed: parseFeedback in brain/personal.js now reads those wordings, plus "drop the puns", "less cat puns" and "you're talking too much". Test added in test/personal.test.js and checked to fail before the change.

Left for later: "explain more", "go deeper", "be funnier", "be warmer", "be direct", "stop the cat talk" and a Spanish request like "en español por favor" have no matching setting or are not read. The 5 failing tests in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-11-13 — translation and definitions (thirteenth pass)

Tried 42 typed lookups such as "whats ephemeral", "define ephemeral 😅", "wat does serendipity mean lol", "what does café mean", "can u define nostalgia pls", "another word for big please", "opposite of 'up'" and "what does 'bite the bullet' mean".

As a user, nearly all wordings worked. The one clear miss was texting spelling. "can u define nostalgia pls" skipped the instant dictionary and went to the model, and the same happened for synonym and opposite asks.

Fixed: the shared politeness lead-in in brain/define.js now accepts "can u", "could u" and "would u" for definitions, synonyms and antonyms. Test added in test/brain.test.js and checked to fail before the change.

Left for later: "what does 'bite the bullet' mean" (idioms of three words) and "whats ephemeral" with no verb go to the model on purpose, since WordNet has no idioms and the second could be about anything. "other ways to say hello" and "a better word for said" are not read as synonym asks. The 5 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-11-13 — reminders, timers and focus (thirteenth pass)

Tried 29 inputs such as "in 10 minutes remind me to stretch", "tomorrow at 9 remind me to email bob", "hey loon remind me to drink water in 20 min", "timer 1:30", "egg timer 5 minutes", "remind me every day to stretch" and "set a timer for 2 mins 30 secs".

As a user, the worst problem was putting the time first. "in 10 minutes remind me to stretch" is how people talk and it went to the model, which cannot create a reminder. "hey loon remind me …" missed for the same reason. "timer 1:30" set a reminder for 1:30pm instead of ninety seconds.

Fixed: parseCommand now handles a leading time phrase before "remind me", stripPoliteness drops a bare "hey loon" prefix, and a m:ss timer length is read as minutes and seconds. Test added in test/assistant.test.js.

Left for later: "remind me every day to stretch" and "stretch every morning" still make a one-time reminder with "every" in the title, which is dishonest and should be refused or sent to Routines. "set a timer for 2 mins 30 secs" drops the seconds. "egg timer 5 minutes" and "remind me at quarter past 3" are not matched. The 5 failures in `npm test` are the WordNet and demo ones from the sandbox install.

## 2026-11-13 — selection chips and classification (twelfth pass)

Tried 37 selected error and prose lines, covering webpack, React, CORS, browser console, Maven, pip and Node messages plus plain words, paths and commands.

As a user, the worst problem was that common web developer errors still read as plain sentences, so Loon offered Explain and Define instead of the error help. This hit "Module not found: Error: Can't resolve ...", the React "unique key prop" warning, CORS policy blocks, "Cannot find module 'x'", "Failed to load resource" and Maven "[ERROR] Failed to execute goal".

Fixed: the classifier in extension/lib/classify.js now treats these shapes (plus hydration failures, unhandled rejections and pip's "Could not find a version") as errors. Test added in test/browser.test.js.

Left for later: file paths, "x = 5", "CORS error" and a bare "Traceback" are still words. "zsh: permission denied: ./run.sh" reads as a sentence. The 5 failures in `npm test` are the WordNet and demo ones from the sandbox install.

## 2026-11-13 — developer help, JSON to DTO and recurring reminders (fourteenth pass)

Tried 14 inputs, among them 19 and 20 digit ids, arrays of mixed numbers, empty arrays, null-only fields and ISO dates and times for the DTO generator. I also re-checked the recurring reminder wordings left open in the last reminders pass ("remind me every day to stretch", "remind me daily to take pills", "remind me every monday at 9 to submit report", "remind me to drink water every hour").

As a user, nothing broke. The recurring wordings look wrong when sent to the one-time reminder parser alone, but the app tries Routines first (main/companion.js), so each one becomes a proper routine card with the right schedule. The DTO output was correct for every input, including `getID` style getters, which Jackson maps back to `id`.

Fixed: nothing, no code change.

Left for later: a 20-digit id is still generated as `double`, which loses precision. `BigInteger` would be exact but is a rare input. The one-time parser still returns a garbled title for "every" wordings if it is ever called without Routines in front of it.

## 2026-11-13 — voice intents (tenth pass)

Tried 55 spoken phrasings such as "could you please summarize this", "can you please explain this", "no, don't", "tl;dr this page", "what should I get", "good night", "mute", "speak up", "is this overpriced" and "what does this error mean".

As a user, the worst problem was a double politeness lead-in. "Could you please summarize this" skipped the template because only one of "could you" or "please" was removed, so it went to the model with no selection attached. Saying "no, don't" to a confirm card was also not read as a no.

Fixed: the spoken lead-in strip now removes any run of "please", "can you", "could you", "would you" and "will you". The no list accepts "no don't", "no stop", "no cancel" and "don't do it". "tl;dr this page" now summarizes the page. Test added in test/voice.test.js and checked to fail before the change.

Left for later: "repeat that", "say that again", "mute", "louder" and "good night" go to the model, since Loon has no replay or volume command. "is this overpriced", "which is lighter" and "highest protein" are plain questions. The 5 failures in `npm test` are the WordNet and demo ones from the sandbox install.

## 2026-11-13 — typed questions and instant answers (eleventh pass)

Tried 40 clock and calendar phrasings such as "can you tell me the time", "do you know what time it is", "what time it is", "current date and time", "what day was yesterday", "what day is it tomorrow", "days till xmas", "what week is it" and "is it friday".

As a user, the worst problem was that the polite way of asking the time ("can you tell me the time", "do you know what time it is") went to the language model, which cannot know the time. "Current date and time" and "what day was yesterday" had the same problem.

Fixed: instantKey drops "can you tell me", "do you know", "i need to know" and a leading "tell me" before a question, and reads "xmas" as christmas. The time answer accepts "the time" and "what time it is". New code answers for "date and time" and for "what day was yesterday" or "what day is it tomorrow". Test extended in test/brain.test.js and checked to fail before the change.

Left for later: "what week is it", "is it the weekend", "is it friday", "how many days until thanksgiving" or "easter", "how many days left in the year" and "which day is it" still go to the model. The 5 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-11-13 — reminders, timers and focus (fourteenth pass)

Tried 12 timer wordings such as "set a timer for 2 mins 30 secs", "timer 2 min 30 sec", "timer 90 seconds", "timer 1h30m", "2 minute timer" and "timer for an hour and a half".

As a user, the worst problem was the short form "secs". "set a timer for 2 mins 30 secs" silently became a two minute timer, and "timer 90 secs" was not understood at all.

Fixed: extractWhen in brain/commands.js now reads "sec" and "secs" as seconds, since chrono-node only knows the long word. Test extended in test/assistant.test.js and checked to fail before the change.

Left for later: "egg timer 5 minutes" is still not matched. The 5 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-11-13 — writing tools, spoken and typed edits (ninth pass)

Tried 36 edit phrasings such as "pls shorten this", "plz proofread", "warmer", "more formal", "make it casual", "make this longer", "turn this into bullet points" and "tone it down".

As a user, the worst problem was that "pls" and "plz" were not treated like "please", so "pls shorten this" went to the model as a question. Bare tone words like "warmer", "friendlier" and "more formal" did the same.

Fixed: normalize in brain/intents.js now drops "pls" and "plz" like "please", and "warmer", "friendlier", "more formal", "more professional" and "more polite" map to the existing tasks. Test extended in test/voice.test.js and checked to fail before the change.

Left for later: there is no task for "make it casual", "make it longer", "turn into bullets" or "tone it down", so they still go to the model. The 5 failures in `npm test` are the usual WordNet and demo ones.

## 2026-11-13 — memory commands (fifth pass)

Tried 31 phrasings such as "keep that in mind: I'm lactose intolerant", "do you remember my name", "could you please remember my name is Sam", "forget my name", "forget everything about pork", "wipe your memory" and "remember I like cats" with an emoji.

As a user, the worst problem was that "keep that in mind" and "keep this in mind" saved nothing and went to the model, which cannot store anything. "Do you remember my name" also went to the model instead of looking at the saved facts.

Fixed: parseCommand in brain/commands.js accepts "keep that/this/it in mind" as a remember command and reads "do you remember/know my X" as a recall about X. Test extended in test/assistant.test.js and checked to fail before the change.

Left for later: "from now on call me Sam", "stop remembering things", "you can forget the peanut thing", "save this to memory" and "do you remember what I told you" still go to the model. The 5 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-11-13 — shopping and unit price (fourteenth pass)

Tried 19 price strings and 16 size strings such as "$5.99/lb", "Was $20.00 Now $15.00", "$1 299.00", "99¢", "1 pint", "2 × 6 × 330 ml", "100 tea bags", "1/2 gallon" and "half dozen".

As a user, the worst problem was "2 × 6 × 330 ml", which came out as 660 ml instead of twelve cans (3960 ml), so the unit price looked six times too high. "$1 299.00" was read as $1, and "100 tea bags" gave no quantity.

Fixed: brain/shopping.js multiplies the first two numbers in a "a x b x size" chain, counts tea bags, and joins a space grouped thousands part when a currency symbol and a decimal point follow. Test added in test/modes.test.js and checked to fail before the change.

Left for later: a price range ("$5.00 - $7.00") still uses the low end, and "$5.99/lb" is taken as the item price. "$1,299.00 $999.00" with no "was" or "now" word takes the first number. The 5 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-11-13 — history (twelfth pass)

Tried 25 phrasings such as "recall docker", "what did we say about react", "find what I asked about python", "what did I ask 🐱", "last thing we talked about", "wat did i ask" and "clear my history".

As a user, the worst problem was "find what I asked about python", which started a file search for the words "what I asked about python". "What did we say/discuss/talk about react" went to the language model, which cannot see history. An emoji after the topic became the search word.

Fixed: parseCommand in brain/commands.js sends these to history with the topic, and recallQuery drops emoji. Test extended in test/assistant.test.js and checked to fail before the change.

Left for later: "recall docker", "what was that thing I asked about docker", "last thing we talked about", typos like "wat did i ask", and "clear my history" (no command, it should point at Settings) are not handled.

## 2026-11-13 — food and menu (fourteenth pass)

Tried a menu with vegan chicken wings, a Beyond burger, plant-based beef tacos, plant-based ribs, grilled chicken salad and an Impossible sausage pasta, then ran the protein pick.

As a user, "Vegan Chicken Wings" was listed as "protein from chicken", which is wrong for a plant-based dish. The vegetarian check already knew these names but the protein check did not.

Fixed: the protein check now removes the same meat-free phrases (vegan chicken, plant-based ribs and so on) before matching. Test added in test/modes.test.js and checked to fail before the change.

Left for later: "Plant-based Beef Tacos" still says protein from beef because tacos is not in the list of meat-free dish words. Egg fried rice and nasi goreng are still called likely vegetarian. The 5 failures in `npm test` are the WordNet and demo ones from the sandbox install.

## 2026-11-14 — open and launch commands (fifth pass)

Tried 44 phrasings such as "open report.pdf", "open notes.txt", "open /tmp", "open ~", "open ~/Desktop/a.txt", "open https://x.com?a=b", "open Spotify!", "open vs code", "open the trash" and "open terminal and run ls".

As a user, file names and paths got a confirm card to launch an app called "report.pdf" or "/tmp", and macOS then failed. A link with a query string and no slash, like "https://x.com?a=b", was also treated as an app.

Fixed: names ending in a common file extension and anything starting with "/" or "~" now go to the chat, and "?" or "#" count as part of a link. Test added in test/assistant.test.js. One older assertion expected "open notes.txt" to launch an app, and I changed it to expect the chat since that card could only fail.

Left for later: "open the trash", "open home folder" and "open 192.168.1.1" (opened as https) are still off. Opening a file by name could be a separate confirmed action. The 5 failures in `npm test` are the WordNet and demo ones from the sandbox install.

## 2026-11-14 — onboarding first run, diet wording and emoji (twelfth pass)

Tried 25 answers for the "Get to know you" boxes, such as "dairy-free", "gluten free", "none 🙂", "no allergies!", "Peanuts (severe)", "only mild to cats", "call me Ada", "Dr. Strange" and "chess 🎲, hiking".

As a user, the worst problem was that "dairy-free" and "gluten free" were saved as "I'm allergic to dairy-free", and "none 🙂" was saved as an allergy to "none 🙂". Loon would then give wrong food advice from a wrong fact.

Fixed: the allergy box now turns "X-free" into "I avoid X", and emoji are dropped from list answers before the "none" check. Test added in test/personal.test.js and checked to fail before the change.

Left for later: "nothing really, just dislike cilantro" and "only mild to cats" are still saved as allergies, and a name with a trailing sentence ("Bob and I like pizza") is kept whole. The 5 failing tests in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-11-14 — routines (thirteenth pass)

Tried 26 phrasings such as "daily at 6 remind me to stretch", "every night at 10 …", "remind me every friday at 5pm to …", "every tues at 3 …", "every 15 min …", "hourly …", "twice a day …", "every last friday of the month …" and "every week day at 9 …".

As a user, nearly everything parsed well. The worst problem was "every week day at 9 remind me to check mail". It became a Saturday routine with the label "Day remind me to check mail", which is wrong and looks confident.

Fixed: the weekday rule now accepts "week day" with a space. Test added in test/routines.test.js and checked to fail before the change.

Left for later: "every day at 9am and 9pm" and "every last friday of the month" correctly ask instead of guessing, but could be supported. "daily at 6" is still read as 6pm.

## 2026-11-14 — memory and privacy, redaction (thirteenth pass)

Tried 34 snippets such as spoken passwords, .env lines, curl headers and users, connection strings, cvv and SSN variants, Wi-Fi passwords, placeholders like `${SECRET_KEY}` and error messages that mention passwords.

As a user, the annoying case was over-redaction. "Error: password is required" and "the password is incorrect" became "password is [redacted:secret]", so the model lost the actual error I wanted explained.

Fixed: the spoken "password is X" rule skips common error words (incorrect, required, invalid, missing, expired and similar). Real values like "my password is swordfish" are still hidden. Test added in test/browser.test.js.

Left for later: an unquoted multi-word password ("password: correct horse battery staple") still leaks the later words. Phone numbers and emails are not hidden.

## 2026-11-14 — developer help, error table (thirteenth pass)

Tried 50 pasted errors from Node, React, Python, Java, Rust, Go, git, npm, SQL, Docker, Kubernetes and PowerShell.

As a user, the worst problem was a wrong answer. "ENOSPC: System limit for number of file watchers reached" was explained as a full disk, which sent people to clean files when the fix is an inotify limit. An npm "code E404" for a missing package was explained as a web page 404. PowerShell's "is not recognized as the name of a cmdlet" was not recognized as a missing command.

Fixed: added table entries for the file watcher limit and for npm package not found, and the command not found entry now matches the PowerShell wording. Test added in test/modes.test.js and checked to fail before the change.

Left for later: pip "Could not find a version", Rust E0502, TypeScript TS2339, Invalid hook call and Maximum update depth in React, exit code 137, CrashLoopBackOff, ImagePullBackOff and Spring HttpRequestMethodNotSupportedException have no entry. The 5 failures in `npm test` are the WordNet and demo ones from the sandbox install.

## 2026-11-14 — page kinds, shops priced in kr, zł and yen (twelfth pass)

Tried 14 shop pages with three prices and an add to cart button, priced as 199 kr, 99,99 zł, 199 Kč, 1,980円, 99 PLN, BRL 49,90, 19.99 $ and also $199 MXN, A$, C$, ₹ and € 19,99.

As a user, a Scandinavian, Polish, Czech, Japanese or Brazilian shop in local format was seen as an ordinary page. The shopping chips and the price offer never showed up.

Fixed: the price pattern in extension/lib/page-kind.js now accepts kr, zł, Kč, 円, a trailing $ and the SEK, NOK, DKK, PLN, CZK, BRL and JPY codes before or after the number. Test added in test/browser.test.js and checked to fail before the change.

Left for later: Codeberg is not a code host, Google Docs is "other", and a bank on an unknown domain is not caught by words in its title. Prices in shopping.js (PRICE_TEXT) still only know $, €, £, ¥ and ₹ symbols, so comparing on those shops may still fail. The 5 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-11-14 — follow-up conversations, laughs and acknowledgements (twelfth pass)

Tried 40 short replies inside an open thread such as "lol", "LOLLL", "haha", "lmao", "got it", "ok got it", "makes sense", "i see", "understood", "noted", plus near misses such as "got it, now udp" and "lol what about ports".

As a user, the worst problem was that laughing at an answer or saying "got it" cost a full local model call. The model replies slowly and sometimes with a new explanation nobody asked for.

Fixed: laughs and plain acknowledgements now get an instant reply from code. The same words followed by a request still go to the model. Test added in test/brain.test.js and checked to fail before the change.

Left for later: emoji-only replies are cleaned to an empty key and still go to the model. "cool", "ok", "yes" and "no" are left alone on purpose because they can answer a question from the cat. The failures in `npm test` are the same ones as on main in this sandbox (missing built data and dependencies).

## 2026-11-14 — settings UI, reply style feedback (tenth pass)

Tried 48 style and language requests such as "switch back to english", "way shorter", "a lot shorter", "spanish please", "explain more", "be funnier", "ELI5", "shorter and no emoji" and "reply in japanese only".

As a user, the most annoying miss was "switch back to english" after asking for Spanish. It went to the model as a question and the setting stayed on Spanish. "way shorter" and "a lot shorter" also did nothing.

Fixed: parseFeedback in brain/personal.js now reads "switch back to", "change back to" and "go back to" a language, and ignores "a lot", "way" and "far" as intensity words. Test added in test/personal.test.js and checked to fail before the change.

Left for later: bare "spanish please" and "in spanish" are ambiguous with a translate request, so they stay with the model. Combined requests like "shorter and no emoji" only change nothing. "ELI5" and "simpler" have no matching setting. The 5 failing tests in `npm test` are the usual sandbox ones.

## 2026-11-14 — translation and definitions (fourteenth pass)

Tried 24 typed synonym and antonym asks such as "a better word for said", "other ways to say happy", "words that mean happy", "a word meaning happy", "opposite word for hot", "contrary of hot" and "antonyms for good and bad".

As a user, the natural "other ways to say X" and "a better word for X" forms skipped the offline lookup and went to the language model, even though "another word for X" worked.

Fixed: synonymTerm accepts "better/other/different/another word(s) or way(s) for or to say", "words that mean" and "a word meaning". antonymTerm accepts "opposite word for" and "contrary of". Assertions added in test/brain.test.js. They fail before the change.

Left for later: "reverse of X" is ambiguous (it is also a code ask) so it still goes to the model. "hot opposite", "opposite hot" and lists like "antonyms for good and bad" are not parsed. The 5 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-11-14 — food and menu (fifteenth pass)

Tried a 22 item menu with starters and mains in the usual price formats, and asked for lightest, highest protein and vegetarian picks.

As a user, "Poached Eggs Benedict with hollandaise" showed up as a light and high protein pick because "poached" counts as light and hollandaise (a butter sauce) was unknown. Tempura, gratin and korma had the same blind spot.

Fixed: added hollandaise, tempura, gratin and korma to the heavy words in brain/food.js. Test added in test/assistant.test.js and checked to fail before the change.

Left for later: Eggs Benedict still counts as vegetarian, which is right, but "Chicken Tikka Masala" has no cream signal. Protein ranking only counts distinct protein words, so a large steak and a small egg side tie. The 5 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-11-14 — shopping and unit price (fifteenth pass)

Tried 21 price strings and 30 size strings such as "Regular price $20.00 Sale price $15.00", "List Price: $29.99 Price: $19.99", "MSRP $60 Our price $45", "$5.00 - $7.00", "€12,50", "₹1,499", "pack of 6", "32 oz (2 lb)" and "half gallon". Sizes all came out right.

As a user, the worst problem was Shopify style labels. "Regular price $20.00 Sale price $15.00" gave $20, so the unit price and the cheapest pick were wrong for any item on sale.

Fixed: parsePrice in brain/shopping.js now treats "sale price", "sale", "current price" and "our price" like "now" and takes the number after the last one. It only does so when a number follows, so "Was $20 (sale ends soon)" still gives 20. Test added in test/modes.test.js and checked to fail before the change.

Left for later: a price range ("$5.00 - $7.00") uses the low end, "$1,299.00 $999.00" with no label takes the first number, and "List Price: $29.99 Price: $19.99" takes the list price. The 5 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-11-14 — developer help, error table (fourteenth pass)

Tried 36 pasted errors from pip, Rust, TypeScript, React, Kubernetes, Docker, git, Go, Python and Node, picking the gaps named in the last pass.

As a user, eight common errors got no instant answer and went to the slow local model, such as pip "No matching distribution found", React "Invalid hook call" and "Too many re-renders", TypeScript TS2339, Rust E0502, CrashLoopBackOff, ImagePullBackOff and exit code 137.

Fixed: added table entries for those, in brain/errors.js. Test added in test/modes.test.js and checked to fail before the change.

Left for later: a git "Permission denied (publickey)" entry. An existing test says that error must not match, so I did not touch it, and it still goes to the model. Rust "linker cc not found" and Docker "failed to solve" also have no entry. The 38 failures in `npm test` are the same as on main in this sandbox (missing dependencies and built data).

## 2026-11-15 — typed questions and instant answers, math and units (twelfth pass)

Tried 50 typed math and unit questions such as "what's 15% of 80", "how many cups in a gallon", "100 f to c", "what's 1/3 + 1/4", "3(4+5)", "cube root of 27", "15 is what percent of 60" and "what is the square root of 2". Most came out right.

As a user, "15 is what percent of 60" and "what percent is 15 of 60" got no instant answer and went to the language model, which is bad at arithmetic. "what's the square root of 2" missed because of the word "the".

Fixed: calc in brain/calc.js answers the three "what percent" phrasings ("15 is what percent of 60", "what percent is 15 of 60", "15 out of 60 as a percent") and accepts "the square root of". Cases added in test/brain.test.js and checked to fail before the change.

Left for later: "cube root of 27", "pi * 2", "3(4+5)", "1e3 + 1", currency conversion ("100 usd in eur") and "2 dozen" are not handled. Temperature answers keep the typed unit letters ("37.7778 c"), which reads oddly. The 5 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-11-15 — selection chips and classification (thirteenth pass)

Tried 45 selected terminal, database, Kubernetes, git and browser error lines next to plain prose.

As a user, the worst problem was that common terminal and browser failures read as words or sentences, so Loon offered Define instead of error help. This hit "zsh: permission denied: ./run.sh", "net::ERR_CONNECTION_REFUSED", "Permission denied (publickey).", "Access denied for user", git "[rejected]" and "CONFLICT" lines, certificate errors, "CrashLoopBackOff", "OOMKilled" and "Failed to fetch".

Fixed: the error line check in extension/lib/classify.js now covers these shapes. Plain prose such as "The quick brown fox" and "Your branch is ahead of 'origin/main'" stays prose. Cases added in test/browser.test.js and checked to fail before the change.

Left for later: a bare "Traceback", "CORS error", "Connection refused", "Out of memory", "Killed: 9", "No such file or directory" and "ssh: connect to host ... timed out" are still not treated as errors, because short phrases like these are also ordinary words. The 38 failures in `npm test` here come from the sandbox install having no node_modules and are the same on main.

## 2026-11-15 — writing tools by voice (tenth pass)

Tried 40 spoken edit phrases on a selection, such as "make this more casual", "make it less formal", "write this more casually", "make it longer", "turn this into bullet points" and "make this sound more confident".

As a user, "make it casual" and its variants were not recognized as an edit. They went to the model as a plain question, so the answer had no Replace or Copy actions, even though Professional and Warmer work that way.

Fixed: added a Casual task (brain/tasks.js, brain/router.js) and the spoken phrases for it (brain/intents.js). It is replaceable like Warmer. Cases added in test/voice.test.js and checked to fail before the change.

Left for later: "make it longer", "expand this", "turn this into bullet points", "make it punchier" and "make this sound more confident" still go to the model as questions. "make this shorter and friendlier" combines two edits and is not split. The 5 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-11-15 — history (thirteenth pass)

Tried 23 history phrasings such as "recall docker", "last thing we talked about", "clear my history", "forget my history", "erase my history" and "what did you tell me about docker".

As a user, the worst problem was clearing history by voice or text. "forget my history" searched memories for the words "my history", and "clear my history" and "erase my history" went to the language model, which could claim it had cleared them.

Fixed: parseCommand in brain/commands.js now reads these as a history wipe, and main/actions.js answers that it is done in Settings → History, the same way a blanket memory wipe is handled. Test added in test/assistant.test.js and checked to fail before the change.

Left for later: "recall docker", "what was that thing I asked about docker", "last thing we talked about", "recent questions about css", the typo "wat did i ask" and "what did you tell me about docker" are still not handled. The 5 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-11-15 — memory commands (sixth pass)

Tried 32 phrasings such as "from now on call me Sam", "call me Sam", "you can forget the peanut thing", "stop remembering things", "save this to memory", "rembmer I like tea", "remember me" and "forget what I said about pork".

As a user, the worst problem was that "call me Sam" and "from now on call me Sam" went to the language model, which cannot store a name and may say it will. "You can forget the peanut thing" also went to the model.

Fixed: parseCommand now saves "call me X" (one or two plain words, so "call me back" and "call me when you land" are left alone) and accepts "you can / feel free to forget …". Test added in test/assistant.test.js.

Left for later: "stop remembering things", "save this to memory" with nothing after it, "do you remember what I told you", "what's my name" and typos like "rembmer" still go to the model. The 5 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-11-15 — developer help, JSON to DTO (eleventh pass)

Tried 12 inputs for the DTO generator, among them keys like `first-name`, `2fa` and `user id`, mixed ISO dates, a top-level array with differing keys, JSON lines, nested arrays, an empty key, upper case keys like `URL` and a UUID value.

As a user, nothing broke on the paths a person can reach. Java output uses `@JsonProperty` where a plain getter would not bind, TypeScript quotes odd keys, and an array of objects merges into one type with the missing field made nullable.

Fixed: nothing, no code change.

Left for later: the Kotlin entry in `DTO_LANGUAGES` fails with "Unknown value just-types for option framework" because `just-types` is a separate Kotlin option. No chip or command uses Kotlin, so a user cannot hit it, but it will break the day one is added. Two objects pasted back to back (`{"a":1}{"b":2}`) are reported as invalid JSON. There is also no typed way to ask for a DTO, only the chips on a selection. Typing "make a typescript interface from this json" goes to the model.

## 2026-11-15 — voice intents (eleventh pass)

Tried 90 spoken phrasings such as "um hey loon explain this", "can you like explain this", "so like make it shorter", "just summarize this", and at a confirm card "yeah go for it", "yes yes", "absolutely", "of course", "no no no", "oh no", "actually no" and "nope don't".

As a user, the worst problem was that natural answers to a confirm card were not understood. "No no no" and "nope don't" were read as new questions, so the card stayed open and the model was called. "Absolutely" and "yeah go for it" did the same for yes. A filler before the wake phrase ("um hey loon ...") or a "like" or "just" in the lead-in sent a plain command to the model with no selection attached.

Fixed: the spoken lead-in strip now removes fillers, "like", "just", "actually" and the wake phrase in any order, for templates, commands and questions alike. The yes and no lists accept repeated words and common extras. Tests added in test/voice.test.js and checked to fail before the change.

Left for later: "read this to me", "make it funnier", "make it longer", "expand this", "save this", "copy that", "translate this into french" and "fact check this" have no voice template and go to the model. "I said no" at a card is still a question. The 5 failures in `npm test` are the WordNet and demo ones from the sandbox install.

## 2026-11-15 — reminders, timers and focus (fifteenth pass)

Tried 30 inputs such as "remind me at quarter past 3 to call mom", "remind me at half past 4", "egg timer 5 minutes", "start a 25 minute pomodoro", "wake me at 7", "timer 45 sec", "remind me tmrw to buy milk" and "cancel my timer".

As a user, the worst problem was "at quarter past 3". It made a reminder with no time at all and the words "at quarter past 3" left in the title. "egg timer 5 minutes" was not understood.

Fixed: extractWhen in brain/commands.js now reads "quarter past", "half past" and "quarter to" as clock times, and parseCommand reads a named timer with the length after it ("egg timer 5 minutes", "pasta timer for 10 min"). Test added in test/assistant.test.js and checked to fail before the change.

Left for later: "start a 25 minute pomodoro" is not matched, and "cancel my timer" and "what are my reminders" go to the model. The 5 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-11-15 — memory and privacy, redaction (fourteenth pass)

Tried 28 snippets such as spoken passwords, "wifi password - blueberry99", "password for the wifi is hunter22", card and SSN variants, verification codes, IBANs, connection strings and a 12 word recovery phrase.

As a user, the worst leak was a crypto recovery phrase, which went to the model untouched. Passwords written with a dash, or as "password for the wifi is X", were also left readable.

Fixed: a new rule hides 12 to 24 word seed or recovery phrases after a lead-in such as "recovery phrase" or "mnemonic". Another rule hides "password - X" and "password for the wifi is X" when the value has a digit, so "password - a quick guide" stays readable. Test added in test/browser.test.js.

Left for later: an unquoted multi-word password still leaks the later words, and a seed phrase pasted with no lead-in is not detected. Emails and phone numbers are not hidden. The 5 failures in `npm test` here are the WordNet and demo ones from the sandbox install.

## 2026-11-15 — routines (fourteenth pass)

Tried 50 phrasings such as "every mon wed fri at 7am …", "every other day …", "every hour from 9 to 5 …", "every 90 minutes …", "every night at midnight …", "everyday at 7 …", "every fortnight …", "pause all routines", "stop the vitamins routine" and "stop reminding me to stretch".

As a user, creating routines worked well. The worst problem was stopping them. "stop the vitamins routine", "stop reminding me to stretch" and "cancel the stretch reminder" were not recognised, so they went to the language model, which could say it stopped something when it did not.

Fixed: "stop" with a routine or reminder word, or "stop reminding me to X", now pauses the matching routine. "cancel" works like delete and asks for confirmation. "stop the music" is left alone. Test added in test/routines.test.js and checked to fail before the change.

Left for later: "every day at 9 and 5 …" makes a card with the message "5 remind me to stretch", which the user must fix. "every first monday" and "every quarter" ask instead of guessing. "run my stretch routine now" is not a typed command. `npm test` shows the same 5 WordNet and demo failures as main in this sandbox.

## 2026-11-15 — onboarding first run, typed sentences in the boxes (thirteenth pass)

Tried 56 answers for the "Get to know you" boxes, such as "I'm lactose intolerant", "shellfish allergy", "allergies: peanuts", "nothing, thanks", "hobbies: chess", "I go by Ada", "call me Ada pls" and "Ada here".

As a user, the worst problem was that "I'm lactose intolerant" was saved as "I'm intolerant to I'm lactose", and "shellfish allergy" as "I'm allergic to shellfish allergy". "allergies: peanuts" kept the label. "nothing, thanks" became an allergy to "thanks". "I go by Ada" and "Ada here" were saved as the name. These wrong facts are pinned and sent with every question.

Fixed: the shared list reader drops "I'm", "allergies:", "interests:" and "hobbies:" lead-ins and treats "thanks" as no answer. The allergy box drops a trailing "allergy". The name box understands "I go by", and drops "pls" and "here". Test added in test/personal.test.js and checked to fail before the change.

Left for later: "no nuts" is saved as an allergy to "no nuts", "celiac" and "lactose" alone are saved as allergies, "mild: dairy" keeps the severity word, and "but only mildly" becomes a second allergy. They need a decision on how far to interpret. The 5 other failures in `npm test` are the WordNet and demo ones from the sandbox install.

## 2026-11-15 — page kinds, banks and vaults outside the US (thirteenth pass)

Tried 36 sites and forms, such as chase.com, a look-alike bankofamerica.com.evil.com, Canadian, Australian and European banks, robo-advisers, password vaults on .eu domains and a few login forms.

As a user, the worst problem was that logged-in pages of bmo.com, scotiabank.com, cibc.com, westpac.com.au, anz.com, nab.com.au, n26.com, wealthfront.com, synchrony.com and bitwarden.eu counted as ordinary pages. Once the login form is gone there is no password field, so Loon would offer to read an account balance page.

Fixed: these hosts, plus a few other lenders and a health booking site, are now in the sensitive list. Test added in test/browser.test.js and checked to fail before the change.

Left for later: a fixed list will always lag behind real banks. A page text check for "account balance" or "routing number" could catch the rest, but it needs a decision on false positives. login.salesforce.com and console.aws.amazon.com are still treated as ordinary pages. The 5 failures in `npm test` are the WordNet and demo ones from the sandbox install.

## 2026-11-16 — translation and definitions (fifteenth pass)

Tried 55 typed and spoken asks such as "give me a definition of ephemeral", "meaning ephemeral", "what is the definition of X", "synonyms for big and small", "translate to english", "translate this into spanish", "how do you say hello in spanish" and "hola in english".

As a user, most dictionary, synonym and antonym asks worked. Two misses stood out. "give me a definition of X" and "meaning X" skipped the offline dictionary. "translate to english" and a bare "translate" with text selected were treated as a question by voice, so the model was called.

Fixed: dictionaryTerm accepts "give/show me a definition of" and a bare "meaning X". The voice translate template accepts a missing "this" and a bare "translate". Tests added in test/brain.test.js and test/voice.test.js. The dictionary one fails before the change.

Left for later: "translate this into french" and "how do you say hello in spanish" go to the model, since the offline translator only targets English and Spanish by default. "what do you mean by X" and "ephemeral means what" are not read as dictionary asks. "define run as a verb" goes to the model. The 5 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-11-16 — follow-up conversations, emoji reactions and stretched thanks (thirteenth pass)

Tried 42 short replies inside an open thread such as "👍", "🙏", "😂😂", "ok", "k", "tyyy", "thankss", "lol thanks", "ok thanks bye", "ah I see now", "np", "best cat ever" and "good kitty".

As a user, the worst problem was that a thumbs up, a prayer hands or a laughing emoji alone cost a full local model call, and the model answers a plain 👍 with a fresh explanation. Stretched thanks such as "tyyy" and "thankss" did the same.

Fixed: an emoji-only warm reaction now gets an instant reply from code, and the thanks rule accepts stretched "thanks" and "ty". The instant key keeps a message that is only emoji instead of cleaning it to nothing. "❓" and "🤔" still go to the model because they ask for more. Test added in test/brain.test.js and checked to fail before the change.

Left for later: "ok", "k", "cool", "no problem", "np", "you too", "lol thanks", "ok thanks bye" and "haha nice" still go to the model. Plain "ok" and "cool" can answer a question from the cat, so they need a look at the last answer first. The 5 failures in `npm test` here are the WordNet and demo ones from the sandbox install.

## 2026-11-16 — open and launch commands (sixth pass)

Tried 44 phrasings such as "open the trash", "open home folder", "open 192.168.1.1", "open mailto:a@b.com", "open file:///tmp/a", "open my downloads", "open system settings", "OPEN SLACK" and "open 10.0.0.1:3000".

As a user, "open mailto:a@b.com" and "open file:///tmp/a" got a confirm card to launch an app with that name, and "open the trash" and "open home folder" did the same. All of these could only fail after I pressed confirm. "open 192.168.1.1" opened https, which most router pages do not serve.

Fixed: bare IP addresses now open as http, and URL schemes other than http and https, plus "trash" and "home folder", go to the chat. Test added in test/assistant.test.js and checked to fail before the change.

Left for later: "open chrome 🙂" keeps the emoji in the app name. Opening the trash or home folder could become real folder targets. The 5 failures in `npm test` are the WordNet and demo ones from the sandbox install.

## 2026-11-16 — writing tools, typed edits of a selection (eleventh pass)

Tried 45 typed asks such as "make it shorter", "fix my grammar", "proofread this", "make it more polite", "rewrite this professionally", "make it 50% shorter", "expand this", "turn this into bullet points" and "improve my writing".

As a user, the templates for these edits only ran for voice. Typing "fix my grammar" or "make it shorter" next to a selection went to the model as a free question, so the grammar code tier and the cache were skipped and the answer could differ from the chip.

Fixed: a typed ask that is a fixed edit or explain of the selection, at the start of a thread, now runs as the matching chip. The shared check is `selectionTask` in brain/intents.js, used by main/companion.js. Test added in test/voice.test.js. Inside a thread the ask still goes to the model as a follow-up.

Left for later: "make it 50% shorter", "shorten" alone, "make it longer", "expand this", "make it more direct", "make it funnier", "rewrite in a friendlier tone" and "turn this into bullet points" still go to the model. Longer and bullets have no chip yet. The 5 failures in `npm test` are the usual WordNet and demo ones from the sandbox install. The companion change itself could not be run here because it needs Electron.

## 2026-11-16 — history (fourteenth pass)

Tried 32 history phrasings such as "recall docker", "what did you tell me about docker", "what was that thing I asked about docker", "recent questions about css", "remember what we discussed about react" and "wat did i ask".

As a user, the worst problem was that "what did you tell me about docker" and "what did you say about docker" went to the language model, which cannot see past chats and may invent an answer. "remember what we discussed about react" saved a junk memory instead of searching history.

Fixed: parseCommand in brain/commands.js now reads these wordings, plus "recall docker", "that thing I asked about docker" and "recent questions about css", as a history search. Test added in test/assistant.test.js and checked to fail before the change.

Left for later: bare "recall", "last thing we talked about", "what was that thing about css" and typos such as "wat did i ask" still reach the model. The 5 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-11-16 — food and menu (sixteenth pass)

Tried a 30 item menu with Indian, Japanese, Italian and pub dishes and asked for lightest, highest protein and vegetarian picks.

As a user, the vegetarian list put "Steamed Dumplings" first, and "Buffalo Wings" and "Lasagna" were also marked vegetarian. Those usually hold meat, so Loon was telling a vegetarian something wrong.

Fixed: brain/food.js now treats wings, dumplings, gyoza, potstickers, wontons, siu mai and lasagna as meat dishes unless the name says vegetable, veggie, vegan, cauliflower, spinach or mushroom. Test added in test/modes.test.js and checked to fail before the change.

Left for later: Chicken Tikka Masala has no heavy signal, Poutine (beef gravy) still counts as vegetarian, and bao and empanadas are not covered. The 5 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-11-16 — shopping and unit price (sixteenth pass)

Tried 19 price strings such as "List Price: $29.99 Price: $19.99", "Typical price $30 Price $25", "RRP £50 Price £35", "Reg. $10 Sale $8", "Save $5 $20" and "Price $19.99 /ea".

As a user, the worst problem was Amazon style labels. "List Price: $29.99 Price: $19.99" gave the list price, so the unit price and the cheapest pick were wrong for any discounted item.

Fixed: parsePrice in brain/shopping.js now drops a "list price", "typical price", "original price", "MSRP" or "RRP" amount when another number follows it. A lone "List Price: $29.99" still gives 29.99. Test added in test/modes.test.js and checked to fail before the change.

Left for later: a price range ("$5.00 - $7.00") uses the low end, and "$1,299.00 $999.00" with no label takes the first number. The 5 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-11-16 — developer help, error table (fifteenth pass)

Tried 30 pasted errors such as "zsh: command not found: pnpm", "Permission denied (publickey).", "EADDRINUSE", "ERESOLVE", "Cannot read properties of undefined", a Rust move error, a Go nil panic, a Postgres refusal, a CORS error and a hydration mismatch.

As a user, the table covered most of them. Two common ones went to the local model. "Permission denied (publickey)" on a git push had no answer, and the Windows wording "'pnpm' is not recognized as an internal or external command" was not read as a missing command.

Fixed: brain/errors.js now has an SSH key entry with steps (ssh-add, add the public key to the host, test with ssh -T, check the remote URL) and the command not found entry accepts the cmd.exe wording. Tests added in test/modes.test.js and checked to fail before the change. An older assertion that publickey gave no answer now checks that it does not get the file permission answer.

Left for later: Oracle "ORA-00942" and AWS "Unable to locate credentials" still go to the model. The 5 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-11-16 — typed questions and instant answers, date questions (thirteenth pass)

Tried 38 typed questions such as "how many days until friday", "what day is it in 10 days", "what week is it", "is it a leap year", "how long until 5pm", "flip a coin", "what's my timezone", "days until july 4th" and "what time is it in pst". Time in a named city and the day, date and month answers were fine.

As a user, the worst problem was that questions about days from today went to the language model, which has no clock and would guess a date. "How many days until Friday" and "what day is it in 10 days" are plain date maths.

Fixed: new dateMath in brain/worldtime.js answers "how many days until <weekday>" and "what day or date is it in N days or weeks", and the resolver tries it before the model. Tests added in test/brain.test.js and checked to fail before the change.

Left for later: "what week is it", "how long until 5pm", "days until july 4th" and "thanksgiving", "what's my timezone", "what time is it in pst", "flip a coin" and "roll a dice" still go to the model. Coin and dice need randomness, so they should be decided deliberately. The 5 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-11-16 — settings UI, reply style feedback (eleventh pass)

Tried 56 style requests such as "too long lol", "emojis please", "stop the sass", "be blunt", "just the answer", "too detailed", "no emojis in answers", "normal length" and "reset style".

As a user, the most annoying misses were "too detailed", "too much detail" and "too many words". They are clear complaints about length but went to the model, which then answered at the same length. "no emojis in answers" also did nothing.

Fixed: parseFeedback in brain/personal.js now reads those three as shorter, and accepts "in answers" or "in replies" after the emoji phrases. Test added in test/personal.test.js and checked to fail before the change.

Left for later: "normal length", "reset style", "just the answer", "stop the sass" and "be blunt" have no matching setting or rule. "emojis please" is ambiguous. The 5 failing tests in `npm test` are the usual sandbox ones.

## 2026-11-16 — developer help, JSON to DTO (twelfth pass)

Tried 29 pasted inputs such as single quotes, unquoted keys, trailing commas, comments, Python `True` and `None`, curly quotes, a BOM, a code fence, an HTTP response with headers, a `curl -d` line, `NaN`, JSON lines and cut off JSON.

As a user, almost everything already worked. The one real miss was two objects pasted back to back (`{"a":1}{"b":2}`), or two pretty-printed objects with a blank line between them, which came back as invalid JSON. That happens when copying two log entries or two API responses.

Fixed: parseJson now splits several top-level values and treats them as an array, like it already does for JSON lines. Braces inside strings are respected, and a stray extra `}` still fails. Tests added in test/modes.test.js and checked to fail before the change.

Left for later: the Kotlin entry in `DTO_LANGUAGES` still uses an invalid option. No chip uses it. There is still no typed way to ask for a DTO. The 5 failures in `npm test` are the WordNet and demo ones from the sandbox install.

## 2026-11-16 — routines (fifteenth pass)

Tried 24 phrasings such as "every morning at 8 …", "every sunday evening …", "twice a day …", "every day @ 7:30 …", "every wednesday and saturday at 10 …", "every other tuesday …", "every quarter …" and "at 9 every day …".

As a user, nearly all of them worked. The one wrong result was "every day at 9 and 5 remind me to stretch". It made a daily 9:00 routine with the message "5 remind me to stretch" and no warning. "9am and 5pm" was already caught, only the bare hours were not.

Fixed: a second bare hour after "at 9 and" or "at 9," now makes the card ask for the schedule, the same as the am/pm case. "at 9 take 2 pills" and "at 9 and 15 minutes" style wording is left alone. Test added in test/routines.test.js and checked to fail before the change.

Left for later: "every other tuesday", "every first monday", "every last friday" and "every quarter" still ask instead of guessing. `npm test` shows the same 5 WordNet and demo failures as main in this sandbox.

## 2026-11-17 — selection chips and classification (fourteenth pass)

Tried 46 selections such as single words, questions, prices, emails, URLs, paths, accented and CJK sentences, bullet lists, short error phrases and long prose.

As a user, nearly all of them worked. The two wrong results were "cat: notes.txt: No such file or directory" and "ssh: connect to host 10.0.0.5 port 22: Connection timed out". Both read as plain sentences, so Loon offered Explain and Define instead of the error help.

Fixed: the error line check in extension/lib/classify.js now recognizes "No such file or directory" and ssh connect failures. Test added in test/browser.test.js and checked to fail before the change.

Left for later: a bare "Traceback", "Connection refused", "Out of memory" and "Killed: 9" are still words. A short dash bullet list reads as one sentence. The 5 failures in `npm test` are the WordNet and demo ones from the sandbox install.

## 2026-11-17 — memory commands (seventh pass)

Tried 75 phrasings such as "remember I'm allergic to peanuts", "pls remember I hate cilantro", "forget what I just said", "forget the last thing", "forget my dentist appointment", "don't forget my dentist appointment", "do you know my name" and "remember my password is hunter2".

As a user, the worst problem was in forget. "Forget what I just said" and "forget the last thing" were matched word by word against saved facts, so any fact containing "just", "said", "last" or "thing" was a candidate. A two word request such as "forget my dentist appointment" also removed any fact that held only "appointment", so an unrelated appointment went with it. The confirm card does not show which facts will go.

Fixed: Memory.forget now ignores those conversational words and needs about 60 percent of the remaining words to match, so two word requests need both. Vague references now answer "I didn't have anything like that saved". Test added in test/assistant.test.js and checked to fail before the change.

Left for later: "remember me?", "remember what I said" and "remember the milk" save junk facts such as "me". "Forget it" and "forget that" go to the model, which may promise to forget. "What's my name", "who am I" and typos like "remmeber" also go to the model. The confirm card for forget should list the facts it would remove. The 5 failures in `npm test` are the WordNet and demo ones from the sandbox install.

## 2026-11-17 — page kinds, payment and cloud console hosts (fourteenth pass)

Tried 25 sites such as Salesforce and AWS console logins, Amazon cart and pay, Stripe hosted checkout, Google Pay, Microsoft account, student aid, Gmail, iCloud mail, a hospital portal and an Etsy listing.

As a user, the worst problem was that checkout.stripe.com, pay.google.com, pay.amazon.com, account.microsoft.com, console.aws.amazon.com, login.salesforce.com and studentaid.gov counted as ordinary pages. Loon would offer to read a payment or account page.

Fixed: these hosts are now in the sensitive list. Test added in test/browser.test.js and checked to fail before the change.

Left for later: Shopify style checkouts (`/checkouts/...` with a `credit_card` field name) and card fields inside iframes are still not seen. Kaiser and other health portals on custom hosts are still ordinary pages. The 5 failures in `npm test` are the WordNet and demo ones from the sandbox install.

## 2026-11-17 — memory and privacy, redaction (fifteenth pass)

Tried 39 snippets such as card numbers, SSNs with spaces, .env lines, curl headers, OTP and PIN lines, IBANs, a private key and bare tokens from many services.

As a user, the worst leak was a bare token with no "key=" label in front of it. GitLab (`glpat-`), Hugging Face (`hf_`), SendGrid (`SG.`), Google OAuth (`ya29.`), PyPI, Shopify and Slack webhook URLs all went to the model untouched. Most other shapes were already hidden.

Fixed: new api-key rules for those prefixes. Test added in test/browser.test.js. The failures in `npm test` here are the same ones as on main in this sandbox (WordNet, quicktype, Harper and other missing data).

Left for later: `pwd=abc` and `client_secret: abc` with a value under 4 characters, "user bob pass hunter22", Discord bot tokens, and an unquoted multi-word password still leak the later words.

## 2026-11-17 — CI repair, offline translator switched itself off after one failed start

Tried the `packaged` job on 1c41dee. "Translate runs on the offline translator" failed about a second after the previous step, while the packaged smoke check for the same translator passed. The same step failed the same way on 7d790d5 and da41b2f and passed on re-run each time.

What went wrong is in `Translator.supports()`. It asks the translator process for its language list once and keeps the answer for the life of the app. If that first call failed, for example because the process was still starting, the empty answer was kept too, so every later translation said it was unsupported until Loon restarted. A real user would see "I can't translate that" for good after one unlucky start.

Fixed: a good language list is still kept, but a failed lookup is dropped so the next request asks again. The failed request itself still answers "no", so nothing hangs. Tests added in test/translate.test.js, and the two retry tests fail on the old code.

Left for later: this explains why the step recovers on a re-run, but I could not run the packaged app here, so CI on this commit is the real check. The duo click steps in test/selftest-features.js and the "?" nudge step in test/selftest-browser.js still fail now and then on the Mac runners and need a short settle wait or one retry. The 5 failures in `npm test` are the WordNet and demo ones from the sandbox install.

## 2026-11-17 — translation and definitions (sixteenth pass)

Tried 30 typed dictionary, synonym and antonym asks such as "what do you mean by ephemeral", "ephemeral means what", "hot opposite", "define ephemeral as a verb", "what does 'ubiquitous' mean?", "meaning of 'carpe diem'" and "wat does ephemeral mean".

As a user, most asks hit the offline dictionary. Three natural forms still went to the language model, "what do you mean by X", "X means what" and "X opposite".

Fixed: dictionaryTerm accepts "what do you mean by X" and "X means what". antonymTerm accepts "X opposite". "what do you mean by that" still goes to the model. Test added in test/brain.test.js and it fails before the change.

Left for later: "whats serendipity", "what is X" and "explain X" stay with the model on purpose, since they are often not word questions. "define X as a verb" and "antonyms for good and bad" are not parsed. The 5 failures in `npm test` are the usual WordNet and demo ones from the sandbox install, and they are the same without this change.

## 2026-11-17 — typed questions and instant answers, days until a date (fourteenth pass)

Tried 26 typed questions such as "days until july 4th", "how many days until christmas", "how long until the 3rd of march", "days till jan 1", "how many days until feb 30", "days until thanksgiving" and "days until may".

As a user, "how many days until Christmas" and "days until July 4th" went to the language model, which has no clock and would guess. Only weekdays were answered by code.

Fixed: dateMath now answers days until a month and day ("july 4th", "25 december", "3rd of march") and a few fixed holidays (Christmas, Christmas Eve, Halloween, New Year, Valentine's Day). A date already passed this year counts to next year, today says so, and impossible dates like feb 30 fall through to the model. Test added in test/brain.test.js and it fails before the change.

Left for later: "what week is it", "how long until 5pm", moving holidays like Thanksgiving and Easter, "what time is it in pst" and "what's my timezone" still go to the model. The 5 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-11-17 — onboarding first run, allergy and interest wording (fourteenth pass)

Tried 54 answers for the "Get to know you" boxes, such as "I can't eat gluten", "I don't eat pork", "no gluten", "I have a peanut allergy", "nada", "celiac", "I like to read, bake and hike" and a range of names.

As a user, the worst problem was wrong allergy facts. "I can't eat gluten" was saved as "I'm allergic to I can't eat gluten", "no gluten" as an allergy to "no gluten", and "I have a peanut allergy" as an allergy to "I have a peanut". "nada" was saved as an allergy. These facts are pinned and sent with every question.

Fixed: the allergy box now reads "no X", "without X", "I can't eat X" and "I don't eat X" as avoided foods, drops "I have" and "I got" lead-ins, and treats "nada" as no answer. The interests box drops "I like to". Test added in test/personal.test.js.

Left for later: "celiac", "severe peanut allergy" (saved as "severe peanut") and "Nope :)" are still saved as allergy names. Names keep their case as typed ("ada lovelace"). The 5 failures in `npm test` are the WordNet and demo ones from the sandbox install.

## 2026-11-17 — reminders, timers and focus (sixteenth pass)

Tried 40 phrasings such as "remind me in 10 to check oven", "remind me in 30 to move car", "timer 3 min", "set a timer for 1.5 hours", "remind me at midnight to sleep", "wake me up at 7 tomorrow", "book lunch with ana thursday noon" and "remind me in 1 hr 30 min to eat".

As a user, almost all of them were read correctly. The one real miss was a bare number after "in". "remind me in 10 to check oven" made a reminder titled "in 10 to check oven" with no time, so it would never fire. This was listed as left for later in two earlier passes.

Fixed: extractWhen now reads "in 10" before "to", "and", "so", "that" or the end as minutes. "in 2 and a half hours" and "in 3 days" are unchanged. Test added in test/assistant.test.js and it fails before the change.

Left for later: "remind me in a bit" and "remind me later" still give a reminder with no time and the phrase in the title. "set a 10 minute alarm" and "cancel my timer" are not matched. The 5 failures in `npm test` are the WordNet and demo ones from the sandbox install.

## 2026-11-17 — voice intents, spoken forms of the developer, fact-check, page and review chips (twelfth pass)

Tried 37 spoken phrasings such as "fact check this", "is this true", "explain this code", "what does this error mean", "why am I getting this error", "what's wrong with this code", "how do I fix this error", "turn this page into notes", "make a checklist from this page", "summarize the reviews" and "what do people say in the reviews".

As a user, every one of these went to the model as a free question with no selection attached, even though each has a chip. The model then answered about nothing, and error questions skipped the code error table. "find the bug" was read as a file search.

Fixed: added voice templates for Fact-check, Explain code, Explain error, Find bug, Likely fix, Notes, Checklist and Reviews so they run the same task as the chip. Test added in test/voice.test.js and checked to fail before the change.

Left for later: a bare "find the bug" still means a file search. "read this to me", "make it funnier", "make it longer", "save this", "copy that" and "translate this into french" still have no voice template. The 5 failures in `npm test` are the WordNet and demo ones from the sandbox install.

## 2026-11-17 — writing tools by voice and typed edits (eleventh pass)

Tried 78 edit phrases on a selection, such as "be more concise", "keep it short", "improve my writing", "rephrase", "clean this up", "make it sound more natural", "sound more professional", "sound friendlier", "fix my english" and "make it shorter 😊".

As a user, many ordinary phrasings went to the model as free questions, so the answer had no Replace or Copy actions. The worst were "be more concise", "shorten" on its own, "sound more professional" and a trailing emoji after a command that otherwise worked.

Fixed: the spoken and typed templates in brain/intents.js now cover those phrasings, and emoji are ignored when matching. Cases added in test/voice.test.js and checked to fail before the change.

Left for later: "make it longer", "expand this", "turn this into bullet points" and "make it punchier" still go to the model as questions. Combined edits such as "shorter and simpler" or "professional but friendly" and "tidy this up" are not split. The 5 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-11-17 — typed questions, tip phrasings (fifteenth pass)

Tried 42 calculator questions such as "15% of 80", "$45 minus 20%", "split 87.50 between 3", "10 km in miles", "tip 18% on 64.20", "tip of 15% on 40" and "what's the tip on a $50 bill at 20%".

As a user, the worst problem was tips. Natural orders like "tip 18% on 64.20" and "tip of 15% on 40" fell through to the model, which is bad at arithmetic. "What's the tip on a $50 bill at 20%" did the same.

Fixed: the tip rule in brain/calc.js now accepts the percent after "tip", "tip of", "a" before the amount and "bill", "check" or "meal" after it. Test added in test/brain.test.js and checked to fail before the change.

Left for later: "10 % 3", "1.5k + 2k", "double 35", "cube root of 27", "pi * 2", "log 100" and "what should I tip on 64.20" (no percent given) still go to the model. The 5 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-11-17 — food and menu (seventeenth pass)

Tried a 28 item menu with poutine, bao, empanadas, tikka masala, katsu, fish and chips, parmesan dishes and curries, and asked for lightest and vegetarian picks.

As a user, Poutine and Tonkatsu were listed as vegetarian, and Poutine, Fish and Chips, Chicken Tikka Masala and Tonkatsu all scored as light as a salad. That would send a vegetarian to beef gravy and a dieter to a fryer.

Fixed: brain/food.js now treats poutine and tonkatsu as meat dishes (a veggie or vegan poutine still counts as vegetarian) and adds poutine, katsu, tonkatsu, chips, masala and parmigiana to the heavy words. Test added in test/modes.test.js and checked to fail before the change.

Left for later: bao and empanadas have vegetarian versions, so they are not marked as meat and a plain "Pork Bao" only gets caught through "pork". Breaded "Chicken Parmesan" still scores 0 because parmesan alone is just cheese. The 5 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-11-18 — shopping and unit price (seventeenth pass)

Tried 34 size strings and 21 price strings such as "1 1/2 lb", "2-1/2 gal", "500 gr", "1 pint", "12 x 12 fl oz", "5 lb bag", "$5.00 - $7.00", "£3.50 each" and "$12.99/mo".

As a user, the worst problem was a mixed number. "1 1/2 lb" was read as half a pound (226 g) because only the fraction was converted and the whole number was dropped, so a bag priced per pound would look three times too expensive.

Fixed: the fraction rule in parseQuantity now adds a whole number in front of it ("1 1/2 lb", "2-1/2 gal"). Test added in test/modes.test.js and checked to fail before the change.

Left for later: "pk of 12 500 ml" ignores the 12. A price range still uses the low end, and prices written as "$5⁹⁹" or "$ 5 99" read as 5. The 5 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-11-18 — settings UI, reply style feedback (twelfth pass)

Tried 36 style requests such as "normal length", "back to normal length", "not so long", "not so short", "bring back the emojis", "you can use emojis again", "emojis back", "tone it down", "be terse" and "explain more".

As a user, once I had told Loon to be shorter or to drop emoji there was no way to undo it by talking. "back to normal length" and "bring back the emojis" went to the model, which just chatted about it, and the setting stayed. "not so long" did nothing either.

Fixed: parseFeedback in brain/personal.js now reads "normal/default/regular length", "back to normal", "not so long", "not so short" and the ways of turning emoji back on. Test added in test/personal.test.js and checked to fail before the change.

Left for later: "reset style", "tone it down", "be terse", "stop being so brief" and "explain more" have no rule. Resetting everything would also wipe custom instructions, so it should ask first. The 5 failing tests in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-11-18 — follow-up conversations, thanks with a goodbye (fourteenth pass)

Tried 70 short replies inside an open thread such as "ok thanks bye", "thanks, that is all", "ty bye", "gtg", "brb", "lol thanks", "ohh thanks", "thanks cat", "thanks a million", "much obliged", "thanku", "np", "sweet", "neat" and "oh I see".

As a user, the worst problem was that closing a chat politely, such as "ok thanks bye" or "gtg", cost a full local model call, and the model tends to answer with a fresh explanation when I am leaving.

Fixed: a thanks followed by a goodbye now gets the goodnight reply from code, "gtg", "gotta go" and "brb" count as goodbyes, and the thanks rule accepts "lol", "haha", "oh" and "ah" openers, "thanks cat", "thanks a million", "much obliged", "thanku" and "tnx". Thanks followed by a request still goes to the model. Test added in test/brain.test.js and checked to fail before the change.

Left for later: "ok", "k", "np", "no problem", "you too", "sweet", "neat", "oh I see", "makes sense now" and "yep" still go to the model. Plain "ok" can answer a question from the cat, so it needs a look at the last answer first. The 5 failures in `npm test` here are the WordNet and demo ones from the sandbox install.

## 2026-11-18 — developer help, JSON to DTO (thirteenth pass)

Tried 24 pasted inputs such as nested objects, null fields, empty arrays, mixed number arrays, objects in an array with different keys, big ids, Java keyword keys, dates, an HTTP request line before the body and cut off JSON.

As a user, nearly everything worked. The miss was an object whose keys look like data, for example a monthly series `{"2024-01": 10, "2024-02": 12}` or keys with spaces. quicktype read it as a map, so the TypeScript answer was an empty code block and the Java answer was a page of converter boilerplate with no class.

Fixed: jsonToDto checks that the output holds a real class or interface and otherwise generates again with map inference off, so the fields are shown. Test added in test/modes.test.js and checked to fail before the change.

Left for later: the Kotlin entry in `DTO_LANGUAGES` still uses an invalid option, and Kotlin throws. A top-level array of arrays says "no fields" without explaining. The 5 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-11-18 — history (fifteenth pass)

Tried 31 history phrasings such as "show my past chats", "look up docker in history", "last thing we talked about", "what was that thing about css", "wat did i ask" and "history of my questions".

As a user, the worst problem was that "show my past chats", "look up docker in history" and "last thing we talked about" went to the language model, which cannot see past chats and may invent an answer.

Fixed: parseCommand in brain/commands.js now reads these as a history search ("look up X in history" with the word, the others as the plain history list). Test added in test/assistant.test.js and checked to fail before the change.

Left for later: bare "recall", "what was that thing about css", typos such as "wat did i ask", "history of my questions" and "what did you tell me earlier" still reach the model. "find that thing about css" is read as a file search. The 5 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-11-18 — routines, dotted and four-digit times (sixteenth pass)

Tried 30 phrasings such as "every weekday at 8:30am …", "every day at noon …", "every mon wed fri at 6pm …", "every hour …", "monthly on the 1st …", "every other day at 9 …", "every day at 7.30 …" and "every day at 0730 …".

As a user, nearly all of them worked. The miss was the way many people write a time. "every day at 7.30 walk" made a 7:00 routine with the message ".30 walk", and "every day at 0730 walk" fell back to 9:00 with the message "0730 walk". Neither gave a warning.

Fixed: the shared time pattern in brain/routines.js now reads "7.30" and "0730" or "1900" as clock times. Test added in test/routines.test.js and checked to fail before the change.

Left for later: "tous les jours à 8h" and "every day at 9 am and 5 pm" are refused, which is fine. `npm test` shows the same 5 WordNet and demo failures as main in this sandbox.

## 2026-11-18 — page kinds, more banks, health and cloud consoles (fifteenth pass)

Tried 48 hosts such as UK, Canadian, German and Colombian banks, health portals, cloud consoles, password vaults, look-alike domains and Gmail.

As a user, the worst problem was that logged-in pages of nationwide.co.uk, halifax.co.uk, tsb.co.uk, rbcroyalbank.com, tdcanadatrust.com, commerzbank.de, dkb.de, postbank.de, deutsche-bank.de, comdirect.de, bancolombia.com, kaiserpermanente.org, 23andme.com, portal.azure.com and console.cloud.google.com counted as ordinary pages. Loon would offer to read a balance or a health result.

Fixed: these hosts are now in the sensitive list. The existing host test in test/browser.test.js covers a sample and was checked to fail before the change.

Left for later: the list is still a hand-kept list, so other banks will keep slipping through. A generic "bank" or "banking" label rule (banking.example.com) would catch more but could hit news sites. The 5 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-11-18 — developer help, error table (sixteenth pass)

Tried 52 pasted errors across JavaScript, TypeScript, Python, Java, Rust, Go, git, npm and shell, such as "Cannot use import statement outside a module", "Unexpected end of JSON input", `error TS2307` and a Go deadlock.

As a user, the worst problem was a wrong answer. A TypeScript `Cannot find module './foo' or its corresponding type declarations` was explained as a Node module problem, with advice to run `npm install` for a relative path. Two very common errors had no answer at all, the ESM versus CommonJS mix-up ("Cannot use import statement outside a module", "require is not defined in ES module scope") and "Unexpected end of JSON input" from an empty response body.

Fixed: new entries for TypeScript module errors and for the ESM/CommonJS mix-up, placed before the Node module entry, and the Invalid JSON entry now matches "Unexpected end of JSON input". Test added in test/modes.test.js and checked to fail before the change.

Left for later: no entries for Go deadlocks, linker errors ("undefined reference", "linker cc not found"), Java IllegalStateException, UnsupportedOperationException, Python "too many values to unpack", "module has no attribute" and unhandled promise rejections. `npm test` shows 39 failures both before and after my change because this sandbox has no node_modules.

## 2026-11-18 — memory and privacy, redaction (sixteenth pass)

Tried 33 pasted snippets such as passwords in env files, spoken passwords, API keys in headers and URLs, JDBC strings, card numbers with CVV, Stripe and Anthropic keys, and Azure connection strings.

As a user, almost everything was hidden. The miss was an Azure storage connection string, where `AccountKey=…` went to the model in plain text.

Fixed: the secret-name rule in brain/redact.js now also matches `AccountKey`. Test added in test/browser.test.js and checked to fail before the change.

Left for later: "login with user bob and pass hunter2", a spoken multi-word password ("correct horse battery staple" keeps its last words) and `api_key = "abc"` with a very short value are not hidden. `npm test` shows the same 5 WordNet and demo failures as main in this sandbox.

## 2026-11-18 — open and launch commands (seventh pass)

Tried 32 phrasings such as "open chrome 🙂", "open slack for me", "open Slack now", "open music app", "open the Photos app", "open spotfy", "open apple.com.", "open slack and" and "open google.com/search?q=a b".

As a user, "open slack for me" and "open Slack now" showed a confirm card to launch an app called "slack for me", which macOS cannot find. An emoji at the end did the same. "open music app" offered to open the Music folder instead of the Music app.

Fixed: trailing emoji and filler such as "for me", "now" and "real quick" are dropped from the target, and the folder shortcut only applies when the user did not say "app". Test added in test/assistant.test.js and checked to fail before the change.

Left for later: a link with a space in the query is treated as an app name. Typos like "spotfy" go to a confirm card and fail in macOS. The 5 failures in `npm test` are the WordNet and demo ones from the sandbox install.

## 2026-11-18 — writing tools, fix grammar (ninth pass)

Tried 26 texts such as "The file is config.yaml and main.js", "Hey @john check #todo and $HOME", links, an email address, "He dont know what to do", "Their going to the park tommorow", a letter with "writting" and "My name is akankshya and i live in nyc".

As a user, the worst problem was file names. "config.yaml" became "configuration.Yam". "#todo" became "#to-do".

Fixed: fixGrammar now skips words that touch a dot, slash, #, @ or $ with no space, so file names, paths, hashtags, handles and variables stay as typed. Test added in test/modes.test.js and checked to fail before the change.

Left for later: "nyc" becomes "nag", because a three letter word allows an edit distance of 2. "The results was good", "1 dogs" and "Teh" at the start of a text are not flagged. The 5 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-11-18 — typed questions and instant answers, percent wording (seventeenth pass)

Tried 40 phrasings such as "15% of 80", "what's 20% off 49.99", "increase 80 by 20%", "20 percent increase on 80", "1.5k * 3", "double 45", "pi * 2", "2 hours 30 minutes in minutes" and "5 stone in kg".

As a user, the worst problems were two. "20% off 49.99" answered "39.992 after 20% off", which is not a price. "increase 80 by 20%" and "20 percent increase on 80" were not understood by the calculator, so they would go on to the model, which is the wrong place for arithmetic.

Fixed: "% off" now rounds to cents, and brain/calc.js reads "increase/raise/decrease/reduce N by P%" and "P% increase/decrease on N", with a currency symbol kept. Cases added to the ladder test in test/brain.test.js and checked to fail before the change.

Left for later: "1.5k", "double 45", "pi", "log", "2 hours 30 minutes in minutes", "5 stone in kg" and "100 usd to eur" are not handled by code. `npm test` shows 40 failures both before and after because this sandbox has no node_modules.

## 2026-11-19 — onboarding first run, allergy box (fifteenth pass)

Tried 23 answers for the allergy box, such as "celiac", "severe peanut allergy", "Nope :)", "no allergies :)", "not allergic to anything", "mild lactose intolerance", "peanuts (severe)" and "nothing, thanks!".

As a user, the worst problem was a wrong allergy fact for a person with no allergies. "not allergic to anything" was saved as "I'm allergic to not allergic to anything", "Nope :)" as an allergy to "Nope :)" and "no allergies :)" as "I avoid allergies :)". Severity words leaked into the name, so "severe peanut allergy" became an allergy to "severe peanut".

Fixed: smileys are dropped before the answer is read, "not allergic to anything" counts as no answer, and a leading severe, serious, mild, slight or bad is removed. Test added in test/personal.test.js and checked to fail before the change.

Left for later: "celiac disease" is saved as an allergy to "celiac disease", and "peanuts (severe)" keeps the brackets. The 5 failures in `npm test` are the WordNet and demo ones from the sandbox install.

## 2026-11-19 — food and menu (eighteenth pass)

Tried a 29 item menu with bao, empanadas, parmesan dishes, club sandwiches, salads, tempura, pad thai and dumplings, and asked for lightest and vegetarian picks.

As a user, "Club Sandwich" and "Chef's Salad" were listed as likely vegetarian, and the chef's salad was one of the lightest picks. Both carry ham, turkey or bacon. "Chicken Parmesan" scored as only a little heavy.

Fixed: brain/food.js now treats club sandwich and chef's salad (straight or curly apostrophe) as meat dishes, and adds chicken and veal parmesan to the heavy words. Test added in test/modes.test.js and checked to fail before the change.

Left for later: plain "Pad Thai", "Nachos Supreme" and "Quesadilla" count as vegetarian, though they often hide fish sauce or meat. "Tom Yum" is caught but "Mapo Tofu" style dishes depend on the word list. The 4 WordNet failures and 1 demo failure in `npm test` are the usual ones from the sandbox install.

## 2026-11-19 — memory commands (eighth pass)

Tried 36 phrasings such as "remember me?", "remember what I said", "remember the milk", "always remember that I use vim", "memorize that I like jazz", "forget it", "what's my name" and "turn off memory".

As a user, the worst problems were junk facts and misses. "Remember me?" saved the fact "me" and "remember what I said" saved "what I said". "Always remember that I use vim" and "memorize that I like jazz" were not recognized, so the model answered and might promise to remember without saving anything.

Fixed: the remember rule accepts "always remember" and "memorize", and skips texts that are only "me", "us", "you", "what I said" or "the last thing I told you", with or without a question mark. Test added in test/assistant.test.js.

Left for later: "remember the milk" still saves "the milk". "Fyi I'm vegetarian", "you should know I'm allergic to nuts", "turn off memory", "what's my name" and typos like "remmeber" go to the model. The 5 failures in `npm test` are the WordNet ones from the sandbox install.

## 2026-11-19 — translation and definitions (seventeenth pass)

Tried 32 typed dictionary, synonym and antonym asks such as "define the word ephemeral", "synonyms of big", "what's the antonym of love", "define ephemeral as a verb", "antonyms for good and bad", "word meaning of ephemeral" and "sinonimo de feliz".

As a user, nearly all of them hit the offline dictionary. One was wrong. "word meaning of ephemeral" was read as a request for synonyms, so I got a list of words instead of a definition.

Fixed: the synonym rule only takes the plural "words meaning X", and the definition rule accepts "word meaning of X". Test added in test/brain.test.js and it fails before the change.

Left for later: "hot's opposite", "what's another word for very big", "what's a better word than good", "antonyms for good and bad" and "define X as a verb" are not parsed. The 5 failures in `npm test` are the usual sandbox ones and are the same without this change.

## 2026-11-19 — developer help, error table (seventeenth pass)

Tried 65 pasted errors such as Python ValueError and KeyError, Rust borrow errors, npm ELIFECYCLE, React hook and key warnings, TypeScript errors, git and Docker failures, Go panics and Hibernate exceptions. Most hit the table with a sensible answer.

As a user, the misses were common ones. `getaddrinfo ENOTFOUND api.example.com` is the usual Node network failure and went to the model. `sh: 1: vite: not found`, which npm scripts print when dependencies are not installed, was not seen as a missing command. Python's `can only concatenate str (not "int") to str` was not seen as a type problem.

Fixed: a new entry for DNS lookup failures (ENOTFOUND, EAI_AGAIN and the Linux and macOS wordings), the command-not-found rule now accepts `sh: 1: name: not found`, and the Python type rule accepts "can only concatenate". Tests added in test/modes.test.js.

Left for later: Rust `unwrap()` on None, a missing C linker, Node unhandled promise rejections, Spring's Whitelabel Error Page and "HEAD detached" are not in the table. A Docker "permission denied while trying to connect to the Docker daemon socket" gets the generic permission answer instead of the docker group fix. The 5 failures in `npm test` are the WordNet and demo ones from the sandbox install.

## 2026-11-19 — selection chips and classification (fifteenth pass)

Tried 40 selections such as bare error words, Python and Node errors, shell commands, SQL, emails, URLs, paths, emoji and a short bullet list.

As a user, the problem was short error messages copied on their own. "Connection refused", "Out of memory", "Killed: 9", "Permission denied", "No module named numpy", a bare "Traceback" and "FAIL src/a.test.js" read as one to three words, so Loon offered Define instead of the error help.

Fixed: a new whole-selection check in extension/lib/classify.js treats these known messages as errors. A longer sentence that only contains the phrase stays a sentence. Test added in test/browser.test.js.

Left for later: a short dash bullet list reads as one sentence. "npm WARN deprecated ..." is a sentence. The 5 failures in `npm test` are the WordNet and demo ones from the sandbox install.

## 2026-11-19 — reminders, timers and focus (seventeenth pass)

Tried 34 phrasings such as "set timer 2h", "timer for an hour", "set a 25 minute pomodoro", "start a pomodoro", "remind me at noon to eat", "snooze 10 minutes", "alarm for 7am" and "what are my reminders".

As a user, "set timer 2h" made a reminder called "Timer is up for set", because the word "set" was read as the name of the timer. "set a 25 minute pomodoro" and "start a pomodoro" were not understood and went to the model.

Fixed: the named timer rule no longer takes "set" or "start" as a name, and pomodoro phrasings start a focus session. Tests added in test/assistant.test.js.

Left for later: "cancel my timer", "show reminders", "delete all reminders", "alarm for 7am", "snooze 10 minutes" and "quiet mode for an hour" are not matched. "remind me to drink water every hour" still makes a one-time reminder with no time.

## 2026-11-19 — writing tools, fix grammar (tenth pass)

Tried 29 texts such as "Teh meeting is tommorow", "i think we should of gone", "Wich one is better?", "writting to enquire about the the job", "hey can u send me the doc asap", "He is more taller than me" and "a apple a day".

As a user, three results were wrong. "enquire" became "esquire". "Wich one is better?" became "Wish one is better?". A lowercase "asap" was expanded to "as soon as possible", which is a style change nobody asked for.

Fixed: fixGrammar leaves "enquire" and its forms alone, prefers the suggestion that only adds a missing letter ("which" before "wish"), and skips expanding abbreviations in lowercase too. Test added in test/modes.test.js and checked to fail before the change.

Left for later: "your welcome", "There going to be late", "The results was good", "I seen him", "Please advice me", "an university" and "hows" are not flagged. The 5 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-11-19 — history (sixteenth pass)

Tried 28 history phrasings such as "chat history", "show chat history", "history of my questions", "recall", "wat did i ask", "history docker" and "what did you tell me earlier".

As a user, "chat history" and "show chat history" were the most natural way to ask and they went to the language model, which cannot see past chats. "history of my questions" had the same problem.

Fixed: parseCommand in brain/commands.js now reads "chat/conversation/search/question history" and "history of my questions/searches/chats" as the plain history list. Test added in test/assistant.test.js and checked to fail before the change.

Left for later: bare "recall", "wat did i ask", "history docker", "what was that thing about css" and "what did you tell me earlier" still reach the model. The 5 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-11-19 — memory commands (second pass)

Tried 34 phrasings such as "remember that i'm vegetarian", "pls remember…", "can you remember that…", "I'm allergic to peanuts, remember that", "forget my name", "forget about my dog", "keep in mind…", "save to memory: …", "recuerda que…" and several redaction checks on prose passwords, PINs, CVVs and cards.

As a user, saving worked well and secrets are now refused. The worst problem was on the way out. "forget" matched words as substrings, so "forget my age" would delete "I work as a manager" and "forget my cat" would delete anything with "location". Names in other scripts (for example "café") were ignored by the matcher because it only read a-z.

Fixed: Memory.forget now compares whole words (with a trailing s ignored) and reads letters in any script. Test added in test/assistant.test.js and checked to fail before the change.

Left for later: "for the record I'm 30" and "recuerda que…" are not understood as remember. "forget my name" still removes every fact that mentions a name, including a pet's. The 5 failures in `npm test` are the WordNet and demo ones from the sandbox install.

## 2026-11-19 — shopping and unit price (eighteenth pass)

Tried 34 size strings and 15 price strings such as "12 pack of 500ml", "pk of 12 500 ml", "Pack of 6, 330 ml each", "24 count 12 oz", "2 lbs 3 oz", "half gallon", "$5⁹⁹" and "Was $20 Now $15".

As a user, the worst problem was a wildly wrong number. "12 pack of 500ml" was read as 250,000 ml because the 500 after "of" was taken as the pack count. That would make a 12 pack look absurdly cheap per ml and win every ranking. "pk of 12 500 ml" ignored the 12.

Fixed: parseQuantity now reads "12 pack" before looking at "pack of N", and "pk of N" counts as a pack. Test added in test/modes.test.js and checked to fail before the change.

Left for later: "24 count 12 oz" ignores the 24. Prices like "$5⁹⁹" and "$5 - $7" still read as 5. The 5 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-11-19 — voice intents (thirteenth pass)

Tried 46 spoken phrasings such as "explain this in plain english", "break this down", "help me understand this", "i don't get this", "give me a summary", "which one is the best deal", "make it longer", "read this to me", "translate this into french", "repeat that" and "wait".

As a user, the plain-language asks went to the model as free questions with no selection attached, so it answered about nothing. "which one is the best deal" skipped the unit price code that "which one is the cheapest" already used.

Fixed: "in plain english", "in simple words" and "in easy terms" now mean Simplify. "break this down", "help me understand this" and "i don't get this" run Explain. "give me a summary" runs Summarize, and "best deal" joins "best value". Test added in test/voice.test.js and checked to fail before the change.

Left for later: "make it longer", "make it funnier", "read this to me", "translate this into french", "repeat that", "say that again" and "louder" still have no voice template. "what is this" is ambiguous between a selection and the page. The 5 failures in `npm test` are the WordNet and demo ones from the sandbox install.

## 2026-11-20 — routines (seventeenth pass)

Tried 30 phrasings such as "every morning at 8 remind me to take vitamins", "twice a day remind me…", "every 90 minutes…", "every other friday at 9 remind me to…", "every first monday of the month…" and "every year on march 3…".

As a user, nearly everything was read correctly. The worst miss was "every other friday at 9 remind me to submit timesheet", which was not understood at all, while the longer "every other week on friday" worked. The cat would then ask me to fill in the When field by hand.

Fixed: parseSchedule in brain/routines.js now rewrites "every other/second <weekday>" to the existing 14-day cycle. Test added in test/routines.test.js and checked to fail before the change.

Left for later: "every first monday of the month" and "every year on march 3" are not understood (the card asks for a When). "every weekday … summarize my calendar and email me" quietly drops the "email me" part. A bare "remind me every day" makes a routine with no message. The 5 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-11-20 — follow-up conversations, greetings and "how are you" (fifteenth pass)

Tried 53 short openers such as "heyyy", "hellooo", "hi there", "morning", "gm", "hola", "how are you", "how r u", "whats ur name", "tell me a joke", "meow" and "are you an ai".

As a user, the most common opener of all, "how are you", went to the language model, and so did stretched greetings like "heyyy" and "hellooo" and "hi there". That costs a model call and a wait for a hello.

Fixed: the greeting rule accepts stretched letters, "there", "morning", "gm" and a few other languages, "how are you" and its short forms get a quick reply from code, and "whats ur name" gets the identity answer. A greeting followed by a request ("hey what is a mutex", "how are you doing with this error") still goes to the model. Test added in test/brain.test.js and checked to fail before the change. One test in test/cli-provider.test.js used "hello there" as a stand-in question, so I changed it to "explain mutexes" because it is now answered in code.

Left for later: "tell me a joke", "who made you", "are you an ai", "meow" and a lone wave emoji still go to the model. "who made you" and "are you an ai" deserve a fixed honest answer. The 5 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-11-20 — page kinds, secrets typed into text areas (sixteenth pass)

Tried 17 pages such as a password reset form, a sign-up form, look-alike bank hosts, German and euro-comma shops, a two-price shop, Gmail, Google Docs, a hospital portal, an OTP field, and a text area for a private key.

As a user, the worst miss was privacy. The sensitive-field check only looked at input tags, so a page with a text area named "private_key" or "seed_phrase" was read as an ordinary page and the cat would not look away.

Fixed: the identity and bank field check in extension/lib/page-kind.js now covers text areas too. Test added in test/browser.test.js and checked to fail before the change.

Left for later: a shop with only two prices and an add to cart button is "other". A login field named "login_pass" is not caught. Google Docs pages are "other" rather than a document kind. The 5 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-11-20 — typed questions and instant answers, shorthand maths (eighteenth pass)

Tried 53 phrasings such as "1.5k * 3", "double 45", "half of 45", "what's 7 x 8", "2 hours 30 minutes in minutes", "5 stone in kg", "3 for $10, how much for 1", "cube root of 27", "$49.99 * 3" and several unit conversions.

As a user, most plain maths and conversions were answered in code. The worst misses were everyday shorthand. "1.5k * 3" and "double 45" were not understood by the calculator, so they would go to the model, which is the wrong place for arithmetic.

Fixed: brain/calc.js reads "double", "twice" and "triple" before a number, and a k after a number inside an expression means thousand. The k rule stays out of unit conversions because "5 k to f" is kelvin. Cases added to the ladder test in test/brain.test.js. The old code returned nothing for them.

Left for later: "5k to f" reads as kelvin, which is surprising. "2 hours 30 minutes in minutes", "5 stone in kg", "cube root of 27", "3 for $10, how much for 1", "100 usd to eur" and "20% of 50 + 10" are not handled by code. The 5 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-11-20 — open and launch commands (eighth pass)

Tried 47 phrasings such as "open gmail", "open youtube", "open vs code", "open .env", "open http://localhost:3000/a b", "open slack!", "open Slack, please", "open www.google.com" and "open ~/Downloads".

As a user, "open gmail" and "open youtube" showed a confirm card to launch an app with that name, which does not exist on a Mac, so they failed only after I pressed confirm. A localhost link with a space and a dotfile like ".env" did the same.

Fixed: gmail, youtube, netflix and the main Google web apps now open as links. Spaced links and dotfiles go to the chat. Test added in test/assistant.test.js.

Left for later: "open wifi settings", "open settings" and "open email" still offer an app with that exact name. They need a map to System Settings panes and the default mail app. `npm test` shows the same 5 WordNet and demo failures as main in this sandbox.

## 2026-11-20 — developer help, JSON to DTO, Kotlin (fourteenth pass)

Tried 7 odd top-level values (nested arrays, empty array, empty object, numbers, strings, null, objects with a null field) and every language in the DTO table.

As a user, the plain cases all worked. The Kotlin entry left over from the last pass threw "Unknown value just-types for option framework" on every call, so any caller that offered Kotlin would have shown an error.

Fixed: the Kotlin option is now `just-types`, and the quicktype `package quicktype` line is stripped from the output like the Java one. Test added in test/modes.test.js. Before the change the new test threw.

Left for later: a top-level array of arrays still says "no fields" without saying why. No chip offers Kotlin yet. The 5 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-11-20 — settings UI, reply style feedback (thirteenth pass)

Tried 40 style requests such as "be terse", "tone it down", "use more emojis", "answer in english again", "english only", "answer in spanish again", "reset style", "explain more" and "stop with the bullets".

As a user, the worst problem was getting stuck in another language. After "reply in Spanish", saying "answer in english again" did nothing and went to the model, so the setting stayed. "be terse" and "use more emojis" also missed.

Fixed: parseFeedback in brain/personal.js now accepts "again" after a language, a bare "english only" style form, "terse" as a short-answer request and "use more emojis". Test added in test/personal.test.js and checked to fail before the change.

Left for later: "tone it down", "reset style", "explain more", "be funnier", "talk like a pirate" and bullet point requests have no rule. "explain more" looks like a follow-up, so it should stay out. The 5 failing tests in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-11-20 — selection chips and classification (sixteenth pass)

Tried 31 selections such as a bullet list, a price, a bare number, a date, a URL, an email address, a Windows path, emoji, SQL, shell commands, JSON and a short question.

As a user, the problem was selections that are not words. "$19.99", "42", "12/05/2026", a link, an email address, a file path and a pair of emoji were all treated as a word to look up, so Loon ran Define on them straight away and showed a dictionary miss.

Fixed: classifySelection in extension/lib/classify.js now keeps a short selection as a word only when it has a letter and is not a URL, email address or path. Everything else short is a sentence, so the bubble offers Explain. Test added in test/browser.test.js.

Left for later: a dash bullet list still reads as one sentence, and two links selected together still read as a word. The 5 failing tests in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-11-20 — writing tools by voice and typed edits (twelfth pass)

Tried 42 edit phrases on a selection, such as "tidy this up", "write this better", "polish my text", "less wordy", "simplify this for me", "make it easier to read", "rewrite in a professional tone", "make it shorter and simpler" and "translate this to spanish".

As a user, most phrasings already worked. Seven ordinary ones still went to the model as free questions, so the answer had no Replace or Copy actions. The worst were "simplify this for me", "tidy this up" and "rewrite in a professional tone".

Fixed: the templates in brain/intents.js now cover those phrasings. Cases added in test/voice.test.js.

Left for later: "make it shorter and simpler" and "summarize this in one sentence" are combined edits and still go to the model. "translate this to spanish" is not parsed. The 5 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-11-20 — memory and privacy, redaction (seventeenth pass)

Tried 33 pasted snippets such as spoken logins, env files, AWS keys, connection strings, card numbers in other languages, headers, cookies, JWTs and short secrets.

As a user, almost everything was hidden. Two misses went to the model in plain text, "login with user bob and pass hunter2" and "api key abcdEFGH12345678" without an "is" or a colon.

Fixed: brain/redact.js now hides the word after "pass", "password" or "pw" when it follows "user <name>", and accepts a bare space after "api key" when the value has a digit. Plain talk like "api key management" is untouched. Test added in test/browser.test.js and checked to fail before the change.

Left for later: "password hunter2" with nothing around it, one-word spoken passwords after "my password" and values under 4 characters are not hidden, since they read like normal prose. `npm test` shows the same 5 WordNet and demo failures as main in this sandbox.

## 2026-11-20 — food and menu (nineteenth pass)

Tried 55 dishes such as "Rogan Josh", "Veggie Pho", "Paneer Kebab", "Chana Masala", "Crab Rangoon", "Ceasar Salad", "Gyoza (veg)" and "Impossible Burger".

As a user, the worst problem was "Rogan Josh" (a lamb curry) listed as likely vegetarian, and "Veggie Pho" listed as meat because pho was on the meat list with no way to opt out.

Fixed: brain/food.js now treats rogan josh, keema and kebabs as meat, and lets veggie, mushroom, paneer, halloumi and tofu cancel pho and kebab. Test added in test/modes.test.js.

Left for later: "Gyoza (veg)" with the marker in brackets is still read as meat, and misspellings like "Ceasar Salad" are not matched. The 5 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-11-20 — shopping and unit price (nineteenth pass)

Tried 24 size strings and 9 price strings such as "24 ct, 12 oz each", "24 count 12 fl oz", "Pack of 2, 16 oz each", "12 fl oz (pack of 24)", "1 pint", "500 gr", "$5 - $7" and "R$ 1.299,90".

As a user, the worst problem was a wrong number again. "24 ct, 12 oz each" was read as one 12 oz item, so a case of 24 looked 24 times pricier per ounce than it is.

Fixed: parseQuantity now multiplies a count by the size listed right after it when the size is a liquid measure or is followed by "each" or "per". "100 count, 8 oz" stays one size on purpose. Test added in test/modes.test.js.

Left for later: "24 count 12 oz" (dry ounces, no "each") is still read as one item because it could be the total weight. Prices like "$5⁹⁹" and "$5 - $7" still read as 5. The failures in `npm test` here are the usual missing-dependency ones from the sandbox install.

## 2026-11-21 — routines (eighteenth pass)

Tried 30 phrasings such as "every 3rd thursday at 4 meeting", "every first monday of the month", "twice a day at 9 and 5", "every other day at 7", "every weekday except friday", "every hour remind me to stand" and "every quarter at 9".

As a user, the worst problem was that "every 3rd thursday at 4 meeting" became the 3rd of every month and the message turned into "Thursday meeting". The confirm card would show a schedule I never asked for.

Fixed: parseSchedule now declines an ordinal followed by a weekday, so the cat says it did not understand instead of guessing. Test added in test/routines.test.js and checked to fail before the change.

Left for later: "every day" alone makes a routine with an empty message. "watch price of this daily" without a page makes a price watch with an empty url. Nth weekday of the month is not supported. The 5 failures in `npm test` are the WordNet and demo ones from the sandbox install.

## 2026-11-21 — developer help, error table (eighteenth pass)

Tried 41 pasted errors such as Python ValueError and AttributeError, Rust borrow errors, npm ELIFECYCLE, Java exceptions, "x is not iterable", git https login failures, EADDRINUSE and Spring errors.

As a user, most common errors were answered, but three everyday ones went to the model. `AttributeError: module 'numpy' has no attribute 'int'` (any AttributeError except NoneType), the JavaScript `TypeError: x is not iterable`, and `fatal: could not read Username for 'https://github.com': terminal prompts disabled`, which every person pushing over https meets.

Fixed: three new entries in brain/errors.js. The JavaScript one skips the Python wording "'int' object is not iterable", which keeps its own entry. Test added in test/modes.test.js.

Left for later: AssertionError, SQLAlchemy and psycopg2 connection errors, `Cannot GET /api/...`, HTTP 400 on its own, Spring IllegalStateException wrappers, Gradle dependency resolution and UnhandledPromiseRejectionWarning still go to the model. `npm test` shows the same 42 failures with and without this change in this sandbox, because node_modules and the built data are missing.

## 2026-11-21 — translation and definitions (eighteenth pass)

Tried 31 typed dictionary, synonym and antonym asks such as "hot's opposite", "whats the opposite of hot", "what's a better word than good", "define: ephemeral", "what does 'ubiquitous' mean 😅", "wat does ephemeral mean" and "another word for ephemeral thanks".

As a user, almost all of them hit the offline dictionary. Two natural phrasings fell through to the language model. "hot's opposite" and "what's a better word than good" are both things I would type.

Fixed: the antonym rule accepts "X's opposite" and the synonym rule accepts "better word than X". Assertions added to the existing tests in test/brain.test.js. They fail before the change.

Left for later: "another word for very big", "define love and hate", "define x as a verb" and "synonyms for big and small" still go to the model, since they need more than one term. The 5 failures in `npm test` are the usual sandbox ones (missing WordNet data) and are the same without this change.

## 2026-11-21 — history (seventeenth pass)

Tried 45 history phrasings such as "remember when I asked about kafka", "chat history for docker", "wat did i ask", "what was that thing about css", "whats in my history", "did i ask about react" and "show me old questions".

As a user, the worst case was "remember when I asked about kafka". It was read as a memory command and quietly saved "when i asked about kafka" as a memory, when I wanted to look up the past question. "chat history for docker" also missed the history search.

Fixed: parseCommand in brain/commands.js now reads "remember when I/we asked/talked about X" as a history search, and "chat/conversation/search history for X" as a search for X. Test added in test/assistant.test.js and checked to fail before the change.

Left for later: bare "recall", "wat did i ask", "history docker", "what did i google about cats", "whats in my history", "what did you tell me earlier" and "old questions" still reach the model. The 5 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-11-21 — voice intents (fourteenth pass)

Tried 43 spoken phrasings such as "make it longer", "translate this into french", "repeat that", "louder", "give me the gist", "what's the gist", "mute", "go quiet", "no more talking", "put this in bullet points" and "tell me more".

As a user, the worst miss was asking Loon to be quiet while it spoke. "mute", "go quiet" and "no more talking" went to the model as questions, so the cat kept talking and then answered about muting. "give me the gist" also went to the model with no selection attached.

Fixed: the stop words in brain/intents.js now include "mute", "go quiet", "silence" and "no more talking". "give me the gist", "what's the gist" and "gist" run Summarize. Tests added in test/voice.test.js and checked to fail before the change.

Left for later: "make it longer", "translate this into french", "read this to me", "repeat that", "louder", "turn this into bullet points" and "check this for errors" still have no voice template. The 5 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-11-21 — reminders, timers and focus (eighteenth pass)

Tried 34 phrasings such as "remind me in an hour and a half", "remind me tmrw at 9", "remind me on the 25th", "set a reminder for 3pm to call bob", "reminder: dentist friday 2pm", "wake me up at 6:30 tomorrow", "focus 90" and "remind me to pay bill on the 1st of next month".

As a user, almost everything worked. The one wrong result was "remind me to pay bill on the 1st of next month", which made a reminder titled "pay bill of next month". The date was right but the leftover words made the title look sloppy.

Fixed: "the Nth of this month" and "the Nth of next month" are now read as one date in the shared day-of-month step. Test added in test/assistant.test.js and checked to fail before the change.

Left for later: "remind me to take meds at 8am and 8pm" keeps only 8am and puts "and 8pm" in the title, so the second time is dropped quietly. "snooze 10 minutes" and "cancel my timer" are not matched. The 5 failures in `npm test` are the WordNet and demo ones from the sandbox install.

## 2026-11-21 — onboarding first run, name and allergy sentences (sixteenth pass)

Tried 36 answers such as "I'm Ada, nice to meet you", "my name is Ada and I like cats", "Ada & Bob", "peanuts (severe)", "Peanut allergy, severe", "none lol", "celiac disease" and interests like "AI/ML" and "i'm into f1".

As a user, the worst problem was that a friendly sentence in the name box became the name, so the cat would call me "Ada nice to meet you" or "Ada and I like cats". Severity written after the allergy ("peanuts (severe)", "peanut allergy, severe") was saved as part of the fact or as a second allergy to "severe".

Fixed: the name stops at a comma or at "and", "but", "nice", "pleased" or "glad". A trailing severity in brackets or as its own item is dropped from allergies. Test added in test/personal.test.js.

Left for later: "celiac disease" is still saved as an allergy to "celiac disease", "none lol" is saved as an allergy, "Ada & Bob" becomes "Ada  Bob" with two spaces, and "i'm into f1" lowercases nothing but keeps odd wording like "interested in hike".

## 2026-11-21 — memory commands (third pass)

Tried 35 phrasings such as "for the record I'm 30", "FYI I use a Mac", "I want you to remember that I'm vegan", "from now on remember I like tea", "also remember…", "remember about me that…", "forget what I said about my age", "stop remembering my location" and "update my name to Sam".

As a user, the plain forms worked. Natural lead-ins did not. "I want you to remember…", "from now on remember…" and "for the record I'm 30" all fell through to the model, which cannot save anything and may claim it did. "remember about me that I'm 30" saved the text "about me that I'm 30".

Fixed: stripPoliteness drops "I want you to", "I'd like you to", "from now on", "also", "and" and "btw" before remember, forget and memorize. "for the record", "FYI" and "just so you know" save the fact only when it is about the user (starts with I, my, we or our), so "fyi the meeting moved" is not saved. "remember about me that" keeps only the fact. Test added in test/assistant.test.js.

Left for later: "stop remembering my location" and "update my name to Sam" still go to the model. Spanish "recuerda que…" is not understood. The 5 failures in `npm test` are the WordNet and demo ones from the sandbox install and are identical on main.

## 2026-11-21 — follow-up conversations, small talk about Loon itself (sixteenth pass)

Tried 28 openers such as "are you an ai", "are you a bot?", "are you chatgpt", "who made you", "what model are you", "are you real", "tell me a joke", "meow" and a lone wave emoji.

As a user, I asked the questions people ask a new assistant first. These went to the language model, which can say it is ChatGPT or invent a maker. A companion that gets its own identity wrong in the first minute loses trust.

Fixed: a fixed honest answer in the instant rules says Loon is an AI, not a real cat, and that answers come from a model on the Mac unless Smarter answers is on. Questions about other things ("who made the first computer") still go to the model. Test added in test/brain.test.js.

Left for later: "tell me a joke", "meow" and a lone wave emoji still go to the model. The 5 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-11-21 — page kinds, sensitive field names (seventeenth pass)

Tried 14 pages such as fields named login_pass, user_pass, passphrase, secret_key, access_token, cardnum, a sign-up form, a two-price shop, a one-price product page and a Google Docs page.

As a user, the worst miss was privacy. A login form whose password box is a plain text field named "login_pass" or "user_pass" was read as an ordinary page, and so were fields for a passphrase, secret key, access token or "cardnum". The cat would not look away on those pages.

Fixed: the identity and bank field check in extension/lib/page-kind.js now knows those names. Test added in test/browser.test.js and checked to fail before the change.

Left for later: a shop with only two prices and an add to cart button is still "other". A card holder or expiry field alone is not caught. Google Docs pages are "other" rather than a document kind. The 5 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-11-21 — developer help, JSON to DTO (fifteenth pass)

Tried 15 pastes such as a huge integer, null-only fields, mixed arrays, dates, nested arrays, a BOM, a trailing semicolon, `const x = {...}`, a curl prompt line, an empty string, a Kotlin key like `first-name`, line-numbered JSON, HTML-escaped quotes and JSON copied from a log as an escaped string.

As a user, the annoying case was a response copied from a log or console. It shows up as `"{\"a\":1}"` or as `{\"a\":1}`. The first said "no fields (just plain values)", which is wrong, and the second failed with a JSON syntax error.

Fixed: parseJson in brain/devtools.js now unwraps a string that holds an object or array, and accepts the same text without the outer quotes. Test added in test/modes.test.js and checked to fail before the change.

Left for later: Kotlin keys such as `first-name` become `firstName` with no `@JsonProperty`, so Jackson would leave them null (Java already switches to Jackson for this). The Jackson Kotlin output carries a lot of mapper boilerplate, so it needs a decision. Line-numbered JSON and HTML-escaped quotes (`&quot;`) still fail. A 20-digit integer becomes a double. The 5 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-11-21 — selection chips and classification (seventeenth pass)

Tried 70 selections such as single words, contractions, CJK, prices, URLs, one-line errors, SQL, shell commands, hashtags, "x = 5", "x += 1", "{{ name }}" and "E = mc²".

As a user, the clear miss was a short assignment like "x = 5" or "count += 1". It was classed as a word, so the bubble offered Define instead of Explain code.

Fixed: the snippet check in extension/lib/classify.js now treats a one-line assignment that starts with a lowercase name as code. "E = mc²" stays a word. Test added in test/browser.test.js and checked to fail before the change.

Left for later: "{{ name }}" and "Error 404" are classed as words, "Mon, Jan 5" gets Define, and a lone "404" gets Explain only. In this sandbox `npm test` shows 43 failures with and without the change because node_modules is not installed.

## 2026-11-22 — typed questions and instant answers, compound units (nineteenth pass)

Tried 36 phrasings such as "2 hours 30 minutes in minutes", "5 lb 8 oz to kg", "5 stone in kg", "cube root of 27", "half of 90", "100 usd to eur", "abs(-4)", "pi" and "how much is 3 dozen".

As a user, plain maths, percentages and single-unit conversions were answered in code. The worst misses were a time or weight written in two parts ("2 hours 30 minutes in minutes"), British stones, and cube roots. They went on to the model, which is the wrong place for numbers.

Fixed: brain/calc.js now adds two sizes of one kind side by side before converting (the old feet and inches rule stays), knows stones, and reads "cube root of N". Cases added to the ladder test in test/brain.test.js and checked to fail before the change.

Left for later: "20% of 50 + 10", "100 usd to eur", "abs(-4)", "pi" and "3 dozen" are not handled by code. Answers like "half of 90" come back as a bare "45." which reads a little cryptic. The 5 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-11-22 — writing tools, fix grammar (eleventh pass)

Tried 26 texts such as "Thankyou for you're help", "i cant belive its already friday", "your welcome", "The results was good", "I seen him", "an university", "alot of it", "infront of me" and "definately going to recieve it tomorow".

As a user, two results were wrong. "belive" became "be live", which changes the meaning. "Thankyou" became "Thank", which drops a word the person meant to write.

Fixed: fixGrammar skips a spelling suggestion that splits one word into two, or that cuts the word down to a short prefix. Real boundary fixes such as "alot" to "a lot" still work. Test added in test/modes.test.js and checked to fail before the change.

Left for later: "your welcome", "There going to be late", "The results was good", "I seen him", "Please advice me", "an university", "hows" and "sent" after "please" are still not flagged, and "belive" is now left as is instead of becoming "believe". The 5 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-11-22 — memory and privacy, redaction (eighteenth pass)

Tried 31 lines such as "the pin number is 4921", "my password was hunter2", "set my password to hunter2", "wifi password is correct horse battery", env exports, connection strings, Spanish and German password sentences, card numbers and cookies.

As a user, most lines were already covered. Three ways of saying a password or PIN still leaked the value. "pin number is 4921", "my password was hunter2" and "set my password to hunter2" went through unredacted.

Fixed: a new rule redacts a value with a digit after pin, passcode or password, with an optional "number" or "code", followed by "is", "was" or "to". "password to log in" stays readable. Test added in test/browser.test.js and checked to fail before the change.

Left for later: "password: p@ss w0rd" leaks the second word, "passphrase hunter2" and "token is abc123def456" without a colon are not redacted, and a bare "secret=abc" is too short to match. The 5 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-11-22 — food and menu (twentieth pass)

Tried 43 dish names such as "Gyoza (veg)", "Wonton Soup (veg)", "Spring Rolls (GF, VG)", "Egg Fried Rice", "Caesar Salad (no anchovies)", "Chicken-less Nuggets" and "Meatless Monday Wrap".

As a user, the worst problem was that a menu's own vegetarian marker was ignored. "Gyoza (veg)" and "Wonton Soup (veg)" were listed as meat because gyoza and wonton are on the meat list, so the vegetarian filter hid dishes the menu had labelled for me.

Fixed: brain/food.js now trusts a bracketed marker made only of veg, vegan, vegetarian, v, vg or ve (optionally with gf, df or n, like "(GF, VG)"). "(no veg)", "(with veg)" and "(pork)" do not count. Test added in test/modes.test.js and checked to fail before the change.

Left for later: "Beef-free Burger" and "Chicken-less Nuggets" are still read as meat, and "Ceasar Salad" misspellings are not matched. The 5 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-11-22 — open and launch commands (ninth pass)

Tried 36 phrasings such as "open settings", "open wifi settings", "open email", "open system preferences", "open vscode", "open calc", "open bluetooth settings", "open task manager" and "open google calendar".

As a user, "open settings" and "open system preferences" showed a confirm card to launch an app called "settings", which macOS cannot find, so it failed only after I pressed confirm. "open wifi settings" and similar pane names did the same. "open vs code" and "open email" had the same problem.

Fixed: settings, system preferences, vs code, email and calc now map to the real app names (System Settings, Visual Studio Code, Mail, Calculator). Names ending in "settings" go to the chat because Loon cannot open a single pane. Test added in test/assistant.test.js.

Left for later: "open vscode" without a space, "open code", "open task manager" and "open cmd" still offer an app with that exact name. `npm test` shows the same 5 WordNet and demo failures as main in this sandbox.

## 2026-11-22 — shopping and unit price (twentieth pass)

Tried 48 size strings and 23 price strings such as "2 x 6 pack", "pack of 12 x 330ml", "1 lb 8 oz", "half gallon", "$5 - $10", "1 299 kr" and "R$ 12,50".

As a user, almost everything parsed correctly. The one wrong answer was a multipack of packs. "2 x 6 pack" was read as 2 items and "3 x 12 pack" as 3, so the unit price would be several times too high.

Fixed: parseQuantity now multiplies "N x M pack" (or "pk") into 12 and 36. "2 x 12 ct" and measures such as "2 x 12 pack 330ml" give the right totals. Test added in test/modes.test.js and checked to fail before the change.

Left for later: "30 servings" and "1 each" return nothing, so they drop out of the ranking. The 5 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-11-22 — page kinds, card fields found by id (thirteenth pass)

Tried 40 pages such as lookalike bank hosts, country bank sites, mail hosts, sign-in forms, OTP and card fields, euro and kr shops, blog posts that mention prices, menus, wiki and video sites.

As a user, the worst miss was a checkout form whose card box is only named by its id (`id="card-number"`, `id="credit-card-number"`) or called `creditcard`. The cat did not go private, so a card form could be read as a normal page.

Fixed: the card field check in extension/lib/page-kind.js now also looks at ids and at the name `creditcard`. Test added in test/browser.test.js and checked to fail before the change.

Left for later: lab and patient portals (labcorp, questdiagnostics) and `pay.stripe.com` are not on the sensitive list, and a field named `expiry` alone is not caught. The 5 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-11-22 — routines (third pass)

Tried 30 routine phrasings such as "every night at 10pm remind me to lock up", "twice a day…", "every weekday except friday…", "every day at 9am and 5pm…", "every year on march 3…", and 13 routine commands such as "delete all routines", "cancel my routines" and "turn off the stretch routine".

As a user, creating routines worked well. The one annoying answer was "delete all routines". Loon said it had no routine like "all routines", which sounds like a bug.

Fixed: a pause or delete command that starts with "all", "every" or "each" and mentions routines now explains that Loon changes one routine at a time and points to "show my routines". Other phrases such as "turn off all notifications" still fall through. Test added in test/routines.test.js.

Left for later: "every first monday of the month", "every last friday", "every year on march 3" and "9am and 5pm" are not understood, so they get a card to fix by hand. That is honest but slow. Five WordNet and demo tests fail in `npm test` here because the sandbox install skips the built data.

## 2026-11-22 — settings UI, reply style feedback (fourteenth pass)

Tried 45 style requests such as "tone it down", "less sassy", "be funnier", "more sass", "be chill", "talk normally", "reset style", "reply in español", "bullet points" and "explain in more detail".

As a user, the most annoying misses were the tone requests that mention sass. "tone it down" and "less sassy" went to the model, which chatted about it while the setting stayed. "be funnier", "sassier" and "more sass" also did nothing, so there was no spoken way back to the playful tone.

Fixed: parseFeedback in brain/personal.js now reads "tone it down" and "less sassy, snarky or sarcastic" as the plain tone, and "funnier", "sassier", "snarkier", "cuter" and "more sass" as the playful tone. Test added in test/personal.test.js and checked to fail before the change.

Left for later: "reset style", "be chill", "talk normally", "reply in español" (language names in other languages), and bullet point requests have no rule. The 5 failing tests in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-11-22 — history (eighteenth pass)

Tried 36 history phrasings such as "whats in my history", "what's in my history", "wat did i ask", "history docker", "old questions", "show me old questions", "what did i google about cats", "recall", "did we talk about spring" and "what was my last question".

As a user, the most common asks failed. "whats in my history" and "show me old questions" went to the model, which can only guess. "what did i google about cats" did the same.

Fixed: parseCommand in brain/commands.js now reads "what's in my history" and "old questions" as the history list, and "what did I google about X" as a search for X. Test added in test/assistant.test.js and checked to fail before the change.

Left for later: "wat did i ask", "history docker", bare "recall", "what did you tell me earlier", "what did I say earlier" and "repeat my last question" still reach the model, and "find my chat about docker" is read as a file search. The 5 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-11-22 — writing tools by voice and typed edits (thirteenth pass)

Tried 44 edit phrases on a selection, such as "spell check this", "fix any mistakes", "proofread my text", "say it better", "paraphrase", "shorten it a bit", "give me the tl;dr", "make it more direct", "expand this" and "hazlo más formal".

As a user, common proofreading and rewrite phrasings still went to the model as free questions, so the answer had no Replace or Copy actions. The worst were "spell check this" and "fix any mistakes".

Fixed: the templates in brain/intents.js now cover those phrasings. Cases added in test/voice.test.js and checked to fail before the change.

Left for later: tone edits with no task today ("make it more direct", "soften the tone", "make it funny"), length edits ("expand this", "make it longer"), "turn this into bullet points" and non-English edits still go to the model. The 5 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-11-22 — translation by voice and typed (fifth pass)

Tried 38 translate asks on a selection, such as "in english", "say this in english", "make this english", "translate this word", "how do you say this in english", "can u translate that", "english version", "translate this to spanish" and "traduce al inglés".

As a user, the short natural phrasings ("in english", "say this in english", "translate this word") went to the model as free questions, so I got no offline translation and no Replace or Copy actions. "can u" was not treated as a polite prefix.

Fixed: the translate template in brain/intents.js now covers those phrasings and "can u" and "could u" are dropped as polite prefixes. Cases added in test/voice.test.js and checked to fail before the change.

Left for later: "translate this to spanish", "what language is this", "tell me what this says", "translate this into plain english", typos like "trnaslate" and non-English asks still go to the model. The 5 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-11-23 — developer help, JSON to DTO (sixteenth pass)

Tried 15 pastes including HTML-escaped quotes, a line-number gutter ("1 {" and "1| {"), non-breaking spaces, smart quotes, comments, a curl line, JSONP, NDJSON, an XSSI prefix, a BOM, NaN, an HTTP response with headers, Python literals and a trailing comma.

As a user, JSON copied from a docs site or a code viewer failed with a syntax error. Three cases broke: `&quot;` quotes, line numbers on the left, and non-breaking spaces from web pages. These are common when copying from a browser.

Fixed: parseJson in brain/devtools.js now retries after removing those three kinds of clutter, only when the plain parse fails, so valid input is never changed. Test added in test/modes.test.js and checked to fail before the change.

Left for later: Kotlin keys such as `first-name` still lose their JSON name. A 20-digit integer becomes a double. The 5 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-11-23 — reminders, timers and focus (nineteenth pass)

Tried 75 phrasings such as "remind me on the weekend to clean", "remind me at 1730", "remind me at quarter to 5", "timer 90 seconds", "10 minute timer for pasta", "remind me in a couple hours", "schedule a meeting with sam tomorrow at 2pm" and "stop focus". Recurring phrasings go through routines first, so I checked those only in the real order.

As a user, almost everything worked. "remind me on the weekend to clean" made a reminder titled "the to clean", and "remind me at 1730" got no time at all.

Fixed: extractWhen now reads "on the weekend" as "this weekend" and reads "at 1730" as a 24-hour time. Test added in test/assistant.test.js and checked to fail before the change.

Left for later: "remind me to take meds at 8am and 8pm" still keeps only 8am and leaves "and 8pm" in the title. "snooze 10 minutes" is not matched. "cancel my timer" goes to the routine delete path and then the model, and timers are one-shot reminders, so the answer may promise something Loon cannot do. "remind me later" and "in a bit" give a reminder with no time. The 5 failures in `npm test` are the WordNet and demo ones from the sandbox install.

## 2026-11-23 — onboarding first run, long allergy lists and name leads (seventeenth pass)

Tried 48 answers for the name, allergy and interest boxes, such as "Mary-Jane O'Brien", "my friends call me Dizzy", "name: Tom", "peanuts and also shellfish", a seven item allergy list, "celiac", "Nuts (anaphylaxis)" and "I'm into F1 racing".

As a user, the worst problem was a silent loss. Typing seven allergies saved only six, and "fish" was dropped without a word. Smaller problems were "name: Tom" saved as "Call me name Tom", "my friends call me Dizzy" saved as "Call me my friends call me Dizzy", and "peanuts and also shellfish" saved as an allergy to "also shellfish".

Fixed: the list reader in brain/personal.js now keeps up to 12 items, treats "and also" as "and", and the name reader drops "name:" and "my friends/family/mom/dad call me". Test added in test/personal.test.js and checked to fail before the change.

Left for later: "it's me, Kai" saves "Call me me". "Lactose", "celiac" and "Peanut allergy" are stored as allergies with odd wording ("allergic to celiac"). Notes such as "nuts - severe" keep the note in the text. The 5 failures in `npm test` are the WordNet and demo ones from the sandbox install.

## 2026-11-23 — follow-up conversations, acknowledgements (seventeenth pass)

Tried 47 short replies inside a thread, such as "ok", "cool", "wow", "ok cool thanks", "alright thanks", "yes", "no", "go on", "shorter", "why", "tell me a joke" and a few emoji.

As a user, "ok cool thanks" and a bare "cool" or "wow" after an answer went to the language model for a wait and a wordy reply, while "thanks" and "nice" were instant.

Fixed: the thanks rule in brain/resolve.js accepts up to two acknowledgement words before it ("ok cool thanks", "alright thanks"), and "cool", "neat", "sweet" and "wow" count as praise. Test added in test/brain.test.js and checked to fail before the change.

Left for later: a bare "ok" or "okay" still goes to the model on purpose, because it may be the answer to "want me to go on?". "tell me a joke" and "meow" still go to the model. The 5 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-11-23 — developer help, error table (nineteenth pass)

Tried 45 pasted errors across git, Node, Python, Java, SQL, Rust, React and Kubernetes. Almost all got a fitting entry.

As a user, three common errors had no instant answer and went to the model. "The current branch has no upstream branch" is the first thing every new branch hits. The Node 17 "digital envelope routines::unsupported" error is a classic after a Node upgrade. Mongo "E11000 duplicate key" was not recognized as a duplicate value.

Fixed: added entries for the first two with the exact command to run, and the duplicate rule now covers E11000. Tests added in test/modes.test.js.

Left for later: "linker cc not found" (Rust), "Killed: 9" on macOS and the Windows "cannot find the path specified" message still go to the model. The 5 failing tests in `npm test` here are the WordNet and demo ones from the sandbox install.

## 2026-11-23 — selection chips and classification (eighteenth pass)

Tried 41 selections such as "Error 404", "Mon, Jan 5", "{{ name }}", "TL;DR", "e.g.", "192.168.1.1", "a/b/c.txt", "</div>", "import os", Cyrillic, emoji and a Spanish question.

As a user, the clear misses were a relative file path like "src/app/main.js" and a lone HTML tag like "</div>". Both were classed as a word, so the bubble offered Define.

Fixed: a relative path whose last part has an extension now counts as not a word to look up, and a whole-selection HTML tag counts as code. "and/or" stays a word. Test added in test/browser.test.js and checked to fail before the change.

Left for later: "import os" is still a word, because "import taxes" is plain prose and the two look alike. "{{ name }}", "Error 404" and "Mon, Jan 5" still get Define. In this sandbox `npm test` shows 44 failures with and without the change because node_modules is not installed.

## 2026-11-23 — memory commands, privacy switches (fourth pass)

Tried 38 phrasings such as "stop remembering my location", "update my name to Sam", "turn off memory", "pause memory", "go private", "private mode on", "don't remember anything about me", "save this: …" and "rembember that…".

As a user, the worst problem was that every way of asking Loon to stop remembering fell through to the model. The model cannot change a setting, so it could say it had stopped when it had not.

Fixed: "stop remembering…", "don't remember anything", "turn off memory", "pause memory", "go private" and "private mode on" now answer in code and point to Settings → Privacy mode, the same way "clear my history" points to Settings. Test added in test/assistant.test.js.

Left for later: "update my name to Sam", "stop remembering my location", "save this: …" and typos such as "rembember" still go to the model. The 5 failures in `npm test` are the WordNet and demo ones from the sandbox install and are identical on main.

## 2026-11-23 — shopping and unit price (twenty-first pass)

Tried 34 size strings and 18 price strings such as "6 x 8.45 fl oz", "Net Wt 14.5 oz (411g)", "1 qt 14 fl oz", "Pack of 2 (2 x 500ml)", "$12.99 ($0.54/oz)", "Was $20.00, now $15.00" and "¥1,200".

As a user, nearly everything was right. The one wrong answer was "3 bottles of 500 ml", which was read as 500 ml, so the unit price came out three times too high.

Fixed: parseQuantity now reads "N cans/bottles/bags of M" as a count of N. Test added in test/modes.test.js and checked to fail before the change.

Left for later: "30 servings" and "1 each" still return nothing. The 5 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-11-23 — voice intents, interrupting Loon (fifteenth pass)

Tried 48 spoken phrasings such as "hush now", "that's enough thanks", "I said stop", "thanks stop", "cancel that", "forget it", "wait", "hold on", "not yet", "no wait", "repeat that" and "sounds good", plain and at a confirm card.

As a user, the worst problem was that natural ways to interrupt were read as new questions. "hush now" or "cancel that" at a confirm card left the card open and sent the words to the model.

Fixed: the stop list now includes "hush now", "I said stop", "thanks stop", "that's enough thanks", "cancel that", "forget it" and "okay that's enough". "wait", "hold on", "not yet" and "no wait" stop Loon only while it is speaking or asking, so a plain "wait" stays a normal utterance. Test added in test/voice.test.js and checked to fail before the change.

Left for later: "repeat that", "say that again", "slower" and "louder" still go to the model, since there is no replay or speed control yet. "what has the most protein" and "is this a good deal" are free questions without a food or shopping task. The 5 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-11-23 — food and menu (twenty-first pass)

Tried 42 dish names such as "Black Bean Burger", "Garden Burger", "Beef-free Burger", "Chicken-less Nuggets", "Jackfruit Carnitas", "Lentil Bolognese", "Tofu Banh Mi", "Pho Chay" and "Fish Tacos".

As a user, the worst problem was that obvious vegetarian dishes were hidden from the vegetarian filter. "Black Bean Burger" and "Garden Burger" were read as meat because "burger" is on the meat list, and "Beef-free Burger" and "Chicken-less Nuggets" were still meat (the leftover from the last run). "Chicken-less Nuggets" also listed chicken as its protein.

Fixed: brain/food.js now treats bean, garden, lentil, chickpea, jackfruit and soy prefixes, and "meat/beef/pork/chicken/fish/lamb/turkey" followed by "-free" or "-less", as meat-free for burgers, carnitas, bolognese, ragu, banh mi and nuggets. "Gluten-free Chicken Wrap" is still meat. Test added in test/modes.test.js and checked to fail before the change.

Left for later: "Vegan Bacon Cheeseburger", "Pho Chay" and "Caesar-style Kale Salad" are still read as meat. The 5 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-11-23 — translation and definitions (nineteenth pass)

Tried 39 typed dictionary, synonym and antonym asks such as "do you know what ephemeral means", "what is happy's opposite", "DEFINE EPHEMERAL", "define café", "what does \"carpe diem\" mean", "ephemeral definition please" and "what the heck does ephemeral mean".

As a user, nearly everything hit the offline dictionary. Two ordinary phrasings still went to the language model, "do you know what X means" and "what is X's opposite".

Fixed: the dictionary rule drops a leading "do you know" before "what", and the antonym rule accepts a "what is" lead-in on "X's opposite". Assertions added to the existing tests in test/brain.test.js.

Left for later: "what the heck does X mean", "another word for very big" and "how do you spell X" still go to the model. The 5 failures in `npm test` are the usual sandbox ones (missing WordNet data).

## 2026-11-23 — routines (fourth pass)

Tried 56 routine inputs such as "every day at 9am, remind me to stretch.", "every 90 minutes…", "every day at 1930…", "remind me weekly to clean", "every monday at 9am and every thursday at 3pm…", plus 25 routine commands such as "turn the stretch routine back on", "stop telling me to stretch" and "never remind me to stretch again".

As a user, creating routines held up. Commands were the weak spot. "Turn the stretch routine back on" and "stop telling me to stretch again" were not recognised, so they went to the language model instead of pausing or resuming the routine.

Fixed: brain/routines.js now reads "turn <routine or reminder> on/off" with an optional "back", and "stop telling me to X" with an optional "again". "Turn the music off" is still left alone. Test added in test/routines.test.js and checked to fail before the change.

Left for later: "9am and 5pm" and "every first of the month" still get a card to fix by hand. "Never remind me…", "unschedule X", "clear routines" and "delete routine 2" are not understood. The 5 failures in `npm test` are the usual sandbox ones (missing WordNet data).

## 2026-11-24 — typed questions and instant answers, big numbers and minus sign (twentieth pass)

Tried 85 maths and conversion phrasings such as "whats 15 percent of 80?", "80 + 15%", "a third of 90", "30% of 150 dollars", "split 120 between 3", "1000000 * 1000000", "2^100", "−5 + 8", "10k + 5k" and "5 ft 10 in cm".

As a user, nearly all of them were answered in code. The worst result was a plain product like "1000000 * 1000000", which came back as "1.00000e+12". A minus sign typed by macOS or pasted from a document ("−5 + 8") was not recognised and went to the model.

Fixed: whole numbers below one quadrillion are now written in full with commas, and the typographic minus is read as a normal minus. Test added in test/brain.test.js and checked to fail before the change.

Left for later: "10k + 5k", "5 million / 3", "3/4 of 100", "cube of 3", "pi * 2", "2(3+4)", "10% of 250 plus 5" and "how much is 3 dozen" still go to the model. "7 into 21" and "0.5 as a fraction" too. The 5 failing tests in `npm test` here are the WordNet and demo ones from the sandbox install.

## 2026-11-24 — memory and privacy, redaction (nineteenth pass)

Tried 31 lines such as wifi and gmail passwords in prose, cards with expiry and CVV, SSNs, IBANs, API keys, connection strings, env lines, reset links with tokens, French and German passwords and a private key block.

As a user, most lines were already covered. The one common phrasing that leaked was a password for a named service. "the new password for gmail: Tr0ub4dor&3", "pw for wifi: abc123xyz" and "Passwort für Netflix: Geheim123" went through unredacted, because the "password for X" rule only accepted a dash or "is" and not a colon.

Fixed: that rule now accepts a colon, the names "pw" and "passwort", and "für". It still needs a digit in the value, so "passwords for new accounts: must be 12 characters" stays readable. Test added in test/browser.test.js and checked to fail before the change.

Left for later: "my wifi password is correct horse battery" (a passphrase of plain words) is not redacted, and neither is "password: p@ss w0rd" past the first word. Both risk hiding normal sentences. The 5 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-11-24 — typed questions, math and conversions (second pass)

Tried 80 inputs such as "sqrt(16)", "20% tip on 45", "5 ft 3 in in cm", "how many oz in a pound", "what is 15% of 80 please", "can you calculate 2+2", "hey loon what's 2+2, thanks!" and "convert 5 miles to kilometers please".

As a user, the calculator was solid on the sums themselves. The annoying part was manners. Adding "please", "can you", "hey loon" or ", thanks" to a sum sent it to the language model, which is slower and can get the number wrong.

Fixed: calc now uses the shared `stripPoliteness` from brain/commands.js before matching. Test added in test/brain.test.js.

Left for later: "thx" and "tell me 5 times 5" still miss. Spelled-out numbers ("five plus five", "1 million times 3"), implicit multiplication like "3(4+1)", "1 ton to kg", area units and currency are not handled. "1,000 + 2,500" echoes the expression as "1000 + 2500". Exact results such as "12 inches is about 1 feet" say "about". The 5 failures in `npm test` are the WordNet and demo ones from the sandbox install and fail the same way without this change.

## 2026-11-24 — history (nineteenth pass)

Tried 30 phrasings such as "history docker", "find my chat about docker", "wat did i ask", "recall", "repeat my last question", "what did you tell me earlier", "last conversation" and "hisotry".

As a user, "find my chat about docker" was read as a file search, so Loon offered to look for files named "chat about docker". "history docker" went to the model, which cannot see my history.

Fixed: parseCommand now reads "find/search for/pull up my (or our) chats, conversations, questions or searches about X" and "history X" as a history search. "history of rome" and "find my chat app" keep their old meaning. Tests added in test/assistant.test.js and checked to fail before the change.

Left for later: "wat did i ask", bare "recall", "what did you tell me earlier", "what did I say earlier", "repeat my last question", "continue our chat about X" and "last conversation" still reach the model. The 5 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-11-24 — writing tools, typed edits with a closing thanks (fourteenth pass)

Tried 64 typed edit asks such as "make it shorter thanks", "fix my grammar thx", "shorter please!", "make it professional lol", "mke it shorter", "soften the tone", "make it longer", "draft a reply to this email" and "friendlier tone".

As a user, the fixed edits worked until I added a closing "thanks", "thank you", "thx" or "lol". They then went to the language model as free questions, which is slower and skips the cached edit. "shorter please!" failed the same way because the exclamation mark left a space before "please". "define this thx" tried to define the words "this thx".

Fixed: the shared normalize in brain/intents.js now trims first and then drops any run of trailing please, pls, plz, loon, thanks, thank you, thx and lol. Test added in test/voice.test.js and checked to fail before the change.

Left for later: "friendlier tone", "warmer tone" and "a more professional tone" still reach the model. So do "make it longer", "expand this", "soften the tone", "make it more confident", "make it punchier", "mke it shorter" and "too long, cut it down". Reply drafting asks pass as questions. The 5 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-11-24 — page kinds, lab portals and payment pages (fourteenth pass)

Tried the gaps left by the last page kinds pass, with lab and patient portals, Stripe pay and billing pages, and card forms that only have an expiry box.

As a user, the worst miss was a lab results portal (labcorp, Quest) being read as an ordinary page, and a card form where the only recognizable field is `expiry` or `exp_date`.

Fixed: pay.stripe.com, billing.stripe.com, labcorp.com and questdiagnostics.com are on the sensitive list, and the card field check accepts the names expiry, exp_date and expiration. Test added in test/browser.test.js and checked to fail before the change.

Left for later: other health portals (for example regional hospital systems) are only caught by a password field. The 5 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-11-24 — settings UI, reply style feedback (fifteenth pass)

Tried 27 style requests such as "reset style", "be chill", "talk normally", "chill out", "go back to playful", "normal tone", "too wordy tbh", "reply in español" and "ELI5".

As a user, once I had turned the cat plain and short there was no spoken way back. "reset style", "go back to playful", "talk normally" and "be chill" all went to the model, which chatted about it while the setting stayed. A trailing "tbh" also broke "too wordy tbh".

Fixed: parseFeedback in brain/personal.js now reads "reset style", "reset replies" and similar as a reset of length, tone and emoji. It reads "be chill", "chill out", "talk normally", "normal tone" and "go back to playful" as the playful tone, and ignores "tbh", "honestly" and "lol". A bare "reset" is left alone on purpose. Test added in test/personal.test.js and checked to fail before the change.

Left for later: "reply in español" (language names in other languages), "ELI5" and bullet point requests have no rule. The 5 failing tests in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-11-24 — developer help, error table (twentieth pass)

Tried 90 pasted errors across JavaScript, Python, Java and Spring, Git, Rust, Go, Docker, Kubernetes, TLS and macOS tooling.

As a user, most were answered from the table. The common misses were the plain `! [rejected] main -> main (non-fast-forward)` line from a push (only the "failed to push some refs" line matched), Go's `x509: certificate signed by unknown authority` and Chrome's `ERR_CERT_AUTHORITY_INVALID`, Rust's `called Option::unwrap() on a None value`, React's "Objects are not valid as a React child", and macOS `xcrun: error: invalid active developer path`, which every Mac user hits after an update.

Fixed: the push rule and the certificate rule now match those lines, and there are new entries for the Rust unwrap panic, the React object child and the missing Xcode tools. Tests added in test/modes.test.js and checked to fail before the change.

Left for later: Spring's HikariPool timeout and the Whitelabel error page, SQL "Unknown column", detached HEAD, TS7006 implicit any, Go deadlock, C++ "undefined reference" and "not declared in this scope", `Invalid or unexpected token`, the GitHub password authentication removal, gyp build errors and Puppeteer launch failures still go to the model. The 5 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-11-24 — open and launch commands (tenth pass)

Tried 66 phrasings such as "open vscode", "open task manager", "open cmd", "open reddit", "open twitter", "open amazon", "open notepad", "open control panel", "open teams" and "open the app store".

As a user, "open reddit", "open twitter" and "open amazon" showed a confirm card to launch an app with that name, which does not exist on a Mac, so it failed only after I pressed confirm. Windows habits such as "open task manager", "open cmd", "open notepad" and "open control panel" did the same.

Fixed: reddit, twitter, instagram, facebook, linkedin, amazon and wikipedia now open their website. Task manager, cmd, command prompt, explorer, control panel and notepad map to Activity Monitor, Terminal, Finder, System Settings and TextEdit. Test added in test/assistant.test.js.

Left for later: "open music" opens the Music folder, where most Mac users mean the Music app. "open vscode" style names such as "open code" and "open vs" still offer an app with that exact name. `npm test` shows the same 5 WordNet and demo failures as main in this sandbox.

## 2026-11-24 — food and menu (twenty-second pass)

Tried 48 dish names such as "Vegan Bacon Cheeseburger", "Vegan Caesar Salad", "Plant Based Chicken Sandwich", "Vegan BLT", "Vegan Mapo Tofu", "Eel Roll", "Falafel Wrap", "Egg Fried Rice" and "Beyond Burger".

As a user, the worst problem was that dishes the menu itself calls vegan were hidden from the vegetarian filter because a classic meat word sits in the name. "Plant Based Chicken Sandwich" also listed chicken as its protein. "Eel Roll" was counted as vegetarian.

Fixed: brain/food.js now treats a name containing "vegan" or "plant based" as vegetarian and drops meat and fish from its protein list. Eel is on the meat list. Test added in test/modes.test.js.

Left for later: "Pho Chay", "Caesar-style Kale Salad" and "Tempeh Reuben" are still read as meat. The 5 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-11-24 — routines (fifth pass)

Tried 26 routine inputs such as "every weekday at 8:30 am remind me to take meds", "every 2 weeks on friday…", "EVERY DAY AT 9AM…", "every day at 25:00…", "on the first of every month remind me to pay rent", plus 15 routine commands such as "clear routines", "unschedule stretch" and "skip stretch today".

As a user, most phrasings worked. The bad one was "on the first of every month remind me to pay rent". Loon scheduled it for today's date (the 24th) and put "The first of remind me to…" in the message. "Every month on the fifteenth" did the same, and "every first of the month" got no schedule at all.

Fixed: brain/routines.js now reads day-of-month words ("first" to "thirty-first") in "the first of every month", "every first of the month" and "every month on the fifteenth" as that day. Test added in test/routines.test.js and checked to fail before the change.

Left for later: "9am and 5pm", "every last friday", "clear routines", "unschedule X", "never remind me to X" and "skip X today" are still not understood. "Every day remind me" makes a routine whose message is "Remind me". The 5 failures in `npm test` are the usual sandbox ones (missing WordNet data).

## 2026-11-24 — follow-up conversations, short replies inside a thread (eighteenth pass)

Tried 58 short follow-ups after an answer, such as "shorter", "why", "go on", "yes", "tl;dr", "eli5", "in spanish", "copy that", "save that", "stop" and "remind me about this tomorrow".

As a user, almost all of them correctly go to the model with the thread as context, and "thanks" and "never mind" are instant. The one clear failure was "remind me about this tomorrow", which made a reminder titled "this". When it fires the reminder says nothing.

Fixed: a reminder whose task is only "this", "that" or "it" is now titled "Reminder", the same as "remind me on friday". Test added in test/assistant.test.js and checked to fail before the change.

Left for later: "copy that", "save that", "read that out loud" and "stop" are not commands, so they reach the model, which cannot copy, save or speak. Loon should offer the Copy and Save buttons from the answer instead. A reminder about "this" cannot yet carry the text of the last answer. A bare "later" mid-thread gets the goodnight reply.

## 2026-11-25 — translation and definitions (twentieth pass)

Tried 37 typed dictionary questions such as "define ephemeral", "whats the meaning of ephemeral", "ephemeral meaning?", "what does 'ephemeral' mean in english", "dEfInE EPHEMERAL!!", "define machine learning" and "explain the word ephemeral", then 20 inflected words through the WordNet lookup.

As a user, the question parsing held up. The lookup failed on plural forms. "tomatoes" and "knives" found nothing and went on to the model, because the rules never tried dropping "es" after "o" and turned "ves" only into "f", so "knives" became "knif".

Fixed: the word forms tried by the dictionary now include "-oes" to the base, "-ves" to both "f" and "fe", and a trailing 's. Test added in test/brain.test.js and checked to fail before the change.

Left for later: "dogs'" still finds nothing. "ran" shows the baseball noun before the verb. "what's ephemeral" and "what does ASAP stand for" go to the model, which is fine. `npm test` passes fully here once the wordpos index is built with `node tools/stat.js --no-stats index.adv index.adj index.verb index.noun` inside node_modules/wordpos.

## 2026-11-25 — reminders, timers and focus (twentieth pass)

Tried 57 phrasings such as "remind me at midnight to sleep", "set alarm for 6:30am", "timer for half an hour", "remind me in a couple of hours to stretch", "remind me on feb 30", "remind me the day after tomorrow", "focus 90" and "remind me on the 3rd of march to renew".

As a user, nearly everything worked. "remind me on the 3rd of march to renew" made a reminder titled "the to renew", and "the 15th of December" did the same. The date was right but the title was wrong on the confirm card.

Fixed: dayOfMonth now drops "the" in front of "3rd of march" and lets the date reader take the rest. Test added in test/assistant.test.js and checked to fail before the change.

Left for later: "remind me to take meds at 8am and 8pm" keeps only 8am and leaves "and 8pm" in the title. "snooze 10 minutes" and "cancel my timer" are not matched. "remind me later" and "in a bit" give a reminder with no time, and "remind me in 20 to call" guesses minutes. An emoji prefix such as "⏰ remind me at 3" is not parsed. The 5 failures in `npm test` are the WordNet and demo ones from the sandbox install.

## 2026-11-25 — shopping and unit price (twenty-second pass)

Tried 31 size strings, 14 price strings and four small product lists through analyze and verdict. Sizes such as pint, dozen, sheets, "500 gr", "half gallon" and "Pack of 6" all read correctly now.

As a user, the worst problem was a confident claim with no data behind it. When no size could be read (two "Widget" products) the cat said the cheapest one was "the cheapest and the best value. Easy choice", even for a 2.1 star item with 3 reviews. When only one product had a readable size it said that product "wins per 100 g, but it's close", although nothing was compared.

Fixed: verdict now says it cannot rank value when fewer than two products have comparable sizes, and gives only the cheapest sticker price. Test added in test/modes.test.js and checked to fail before the change.

Left for later: price ranges ("$5.00 - $7.00" reads as 5), "Was $20 Now $15" is read correctly but "$19.99 $24.99" assumes the first is the sale price. The 5 failures in `npm test` are the WordNet and demo ones from the sandbox install.

## 2026-11-25 — selection chips and classification (nineteenth pass)

Tried 80 selections such as "10:30 AM", "v1.2.3", "#ff0000", "README.md", "node.js", "Q3 2025", "O(n log n)", "git@github.com:a/b.git", Arabic and Cyrillic words, "¿Qué?" and single keywords like "return".

As a user, the clear misses were things that are not words but still offered Define. A clock time ("10:30 AM"), a version ("v1.2.3"), a colour code ("#ff0000") and a plain file name ("README.md") were all classed as a word.

Fixed: these four shapes now count as not a word to look up, so the bubble offers Explain. "node.js", "AM" and ordinary words stay words. Test added in test/browser.test.js and checked to fail before the change.

Left for later: "Warning: unused variable" is a word while the lowercase form is a sentence. "@username", "#hashtag", "3 apples" and "Q3 2025" still get Define. "git@github.com:a/b.git" is a sentence, which is fine. The 5 failures in `npm test` are the WordNet and demo ones from the sandbox install.

## 2026-11-25 — memory commands (ninth pass)

Tried 40 phrasings such as "remember that I'm vegetarian", "keep in mind I'm on a budget", "forget my name", "forget that you remembered that", "clear my memory", "remove my name from memory" and "remember everything I say".

As a user, "remember everything I say" saved a memory with that exact text, so Loon would confirm a promise it cannot keep. "remove my name from memory" and "delete everything from memory" were not understood and went to the model, which might claim it had done it.

Fixed: "remove or delete X from memory" now forgets X, "delete everything from memory" is a wipe request, and "remember everything I say" saves nothing. Test added in test/assistant.test.js.

Left for later: "remmeber" typos are not matched. "save this to memory" and "undo that" are not matched. "forget me" and "forget the last thing" search memories for those words, which finds nothing useful. The 5 failures in `npm test` are the WordNet and demo ones from the sandbox install.

## 2026-11-25 — developer help, JSON to DTO, Kotlin names (seventeenth pass)

Tried 8 pastes with hyphen and snake_case keys, Kotlin and Java keywords as keys, a 20 digit integer, nested arrays with nulls and ISO dates, in Java, TypeScript and Kotlin.

As a user, the Kotlin output was the problem. `first-name` became `firstName` and `user_id` became `userID` with nothing linking them back to the JSON, so Spring Boot would leave those fields null. Keys such as `class` or `val` were renamed to `rootClass` and `rootVal` the same way. Java and TypeScript already handled this.

Fixed: when a Kotlin paste has a key that is not plain camelCase, or is a Kotlin keyword, brain/devtools.js now asks quicktype for Jackson annotations and trims its mapper and converter boilerplate, so the answer is the annotated data classes plus one import. Plain camelCase pastes are unchanged. Test added in test/modes.test.js.

Left for later: a 20 digit integer is still typed as a double (Java) or number (TypeScript), which loses precision. Kotlin Jackson output marks every field `required=true`. The 5 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-11-25 — onboarding first run, "not allergic" and condition names (eighteenth pass)

Tried 38 answers for the name, allergy and interest boxes, such as "it's me, Kai", "kai the cat", "Mr. Anderson", "celiac", "lactose", "coeliac disease", "not allergic", "tree nuts (anaphylaxis)" and "ML/AI".

As a user, the worst problem was a reversed meaning. Typing "not allergic" saved "I'm allergic to not allergic", and Loon would then act on a wrong medical fact. "it's me, Kai" saved "Call me me". "lactose" was saved as an allergy and "celiac" as "allergic to celiac".

Fixed: the no-answer rule in brain/personal.js now accepts "not allergic" and "I'm not allergic". The name reader drops "it's me", "this is me" and "that's me". A bare "lactose" is stored as an intolerance and "celiac" or "coeliac disease" as "I avoid gluten (celiac)". Test added in test/personal.test.js and checked to fail before the change.

Left for later: "nobody", "me" and "anonymous" are saved as names. "Peanut allergy" keeps the singular "Peanut". "tree nuts (anaphylaxis)" keeps the bracket note. The 5 failures in `npm test` are the WordNet and demo ones from the sandbox install.

## 2026-11-25 — voice intents, stop, simple terms and stack traces (sixteenth pass)

Tried 46 spoken phrasings such as "tldr", "explain it like I'm five", "make it sound nicer", "stop listening", "explain in simple terms", "explain this stack trace", "what does this exception mean", "is this a good deal" and "make it longer".

As a user, the worst problem was that "stop listening" was sent to the model as a question. "explain in simple terms" and "explain this stack trace" also missed the templates, so they used a model call and had no selection check.

Fixed: "stop listening" is a stop word, "explain simply" (and so "explain in simple terms") maps to simplify, and the error template accepts stack trace, traceback and exception. Test added in test/voice.test.js and checked to fail before the change.

Left for later: "make it longer", "expand this", "turn this into bullets", "what language is this", "read this out loud", "save this to notes", "which is the healthiest" and "is this a good deal" still go to the model as free questions. There is no longer or bullets edit chip yet.

## 2026-11-25 — writing tools, bare tone asks (fifteenth pass)

Tried 31 typed edit asks such as "friendlier tone", "a more professional tone", "make it longer", "expand this", "soften the tone", "make it punchier", "rewrite in a friendly tone", "shorten it a lot", "too long, cut it down" and "less stiff".

As a user, the short tone phrases I would type or say first ("friendlier tone", "warmer tone", "a more professional tone") went to the model as free questions with no selection check. "rewrite in a friendly tone" failed too because the warmer template needed "this", "that" or "it".

Fixed: the warmer, professional and casual templates in brain/intents.js accept a bare "tone" phrase, and the warmer rewrite template accepts a missing pronoun. Test added in test/voice.test.js and checked to fail before the change.

Left for later: "make it longer", "expand this", "soften the tone", "make it more confident", "make it punchier", "make it more direct", "less stiff", "shorten it a lot" and "too long, cut it down" still reach the model. They need new tasks (longer, direct) rather than regex changes. The 5 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-11-25 — memory and privacy, redaction (twentieth pass)

Tried 66 lines such as cards, SSNs, env lines, URLs with tokens, "pass is" and "password to the router is" phrasings, door and alarm codes, and login pairs.

As a user, two ordinary phrasings leaked. "the wifi pass is Sunshine99" went through unredacted because only "password" and "pin" were matched before "is". "the password to the router is admin1234" leaked too, since the "password for X" rule did not accept "to".

Fixed: the "pass is / was / to" rule accepts "pass", and the "password for X" rule accepts "to". Both still need a digit in the value, so "pass is the word" and "password to log in" stay readable. Test added in test/browser.test.js and checked to fail before the change.

Left for later: "my login is bob password Spring2024!" and "password Spring2024!" with no separator, "my passwords are abc123 and def456", and "Security code: 123" (three digits) are not redacted. Emails and phone numbers are not redacted by design. The 5 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-11-25 — typed questions and instant answers, logs (twenty-first pass)

Tried 30 maths phrasings such as "what is 15% of 240", "240 + 15%", "half of 15", "7!", "$20 * 1.08", "how many ml in a cup", "10 mph to kph", "log 100" and "pi * 2". I also ran 30 recurring-routine phrasings ("every weekday at 9am summarize my notes", "twice a day remind me to stretch", "every monday and thursday at 7:30") and found them all parsed correctly or refused on purpose.

As a user, the one gap was "log 100" and "ln 10". They went to the language model, which is poor at numbers.

Fixed: brain/calc.js answers log (base 10) and ln, and says plainly that zero has no log. Test added in test/brain.test.js.

Left for later: "pi * 2", "1e3 * 2", "20% of 50% of 100" and "3 dozen eggs times 4" still reach the model. "every morning and evening take pills" keeps one time and asks on the confirm card. The 5 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-11-25 — history (twentieth pass)

Tried 30 phrasings such as "wat did i ask", "recall", "what did you tell me earlier", "what did I say earlier", "repeat my last question", "last conversation", "show me my chats", "my previous conversation" and "pull up my last chat".

As a user, the loose ways of asking for my history went to the model, which cannot see it and might pretend to remember. Seven of the eight phrasings left over from the last history pass still missed.

Fixed: parseCommand now reads "wat/what did I ask", bare "recall", "what did I say / you tell me (earlier)", "repeat/show my last question, chat or conversation", "last conversation" and "show me my chats" as a history list. Test added in test/assistant.test.js and checked to fail before the change.

Left for later: "my previous conversation" and "what was the last thing you told me" still reach the model, and "continue our chat about X" has no continue action from typed text. "find that thing I asked about earlier" is treated as a file search. The 5 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-11-26 — routines, day ranges (sixth pass)

Tried 24 routine inputs such as "every monday to friday at 8 remind me to commute", "mon-fri at 9 remind me to log hours", "every monday through thursday…", "every day at 9am for 5 days…", "twice a day…" and "every weekend…", plus 10 routine commands.

As a user, "every monday to friday at 8" was the bad one. Loon made a routine for Monday only and put "Friday remind me to commute" in the message. "mon-fri at 9 remind me…" was not recognised at all.

Fixed: brain/routines.js now reads day ranges ("mon-fri", "monday to friday", "monday through thursday", also across the weekend like "friday to monday") as every day between the two ends. Test added in test/routines.test.js and checked to fail before the change.

Left for later: "for 5 days" and "until friday" limits are not supported, so the card shows the whole phrase as the message and is marked as not understood. "show reminders", "clear routines", "unschedule X", "never remind me to X" and "skip X today" are still not understood. The 5 failures in `npm test` are the usual sandbox ones (missing WordNet data).

## 2026-11-26 — page kinds, sensitive hosts (eighteenth pass)

Tried 55 hostnames through detectPage with a plain page body, mixing banks, brokers, password managers, health sites, HR tools, crypto sites and ordinary sites.

As a user, the worst misses were private sites treated as ordinary pages, so Loon would be willing to read them. Crypto exchanges and wallets (crypto.com, gemini.com, metamask.io, ledger.com), Workday and ADP payroll portals, Doctolib, eToro, BNP Paribas, Mercury and Gusto all came back as "other".

Fixed: those hosts are now in the sensitive domain list in extension/lib/page-kind.js. Test added in test/browser.test.js and checked to fail before the change.

Left for later: a general rule for hosts that start with "login", "secure" or "my" is not added, because it would catch shops. Hospital and pharmacy sites (walgreens.com, cvs.com) stay ordinary pages because most visits are shopping. The 5 failures in `npm test` are the usual sandbox ones (missing WordNet data).

## 2026-11-26 — open and launch commands (eleventh pass)

Tried 75 phrasings such as "open system settings", "open code", "open vs", "open github", "open chatgpt", "open google", "open yt", "open insta", "open stackoverflow", "open chrome browser" and "open wifi settings".

As a user, "open system settings" did nothing and went to the chat, because the rule for panes like "wifi settings" also caught the real app name. "open code" and "open vs" offered an app with that exact name. Web-only names such as github, chatgpt, google, twitch, tiktok and ebay showed a confirm card for an app that does not exist.

Fixed: "system settings" opens System Settings, "code" and "vs" open Visual Studio Code, and the web-only names above (plus yt, fb, ig, insta and wiki) open their website. Test added in test/assistant.test.js.

Left for later: "open chrome browser", "open the browser", "open google meet" and "open drive" still offer an app with that exact name. "open music" still opens the Music folder. `npm test` shows the same 5 WordNet and demo failures as main in this sandbox.

## 2026-11-26 — follow-up conversations, thanks and praise wording (nineteenth pass)

Tried 43 short replies inside a thread, such as "thank u so much!!", "ty loon!", "thanks man", "ur the best", "i love you", "ok that makes sense", "sry", "kthxbye", "meow" and "thanks! bye".

As a user, most were instant, but "thanks man", "thanks buddy", "ur the best", "i love you", "ok that makes sense" and "sry" went to the language model for a slow, wordy reply to a simple kind word.

Fixed: the thanks rule accepts man, buddy, bro, friend and pal at the end, the praise rule accepts "ur" and "i love you", the acknowledgement rule accepts "that makes sense", and the apology rule accepts "sry". Test added in test/brain.test.js and checked to fail before the change.

Left for later: "kthxbye", "my b", "meow", "purr" and a thanks with a mid-sentence goodbye ("thanks! bye") still go to the model. The 5 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-11-26 — food and menu (twenty-third pass)

Tried 50 dish names such as "Pho Chay", "Tempeh Reuben", "Ramen", "Miso Ramen", "Steamed Dumplings", "Saag Paneer", "Egg Drop Soup" and "Fish Tacos".

As a user, the worst problem was a wrong vegetarian answer. Plain "Ramen" and "Miso Ramen" were listed as likely vegetarian although ramen broth and toppings usually hold pork. "Pho Chay" (vegetarian pho) and "Tempeh Reuben" were hidden from the vegetarian list.

Fixed: brain/food.js treats ramen as a meat dish unless a veggie word comes before it, reads "chay" as a vegan marker, and lets tempeh, seitan and reuben count as meat-free wording. Test added in test/modes.test.js and checked to fail before the change.

Left for later: "Hot and Sour Soup" and "Kimchi Fried Rice" are listed as vegetarian although the broth or the kimchi often has pork or fish sauce. The 5 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-11-26 — developer help, error table (twenty-first pass)

Tried 51 real error messages from Node, Python, Java and Spring, Rust, Go, git, Docker, npm, ssh and databases.

As a user, 44 were answered from the table. The ones I would hit on my own Mac and Spring projects were missed. The standard Spring Boot "APPLICATION FAILED TO START ... required a bean of type" report, "password authentication failed" from Postgres, and "xcode-select: error: command line tools are not installed" all went to the model.

Fixed: brain/errors.js reads the Spring startup report as a missing bean, treats Postgres password failures as a database login problem (the Postgres connection rule no longer grabs them first), and the Xcode rule also covers the xcode-select wording. Test added in test/modes.test.js and checked to fail before the change.

Left for later: C++ "'iostream' file not found" and "undefined reference to", "Could not build wheels for", "Unable to locate package" and "Could not find or load main class" are still not in the table. Other "APPLICATION FAILED TO START" causes (datasource, port) rely on their own rules. The 5 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-11-26 — settings UI, reply style feedback (sixteenth pass)

Tried 36 style requests such as "ELI5", "use bullet points", "stop being so playful", "don't be so wordy", "answers in german pls", "reply in español", "be nicer" and "english only".

As a user, three natural phrasings went to the model and left the setting unchanged. "stop being so playful" and "don't be so wordy" are the obvious way to say what the settings already offer. "answers in german pls" missed because only "reply in" and "answer in" were known.

Fixed: parseFeedback in brain/personal.js now reads "stop being so playful, silly or cute" as the plain tone, "don't be so wordy, chatty or verbose" as short replies, and "answers in X" or "replies in X" as a reply language. Test added in test/personal.test.js.

Left for later: "reply in español" (language names in other languages), "ELI5", bullet point requests and "be nicer" have no rule. The 5 failing tests in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-11-26 — writing and edit asks by voice and typed, find bugs (seventeenth pass)

Tried 61 short asks about a selection such as "fix grammer", "tldr", "ELI5", "make it a bit shorter", "could you please proofread this for me", "say it nicer", "clean this up", "make it polite", "find bugs" and "any bugs?".

As a user, nearly every edit phrasing already reached the right chip task. The one wrong result was "find bugs" and "find bugs in this code". They were read as a file search for the word "bugs", so a developer who selected code got a file search card instead of a review.

Fixed: the find_bug template in brain/intents.js accepts "find bugs" with or without "in this (code)", and "any bugs" or "are there any bugs". Test added in test/voice.test.js and checked to fail before the change.

Left for later: "summary", "sum up", "clearer", "summarize in one sentence", "simplify this for a child" and "why is this broken" still go to the model as free questions, which is fine but slower. The 5 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-11-26 — translation and definitions, synonyms (twenty-first pass)

Tried 39 typed asks such as "define serendipity", "another word for big", "opposite of hot", "synonyms for angry", "defin ephemeral", "what does bonjour mean", "translate hello to spanish", "how do you say thank you in french" and "what rhymes with orange".

As a user, definitions and antonyms were instant and sensible. Synonym lists were the weak spot. "another word for big" started with "boastfully, vauntingly" because WordNet lists adverb senses first.

Fixed: brain/define.js now puts adverb senses after the other senses in a synonym list. Test updated in test/brain.test.js and checked to fail before the change.

Left for later: "another word for fast" still starts with "fasting, debauched" because the noun and satellite senses come first and WordNet has no useful frequency counts for them. "defin ephemeral" (typo), spelling, plurals, rhymes, pronunciation and "what does bonjour mean" go to the model. `npm test` passes fully here once the wordpos index is built.

## 2026-11-26 — onboarding first run, name, allergy and interest boxes (nineteenth pass)

Tried 30 names ("im ada", "Ada 🐱", "Ada (she/her)", "ada_99", "Ada & Bob"), 30 allergy answers ("eggs, dairy, & soy", "mild peanut allergy", "I don't have any", "nope") and 12 interest answers.

As a user, most of it worked. The one wrong result was a list with an ampersand after a comma. "eggs, dairy, & soy" was saved as "I'm allergic to eggs, dairy and & soy", with a stray "&" in a pinned fact.

Fixed: the list splitter in brain/personal.js now treats "," or ";" followed by "&" as one separator, for allergies and for interests. Test added in test/conversations.test.js and checked to fail before the change.

Left for later: "Ada & Bob" keeps a double space in the name, "Ada Lovelace Jr." loses its final period, "名前は李雷です" is kept whole, and "ninguna" is saved as an allergy. The 5 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-11-26 — reminders, timers and focus (twenty-first pass)

Tried 47 asks such as "remind me in half an hour", "timer 1:30", "wake me up at 7am", "remind me every weekday at 9 to standup", "turn off focus mode", "focus mode off" and "stop the focus timer".

As a user, reminders, timers and recurring routines were solid. The weak spot was getting out of focus mode. "turn off focus mode", "focus off", "disable focus mode", "exit focus mode" and "stop the focus timer" all went to the model, which could only talk about it while the cat stayed quiet. "enable focus mode" and "turn on focus mode" missed too.

Fixed: brain/commands.js reads those on and off phrasings as the focus command. The stop rule now runs before the timer rules, because "stop the focus timer" was read as a timer and dropped. Test added in test/hub.test.js.

Left for later: "remind me at 25:00 to x" makes a reminder titled "at 25:00 to x" with no time, "cancel timer", "list reminders" and "snooze 10 min" have no command, and "focus until 3pm" goes to the model. The 5 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-11-26 — routines, monthly and wording checks (seventh pass)

Tried 31 routine inputs such as "every morning remind me to stretch", "every 2 weeks on friday submit timesheet", "first monday of every month at 10 call mom", "every day at 9am and 9pm take pills", "every wknd at 10 laundry" and "every day at 9 until friday stretch".

As a user, most phrasings gave a sensible schedule. The bad one was "first monday of every month at 10 call mom". Loon made a routine for the 26th of every month (today's date) with the message "First monday of call mom", and the card looked fine.

Fixed: brain/routines.js now declines "first monday of every month", "last friday of each month" and similar, the same way it already declines "every 3rd thursday". The card then shows the routine as not understood. Test added in test/routines.test.js and checked to fail before the change.

Left for later: "all weekdays at 9 standup" keeps "All" in the message, "evry monday" (typo), "every wknd" and "every day at 9am and 9pm" are not understood at all, and "for 5 days" or "until friday" limits are still part of the message. The 5 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-11-27 — memory commands (tenth pass)

Tried 36 phrasings such as "remember that my wifi password is hunter22", "forget me", "forget the last thing", "forget everything about me", "save this to memory: I hate cilantro", "rememeber I like tea" and "memorize that my cat is called Loon".

As a user, "forget everything about me" searched memories for the word "me", found nothing and said "I didn't have anything like that saved". It sounds like Loon forgot me and kept nothing, which is not what happened. Secrets in "remember" are already refused by the action, which I checked.

Fixed: "forget everything about me" and "forget all about myself" are now a wipe request, so Loon points to Settings → Memory. Test added in test/assistant.test.js.

Left for later: "rememeber" typos, "save that", "forget me" and "forget the last thing" are still not understood and search memories for those words. The 5 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-11-27 — developer help, JSON to DTO, Kotlin required fields (eighteenth pass)

Tried 20 pastes in Java, Kotlin and TypeScript, including nested objects, arrays of objects with optional keys, keys named list, object and date, snake_case and hyphen keys, empty arrays, nulls and long numbers.

As a user, the Kotlin answer for keys such as `first-name` marked every field `required=true`. The paste is only one sample, so a real payload that leaves a field out would fail to deserialize with a Jackson error. Java and TypeScript outputs looked right.

Fixed: brain/devtools.js now drops `required=true` from the Kotlin Jackson annotations. Test extended in test/modes.test.js.

Left for later: a 20 digit integer is still typed as double or number. A key named `date` makes a class called Date with no import note. The 5 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-11-27 — shopping and unit price (twenty-third pass)

Tried 40 size strings and 20 price strings, including "500g x 2", "1,5 l", "8.5 oz/241 g", "Net Wt 1 lb 2 oz (510g)", "½ lb", "$5.00 - $7.00" and "2 for $5".

As a user, the one clear miss was a size written with a fraction character. "½ lb" gave no size at all, so that product dropped out of the unit price ranking, and "1½ lb" would have been read as a pound at best.

Fixed: parseQuantity now turns ½, ¼, ¾, ⅓ and ⅔ into numbers, with an optional whole number in front. Test added in test/modes.test.js and checked to fail before the change.

Left for later: a price range ("$5.00 - $7.00") reads as 5, "$0.00" becomes a price of 0 that would win every value ranking, "Buy 2 get 1 free $6" reads as 2, and "20 count 1.5 oz bars" counts one bar. The 5 failures in `npm test` are the WordNet and demo ones from the sandbox install.

## 2026-11-27 — typed questions and instant answers (twenty-second pass)

Tried about 90 typed questions across maths, conversions, clock, date and day questions, "days until" forms and small talk, run through the resolver with a model that throws if it is called.

As a user, the one wrong answer was "what day was it yesterday", which said "Yesterday is Thursday". A bare "what was yesterday" also went to the model, which cannot know the date.

Fixed: yesterday answers now use the past tense, and "what was yesterday" and "what is tomorrow" are answered by code. Test added in test/brain.test.js, and the old "Yesterday is" expectation became "Yesterday was". The new test failed before the change.

Left for later: "what week is it", "how many days are left in the year or month", "what time will it be in 3 hours", "how long until midnight", "time difference between london and tokyo" and "is it the weekend" all go to the model. Calc does not know pi, e, sin or cos. The 5 failures in `npm test` are the WordNet and demo ones from the sandbox install.

## 2026-11-27 — selection chips and classification (twentieth pass)

Tried 70 selections such as "$19.99", "google.com", "localhost:3000", "github.com/foo/bar", "@elonmusk", "5 kg", "C++", "São Paulo", "ok 👍", Arabic, Korean and Cyrillic words, and short code lines.

As a user, a bare web address was treated as a word. Selecting "google.com" or "localhost:3000" offered Define, while "https://google.com" correctly offered Explain.

Fixed: extension/lib/classify.js now counts a bare domain with a common ending, with an optional port or path, and "localhost", as not a word to look up. "node.js" and "Next.js" stay words. Test extended in test/browser.test.js and checked to fail before the change.

Left for later: "@handle", "#hashtag", "5 kg" and "Nov 27" still offer Define. The 5 failures in `npm test` are the WordNet and demo ones from the sandbox install.

## 2026-11-27 — history (twenty-first pass)

Tried 30 phrasings such as "delete my chats", "look at my past questions", "show my chat history from last week", "show me everything i asked today", "what was my first question" and "continue our chat about docker".

As a user, the worst miss was "delete my chats", which went to the model and might claim it had deleted them. Several loose ways of listing history also missed.

Fixed: "delete/clear/wipe my chats, conversations, searches or questions" now wipes history like "clear history". "look at/go through my past questions", "show my chat history from last week" and "show me everything I asked (today)" now list history. Test added in test/assistant.test.js and checked to fail before the change.

Left for later: "what was the last thing you told me", "what was my first question" and "continue our chat about X" still reach the model. The 5 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-11-27 — writing tools by voice and typed edits (eighteenth pass)

Tried 38 short asks about a selection such as "sum up", "summary", "clearer", "make it longer", "expand this", "make it funnier", "soften this", "turn this into bullets", "reply to this", "undo" and "another version".

As a user, most of these reach the model with the selection attached, which works but is slower. The clear misses were "sum up", "summary" and "a quick summary", which have one obvious meaning, and a bare "clearer", while "make it clearer" already worked.

Fixed: the summarize and rewrite templates in brain/intents.js now accept those bare forms. Test added in test/voice.test.js and checked to fail before the change.

Left for later: "make it longer", "expand this", "make it funnier", "soften this", "turn this into bullets" and "simplify this for a child" have no chip task, so they go to the model. "undo" and "another version" have no memory of the last edit. The 5 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-11-27 — memory and privacy, redaction (twenty-first pass)

Tried 24 lines such as "password Spring2024!", "my login is bob password Spring2024!", "Security code: 123", cards with cvv, SSNs with spaces, wifi passwords, verification codes, IBANs and German and Spanish password labels.

As a user, two lines leaked. A password written with no "is" or colon ("password Spring2024!") went to the model untouched, and so did a three digit card security code written as "Security code: 123", because the account rule needs four characters.

Fixed: a new rule hides a word after "password", "passwd" or "passcode" when it has both letters and a digit and is at least six characters, and the cvv rule now accepts "security code" with a colon. Test added in test/browser.test.js and checked to fail before the change. "password manager1" is now hidden too, which errs on the safe side.

Left for later: "my passwords are abc123 and def456", multi-word passphrases (only the first word of "wifi password: correct horse battery" is hidden) and "login with bob and Spring2024!" are still not redacted. The 5 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-11-27 — voice intents, code and page asks (seventeenth pass)

Tried 40 spoken phrasings such as "what does this function do", "explain this like I'm five years old", "give me a summary of this page", "go quiet", "read this out loud", "save this to notes" and "which one is the healthiest".

As a user, the worst problem was that code asks about a function, method or script missed the explain-code template and went to the model as a free question with no selection check. "Five years old" missed the simplify template, and "give me a summary of this page" did not run the page summary.

Fixed: the explain-code template accepts function, method, class, snippet and script, the simplify template accepts "five years old", and the page summary template accepts "give me a summary of this page". Test added in test/voice.test.js and checked to fail before the change.

Left for later: "what does this word mean", "which one is the healthiest", "read this out loud", "save this to notes", "summarize this in one sentence" and "turn this into a checklist" still go to the model. The last one is ambiguous between a selection and the page. `npm test` still shows the 5 WordNet and demo failures from the sandbox install.

## 2026-11-27 — open and launch commands (twelfth pass)

Tried 40 phrasings such as "open chrome browser", "open the browser", "open google meet", "open drive", "open music", "open my downloads", "open safari please", "open zoom" and "open figma".

As a user, "open chrome browser" offered an app with that exact name, which macOS does not know. "open google meet" and "open drive" offered apps that do not exist, and "open music" opened the Music folder when most people mean the app.

Fixed: a trailing "browser" after one word is dropped, "google meet", "drive", "google sheets", "google slides" and "google photos" open their websites, and a bare "music" opens the Music app while "music folder" still opens the folder. Test added in test/assistant.test.js.

Left for later: "open the browser" still offers an app called "browser", since Loon does not know the default browser. `npm test` shows the same 5 WordNet and demo failures as main in this sandbox.

## 2026-11-27 — developer help, error table (twenty-second pass)

Tried 30 pasted errors from Node, Python, Java, Rust, C and C++, apt, pip, npm, git, Docker and the browser console.

As a user, 26 were answered from the table. The four misses were all items an earlier pass listed as left for later and would hit a Mac or Linux user setting up tools. "E: Unable to locate package", "fatal error: 'iostream' file not found", "undefined reference to" and "Could not build wheels for" went to the model.

Fixed: brain/errors.js has new entries for a missing apt package, a missing C or C++ header (with the Xcode tools hint for Macs), linker errors and failed pip builds. Test added in test/modes.test.js and checked to fail before the change.

Left for later: other Docker and apt failures such as "Could not get lock" are not in the table. The 5 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-11-27 — selection chips and classification (twenty-first pass)

Tried 65 selections such as prices, dates, emoji, paths, IPs, short error names, shell lines, SQL, CJK text and ellipsis sentences.

As a user, a few error messages I would select got the Define chip instead of the error chips. "Cannot find symbol", "command not found: foo", "Error 404" and "ERR_CONNECTION_REFUSED" were treated as plain words. "Wait... what?" counted as three sentences and became a paragraph.

Fixed: those error names are now recognised as errors in extension/lib/classify.js, and an ellipsis no longer counts as a sentence end. Test added in test/browser.test.js and checked to fail before the change.

Left for later: "what is this" without a question mark still gets Define, and "Jan 5, 2025" and "10 kg" get Define. The 5 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-11-28 — follow-up conversations, copy, save and read aloud (twentieth pass)

Tried 30 short follow-ups such as "copy that", "can you copy this?", "save it to notes", "copy to clipboard", "read that out loud", "save money on groceries", "shorter", "why" and "tl;dr".

As a user, "copy that", "save that" and "read that out loud" went to the language model. It cannot copy, save or speak, so it could say "done" and do nothing. This was listed under left for later in two earlier entries.

Fixed: a new instant rule in brain/resolve.js answers those phrasings and points at the Copy button, Save to notes, Save this chat and voice replies. It works inside a thread and in a new one. "save money on groceries" still goes to the model. Test added in test/brain.test.js and checked to fail before the change.

Left for later: a bare "stop" mid-answer and "email that to me" still reach the model. The 5 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-11-28 — writing tools, fix grammar (twelfth pass)

Tried 22 texts such as "i dont no what to do", "She dont like it", "We was late", "I would of gone", "teh quick brown fox", "Meeting tomorow morning confirmed", "Hey!! how r u??" and several Spanish, French, German and Italian lines.

As a user, "teh quick brown fox" and "Meeting tomorow morning confirmed" came back unchanged. The checker decided they were not English because they had no common word like "the" or "is", so a short English fragment with a typo got nothing.

Fixed: a text with no common English word is now only skipped when more than half of its words are misspellings to Harper, which is what Spanish, French, German and Italian look like. Test added in test/modes.test.js and checked to fail before the change.

Left for later: Spanish with a word that is also English, such as "Buenos días a todos los amigos", still passes the first check and gets mangled ("Ben's dais a to-dos"). "gud morning evryone" is still skipped. "Your right", "who's car" and "less apples then you" are not flagged. The 5 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-11-28 — onboarding first run, allergy box (twentieth pass)

Tried 33 allergy answers, 20 names and 11 interest answers, such as "nope", "nah", "no allergy", "I dont have allergies", "I don’t have any", "none that I know", "all good", "ninguna", "keine", "nuts, none", "Ada & Bob" and "名前は李雷です".

As a user, the worst problem was a pinned fact that is wrong and goes into every prompt. "nah" and "nop" were saved as "I'm allergic to nah". "I dont have allergies" became "I'm allergic to I dont have", "no allergy" became "I'm allergic to no", and "all good" and "none that I know" were saved as allergies. A curly apostrophe in "I don’t have any" had the same result.

Fixed: the shared no-answer rule in brain/personal.js now knows nah, nop, "no allergy", "I dont have allergies", "none that I know", "all good", curly apostrophes and "none" in Spanish, German, French and Italian. It also applies to the interests box. Test added in test/conversations.test.js and checked to fail before the change.

Left for later: "never" is still saved as an allergy. Names such as "no name", "anonymous" and "I would rather not say" are saved as "Call me …". "Ada & Bob" becomes "Ada  Bob" with a double space, and "名前は李雷です" is kept whole. The 5 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-11-28 — routines (eighth pass)

Tried 30 routine phrasings such as "every morning at 8 remind me to stretch", "every mon wed fri at 7:30 open mail", "twice a day remind me to take pills", "every day at 9 o'clock remind me to meditate", "all weekdays at 8" and "every last friday of the month at 3".

As a user, "every day at 9 o'clock remind me to meditate" was saved as a plain message reading "O'clock remind me to meditate", so I would get a notification with that text and no reminder. "all weekdays at 8" got a message called "All".

Fixed: parseSchedule drops "o'clock" after a number and accepts "all weekdays" and "all weekends". Test added in test/routines.test.js and checked to fail before the change.

Left for later: "every day at 7 pm tonight" keeps "Tonight" as the message. "everyday at 6" reads as 6 PM, which follows the house rule for bare hours. The 5 failures in `npm test` are the WordNet and demo ones from the sandbox install.

## 2026-11-28 — translation and definitions (twenty-second pass)

Tried 34 typed asks such as "define serendipity", "what does 'in lieu of' mean", "definition of machine learning", "opposite for hot", "words like happy", "what does ephemeral means" and "hey loon, define ubiquitous".

As a user, one and two word terms, synonyms and antonyms parsed well. A three word phrase such as "what does 'in lieu of' mean" was not read as a dictionary ask even though define() accepts three words, so it went to the model.

Fixed: dictionaryTerm in brain/define.js now accepts up to three words. Test added in test/brain.test.js and checked to fail before the change.

Left for later: "what does mean ephemeral" keeps "mean" in the term. "what is ephemeral" and "whats ephemeral" go to the model. The 5 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-11-28 — food and menu (twenty-fourth pass)

Tried 50 dish names such as "Eggs Benedict", "Pad Thai", "Clam Chowder", "Cobb Salad", "Bao Buns", "Shakshuka", "Dal Makhani" and "Chicken-free Nuggets".

As a user, the worst problem was a wrong vegetarian answer. "Eggs Benedict" was listed as likely vegetarian although it is made with ham or bacon.

Fixed: brain/food.js treats benedict as a meat dish unless a veggie word comes before it. Test added in test/modes.test.js and checked to fail before the change.

Left for later: "Pad Thai", "Pad See Ew", "Bao Buns" and "Spring Rolls" are listed as vegetarian, but they often hold shrimp, fish sauce or pork. The answer already says to ask the restaurant, so they need a deliberate "maybe" tier. The 5 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-11-28 — settings UI, reply style feedback (seventeenth pass)

Tried 62 style requests such as "emoji off", "turn off emojis", "skip the jokes", "english please", "be nicer", "ELI5", "bullet points", "just the answer", "wayyy shorter", "reply in español" and "reply in 中文".

As a user, the clearest ways to say "no emoji", "no jokes" and "back to English" were ignored and went to the model, so the setting stayed unchanged.

Fixed: parseFeedback in brain/personal.js now reads "emoji off" and "turn off emojis" as no emoji, "skip the jokes" and "cut the puns" as the plain tone, and a bare "english" or "english please" as English. Test added in test/personal.test.js and checked to fail before the change.

Left for later: "be nicer", "ELI5", bullet point requests, "just the answer", "one sentence answers", "too much text" and "wayyy shorter" have no rule. Language names in other languages are still unknown. The 5 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-11-28 — page kinds, login fields and country banks (fifteenth pass)

Tried 31 hosts and 12 form shapes, such as santander.com.br, dbs.com.sg, my.gov.au, mercadopago.com, login boxes named "pw" or "pass", and password boxes that only say so in a placeholder or an aria label.

As a user, the worst problem was that Loon did not look away on a login form whose password box is a plain text input with no telling name, for example a show-password toggle with `placeholder="Password"`. A few banks and the Australian government sign-in were also missing from the sensitive list.

Fixed: the password-name check in extension/lib/page-kind.js also matches the names "pw" and "pass", and a placeholder or aria label that contains "password". Added santander.com.br, dbs.com, dbs.com.sg, maybank2u.com.my, mufg.jp, my.gov.au and mercadopago. Test added in test/browser.test.js and checked to fail before the change.

Left for later: the host list is still fixed, so rakuten-bank.co.jp, bancodechile.cl, nhs.uk login and a password in a textarea are only caught by a field rule. The failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-11-28 — reminders, timers and focus (twenty-second pass)

Tried 34 phrasings such as "remind me in half an hour", "5 minute timer", "set alarm 6:30am", "focus for 25 minutes", "stop focus", "cancel my timer", "show my reminders", "snooze 10 minutes" and "put lunch with anna on my calendar thursday noon".

As a user, setting things worked well. The problem was managing them. "cancel my timer", "snooze 10 minutes" and "what reminders do i have" fell through to the language model, which cannot touch the Reminders app and would likely say it had cancelled or snoozed something.

Fixed: an instant answer in brain/resolve.js now says timers and reminders live in the Reminders app, that Loon cannot list, cancel or snooze them, and shows how to set a new one. A bare "stop" or "clear" is left alone. Test added in test/brain.test.js.

Left for later: Loon could answer "what reminders do i have" from the Reminders app through the existing due reminders lookup. The 5 failures in `npm test` are the WordNet and demo ones from the sandbox install.

## 2026-11-28 — history (twenty-second pass)

Tried 56 phrasings such as "past chats about rust", "what did I look up on monday", "what did I ask you about docker the other day", "what did i search for 2 days ago", "what was my first question" and "how many questions have i asked".

As a user, the worst problem was that time words other than today and yesterday became the search term. "The other day", "2 days ago" and "on monday" made the history search look for those words, so it found nothing even when the topic was in the history. "Past chats about rust" was not understood at all and went to the language model.

Fixed: recallQuery drops "the other day", "N days ago" style phrases and full weekday names, and the "past, previous, recent" history search also accepts "chats" and "conversations". Tests added in test/assistant.test.js and checked to fail before the change.

Left for later: "what was my first question", "how many questions have i asked" and "what have i been looking at" are not matched. History search still has no real date filter. The 5 failures in `npm test` are the WordNet and demo ones from the sandbox install.

## 2026-11-28 — memory commands (eleventh pass)

Tried 41 phrasings such as "remember I'm vegan 🌱", "please remember that I work nights", "forget me", "forget the last thing", "forget what I just said", "forget i said that", "stop remembering that I like tea" and "remmeber that I like tea".

As a user, "forget me" and "forget the last thing" searched memories for words that match nothing and answered "I didn't have anything like that saved". That reads as if I had no memories, which is not true.

Fixed: these vague targets now get a reply asking what to forget, with a pointer to Settings → Memory. Test added in test/assistant.test.js and checked to fail before the change.

Left for later: "remmeber" typos, "save that", "forget that" and "unremember my name" are still not understood. "what's my name" and "my name is Sam" go to the model. The 5 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-11-28 — memory and privacy, redaction (twenty-second pass)

Tried 27 snippets such as "my password is swordfish", "pw: hunter2", "cvv 123", SSNs with spaces, cards, IBANs, API keys, private key blocks, connection strings and German and Spanish password lines. Earlier left-for-later items are now covered.

As a user, the one leak was a multi-word passphrase. "passphrase: correct horse battery" became "passphrase: [redacted:secret] horse battery", so most of the secret still went to the model.

Fixed: a passphrase after a colon or equals sign is now redacted to the end of the line. Test added in test/browser.test.js. I left "passphrase is ..." and "seed phrase is ..." alone because the existing test wants "the recovery phrase is shown once" to stay readable.

Left for later: a spoken "my passphrase is correct horse battery" still leaks everything after the first word. The failures in `npm test` are the usual page kind and WordNet ones from the sandbox install.

## 2026-11-29 — developer help, error table (twenty-third pass)

Tried 65 pasted errors such as pnpm and zsh command not found, Rust borrow errors, ELIFECYCLE, segfaults, Python tracebacks, Docker socket failures, nginx bind errors, Java class version errors, git states and exit codes.

As a user, most were recognized. The worst miss was a wrong answer. "permission denied while trying to connect to the Docker daemon socket" was explained as a file permission problem, when the fix is the docker group. "Unsupported class file major version 65" (the common Java error) found nothing, and neither did the nginx "Address already in use" or "exited with code 139".

Fixed: the Docker socket message now gets the Docker entry, the port rule matches "Address already in use" in any program, the Java rule accepts "class file major version", and exit code 139 is a segmentation fault. Tests added in test/modes.test.js and checked to fail before the change.

Left for later: no entries for ERR_PNPM_PEER_DEP_ISSUES, UnhandledPromiseRejectionWarning, TS7006, "cannot pull with rebase", Gradle dependency resolution and a bare "Killed". The 5 failures in `npm test` are the WordNet and demo ones from the sandbox install.

## 2026-11-29 — typed questions and instant answers, fractions and powers (twenty-third pass)

Tried 44 typed maths and unit questions such as "what's 15% of 80", "2 + 2?!", "how many oz in a lb", "tip on $52.30 at 20%", "what is 3/4 of 100", "2 to the power 3" and "what's 5 to the 3rd power".

As a user, nearly all of them answered instantly. Three natural phrasings fell through to the model, which is slower and can get arithmetic wrong. They were "3/4 of 100", "2 to the power 3" without the word "of", and "5 to the 3rd power".

Fixed: calc now answers a fraction of a number (and says so when the fraction divides by zero) and reads "to the power N" and "to the Nth power". Tests added in test/brain.test.js and checked to fail before the change.

Left for later: "cube 3", "what's 1e3" and "15 percent of 200 plus 5" still go to the model. The 5 failures in `npm test` are the WordNet and demo ones from the sandbox install.

## 2026-11-29 — developer help, JSON to DTO, Kotlin required fields (nineteenth pass)

Tried 10 pastes in Java, Kotlin and TypeScript, including a 20 digit id, date keys, an empty array, a null field, keys such as `1st` and `my key`, upper case keys like `URL`, and arrays with optional keys.

As a user, the Kotlin answer still marked fields `required=true` when the paste had one key that needed a JSON name (`is_active`) next to plain keys (`price`, `items`). The earlier fix only removed the flag where a name was also given, so a payload that left out `price` would still fail in Jackson. Java and TypeScript outputs looked right.

Fixed: the Kotlin trim step now drops the bare `@get:JsonProperty(required=true)@field:JsonProperty(required=true)` line too. Test added in test/modes.test.js and checked to fail before the change.

Left for later: a 20 digit integer is still typed as double. The 5 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-11-29 — voice intents, notes and page asks (eighteenth pass)

Tried 48 spoken phrasings such as "note this down", "save this to notes", "read this out loud", "what's this page about", "tldr", "eli5", "translate this to spanish", "copy this" and "is this overpriced".

As a user, the worst problem was that saying "note this down" saved a note that read "down". "What's this page about" with the contraction did not run the page summary.

Fixed: the note command no longer takes "down" as the note text and accepts "note this down: buy milk". The page summary template accepts "what's this page about". Test added in test/voice.test.js and checked to fail before the change.

Left for later: "what does this word mean", "which one is the healthiest", "read this out loud", "save this to notes", "make it longer", "expand on this", "copy this", "repeat that" and "translate this to spanish" still go to the model, which cannot copy, save or read aloud and may claim it did. "can you explain this more simply" is also not matched. `npm test` still shows the 5 WordNet and demo failures from the sandbox install.

## 2026-11-29 — shopping and unit price (twenty-fourth pass)

Tried 15 price strings and 13 size strings, including "$5.00 - $7.00", "$0.00", "Buy 2 get 1 free $6", "20 count 1.5 oz bars", "18 ct 2 oz bars", "1 pint" and "3 pk 8 oz".

As a user, the worst problem was a "$0.00" placeholder listing. It was read as a real price, so it became the cheapest item and the best value on the page. A box of "20 count 1.5 oz bars" was priced as one bar, which made it look about 20 times too expensive per gram.

Fixed: analyze drops items without a positive price, and the "each" size rule now knows bars, packets, pouches, sticks, packs, cups and cookies after a weight. Test added in test/modes.test.js and checked to fail before the change.

Left for later: a price range ("$5.00 - $7.00") reads as 5 and "Buy 2 get 1 free $6" reads as 2. In this sandbox `npm test` has many failures from missing dependencies and built data, the same count with and without the change except for the new test.

## 2026-11-29 — follow-up conversations, send and share asks (twenty-first pass)

Tried 60 short follow-ups after an answer, such as "email that to me", "send that to john", "print that", "share that", "try again", "are you sure", "never mind", "what did you just say", "start over" and "?".

As a user, "email that to me", "text that to me", "print that" and "send that to john" went to the language model. Loon cannot send, print or share anything, so the model could say it did and nothing would happen.

Fixed: a new instant rule in brain/resolve.js answers send, email, text, share, print and forward asks about "that", "this" or "it" and points at the Copy button and Save to notes. Plain questions like "print hello world in python" still go to the model. Test added in test/brain.test.js.

Left for later: "clear chat", "new chat" and "start over" go to the model, which has no way to reset the thread. "what's your name again" also reaches the model. The 5 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-11-29 — follow-up conversations, start over and new chat (twenty-second pass)

Tried 25 asks inside a thread, such as "start over", "new chat", "clear chat", "reset", "can you reset this conversation", "begin a fresh conversation" and "what's your name again".

As a user, "start over" and "clear chat" went to the language model. Loon has no reset command, so the model could say it cleared the thread when nothing changed. "what's your name again" also went to the model.

Fixed: a new instant rule in brain/resolve.js explains the real reset (close the bubble with Esc or ✕, then ask again) and points at Settings → Memory. The name rule accepts "again". Plain questions like "how do i reset a git branch" still go to the model. Test added in test/brain.test.js and checked to fail before the change.

Left for later: "undo" and "go back" in a thread are not handled. The failures in `npm test` are the usual WordNet ones from the sandbox install.

## 2026-11-29 — selection chips and classification (twenty-second pass)

Tried 30 selections such as "Jan 5, 2025", "5 January 2025", "10 kg", "200 ml", "2 hours ago", "what is this", "$12.99", "v1.2.3", emoji, links and single words.

As a user, selecting a date, an amount or an unpunctuated question like "what is this" offered the Define chip, which looks up a dictionary entry that does not exist.

Fixed: dates, a number with its unit and short questions that start with what, why, how, who, where, when or which now get the sentence chips in extension/lib/classify.js. Single words such as "March" still get Define. Test added in test/browser.test.js and checked to fail before the change.

Left for later: "wtf is this" and "tbh idk" still count as words. The 5 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-11-29 — reminders and timers (twenty-fifth pass)

Tried 80 typed and spoken asks such as "remind myself to sleep at 11pm", "don't let me forget to buy eggs", "remind me of the meeting at 4pm", "timer 90 seconds", "set an alarm for 7am", "remind me to stretch every 2 hours" and "focus for 45". Recurring phrasings already go to the routine parser and came out right.

As a user, "remind myself to…" and "don't let me forget to…" were not understood, so they went to the model, which could say it set a reminder when nothing was saved. "remind me of the meeting at 4pm" made a reminder titled "of the meeting".

Fixed: the reminder rule in brain/commands.js accepts "myself", "of" and "let me forget". Test added in test/assistant.test.js and checked to fail before the change.

Left for later: "reminde me … tomorow" (typos), "alarm 6am weekdays", "enable do not disturb for 30 minutes" and "quiet mode" still go to the model. "set a timer for 0 minutes" fires at once. `npm test` still shows the 5 WordNet and demo failures from the sandbox install.

## 2026-11-29 — writing tools by voice and typed edits (nineteenth pass)

Tried 80 short asks about a selection such as "explain", "tell me what this means", "short version", "grammar check", "spellcheck", "make this punchier", "rewrite it nicely" and some in French and Spanish.

As a user, a bare "explain", "tell me what this means", "short version" and "grammar check" went to the language model as free questions, while near twins like "explain this" and "fix my grammar" ran the chip with its code and cache tiers.

Fixed: the explain, shorter and fix-grammar templates in brain/intents.js accept those forms. I left "too long" alone on purpose, because it is reply style feedback in brain/personal.js. Test added in test/voice.test.js and checked to fail before the change.

Left for later: "what does this say", "what is this saying", "make it sound smarter" and "summarize in 3 bullets" still go to the model, which is fine for the last two. Asks in French and Spanish ("résume ça", "traduce esto") are not matched. The 5 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-11-29 — translation and definitions (twenty-third pass)

Tried 34 typed asks such as "what does mean ephemeral", "whats ephemeral", "define: ephemeral", "what does ephemeral mean lol", "what's the meaning of ephemeral 🤔", "explain the word ephemeral", "what do you mean by ephemeral" and "define ephemeral in spanish".

As a user, most phrasings reached the dictionary. The one that failed was "what does mean ephemeral", a common slip when typing fast. The term came out as "mean ephemeral", so WordNet found nothing and the ask went to the model.

Fixed: DICTIONARY_ASK in brain/define.js now skips a stray "mean" after "what does". Test added in test/brain.test.js and checked to fail before the change.

Left for later: "what does ephemeral stand for" is read as the term "ephemeral stand for". "define ephemeral in spanish" is read as an English lookup of a three word term and falls through to the model. "what is ephemeral" still goes to the model on purpose, so tech terms do not get animal definitions. The 5 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-11-29 — food and menu (twenty-fifth pass)

Tried a 20 dish menu and 17 line shapes such as "Quinoa Bowl 14 | 450 cal", "Caesar Salad $12 (520 cal)", "Caesar Salad 520 cal $12", "Grilled Chicken Wrap 13.50", "Tacos x3 $11" and "Soup Du Jour $6.5 add bread +$1".

As a user, the biggest miss was a menu that prints calories. Loon kept the "520 cal" text inside the dish name and ranked the lightest picks only by wording like "grilled" and "fried", so a dish listed at 900 cal could beat one listed at 410. Numbers should come from code, not a guess.

Fixed: extractMenu in brain/food.js now reads "(520 cal)", "520 kcal" and "520 calories" into a calories field and removes it from the name. When at least two dishes list calories, the lightest picks sort by those numbers, show "N cal listed", and say the numbers come from the menu. Dishes without a number come last. Test added in test/modes.test.js and checked to fail before the change.

Left for later: "Quinoa Bowl 14 | 450 cal" and "Burger 12.5" without a symbol are still dropped. The protein and vegetarian picks do not use listed numbers. The 5 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-11-30 — routines, notify and ping wording (ninth pass)

Tried 30 schedule phrasings and 17 full routine sentences such as "everyday at 6 am take vitamins", "every other day at 9 water plants", "every hour on the hour stand up", "every sunday evening remind me to plan the week", "every day at 25:00 test", "every day at 8 ping me to stretch" and "every day at 8 open https://…".

As a user, "every day at 8 notify me to stretch" and "ping me to stretch" were saved as a message reading "To stretch", while "tell me to stretch" gave "Time to stretch". The notification would read like a fragment.

Fixed: the "tell me to" rule in parseRoutine's action reader now also covers "notify me to" and "ping me to". Test added in test/routines.test.js and checked to fail before the change.

Left for later: "every day at 7 pm tonight remind me to stretch" keeps "Tonight" in front and misses the reminder wording. "every day at 8 open mail and calendar" and "open https://…" are saved as plain messages and marked not understood, so Loon asks. "check price of https://…" gets an empty URL when no page is open. The 5 failures in `npm test` are the WordNet and demo ones from the sandbox install.

## 2026-11-30 — memory and privacy, redaction (twenty-third pass)

Tried 9 passphrase phrasings such as "my passphrase is correct horse battery", the same followed by a question, "passphrase is: blue cheese wheel", "the passphrase is required", "passphrase is incorrect" and "what is a passphrase".

As a user, the spoken form leaked. Only the first word after "is" was hidden, so "my passphrase is correct horse battery" went on to the model nearly whole. The same happened with "passphrase is: blue cheese wheel".

Fixed: a passphrase after "is" is now hidden up to the end of the sentence. Messages about a passphrase ("is required", "is too short", "is incorrect", "is correct") stay readable. Test added in test/browser.test.js and checked to fail before the change.

Left for later: "passphrase is weak and needs work" is hidden, which errs on the safe side. The 5 failures in `npm test` are the usual WordNet and demo ones from the sandbox install and fail the same way without this change.

## 2026-11-30 — developer help, error table (twenty-fourth pass)

Tried 57 pasted errors such as Python ValueError and KeyError, segfaults, npm ELIFECYCLE, React key and hook warnings, 429 and 503, "command not found", Rust borrow errors, Docker and Postgres failures, TypeScript TS2322 and TS2339, and Go and linker errors.

As a user, the table was good. 54 of 57 were answered in code with the right title. The clear gap was a mistyped column in a SQL query. "Unknown column 'email' in 'field list'" (MySQL), `column "emial" does not exist` (Postgres) and "no such column" (SQLite) all went to the model, while a missing table already had an entry.

Fixed: added a "Column not found (SQL)" entry to brain/errors.js that covers the three database wordings. Test added in test/modes.test.js and checked to fail before the change.

Left for later: "error: linker `cc` not found" (Rust without a C toolchain) and "go: cannot find main module" are not in the table. The 5 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-11-30 — page kinds, card and one-time code fields (sixteenth pass)

Tried 31 hosts and 45 field names, such as `ccv`, `credit-card`, `expiry_date`, `card_expiry_date`, `exp-month`, `otp_code`, `sms_code`, `two_factor_code`, `nino` and `sort_code`, by name and by id.

As a user, the worst problem was that Loon did not look away on a card form whose fields are named `ccv`, `credit-card`, `card_expiry_date` or `expiry_date`, or whose CVV box is only marked by its id. Text boxes for an SMS or two-factor code were also read as an ordinary form.

Fixed: the card field rule in extension/lib/page-kind.js also matches those names and ids, and the identity rule matches `otp_code`, `sms_code` and `two_factor`. Test added in test/browser.test.js and checked to fail before the change.

Left for later: `exp-month`, `sort_code`, `nino`, `passport_number` and `security_answer` are still not caught. Hosts such as rakuten-bank.co.jp and nhs.uk login are still missing. The 5 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-11-30 — history (twenty-third pass)

Tried 30 phrasings such as "what did i search for in october", "what did I ask you before this", "what did i ask you just now", "what did i just ask", "my last question", "what was my first question" and "how many chats have we had".

As a user, the worst problem was that time words became the search term. "In october", "just now" and "before this" were searched as topics in the history, so they found nothing. "What did i just ask" was not understood at all and went to the language model.

Fixed: recallQuery drops "just now", "before this" and "in <month>", and "what did I just ask" now opens the recent history. Test added in test/assistant.test.js and checked to fail before the change.

Left for later: "what was my first question", "how many questions have i asked", "what was i asking about" and "go back to my last question" are not matched. Spanish phrasings go to the model. The 5 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-11-30 — typed questions and instant answers, tax and "less" (twenty-fourth pass)

Tried 120 typed sums, percentages, tips, splits and conversions such as "what's 15% of $80", "20% tip on 63", "1 kg in lbs", "$19.99 + 8% tax", "80 less 25%", "average of 10 20 30" and "seven times eight".

As a user, the clearest miss was shopping math. "$19.99 + 8% tax" and "100 + 20% tax" went to the language model, although "250 plus 10%" was already answered in code. "80 less 25%" did the same.

Fixed: the percent add and subtract rule in brain/calc.js now accepts a trailing "tax", "sales tax", "vat" or "gst", and "less". A tax total without a currency symbol is rounded to cents. Test added in test/brain.test.js and checked to fail before the change.

Left for later: "average of 10 20 30", "sum of 1 2 3", "add 3 and 4", "seven times eight", "ten percent of 50", "20% more than 50" and "1/2 cup in ml" still go to the model. A product above 1e15 prints as "1.00000e+19" with lost digits. The 5 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-11-30 — onboarding first run, declined answers (twenty-first pass)

Tried 18 names and 15 allergy or interest answers, such as "no name", "anonymous", "I would rather not say", "Ada & Bob", "never", "NKDA", "unsure", "dont know" and "no, but I hate cilantro".

As a user, declining to answer pinned a wrong fact that goes into every prompt. "anonymous" and "I would rather not say" became "Call me …", "never", "NKDA" and "dont know" became allergies and interests, and "Ada & Bob" became "Ada  Bob" with a double space.

Fixed: the shared no-answer rule in brain/personal.js now knows never, NKDA, unsure, dunno, don't know, rather not (say), no name and anonymous, and the name cleanup collapses repeated spaces. Test added in test/conversations.test.js and checked to fail before the change.

Left for later: "no, but I hate cilantro" is still saved as "I'm allergic to but I hate cilantro". Names such as "Mr. T" and "ada lovelace" keep their case as typed. The 5 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-11-30 — open and launch commands (thirteenth pass)

Tried 62 phrasings such as "open slack", "open maps for pizza", "open Safari in private", "open chrome incognito", "open notes on my iphone", "open the camera", "open gdocs" and "open spotify and play".

As a user, "open maps for pizza" and "open chrome incognito" showed a confirm card to launch an app with that whole phrase as its name, which macOS cannot find, so it failed only after I pressed confirm.

Fixed: an app name followed by "for", "with", "in", "to", "at", "on" or "from" and a word, or ending in "incognito" or "private", now goes to the chat instead of a confirm card. Test added in test/assistant.test.js.

Left for later: "open the camera" and "open gdocs" still offer apps that do not exist (Photo Booth and Google Docs are the likely meaning). The 5 failures in `npm test` are the WordNet and demo ones from the sandbox install and also fail on main.

## 2026-11-30 — settings UI, reply style feedback (eighteenth pass)

Tried 47 style requests such as "be nicer", "ELI5", "just the answer", "one sentence answers", "too much text", "wayyy shorter", "less waffle", "tl;dr only", "give me the short version", "reply in español" and "no bullet points".

As a user, the plainest ways to say "make it shorter" were ignored and went to the model, so the setting stayed unchanged. "wayyy shorter" failed because only "way" was ignored.

Fixed: parseFeedback in brain/personal.js now reads "too much text", "just the answer", "one sentence answers", "answer in one line", "less waffle", "tl;dr only" and "the short version" as short replies, and "wayyy" with any number of y's is ignored. Test added in test/personal.test.js.

Left for later: "be nicer", "ELI5", bullet point requests and language names in other languages have no rule, since there is no matching setting. The 5 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-11-30 — writing tools, rewrite wording (thirteenth pass)

Tried 48 typed writing asks such as "make it less wordy", "turn this into bullet points", "rewrite shorter", "rewrite this to be shorter", "make it politer", "tone it down", "draft a reply to this" and "make this punchier".

As a user, "rewrite shorter", "rewrite this to be shorter" and "make it politer" went to the model as free questions, while "make it shorter" and "make it more polite" ran the chip with its code and cache tiers.

Fixed: the shorter and professional templates in brain/intents.js accept those forms. Test added in test/voice.test.js and checked to fail before the change.

Left for later: bullet points, "make it longer", "expand this", "tone it down" and reply drafts have no chip, so they stay model questions. The 5 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-11-30 — shopping and unit price, deal wording (twenty-fifth pass)

Tried 27 price strings such as "$5.00 - $7.00", "5 for $10", "Buy 2 get 1 free $6", "Save $5 $20", "$12.99 ($0.43/oz)", "USD 12.50", "Starting at $199" and "3 x $4".

As a user, the worst problem was "Buy 2 get 1 free $6" being read as a price of 2, which would make that product the cheapest on the page.

Fixed: parsePrice drops "buy N get N free" and "buy N get N at X% off" before reading the price. Test added in test/modes.test.js and checked to fail before the change.

Left for later: "3 x $4" reads as 3 and "$4 x 3" as 4. A price range uses the low end and "$20 $15" with no label uses the first number. `npm test` shows the same 5 WordNet and demo failures as without the change, from the sandbox install.

## 2026-11-30 — memory commands, "you should remember" (twelfth pass)

Tried 40 phrasings such as "remember I hate mornings", "don't forget I'm vegetarian", "keep in mind I'm a beginner", "please remember I live in Berlin", "forget about my job", "wipe your memory", "what do you remember about my diet", "remember 🍕" and "remember to take my pills at 8".

As a user, most forms worked. The one that missed was "you should remember that I use a Mac". It went to the model, which may say it will remember while nothing is saved.

Fixed: a lead-in of "you should", "you must", "you need to", "you have to", "you ought to", "you can" or "you could" is now dropped before "remember", "forget" and "memorize". Test added in test/assistant.test.js and checked to fail before the change.

Left for later: a typo like "remembr that I like cats" is not matched. "what's my name" and "who am i" go to the model, which is fine when memory is injected. The 5 failures in `npm test` are the WordNet and demo ones from the sandbox install.

## 2026-12-01 — food and menu (twenty-sixth pass)

Tried 13 menu line shapes with calories, such as "Quinoa Bowl 14 | 450 cal", "Steak Frites $28 • 1,150 cal", "Ramen 14 / 550 cal", "Soup of the day $6 · 150 Cal" and "Fries $4, 380 cal".

As a user, the worst miss was a thousand-plus calorie dish. "1,150 cal" was read as 150, so the steak looked like the lightest pick on the menu, and "• 1" stayed in its name. A divider before the calories ("14 | 450 cal") also hid the price, so the dish was dropped.

Fixed: CALORIES in brain/food.js reads numbers with a thousands separator, and extractMenu drops a trailing divider left behind once the calories are removed. Test added in test/modes.test.js and checked to fail before the change.

Left for later: "Burger 12.5" (one decimal, no symbol) and "Pad Thai 13 (GF)" are still dropped. The protein and vegetarian picks do not use listed numbers. The 5 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-12-01 — translation and definitions (twenty-fourth pass)

Tried 52 typed asks such as "def of ephemeral", "what does ephemeral stand for", "define ephemeral in spanish", "synonyms of happy", "fancy word for big", "what is the opposite of hot lol" and "what's another word for big, thx".

As a user, most phrasings reached the dictionary. Two missed. "def of ephemeral" was read as the term "of ephemeral", so the lookup found nothing and the ask went to the model. A trailing "lol" or "btw" stopped synonym and antonym asks from matching, although the dictionary ask already ignored them.

Fixed: "def of" and "def for" now work like "definition of" in brain/define.js, and the synonym and antonym cleanup drops the same trailing fillers as the dictionary ask. Test added in test/brain.test.js.

Left for later: "fancy word for big" and "what means happy" are not matched. "what does ephemeral stand for" and "define ephemeral in spanish" produce a junk term and fall through to the model, which is acceptable. The 5 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-12-01 — selection chips and classification (twenty-third pass)

Tried 75 selections such as "wtf is this", "this is confusing.", "Is it safe", "explain this", "Is it safe?", identifiers, emoji, hashtags, abbreviations and accented words.

As a user, selecting a short question or request that does not start with what or how still offered Define, which looks up a dictionary entry that does not exist. Examples were "Is it safe", "explain this" and "this is confusing.".

Fixed: extension/lib/classify.js now treats wtf and wth openers, a yes or no question opener followed by a pronoun, "explain this" style requests, and a few words ending in a full stop as sentences. A single word with a full stop and names such as "Dr. Smith" stay words. Test added in test/browser.test.js and checked to fail before the change.

Left for later: code identifiers such as `fooBar` and `some_variable_name` still get Define. "tbh idk" and "lol" still count as words. Failures in `npm test` here are the usual WordNet and demo ones from the sandbox install.

## 2026-12-01 — follow-up conversations, honest limits (twenty-third pass)

Tried 33 asks inside a thread such as "undo", "go back", "delete that", "regenerate", "what's the weather", "search the web for cats", "play some music", "bitcoin price", "latest news" and "are you sure".

As a user, "what's the weather", "latest news" and "bitcoin price" went to the small local model, which has no live data and would invent a forecast or a number. "undo" and "go back" also went to the model, which could claim it reverted something.

Fixed: two instant rules in brain/resolve.js. One says Loon cannot look up live weather, news or prices and offers to explain a page the user opens. The other explains that nothing can be undone in a chat and points at the memory Undo toast, Settings → Memory and the Reminders app. Questions like "how do I undo a git commit" and "weather api in python" still go to the model. Test added in test/brain.test.js and checked to fail before the change.

Left for later: "search the web", "play music", "turn the volume up" and "take a screenshot" still go to the model, which may pretend. "delete this chat" and "delete that" also go to the model. The 5 failures in `npm test` here are the usual WordNet and demo ones from the sandbox install.

## 2026-12-01 — developer help, JSON to DTO, Kotlin dates (twentieth pass)

Tried 16 pastes in Java, Kotlin and TypeScript, including a 20 digit id, an id past 32 bits, ISO dates and timestamps, empty arrays, null fields, mixed arrays, nested objects, accented keys, duplicate keys and a key named `Root`.

As a user, the Kotlin answer for any JSON with a date or timestamp was broken. The `java.time` imports were stripped, so `OffsetDateTime` and `LocalDate` would not compile, and the Jackson `convert` helper from quicktype was left in the answer above the data class.

Fixed: the Kotlin trim step now keeps `java.time` imports and removes the converter helper. Test added in test/modes.test.js and checked to fail before the change.

Left for later: a 20 digit integer is still typed as double. A Kotlin class with dates still needs the Jackson JavaTimeModule at runtime, which the answer does not mention. The 5 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-12-01 — reminders, timers and focus (twenty-sixth pass)

Tried 33 typed asks such as "set a timer for 0 minutes", "timer 1h30", "remind me in half an hour to call mom", "remind me next monday to pay rent", "wake me up at 7", "start a 25 minute pomodoro", "end focus mode", "remind me tomorrow at 13pm to x" and "reminde me tomorow to buy milk". Almost all of them came out right.

As a user, "set a timer for 0 minutes" produced a reminder that fires at the same moment, so the confirm card offered a timer that is already over.

Fixed: both timer rules in brain/commands.js now return nothing when the length is not in the future. Test added in test/assistant.test.js and checked to fail before the change.

Left for later: "remind me tomorrow at 13pm to x" keeps "13pm to x" as the title and uses 10:00. "alarm 6am weekdays", "cancel my timer" and typos in "remind" still go to the model. `npm test` still shows the 5 WordNet and demo failures from the sandbox install.

## 2026-12-01 — page kinds, card and identity fields (seventeenth pass)

Tried 34 field names and 25 hosts, such as `exp-month`, `expMonth`, `cc-csc`, `sort_code`, `nino`, `bsb`, `passport_number`, `security_answer`, `mnemonic`, `api_key`, `auth_code`, `aadhaar`, `token`, `pan` and hosts like id.me and account.live.com.

As a user, the worst miss was that Loon stayed awake on forms asking for a card expiry month, a UK sort code or national insurance number, a passport number, a security answer, a wallet seed phrase named `mnemonic` or an API key. Those fields are named differently from the ones already caught. The Microsoft account page and id.me were also treated as ordinary pages.

Fixed: extension/lib/page-kind.js now treats those names as card or identity fields, and id.me and account.live.com as sensitive hosts. Test added in test/browser.test.js and checked to fail before the change.

Left for later: `token`, `pan`, `swift`, `cardholder` and `date_of_birth` are too common or too ambiguous to match by name. nhs.uk, lastpass.eu and login.microsoft.com are still missing. The 5 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-12-01 — routines, punctuation after the time (tenth pass)

Tried 32 routine sentences such as "every weekday at 9am standup", "every night at midnight backup", "every first monday of the month pay rent", "every day at 8am and 8pm take pills", "every day at 5pm. email boss", "twice a day take pills" and "evry day at 9 stretch".

As a user, the main annoyance was that a full stop or ellipsis after the time stayed in the message, so "every day at 5pm. email boss" would notify me with ". email boss".

Fixed: tidyMessage in brain/routines.js now also strips leading full stops, semicolons and ellipses. Test added in test/routines.test.js and checked to fail before the change.

Left for later: several times in one routine ("at 8am and 8pm") is declined on purpose and goes to the model, which cannot create it. "every day at 8" with no action is saved with an empty message. "evry day" and "tmrw at 5" are not matched. The 5 failures in `npm test` are the WordNet and demo ones from the sandbox install.

## 2026-12-01 — memory and privacy, redaction (twenty-fourth pass)

Tried 30 snippets such as card numbers in several shapes, .env lines, connection strings, SSNs, IBANs, cookies, spoken passwords and form labels copied from a sign-up page.

As a user, the worst leak was a filled form. A selection like "Password (required): Abc12345!" or "New password (again): Xk29!mm" went to the model untouched, because a note in brackets between the label and the colon broke the match. A bare "ssh key passphrase hunter22" also stayed visible.

Fixed: the password label rule accepts a short note in brackets before the separator, and the bare-space rule that needs a letter and a digit now covers passphrase too. Test added in test/browser.test.js and checked to fail before the change.

Left for later: email addresses and phone numbers are not redacted, which may be intended. "login with hunter2 as password" stays visible. The 5 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-12-01 — writing tools, fix grammar (thirteenth pass)

Tried 30 texts such as "Buenos días a todos los amigos", "Ciao, come stai oggi?", "Your right about that", "I seen him yesterday", "Their going to be late", "alot of ppl think so", "Where is you're car" and a long line with several typos.

As a user, the worst problem was other languages being rewritten into nonsense. "Buenos días a todos los amigos" became "Ben's dais a to-dos Los amigos" and "Ciao, come stai oggi?" became "Ciao, come stain obi?". The language check counted "a" as proof of English, split "días" into "d" and "as", and needed more than half of the words to be misspelled.

Fixed: the check no longer treats "a", "no" and "me" as English evidence, reads accented letters as part of a word, and skips a text when half of its words are misspelled. Test added in test/modes.test.js and checked to fail before the change.

Left for later: "Your right", "who's car", "less apples then you", "I seen him" and "He dont know nothing" (only the first half is fixed) are not flagged. "effect vs affect: it will effect me" swaps the wrong word. The 5 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-12-01 — voice intents, page and menu asks (nineteenth pass)

Tried 40 spoken phrasings such as "which is highest protein", "what's vegetarian here", "what am I supposed to do on this page", "draft a reply", "is this overpriced", "read this to me" and "stop listening".

As a user, "what am I supposed to do on this page" is a spec example, yet it went to the model like a free question. The same happened to "what do I need to do here", "which is highest protein" and "what's vegetarian here", although the Highest protein and Vegetarian chips exist and answer in code.

Fixed: the page to-do template accepts "need to do", "have to do" and "supposed to do", and two new templates route the protein and vegetarian asks to the existing chip tasks. Test added in test/voice.test.js, and the old intents file has no protein template so it fails there. The 5 failing tests in `npm test` here are the WordNet and demo ones from the sandbox install.

Left for later: "draft a reply", "is this overpriced", "explain this chart", "what's the price per ounce" and "read this to me" still go to the model with no template. "go away" and "be quiet cat" do not stop speech.

## 2026-12-01 — open and launch commands (fourteenth pass)

Tried 55 phrasings such as "open chrome", "open ms word", "open excel", "open teams", "open iterm", "open vscode", "open facebook.com", "open spotify 🎵", "open my documents folder" and "open the terminal app".

As a user, "open chrome", "open ms word", "open excel", "open outlook" and "open teams" showed a confirm card for an app name that macOS `open -a` cannot find, so it failed only after I pressed confirm.

Fixed: common short names now map to the real app names (Google Chrome, Microsoft Edge, Word, Excel, PowerPoint, Outlook, Teams, iTerm). Test added in test/assistant.test.js. Three older expectations that used the bare "chrome" target were updated to "Google Chrome".

Left for later: "open x" offers an app called x. Apps whose names differ from what people say are only covered by the alias list, so new ones need adding as they turn up. The 5 failures in `npm test` are the WordNet and demo ones from the sandbox install.

## 2026-12-02 — typed questions and instant answers, sums and averages (twenty-fifth pass)

Tried 40 typed sums and conversions such as "average of 10 20 30", "sum of 1 2 3", "add 3 and 4", "20% more than 50", "seven times eight", "ten percent of 50", "1/2 cup in ml" and "100 usd to eur".

As a user, the clearest miss was that a list of numbers without commas went to the language model. "average of 10 20 30" and "sum of 1 2 3" are quick sums that code should answer. "20% more than 50" had the same problem.

Fixed: the average rule in brain/calc.js now accepts spaces between numbers, and "sum of" and "total of" use the same rule. A new rule answers "N% more than X" and "N% less than X". Test added in test/brain.test.js and checked to fail before the change.

Left for later: "add 3 and 4", "seven times eight", "ten percent of 50", "product of 4 and 5", "cube of 3", "1/2 cup in ml" and "3 and a half times 2" still go to the model. Currency conversion has no live rates, so "100 usd to eur" also goes to the model. The 5 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-12-02 — history (twenty-fourth pass)

Tried 31 phrasings such as "what was my first question", "how many questions have i asked", "go back to my last question", "what did you say about it", "wat did i ask about python", "history of rome" and "show past conversations".

As a user, the worst problem was that "what did you say about it" searched the history for the word "it", so I got an empty result instead of an answer about the chat I was in. A typo like "wat did i ask about python" skipped the history and went to the language model, which cannot see the history.

Fixed: a pronoun topic ("it", "that", "this", "them") now leaves the question to the follow-up path, and "wat" and "wut" are accepted in the topic form of the history question. Test added in test/assistant.test.js and checked to fail before the change.

Left for later: "what was my first question", "how many questions have i asked" and "go back to my last question" are not matched and go to the model, which has no way to know the answer. They need a small history lookup (oldest entry, count). The 5 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-12-02 — typed questions and instant answers, word-form sums (twenty-sixth pass)

Tried 25 typed sums such as "add 3 and 4", "product of 4 and 5", "cube of 3", "square of 5", "multiply 6 by 7", "half of 90", "tip on 45 at 20%", "17 mod 5" and "75 is what percent of 300".

As a user, most of these worked. The gaps were the spoken forms of the same sums. "add 3 and 4", "product of 4 and 5", "cube of 3" and "square of 5" all went to the language model.

Fixed: brain/calc.js now rewrites "add A and B", "multiply A by B", "product of A and B", "cube of N" and "square of N" into the forms it already solves. Test added in test/brain.test.js and checked to fail before the change.

Left for later: "seven times eight" and "ten percent of 50" (number words), "1/2 cup in ml" and currency conversion still go to the model. The 5 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-12-02 — onboarding first run, declines with a remark (twenty-second pass)

Tried 11 allergy answers such as "no, but I hate cilantro", "none. I love sushi", "no allergies, but I don't eat pork", "nope, just a little lactose intolerant", "no, I don't think so" and "peanuts, no dairy".

As a user, saying no and then adding a remark pinned a wrong fact that goes into every prompt. "no, but I hate cilantro" was saved as "I'm allergic to but I hate cilantro", and "no, I don't think so" as an allergy to "I don't think so".

Fixed: the shared list reader in brain/personal.js treats a decline word followed by "but", "except", "just" or "I" as a declined answer. "none, peanuts" and "peanuts, no dairy" still work. Test added in test/conversations.test.js and checked to fail before the change.

Left for later: the remark itself is dropped, so "nope, just a little lactose intolerant" saves nothing. Splitting it into a decline plus a fact needs a deliberate rule. The 5 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-12-02 — shopping and unit price, counts before the price (twenty-sixth pass)

Tried 28 price strings and 24 size strings, including "3 x $4", "4 payments of $25", "$4.99 per lb", "R$ 29,90", "$.99" and "Sale $15.00 $20.00".

As a user, the worst problem was "3 x $4" reading as 3 and "4 payments of $25" reading as 4, which would make those products look cheapest on the page.

Fixed: parsePrice skips a bare number that sits before the currency symbol and reads the amount after it. Test added in test/modes.test.js and checked to fail before the change.

Left for later: a price range uses the low end, "$20 $15" with no label uses the first number, and "4 payments of $25" gives 25 and not the 100 total. `npm test` shows the same 5 WordNet and demo failures as without the change, from the sandbox install.

## 2026-12-02 — developer help, error table (twenty-fifth pass)

Tried 78 pasted errors across JavaScript, Python, Java, Spring, Rust, Go, git, npm, Docker, databases and HTTP codes.

As a user, almost everything was answered from the table. The common ones that still went to the model were `TypeError: Assignment to constant variable.` (a daily JavaScript error), `HTTP Status 405 – Method Not Allowed` (Spring and Tomcat) and SQLite's `database is locked`.

Fixed: added table entries for the three, each with short fixes. Test added in test/modes.test.js, and it also checks that a line number like `app.js:405:3` is not read as a 405. `npm test` shows 5 failures that are the WordNet and demo ones from the sandbox install.

Left for later: `Can't connect to MySQL server`, `gyp ERR! find Python`, `could not lock config file .git/config`, `linker cc not found` (Rust), `go: cannot find main module` and the Spring Whitelabel error page still go to the model.

## 2026-12-02 — memory commands, lead-ins (thirteenth pass)

Tried 34 phrasings such as "remember my wifi password is hunter2", "can you remember I'm left handed?", "pls remember i'm vegan", "note to self I prefer dark mode", "forget I said that", "remember me as Sam", "stop remembering" and "you'll remember that I use Windows, ok?".

As a user, almost everything worked, and secrets are refused when the action runs. The one natural phrasing that missed was "you'll remember that I use Windows". It went to the model, which may say it will remember while nothing is saved.

Fixed: the lead-ins "you will", "you'll", "you'd better", "you better" and "you gotta" are now dropped before "remember", "forget" and "memorize", like "you should" already was. Test added in test/assistant.test.js and checked to fail before the change.

Left for later: a typo like "remembr that I like cats" and "wat do u remember" are still not matched. "don't remember this" and "keep my allergy in mind: shellfish" reach the model. "remember me as Sam" saves the text "me as Sam", which reads oddly. The 5 failures in `npm test` are the WordNet and demo ones from the sandbox install.

## 2026-12-02 — writing tools, typed edits of a selection (twentieth pass)

Tried 70 typed writing asks such as "condense this", "trim it down", "more professionally", "politer", "sound more casual", "be more friendly", "fix spelling mistakes", "make it punchier" and "expand this".

As a user, short natural forms of the shorter, professional, casual, warmer and grammar asks went to the model as free questions instead of running the chip with its code and cache tiers.

Fixed: the templates in brain/intents.js accept those forms, including "more polite and professional". Test added in test/voice.test.js and checked to fail before the change.

Left for later: "make it longer", "expand this", "make it more direct", "make it punchier" and "summarize in one sentence" have no chip, so they stay model questions. The 5 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-12-02 — routines, pausing with a duration (eleventh pass)

Tried 30 routine phrasings ("every other day…", "twice a day…", "nightly…", "every first monday…") and 28 management commands such as "pause all routines", "delete the 9am one" and "pause my routines for a week".

As a user, creating routines held up well. The worst problem was "pause my routines for a week". The words "for a week" were matched against routine names, so the weekly summary routine got paused, and Loon never said that pauses have no timer.

Fixed: parseRoutineCommand marks pauses that end in a duration ("for today", "for 2 hours", "until tomorrow") and the hub answers that a pause lasts until the user resumes. Test added in test/routines.test.js and checked to fail before the change.

Left for later: "every day at 9 tell me" becomes an ask routine with the question "tell me". "every first monday at 9 …" and "every last friday…" are not supported and go to the model. "clear my routines" and "how many routines do I have" are not routine commands. The 5 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-12-02 — settings UI, reply style feedback (nineteenth pass)

Tried 51 style requests such as "short and sweet", "get to the point", "be less chatty", "skip the fluff", "more succinct", "use fewer words", "cut the emoji", "lighten up", "explain in more depth", "respond in french" and "talk like a pirate".

As a user, several plain ways to ask for shorter replies were ignored and went to the model, so the setting never changed. "cut the emoji" also did nothing.

Fixed: parseFeedback in brain/personal.js now reads "short and sweet", "get to the point", "be less chatty", "no fluff", "skip the fluff", "more succinct" and "use fewer words" as short replies, "cut the emoji" and "skip the emoji" as no emoji, and "more depth" as detailed replies. Test added in test/personal.test.js.

Left for later: "elaborate" is left alone on purpose because it is also a follow-up. "lighten up", "simpler language" and "talk like a pirate" have no matching setting. The 5 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-12-02 — translation and definitions, "fancy word for" (twenty-fifth pass)

Tried 41 typed asks such as "what means happy", "fancy word for big", "a smarter word for big", "reverse of hot", "what does ephemeral mean in english", "define ice cream" and "how do you define love".

As a user, dictionary asks held up well. "fancy word for big" and "a fancier word for big" were not matched, so they went to the model instead of the instant WordNet list.

Fixed: the synonym ask in brain/define.js accepts "fancy", "fancier", "smarter", "simpler", "stronger", "cooler", "nicer", "formal", "polite" and "casual" before "word for". Test added in test/brain.test.js. The test file also hits the missing WordNet data in this sandbox, so the new lines were checked directly against synonymTerm.

Left for later: "what means happy", "how do you define love", "reverse of hot" and "what's another way to say very good" are not matched. A bare "what is ephemeral" is left to the model on purpose. The 5 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-12-02 — reminders, timers and focus (twenty-seventh pass)

Tried 32 typed asks such as "set a 10-minute timer", "timer 90 seconds", "remind me in an hour and a half", "wake me up at 6:30am", "set alarm for 7", "remind me end of day", "remind me tmrw 9am gym" and "focus for 45 minutes".

As a user, almost everything gave the right time. Two common phrasings did nothing and went to the model. "set a 10-minute timer" with a hyphen was not read as a timer, and "set alarm for 7" with no am or pm found no time.

Fixed: parseCommand in brain/commands.js turns "10-minute" and "1-hour" into a length, and an alarm with a bare hour reads it as "at 7". Test added in test/assistant.test.js. The 5 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

Left for later: "cancel my timer" and "how much time is left on the timer" are not commands, since timers are plain Reminders.

## 2026-12-03 — selection chips and classification (twenty-fourth pass)

Tried 42 selections such as "fooBar", "getUserById", "some_variable_name", "MAX_RETRY_COUNT", "Isn't it odd", "tbh idk", prices, emails, CJK text and emoji.

As a user, selecting a code identifier in an article or a diff offered Define, which looks up a dictionary entry that does not exist. "Isn't it odd" was also treated as a word.

Fixed: extension/lib/classify.js now sends camelCase, snake_case and SCREAMING_CASE identifiers to the code chips, and reads negative question openers such as "isn't it" and "don't you" as sentences. Brands such as iPhone, eBay and YouTube stay words. Test added in test/browser.test.js and checked to fail before the change.

Left for later: "tbh idk" and "lol" still count as words. Single-hump names with a one-letter prefix, such as `xValue`, stay words on purpose. The 5 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-12-03 — food and menu, raw fish and dashi (twenty-seventh pass)

Tried 10 small menus covering Thai, Japanese, Indian, brunch, Korean and pizza places, each asked for lightest, highest protein and vegetarian picks.

As a user, the worst problem was a wrong vegetarian answer. "Sashimi Platter" was listed as likely vegetarian, and so were "Sushi Combo", "Nigiri Set", "Yellowtail Crudo", "Beef Carpaccio" and "Dashi Udon". Raw fish is the most obvious thing a vegetarian must avoid.

Fixed: the meat list in brain/food.js now knows sashimi, sushi, nigiri, maki, crudo, carpaccio, tartare, yellowtail, hamachi and dashi. Test added in test/modes.test.js and checked to fail before the change.

Left for later: vegetarian sushi rolls such as "Veggie Sushi Roll" are now listed as not vegetarian, which errs on the safe side. "Wings x10" gets no protein credit. "Tempura Udon" stays vegetarian because tempura can be vegetables. The 5 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-12-03 — page kinds, sensitive hosts (eighteenth pass)

Tried 28 hosts such as www.nhs.uk, login.microsoft.com, lastpass.eu, www.elster.de, www.mycigna.com, secure.chase.com, chase.com.evil.com, www.paypal.me and online.citi.com.

As a user, the Microsoft sign-in host login.microsoft.com, the LastPass EU vault, the German tax portal elster.de and the Cigna member site were treated as ordinary pages, so Loon stayed awake on them.

Fixed: those four hosts are now in the sensitive list in extension/lib/page-kind.js. Test added in test/browser.test.js.

Left for later: nhs.uk is mostly public health information, so it stays an ordinary page on purpose. cra-arc.gc.ca, portal.office.com and accounts.spotify.com are not covered. The 5 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-12-03 — follow-up conversations, honest limits (twenty-fourth pass)

Tried 32 asks inside a thread such as "search the web for cats", "google it", "play some music", "next song", "turn the volume up", "take a screenshot", "check my email", "what's on my calendar", "call mom", "tell me a joke" and "are you sure".

As a user, web search, music and volume, email and calendar asks all went to the small local model, which would say it did them. "take a screenshot" also went to the model even though ⌥⇧S does exactly that.

Fixed: two instant rules in brain/resolve.js. One says Loon cannot search the web, control media or read mail and calendars, and names what it can do. The other points "take a screenshot" at ⌥⇧S. Coding questions such as "how do I play a sound in python" still go to the model. Test added in test/brain.test.js and checked to fail before the change.

Left for later: "call mom", "text sarah", "order a pizza", "lock my screen", "open a new tab" and "delete this chat" still go to the model. "play X on spotify" is also not handled. The 5 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-12-03 — onboarding, "Get to know you" (second pass)

Tried 10 full answer sets, 15 allergy answers, 10 names and 23 style feedback phrases such as "make it longer", "be casual", "speak french", "less formal" and "talk like a pirate".

As a user, the worst problem was a diet typed into the allergy box. "vegetarian", "I am vegetarian", "halal" and "vegan, nuts" were saved as "I'm allergic to vegetarian" and so on. That pinned fact goes to the model with every food question and says something false.

Fixed: onboardingResult in brain/personal.js now turns vegetarian, vegan, pescatarian, halal and kosher typed in the allergy box into the matching diet fact, and does not repeat it if the diet checkbox was ticked too. Test added in test/conversations.test.js and checked to fail before the change.

Left for later: "not allergic but vegetarian" is still saved as an allergy to that whole phrase. "respond in hinglish", "use bullet points" and "more friendly" are not understood as style feedback. A name keeps its typed case ("josé" stays lowercase). The 5 failures in `npm test` here are the WordNet and demo ones from the sandbox install.

## 2026-12-03 — memory and privacy, redaction (twenty-fifth pass)

Tried 26 snippets such as bearer tokens, AWS keys, private key blocks, connection strings, cvv and pin lines, otp codes, recovery phrases and password labels in German, Spanish and French.

As a user, nearly everything was hidden. The one leak was a value named as the password after it, like "login with hunter2 as password", which went to the model untouched.

Fixed: a token with a digit followed by "as (the/my/your) password, passcode or passphrase" is redacted. Test added in test/browser.test.js. Prose like "use Chrome as password manager" stays readable.

Left for later: "pwd=abc" stays visible because the value is under 4 characters. The 5 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-12-03 — developer help, JSON to DTO typed asks (twenty-first pass)

Tried 10 JSON samples through the DTO code (dashed and numeric keys, empty arrays, nulls, arrays of objects, single-quoted JSON, comments, duplicate keys) and 18 typed asks such as "make a java class from this json", "json to ts" and "make a DTO".

As a user, the generated types looked right. The problem was typing the ask. Only the chips reached the DTO code, so "make a java class from this json" went to the language model, which can invent fields and skips the tested generator.

Fixed: typed asks for a Java class, DTO or POJO and for TypeScript interfaces or types now run the same code tier as the chips when text is selected. Asks like "make a class that sorts a list" and "create a class diagram" still go to the model. Test added in test/voice.test.js.

Left for later: Kotlin has a generator but no chip or typed route. "typescript types for this" with the language first is not matched. The 5 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-12-03 — history, finding an old chat (third pass)

Tried 38 asks such as "what did i ask about docker yesterday", "did i ever ask about bitcoin", "have we talked about taxes", "show me history from last week", "find that chat about kubernetes", "clear history" and "how many questions have i asked".

As a user, most history asks worked. The one wrong answer was "find the chat about docker" and "find that conversation about taxes". Only "my" and "our" counted as history, so these were treated as a file search and Loon looked on disk for a chat.

Fixed: "the", "that" and "a" now work like "my" in the find-a-chat rule in brain/commands.js. Test extended in test/assistant.test.js. Asks like "find the file about chats" still search files.

Left for later: "find the question i asked about css" still searches files. "what did you say last time about docker" and "how many questions have i asked" go to the model. There is still no real date filter. The 5 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-12-03 — translation and definitions, past tense forms (twenty-sixth pass)

Tried 32 asks such as "define the word ephemeral", "what does bonjour mean", "synonym for big", "say this in french", "what language is this" and "what does ASAP stand for", then looked at the dictionary output for inflected words.

As a user, the wrong answer was "define went". It said "go: a time period for working", and "ran" gave a baseball score and "walked" gave the noun "walk". The lookup found the base word and then listed noun senses first, even though I had typed a verb form.

Fixed: when the typed word is an irregular verb form or ends in -ed or -ing and resolves to a different base word, verb senses now come first in brain/define.js. Words that are entries themselves ("running", "better") and plural nouns ("mice") are unchanged. Test added in test/browser.test.js and checked to fail before the change.

Left for later: "translate into spanish", "say this in french" and "what language is this" go to the model, and "what does ASAP stand for" looks up "ASAP stand for" and finds nothing. "better" and "worse" show the noun sense before the adjective. Build the WordNet index with `npm run postinstall` inside node_modules/wordpos to get all tests passing in this sandbox.

## 2026-12-03 — typed questions and instant answers, world clock wording (twenty-seventh pass)

Tried 40 typed asks such as "seven times eight", "whats 20% off 59.99", "5 miles to km", "what is 10 factorial", "days until christmas", "100 usd in eur", "tbsp in a cup" and many ways to ask the time in another city.

As a user, most conversions and sums answered instantly. The wrong path was the time in another city. "whats the time in tokyo", "whats time in paris", "tokyo time" and "time now in tokyo" went to the language model, which cannot know the time, while "what's the time in tokyo" answered in code.

Fixed: the pattern in brain/worldtime.js now accepts "whats", "X time" and "time now in X". Words like "bedtime" and "lunch time" still do not match. Test added in test/brain.test.js and checked to fail before the change.

Left for later: "seven times eight", "ten percent of 50", "twenty plus thirty", "tbsp in a cup", currency conversion, "what day is 2026-12-25", "how many weeks until january 1", "is it a leap year" and percent change between two numbers still go to the model. The 6 failures in `npm test` are the WordNet and demo ones from the sandbox install and are the same without this change.

## 2026-12-03 — open and launch commands (fifteenth pass)

Tried 66 phrasings such as "open quicktime", "open imessage", "open apple music", "open ms teams", "open vs code", "open app store", "open my downloads", "open youtube.com", "open sptify" and "open spotify and play jazz".

As a user, "open quicktime", "open imessage", "open apple music", "open ms teams" and "open ms outlook" showed a confirm card for an app name that macOS `open -a` cannot find, so it failed only after I pressed confirm.

Fixed: those names now map to QuickTime Player, Messages, Music, Microsoft Teams and Microsoft Outlook. Test extended in test/assistant.test.js.

Left for later: "open docs" offers an app called docs, and a typo like "open sptify" still gets a confirm card. The 6 failures in `npm test` are the WordNet and demo ones from the sandbox install.

## 2026-12-03 — writing tools, "in a friendlier way" (twenty-first pass)

Tried 47 typed writing asks such as "rewrite this in a friendlier way", "say it in a more professional way", "write it more simply", "make it longer", "elaborate", "bullet points", "tone it down" and "fix the grammar and make it shorter".

As a user, asking for a tone with "way" or "manner" at the end, or asking to "rewrite it simply", went to the model as a free question instead of running the chip with its code and cache tiers.

Fixed: the key normalizer in brain/intents.js turns "in a friendlier way" into "in a friendlier tone", and the professional and simplify templates accept "say", "write" and "rewrite". Test added in test/voice.test.js and checked to fail before the change.

Left for later: "make it longer", "expand this", "make it more direct", "bullet points" and "simpler words" have no chip, so they stay model questions. The 6 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-12-04 — memory commands, save and dash wording (fourteenth pass)

Tried 68 phrasings such as "save this: i prefer metric units", "remember — i'm vegan", "remember that for later", "stop remembering that", "don't save this", "keep that in mind", "btw i'm vegan" and "remember that my password is hunter2".

As a user, "save this: X" went to the model, which could say it saved something when nothing was stored. "remember — i'm vegan" saved a memory that starts with a dash. "remember that for later" saved the memory "for later". Secrets were already refused at the action step.

Fixed: "save this: X" is now a note like "write this down: X", the tidy helper strips leading en and em dashes, and "for later" and "for next time" are not saved as memories. Test added in test/assistant.test.js and checked to fail before the change.

Left for later: "stop remembering that", "don't save this", "btw i'm vegan", "for future reference i'm vegan" and "you know i'm allergic to nuts" still reach the model. The first two could get a short honest answer in code. The 6 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-12-04 — routines, month end wording (fifteenth pass)

Tried 26 routine and routine command phrasings such as "every weekday at 8:30am…", "every sunday evening…", "every month on the last day…", "every 3rd thursday…", "every year on march 3…", "stop the gym reminder" and "pause all routines".

As a user, the worst problem was a quiet wrong answer. "Remind me on the last day of every month to pay rent" made a routine for today's date (the 4th), and the card showed it as understood. "Monthly on the last friday" did the same. Rent and invoices are the usual reason to ask for a monthly reminder.

Fixed: "last day of every month", "end of every month", "every month on the last day" and "monthly on the last day" now mean the 31st, which nextRun already pulls back to the real last day of short months. "Monthly on the last friday" and similar are not understood, so the card asks. Test added in test/routines.test.js and checked to fail before the change.

Left for later: the card says "the 31st of every month" for month end, which is accurate but could say "last day". "Every year on march 3" is not understood and the card asks. "Delete all routines" still looks for a routine named "all routines". The 6 failures in `npm test` are the WordNet and demo ones from the sandbox install.

## 2026-12-04 — shopping and unit price, verdict wording (twenty-seventh pass)

Tried 26 price strings, 17 size strings and 6 small product lists through analyze and verdict, including "$20 $15", "From $9.99", "CA$12.00", "2 lb 8 oz", "half gallon", ties, equal prices with different sizes and a cheap but badly rated item.

As a user, the parsers held up. The one thing that read wrong was a close result on items sold by count, which said "Tissues big wins each, but it's close". The unit label "each" only reads well after "more".

Fixed: the count label is now "per item", so the verdict says "wins per item" and "costs 29% more per item". The table header uses the same label. Test added in test/modes.test.js and checked to fail before the change.

Left for later: a price range still uses the low end, "$20 $15" with no label uses the first number, and a cheap item with a 2.1 star rating is only ranked second with "it's close", which may deserve a stronger warning. `npm test` shows the same 6 WordNet and demo failures as before, from the sandbox install.

## 2026-12-04 — reminders, timers and focus ("at the weekend", twenty-eighth pass)

Tried 40 typed asks such as "remind me at midnight", "remind me tonight", "set a timer for 1h30m", "timer 2:30", "remind me in a couple of hours", "remind me 12/25", "set an alarm for 6:45 am tomorrow", "pomodoro" and "focus 25".

As a user, times were right almost everywhere. The one wrong result was "remind me to call at the weekend", which made a reminder titled "call at the". "On the weekend" was already handled.

Fixed: the weekend rewrite in brain/commands.js now covers "at the weekend" too. Test added in test/assistant.test.js and checked to fail before the change.

Left for later: "remind me to take meds at 8pm and 8am" keeps "and 8am" in the title and sets only the 8pm time. "Remind me 10 min before the meeting" has no time, so the card asks. The 6 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-12-04 — developer help, error table (twenty-sixth pass)

Tried 51 pasted errors such as shell command not found, ERESOLVE, EADDRINUSE, git push rejected, Spring bean failures, CORS, Docker daemon, Rust borrow errors, Python key and index errors, hydration mismatch and Maven build failure.

As a user, nearly all were recognized with the right title. The most common miss was "npm ERR! Missing script: start", which fell through to the model.

Fixed: added an "npm script not found" entry that tells you to run `npm run` to list scripts and check the folder. Test added in test/modes.test.js and checked to fail before the change.

Left for later: "linker `cc` not found" (Rust), "gyp ERR! find Python", "Unhandled Promise Rejection", Oracle ORA codes, a bare Maven BUILD FAILURE and the git "detached HEAD" notice still reach the model. The 6 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-12-04 — food and menu, prices and pizza names (twenty-eighth pass)

Tried 5 messy menus (starters and mains, Thai with a baht price, calorie lines with dash dividers, mezze, Italian pizzas) and 20 single dish names through extractMenu, score and recommend.

As a user, the worst problem was a dishonest vegetarian list. "Al Tonno" (tuna) and "Diavola" (salami) were offered as likely vegetarian. Also a dish with a one-decimal price such as "Green Curry .... 14.5" vanished from the menu, and "Quinoa Bowl - $13.00 - 420 cal" showed the name with a trailing dash.

Fixed: tonno, diavola, salsiccia, acciughe and frutti di mare count as meat or fish, one-decimal prices are read, and trailing dividers are stripped from names. Test added in test/modes.test.js and checked to fail before the change.

Left for later: prices with other currency symbols such as ฿ are not read, so those dishes are skipped. Other Italian names such as "Napoli" (anchovy) still count as vegetarian. The 6 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-12-04 — onboarding, "Get to know you" (third pass)

Tried 14 names (accents, CJK, emoji, hyphens, a very long one, "skip"), 12 allergy answers and 4 interest lists.

As a user, the worst problem was a remark typed into the allergy box becoming a false pinned fact. "not allergic but vegetarian" was saved as "I'm allergic to not allergic but vegetarian", and "no nuts please" as "I avoid nuts please". That fact goes to the model with every food question.

Fixed: the shared list reader in brain/personal.js drops a leading "not allergic but" and a trailing "please", "pls" or "thanks". Test added in test/conversations.test.js and checked to fail before the change.

Left for later: "rock & roll" still splits into two interests. A name keeps its typed case ("josé", "ADA"). More than twelve list items are cut silently. The 6 failures in `npm test` here are the WordNet and demo ones from the sandbox install.

## 2026-12-04 — voice intents, stop words and "what's this mean" (twentieth pass)

Tried 40 spoken phrasings such as "be quiet cat", "go away", "what's this mean", "what does this mean in simple terms", "what's highest in protein", "is this vegetarian", "draft a reply" and "read this to me".

As a user, the worst problem was that "be quiet cat" and "go away" did not stop Loon talking and went to the model as questions. Also "what's this mean" is a very common spoken ask and went to the model instead of explaining the selection in code.

Fixed: stop words now accept "cat", "kitty", "kitten" or "you" after them, and "go away" stops. "What's this mean" and "what does this mean in simple terms" route to Explain and Simplify. Test added in test/voice.test.js and checked to fail before the change.

Left for later: "what's highest in protein", "which one is lightest", "is this vegetarian", "draft a reply", "explain this chart", "is this overpriced", "read this to me" and a typo such as "sumarize this" still reach the model. The 6 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-12-04 — settings UI, reply style feedback (twentieth pass)

Tried 48 style requests such as "shorten your answers", "use less words", "brevity please", "go deeper", "too sassy", "add some emoji", "speak spanish to me", "répondez en français", "be warmer", "eli5" and "use bullet points".

As a user, most of the common wording already worked. A few natural ones were ignored and went to the model, so the setting never changed. "speak spanish to me" and "add some emoji" are the sort of thing people type.

Fixed: parseFeedback in brain/personal.js now reads "shorten your answers", "use less words" and "brevity" as short replies, "go deeper" as detailed replies, "too sassy", "too snarky" and "too sarcastic" as fewer jokes, "add some emoji" as emoji on, and "speak X to me" as a reply language. Test added in test/personal.test.js and checked to fail before the change.

Left for later: "be warmer", "less judgy", "use bullet points", "talk simpler" and "eli5" have no matching setting. A French request in French is not understood. The 6 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-12-04 — selection chips and classification (twenty-fifth pass)

Tried 75 selections such as "ephemeral,", "(ephemeral)", "$5.99", "2024-01-05", "¿Qué es esto?", "__init__", "--force", "-rf", "can u explain", "explain pls", "TL;DR", "Dr. Smith" and a few emoji.

As a user, selecting a Python dunder name or a command flag in docs offered Define, which has no entry for them. Selecting "can u explain" or "explain pls" was treated as a word to define, although it is a request.

Fixed: extension/lib/classify.js now sends `__init__`, `--flag` and single letter flags like `-r` to the code chips, and reads "can u ..." and "explain pls" style openers as sentences. Suffix fragments like "-ing" stay words. Test added in test/browser.test.js and checked to fail before the change.

Left for later: "tbh idk", "lol", "e.g." and "vs." still count as words. Dotted names such as `foo.bar` stay words because "example.com" looks the same. The 6 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-12-04 — page kinds, sensitive hosts (nineteenth pass)

Tried 43 hosts such as portal.office.com, www.cra-arc.gc.ca, accounts.spotify.com, id.atlassian.com, messages.google.com, bankofamerica.com.evil.com, mychart and patientportal subdomains, github.com/login and icloud.com/mail.

As a user, Google Messages for web, Facebook Messenger, the Atlassian sign-in, Microsoft 365 portal, Spotify accounts and the Canadian tax agency were treated as ordinary pages, so Loon stayed awake over private texts and account details. WhatsApp Web, Telegram and Signal were already covered.

Fixed: those six hosts are now in the sensitive list in extension/lib/page-kind.js. Test added in test/browser.test.js and checked to fail before the change.

Left for later: eBay and Amazon sign-in pages only go quiet once a password field shows up. Slack, Discord and Teams are workspace chats and stay ordinary on purpose. The 6 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-12-04 — history, finding an old question (fourth pass)

Tried 30 asks such as "find the question i asked about css", "what did you say last time about docker", "how many questions have i asked", "did i ask about rust?", "show my last 3 searches", "what did we talk about yesterday" and "what was that thing i asked about earlier regarding regex".

As a user, most asks worked. Three did not. "Find the question I asked about css" and "find the thing I asked about svg" searched files on disk. "What did you say last time about docker" went to the model. "regarding regex" kept the word "regarding" in the search.

Fixed: the find-what-I-asked rule in brain/commands.js now accepts "the/that/a question, thing, chat or conversation I asked", the "what did you say" rule allows "last time", "earlier", "before" and "yesterday", and the topic drops a leading "regarding" or "concerning". Test extended in test/assistant.test.js and checked to fail before the change. "Find the file about docker" still searches files.

Left for later: "how many questions have i asked" goes to the model and there is still no real date filter. The 6 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-12-05 — writing tools, clarity and plain words (twenty-second pass)

Tried 55 spoken or typed edits such as "make this more clear", "rewrite for clarity", "use simpler words", "make this punchier", "make this longer", "turn this into bullet points", "draft a reply", "make it fancy" and "sumarize this".

As a user, the plain tone edits already worked. "Make this more clear", "rewrite for clarity" and "use simpler words" are everyday asks, but they skipped the Rewrite and Simplify chips and went to the model as free questions, which is slower and less predictable.

Fixed: the templates in brain/intents.js now read "more clear", "for clarity", "improve clarity" as Rewrite, and "use simpler words", "in plain language", "simplify the wording" as Simplify. Test added in test/voice.test.js and checked to fail before the change.

Left for later: "make this longer" and "expand this" have no chip and go to the model. "Sumarize this" with a typo still reaches the model. The 6 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-12-05 — typed questions and instant answers, dates in the past (twenty-eighth pass)

Tried 40 typed questions such as "what week is it", "what's 3 days from now", "what day was it 3 days ago", "what's the day after tomorrow", "days left in the year", "how many days until summer", "how long until midnight", "flip a coin" and "meow", with a model that throws if it is called.

As a user, the year, month and weekday questions were instant, but the date questions I would ask next were not. "What's 3 days from now", "3 days ago", "the day after tomorrow" and "days left in the year" all went to the model, which does not know today's date and can guess a wrong day with confidence.

Fixed: dateMath in brain/worldtime.js now answers those four shapes in code. Test added in test/brain.test.js and checked to fail before the change.

Left for later: "what week is it", "how many weeks until christmas", "how many days until new years eve", "how long until midnight", "how many hours until 5pm", "is it a leap year", "flip a coin", "roll a dice" and "random number" still go to the model. Coin and dice would be a short code answer. The 3 failures in `npm test` are the usual WordNet ones from the sandbox install.

## 2026-12-05 — follow-up conversations, honest limits (twenty-fifth pass)

Tried 46 asks inside a thread such as "call mom", "text sarah", "order a pizza", "lock my screen", "open a new tab", "play despacito on spotify", "who won the game last night", "delete this chat", "repeat that", "eli5", "are you sure" and "you there?".

As a user, the asks Loon cannot do at all went to the small local model, which would answer as if it had done them. A call, a text, a food order, a screen lock, a new tab and a game score all reached the model. "delete this chat" did the same, though History in Settings is where that really happens.

Fixed: two instant rules in brain/resolve.js. One says Loon cannot call, text, order, lock or restart the Mac, control tabs, play music on a named service or look up scores, and names what it can do. The other points "delete this chat" at Settings → History. Look-alike dev questions such as "order by date in sql", "text me the summary" and "lock file in npm" still go to the model. Test added in test/brain.test.js and checked to fail before the change.

Left for later: "set an alarm for 7" and "wake me at 7" are still not parsed as commands. "repeat that" and "shorter" work on the model but have no code path. The 6 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-12-05 — reminders, timers and alarms (twenty-ninth pass)

Tried 34 phrasings such as "alarm 7am", "alarm for 7:15 pm", "set my alarm to 7", "an alarm for 7", "alarm clock 7am", "wake me at 7 tomorrow", "timer 1h30", "focus for an hour", "reminder: dentist friday 2pm" and "snooze 10".

As a user, the worst problem was that an alarm only worked if I said "set an alarm". The short forms people actually type, "alarm 7am" and "alarm for 7:15 pm", and "set my alarm to 7", went to the model, which cannot ring anything.

Fixed: the alarm rule in brain/commands.js now accepts a missing "set", "my", "an", "clock" and "to". Test added in test/assistant.test.js and checked to fail before the change.

Left for later: "snooze 10", "cancel my timer" and "how much time is left on my timer" are not understood. "remind me every day to stretch" still makes a one-time reminder with "every day" in the title. The 6 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-12-05 — memory and privacy, redaction (twenty-sixth pass)

Tried 60 snippets such as pins, wifi keys, card numbers, ssn spacing, one-time codes, connection strings, private key blocks and password lines in several shapes.

As a user, nearly everything was hidden. The leaks were backup and recovery codes ("backup code: 8493-2210", "recovery code is ABCD-EFGH-1234") and "wifi key: ...", which went to the model untouched.

Fixed: the account rule now also covers backup, recovery and reset codes and wifi keys. Test added in test/browser.test.js. Prose without a digit, like "recovery code path", stays readable.

Left for later: "pwd=abc" and "pw hunter2x" stay visible, "use code 884211 to sign in" is not matched, and "Login: bob / Passw0rd!" is not matched. Each risks hiding normal sentences. The 49 failures in `npm test` are the same ones as on main in this sandbox (missing built data and dependencies).

## 2026-12-05 — routines, naming a routine by its time (sixteenth pass)

Tried 24 routine phrasings ("every other day at noon", "twice a day", "every 2 weeks on friday", typos, bad times, "every day" with no task) and 26 commands such as "pause the gym routine", "delete all routines", "run gym now" and "the 9am one".

As a user, creating routines mostly worked. Saying "pause my 9am routine" found nothing, because the routine is described as "9:00 AM" and no word of that equals "9am".

Fixed: matchRoutines now reads a clock time like "9am" or "6:30 pm" in the name and matches routines that start then. Two routines at the same time still ask which one. Test added in test/routines.test.js and checked to fail before the change.

Left for later: "run gym now", "snooze gym", "rename gym to workout", "change gym to 7am" and "how many routines" are not understood. "Every first monday" is not understood and the card asks. The 6 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-12-05 — translation and definitions, "what does this mean in english" (twenty-seventh pass)

Tried 32 typed dictionary and synonym asks such as "define ephemeral", "meaning of serendipity", "what does LGTM mean", "another word for big", "opposite of hot" and "define 猫", 20 translate phrasings, and 28 words through the WordNet lookup once the index was built.

As a user, the dictionary phrasings all worked. The gap was "what does this mean in english" on a foreign selection. It went to the model as a free question, while "what does this say in english" already used the translate chip and the offline translator.

Fixed: the translate template in brain/intents.js now accepts "what does this/that/it mean in english". Plain "what does this mean" still explains. Test added in test/voice.test.js and checked to fail before the change.

Left for later: "another word for said" answers "aforesaid, aforementioned" because WordNet only has an adjective entry, and the verb "say" is what people mean. A code rule cannot tell that from "left" or "saw". "what language is this" could be answered by franc in code but goes to the model. "what does ASAP stand for" still looks up "ASAP stand for" and falls through to the model, and a small acronym table would answer it. "define making" and "define dying" show the noun first. `npm test` passes fully here (494 tests) after building the WordNet index with `npm run postinstall` in node_modules/wordpos.

## 2026-12-05 — developer help, error table (twenty-seventh pass)

Tried 33 pasted errors such as Rust linker failures, node-gyp, unhandled rejections, Oracle codes, Maven failures, detached HEAD, SSH host key changes, Terraform locks, Go modules and Homebrew on Intel prefix.

As a user, the worst result was not a miss. "linker `cc` not found" matched the generic "File not found" entry because of its "No such file or directory" note, so the cat sent a Rust user to check file paths.

Fixed: added entries for the missing C linker (Rust), node-gyp not finding Python, and unhandled promise rejections. The first two sit before "File not found". The rejection entry is last in the table, because Node wraps real errors such as "fetch failed" in that warning and the specific entry should win. Tests added in test/modes.test.js.

Left for later: Oracle ORA codes, Maven BUILD FAILURE, detached HEAD, "Port 3000 is already in use", SSH "REMOTE HOST IDENTIFICATION HAS CHANGED", Terraform state lock, Go "cannot find main module" and the Homebrew Intel prefix error still reach the model. The same 6 WordNet and demo failures appear in `npm test` from the sandbox install, 488 pass.

## 2026-12-05 — developer help, JSON to DTO, Kotlin typed asks (twenty-third pass)

Tried typed asks and JSON pastes for Java, TypeScript and Kotlin, including snake case keys, nulls and dates.

As a user, the Kotlin generator gave good output (Jackson names, no required flags), but there was no way to reach it. "make a kotlin data class from this json" went to the language model, which can invent fields.

Fixed: typed asks for a Kotlin data class, DTO or class, and "json to kotlin", now run the code tier through a new `make_dto_kotlin` task. Test added in test/voice.test.js.

Left for later: Kotlin has no chip. "typescript types for this" with the language first is not matched. The 6 failures in `npm test` are the usual WordNet and demo ones from the sandbox install, and they fail the same way on the branch before this change.

## 2026-12-05 — follow-up conversations, cat talk (twenty-sixth pass)

Tried 36 short asks inside a thread such as "repeat that", "shorter", "tl;dr", "eli5", "go on", "stop", "meow", "purr", "good boy", "you there?" and "are you real".

As a user, the cute asks cost the most. "meow", "good boy" and "you there?" went to the small model, which is slow and answers with a paragraph about cats. A companion that cannot purr back instantly feels like a chatbot. "repeat that", "shorter" and "eli5" reach the model with the thread history and behave fine.

Fixed: one instant rule in brain/resolve.js answers meows, purrs, calling sounds, "good boy/cat" and "you there?" with a short purr and a prompt to ask. Questions such as "why do cats purr" and "good practices for java" still go to the model. Test added in test/brain.test.js.

Left for later: "stop" and "cancel" in a thread go to the model, though nothing is running. "are you sure" can make the model flip its answer. The 6 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-12-05 — history, finding a chat or a past lookup (fifth pass)

Tried 36 asks such as "what did i ask yesterday", "did we talk about cats", "search history for rust", "what was my last question", "continue my last chat" and "find my chat with docker".

As a user, most asks worked. Three did not. "Find my chat with docker" searched files on disk. "What was that recipe I looked up" went to the model, which cannot see the history and may invent an answer. "What's my history about css" also reached the model.

Fixed: the find-a-chat rule in brain/commands.js accepts "with" and "regarding", "what was that X I looked up/searched/asked about/read about" searches the history for X, and "my history about X" works like "history about X". Generic nouns such as "thing" or "question" are not taken as the topic. Test extended in test/assistant.test.js and checked to fail before the change.

Left for later: "how many questions have i asked", "continue my last chat", "resume last conversation" and "go back to the docker chat" go to the model, though History → Continue exists in the UI. The 6 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-12-05 — memory commands, destination last (fifteenth pass)

Tried 35 phrasings such as "remember I'm allergic to peanuts", "i'm vegan, remember that", "save that I like dark mode to memory", "forget what I said about pizza", "wipe your memory of me", "never remember anything about my health" and "remember this".

As a user, three phrasings fell through to the model, which might say it saved or wiped something when nothing happened. "save that … to memory" saved nothing, "forget what I said about pizza" searched memories for the whole sentence and found nothing, and "wipe your memory of me" was not a wipe.

Fixed: parseCommand now reads "save/add/put X to memory", drops "what I said about" from a forget topic and accepts "memory of me" in the wipe phrase. Test added in test/assistant.test.js.

Left for later: "never remember anything about my health" is a topic block, not a global privacy switch, so it still goes to the model. "memorize my wifi is home123" saves a secret-looking line, which needs a decision about redaction on save. The 6 failures in `npm test` are the WordNet and demo ones from the sandbox install.

## 2026-12-06 — shopping and unit price, spelled-out quantities (twenty-eighth pass)

Tried 38 size strings such as "Pack of 3, 500g each", "1,5 l", "Case of 24 x 12 fl oz", "6 pk 12oz", "32 oz (2 lb)" and "5×1 kg" through parseQuantity.

As a user, most were right. Two gave a price per unit that was too high or too low. "two 16 oz bottles" counted one bottle, so the unit price doubled. "half a pound" counted a whole pound, so it halved the price per unit.

Fixed: a spelled-out count directly before a measure now multiplies it, and "half a/an" is read as a half. Test added in test/modes.test.js and checked to fail before the change.

Left for later: "3 ct / 5 oz" reads as one 5 oz size, which may be a pack total. The 6 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-12-06 — notes, open and privacy commands (first pass)

Tried 35 typed commands such as "note: buy oat milk", "add to my notes: dentist", "open github.com", "go to youtube", "copy that", "text mom", "quit loon", "developer mode", "turn off privacy mode" and "privacy mode on".

As a user, the most confusing result was "turn off privacy mode". It was treated as a request to turn privacy on, and the reply told me to "Turn on Settings → Privacy mode". "turn on memory" got the same wrong reply.

Fixed: parseCommand marks the reverse phrasings ("turn off privacy mode", "private mode off", "turn on memory") with `off`, and the reply now says to turn privacy mode off in Settings. Test added in test/assistant.test.js.

Left for later: "add to my notes: dentist", "show my notes", "go to youtube", "search my files for tax", "email bob about lunch", "text mom" and "call dad" are not matched and go to the model. "quit loon", "be quiet" and "mute" are also not matched. The 6 failing tests in `npm test` are the WordNet and demo ones from the sandbox install.

## 2026-12-06 — settings UI, reply style feedback (twenty-first pass)

Tried 40 style requests such as "stop the sass", "terse mode", "use english again", "❤️ more emoji", "be warmer", "eli5", "stop with the jokes", "use spanish" and "give me more".

As a user, most wording worked. The misses were ordinary phrases. "stop the sass" and "stop with the jokes" did nothing, "use english again" could not undo a language switch, and "terse mode" was ignored. An emoji written with a variation selector (❤️) left a stray character that made "❤️ more emoji" fail.

Fixed: parseFeedback in brain/personal.js now reads "stop the sass/snark/jokes" as fewer jokes, "terse/brief/short mode" as short replies, "use english" and "english again" as back to English, and it strips variation selectors with the emoji. Test added in test/personal.test.js and checked to fail before the change.

Left for later: "be warmer", "be nicer", "use bullet points", "talk simpler" and "eli5" have no matching setting. "give me more" is ambiguous with a follow-up, so it stays unmatched. The 6 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-12-06 — food and menu, other currencies (twenty-ninth pass)

Tried 8 messy menus (baht, yen, Swiss francs, prices with no symbol, Thai dishes, pizzas, calorie bowls, fusion dishes) through extractMenu, score and recommend.

As a user, the worst problem was that a menu priced in baht or yen came back empty, so Loon had nothing to recommend. A menu in francs kept "CHF" inside every dish name and showed the prices with a dollar sign, which is wrong. "Larb Gai" (chicken salad), "Tom Yum Goong" (shrimp soup) and "Capricciosa" (ham pizza) were offered as likely vegetarian.

Fixed: the menu price reader knows ฿ ¥ ₹ ₩ and the codes CHF, USD, EUR, GBP, THB and JPY, before or after the number, and shows the right currency in the answer. Gai, goong and capricciosa count as meat or fish. Test added in test/modes.test.js and checked to fail before the change.

Left for later: "Napoli" still counts as vegetarian, and yen or won prices print with two decimals. The 6 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-12-06 — reminders, timers and focus (twenty-seventh pass)

Tried 60 typed phrasings such as "remind me in 90 sec to flip", "timer 1 hr 15 min", "remind me tmrw at 3 to call", "remind me to drink water every hour", "stop the timer", "can you cancel my timer", "how long is left on my timer" and "do i have any reminders".

As a user, setting reminders and timers worked in every shape I tried, and "every day" or "every hour" reminders already become routines with a confirm card. The problem was on the other side. Loon cannot list, cancel or snooze reminders, and the instant answer that says so only matched a few phrasings. "stop the timer", "can you cancel my timer", "cancel my reminder to call mom", "is my timer still running" and "do i have any reminders" went to the language model, which can claim it cancelled something.

Fixed: the Reminders answer in brain/resolve.js now also covers stop and end, a polite "can you", a named length or task ("cancel the 5 minute timer"), "do i have any reminders", and questions about time left or whether a timer is running. Test extended in test/brain.test.js and checked to fail before the change.

Left for later: a bare "how much time is left" still goes to the model, since it could also mean a focus session. The 6 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-12-06 — history, continuing a chat (sixth pass)

Tried 19 asks such as "continue my last chat", "resume last conversation", "reopen my last chat", "go back to the docker chat", "find the thing about kubernetes in my history", "clear history pls" and "search my history for 🦀".

As a user, "continue my last chat" went to the model, which cannot reopen anything and may say it did. "Find the thing about kubernetes in my history" searched for the words "the thing about kubernetes", so it found nothing.

Fixed: "continue, resume or reopen my last chat or conversation" now shows the recent history with a line pointing to Settings → History → Continue. The history search drops a leading "the thing/stuff about". Test extended in test/assistant.test.js.

Left for later: "go back to the docker chat", "how many questions have i asked" and "hist" still go to the model. The 6 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-12-06 — page kinds, shop buttons in other wording (twentieth pass)

Tried 12 small shop pages with prices in euro, krona, rupee, yen, real and pound, and buttons in several languages.

As a user, UK shops with "Add to trolley", eBay style "Buy it now", Dutch "In winkelwagen" and Portuguese "Adicionar ao carrinho" were not seen as shopping pages, so Loon did not offer to compare prices there.

Fixed: the buy button list in extension/lib/page-kind.js knows those four. Test added in test/browser.test.js and checked to fail before the change.

Left for later: pages with prices and only an icon cart button still read as other. The 6 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-12-06 — onboarding, "Get to know you" (fourth pass)

Tried 44 answers for the name, allergy and interest boxes, such as "none lol", "not really, just picky", "shellfish (severe)", "wheat/gluten", "AI/ML", "D&D", "Ada 😺" and "Hi! I am Sam, how are you".

As a user, the worst problem was a joke or a shrug becoming a pinned allergy. "none lol" was saved as "I'm allergic to none lol" and "not really, just picky" as "I'm allergic to just picky". That fact goes to the model with every food question.

Fixed: the shared list reader in brain/personal.js treats "lol", "lmao" and "haha" after a decline as part of the decline, and "not really, …" is a decline lead. Test added in test/conversations.test.js and checked to fail before the change.

Left for later: "I like to read and write" becomes "interested in read and write". Names keep their typed case ("ada lovelace", "ADA"). The 6 failures in `npm test` here are the usual WordNet and demo ones from the sandbox install.

## 2026-12-06 — selection chips and classification (twenty-sixth pass)

Tried 58 selections such as "tbh idk", "lol", "e.g.", "vs.", "Wi-Fi", "C++", "@user", "#hashtag", "50%", "café", "привет", "你好", "pls help" and "rm -rf /".

As a user, selecting an @mention, a #hashtag or an abbreviation like "e.g." or "etc." offered Define, which has no entry for them.

Fixed: extension/lib/classify.js now treats @mentions, #hashtags and e.g., i.e., vs., etc., cf. and viz. as not a word, so they get the Explain chips. Test added in test/browser.test.js and checked to fail before the change.

Left for later: chat fragments such as "tbh idk", "lol" and "pls help" still count as words. "SELECT 1" counts as a word. The 6 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-12-06 — typed questions and instant answers, percent off a price (twenty-ninth pass)

Tried 37 questions such as "15% of 80", "tip on $45 at 18%", "split 120 between 5", "10 km in miles", "1.5k + 2k", "59.99 minus 20%", "half of 90", "100 usd to eur", "256 in binary" and "what's 8% sales tax on 24.50".

As a user, the worst problem was "59.99 minus 20%" answering "47.992." The price kept three decimals while "20% off 59.99" correctly said 47.99.

Fixed: percent plus and minus answers now stop at cents when the starting number has two decimals. Test added in test/brain.test.js.

Left for later: "what's 8% sales tax on 24.50", "256 in binary", "1e3 + 1" and "3 dozen eggs times 2" are not handled and go to the model. Currency conversion has no rates, so it correctly falls through. "2 weeks is about 14 days" says "about" for an exact answer. The 6 failures in `npm test` are the WordNet and demo ones from the sandbox install.

## 2026-12-06 — memory and privacy, redaction (twenty-sixth pass)

Tried 25 snippets such as .env lines, connection strings, card numbers with dashes, SSNs with spaces, X-Api-Key headers, quoted secrets with spaces, Stripe keys and a Japanese password sentence.

As a user, nearly everything was hidden. The one clear leak was `Authorization: ApiKey <key>`, which went to the model untouched because only token, bearer and basic were recognized as schemes.

Fixed: the Authorization rule now also knows ApiKey, Digest, Negotiate, NTLM and HMAC. Test added in test/browser.test.js.

Left for later: `api_key: abc` (value under 4 characters), email addresses and phone numbers, and passwords in Japanese or other scripts are not redacted. The 6 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-12-06 — history, chats without an article (seventh pass)

Tried 37 asks such as "go back to the docker chat", "find chats about rust", "search chats for rust", "what was my first question", "how many questions have i asked", "look at my history for docker" and "did we ever talk about cats".

As a user, most asks worked. "Find chats about rust" looked for a file named like that on disk, and "search chats for rust" reached the model, which cannot see the history.

Fixed: the find-a-chat rule in brain/commands.js now accepts the plural nouns chats, conversations, questions and searches with no article, and the verb "search". Test extended in test/assistant.test.js and checked to fail before the change.

Left for later: "what was my first question" and "how many questions have i asked" go to the model, since the history search has no oldest-first or count mode. "look at my history for docker", "go back to the docker chat" and "my chats" also reach the model. The 6 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-12-07 — typed questions, math and conversions (second pass)

Tried 120 inputs such as "what's 20% of 150", "how many cm in an inch", "98.6 f to c", "8 fl oz to ml", "250 milliliters to cups", "3 yrs in days", "30 secs in ms", "1 tonne to kg", "2024-12-01", "3-4 people" and "0/0".

As a user, arithmetic, percentages, tips and the common conversions were solid, and dates and ranges were left alone. The worst problem was that cooking and metric phrasing missed the instant answer and went to the model. "8 fl oz to ml", "250 milliliters to cups", "100 centimetres in inches", "500 milligrams to grams", "1 yr in days" and "30 secs in ms" all fell through.

Fixed: calc.js now knows spelled-out milli and centi units, "fl oz" and "fluid ounces", ltr, tbs, yr, wk, ms and tonne, and prints "fl oz" with its space. Test added in test/brain.test.js and checked to fail before the change.

Left for later: "1 cup in oz" and "8 ounces in cups" are ambiguous between weight and fluid, so they still go to the model. "40 miles per hour in km/h", "how long is 5 min in sec", "2(3+4)", "2 to the 10" and "5 sq ft to m2" are not matched. "25 mph in m/s" prints "mps".

## 2026-12-07 — writing tools, typed fixed edits (twenty-third pass)

Tried 60 typed edit asks such as "make it more concise", "tighten this up", "soften the tone", "make it punchier", "proofread this please", "fix the typos", "correct my english", "fix its grammar" and "fix typos only".

As a user, most asks were handled by the chip tier. Three plain grammar asks were not. "correct my english" and "fix its grammar" went to the model as free questions, even though "fix my english" and "fix my grammar" use the cached edit. "fix typos only" did the same.

Fixed: the fix grammar template now accepts "correct my english", "its" and "their" before grammar words, and a trailing "only". Test cases added in test/voice.test.js and checked to fail before the change.

Left for later: "make it longer", "expand this", "turn this into bullets" and "make it a tweet" have no chip task and go to the model, which is fine for now. Mixed asks like "make it professional and short" also go to the model on purpose. `npm test` shows the same 6 failures as main in this sandbox (WordNet data and demo test).

## 2026-12-07 — typed questions, speed conversions (third pass)

Tried 16 speed and unit asks such as "25 mph in m/s", "100 km/h to mph", "40 miles per hour in km/h", "10 km per hour in mph", "30 knots in mph" and "3 hrs in min".

As a user, the answer to "25 mph in m/s" came back as "11.176 mps" and "100 km/h to mph" as "100 kph". Those are not the words I typed. "40 miles per hour in km/h" was not matched at all and went to the model.

Fixed: the answer now repeats km/h and m/s as typed, and "miles per hour", "kilometers per hour" and "meters per second" are read as speeds. Cases added in test/brain.test.js and checked to fail before the change.

Left for later: "how long is 5 min in sec", "a mile in km", "2(3+4)", "2 to the 10" and "5 sq ft to m2" are still not matched. `npm test` shows the same 6 failures as main in this sandbox (WordNet data and demo test).

## 2026-12-07 — developer help, error table (twenty-eighth pass)

Tried 33 pasted errors such as Python ValueError and KeyError, Rust borrow errors, segfaults, npm ELIFECYCLE, React key warnings, 429 and 503, shell "command not found", Docker, Maven, Oracle, detached HEAD, SSH host key changes, Terraform locks and Go modules.

As a user, most common errors were already answered instantly. The gaps were the ones left from the earlier pass. "Port 3000 is already in use" (the Vite wording) missed the port entry because it only allowed "was". SSH host key changes, detached HEAD, Terraform state locks and Go's missing go.mod all went to the model.

Fixed: the port rule accepts "is already in use", and four new entries cover those errors. The SSH entry says a changed key can also mean interception, so the cat does not just tell people to delete the key. Tests added in test/modes.test.js and checked to fail before the change.

Left for later: Oracle ORA codes and Maven "BUILD FAILURE" still reach the model. A Maven entry would need to key on the specific plugin error, since BUILD FAILURE alone has many causes. The 6 WordNet and demo failures in `npm test` come from the sandbox install, 496 pass.

## 2026-12-07 — translation and definitions (twenty-eighth pass)

Tried 70 asks such as "translate this to spanish", "how do you say hello in spanish", "what does bonjour mean", "what does ASAP stand for", "how do you define ephemeral", "what is a good word for sad", "opposite of happy" and "define ephemeral and ubiquitous".

As a user, definitions, synonyms and antonyms were mostly answered instantly. Two plain phrasings fell through to the model, "how do you define X" and "a good word for X".

Fixed: the dictionary and synonym patterns in brain/define.js accept both. Test added in test/brain.test.js.

Left for later: "translate this to spanish", "how do you say hello in spanish" and "say thank you in japanese" go to the model, since the offline translator only translates into English or Spanish for a selection. "what does ASAP stand for" is read as a dictionary term "ASAP stand for", which finds nothing and falls to the model. "what language is this" has no instant answer even though franc could give one. `npm test` shows the same 6 WordNet and demo failures as main in this sandbox.

## 2026-12-07 — follow-up conversations, dismissals (twenty-seventh pass)

Tried 43 short asks inside a thread such as "stop", "cancel", "never mind", "nvm", "forget it", "ok", "k", "are you sure", "really?", "why", "oops", "try again", "more" and emoji.

As a user, "never mind" and "nvm" got "Night! I'll keep watch. *curls up*", which is the goodbye reply and reads as odd when I just dropped a question. "forget it" went to the model.

Fixed: "never mind", "nvm", "nm", "forget it", "forget that" and "drop it" (with an optional "ok" first) now get a short instant reply in brain/resolve.js, and they no longer share the goodbye rule. Test added in test/brain.test.js.

Left for later: bare "stop" and "cancel" still reach the model on purpose, since they can mean a timer (an existing test covers this). "ok", "yes" and "no" also go to the model, which is right when the cat just asked a question. "are you sure" and "really?" can make the model flip its answer. The 6 WordNet and demo failures in `npm test` come from the sandbox install, 498 pass.

## 2026-12-07 — routines, bare clock times and "every 3rd day" (seventeenth pass)

Tried 30 routine phrasings such as "every weekday 8:30 summarize my day", "daily at noon drink water", "every other tuesday at 10 pay rent", "every 3rd day at 8am water plants", "twice a day at 9am and 5pm", "every wednesday at 3:30pm 🐱 feed the cat" and a few typos and impossible times.

As a user, "every weekday 8:30 stretch" set the routine for 9:00 and turned the message into "8:30 stretch", so the time I typed was lost. "every 3rd day at 8am water plants" became the 3rd of every month with the message "Day water plants", which is a different schedule than I asked for.

Fixed: in brain/routines.js a clock time with a colon and no "at" is now read as the time, and "every 3rd day" is read like "every 3 days". Test added in test/routines.test.js.

Left for later: "every day at 9am and 5:30 check mail" keeps "5:30" in the message because the multiple-time guard only knows am/pm times. A typo like "evry day" gets no routine card. "remind me every day at 9am" asks for the message, which is fine. The 6 WordNet and demo failures in `npm test` come from the sandbox install, 499 pass.

## 2026-12-07 — developer help, error table (twenty-ninth pass)

Tried 73 pasted errors, from shell, Python, Node, Rust, React, TypeScript, git, Docker, Java and SQL, including messy ones like "Uncaught ReferenceError: $ is not defined" and a bare "Object is possibly 'undefined'.".

As a user, two very common errors got no instant answer. `ReferenceError: $ is not defined` (jQuery not loaded) missed because the name pattern did not allow a dollar sign. TypeScript's "Object is possibly 'undefined'" has no table entry, so it went to the model.

Fixed: the ReferenceError rule accepts `$` in names and mentions library globals in its fix list. A new entry covers TS2531, TS2532, TS2533 and TS18047 to TS18049 plus the plain "is possibly null or undefined" wording. Test added in test/modes.test.js.

Left for later: `curl: (7) Failed to connect`, "pull access denied" from Docker, JAVA_HOME not set, Spring UnsatisfiedDependencyException and `RangeError: Invalid array length` still go to the model. The 6 failures in `npm test` here are the WordNet and demo ones from the sandbox install.

## 2026-12-07 — page kinds, sensitive hosts (thirtieth pass)

Tried 30 small pages and 60 bank, crypto and health hostnames, such as lloydsbank.co.uk, truist.com, credit-agricole.fr, okx.com and unitedhealthcare.com.

As a user, the worst problem was that logged-in account pages on many real banks, exchanges and insurers were read as normal pages. A dashboard has no password field, so only the host list protects it, and about 40 common hosts were missing.

Fixed: added those hosts to the sensitive list in extension/lib/page-kind.js. Test added in test/browser.test.js and checked to fail before the change.

Left for later: NewsArticle and BlogPosting JSON-LD pages without an article tag and under 600 words read as other. A grocery page with five prices and food words reads as a menu even when it has an add to cart button. leetcode.cn is not treated as a LeetCode page. The 6 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-12-07 — shopping and unit price, verdict honesty (twenty-ninth pass)

Tried 60 size and price strings and a few small product lists, such as "12 ct 8 oz", "1 lb (16 oz) 2 pack", "$15.00 $20.00 (25% off)", "R$ 25,90", "Was: $20 Sale: $15", and rice and olive oil lists with mixed ratings and currencies.

As a user, the parsing held up. The annoying part was the verdict. A 2kg rice bag rated 2.1★ won "best value" and the bubble said it wins "but it's close" with no word about the rating. The table showed the warning, but the sentence I would read first hid it.

Fixed: verdict in brain/shopping.js now adds "Heads up" with the winner's warnings (low rating, few reviews, sponsored) and drops the happy mood when there is one. Test added in test/modes.test.js and checked to fail before the change.

Left for later: items in different currencies are ranked as if they were the same currency (JSON-LD only, since the plain extractor always says USD). "1.299 €" reads as 1.29. "12 ct 8 oz" and "8 oz, 3 count" read as one 8 oz item, which is ambiguous. The 6 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-12-07 — memory commands, questions saved as facts (sixteenth pass)

Tried 63 phrasings such as "remember i'm allergic to peanuts", "keep in mind i'm left handed", "forget my allergies", "never remember my passwords", "remember my card number is …", "can you remember things?", "will you remember this?" and "remember where I put my keys?".

As a user, saving and forgetting worked and secrets were refused. The annoying part was that questions about memory were stored as facts. "can you remember things?" saved "things", "will you remember this?" saved "this", and "remember how I fixed that bug?" saved "how I fixed that bug". Each later went into prompts as something I had told the cat.

Fixed: bare "this", "that", "things" and "stuff" save nothing, and a question that starts with what, where, who, why, how, whether or which and ends in a question mark is passed on instead of saved. "remember where I parked, level 3" still saves. Test added in test/assistant.test.js.

Left for later: "remember me as Sam" saves "me as Sam" and should become "Call me Sam". "remember i like coffee, forget i like tea" saves both halves as one fact. "never remember my passwords" and "don't remember this" go to the model, which could claim it has stopped remembering. The 6 failures in `npm test` are the WordNet and demo ones from the sandbox install.

## 2026-12-07 — developer help, JSON to DTO, placeholders in examples (twenty-fourth pass)

Tried 30 pastes through the Java, TypeScript and Kotlin generators, including big integers, empty arrays, mixed arrays, dates, UUIDs, keys with spaces or keywords, JS and Python literals, curl output, BOMs, curly quotes, line numbers and an escaped string.

As a user, the types were right almost everywhere. The one common miss was JSON copied from API docs, where a "..." stands in for more items or fields. Those pastes were rejected as "not valid JSON".

Fixed: the loose JSON reader now drops a bare "..." (or the ellipsis character) outside strings, together with the comma after it. Test added in test/modes.test.js and checked to fail before the change.

Left for later: placeholders like `<int>` are still rejected. A 20 digit integer is still typed as double. A mixed array like `[1, "two", null]` gives a Java class with public fields and no getters. The 6 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-12-08 — reminders, timers and focus (twenty-eighth pass)

Tried 36 typed phrasings such as "remind me in half an hour to stretch", "set a reminder for 3pm to call bob", "reminder: dentist friday 2pm", "timer 1:30", "wake me at 7", "focus for 25 minutes", "pomodoro", "schedule a meeting tomorrow at 3pm with sam" and "remind me to take meds at 8am and 8pm".

As a user, nearly everything worked. The one real problem is a reminder with two times. "remind me to take meds at 8am and 8pm" becomes a single reminder titled "take meds and 8pm" that fires at 8am, so the 8pm one is quietly lost. "timer 1:30" is read as 90 seconds, which is a fair guess but could also mean an hour and a half.

Fixed: nothing this run. Declining a reminder with two times needs a new answer in brain/resolve.js and a decision on whether to create two reminders, which I did not want to guess at.

Left for later: reminders with two times should either make two reminders or say that Loon sets one at a time. Cancel, list and snooze already get the honest Reminders answer.

## 2026-12-08 — writing tools, typed edits on a selection

Tried 40 typed asks next to a selection, such as "make it shorter", "pls shorten it", "can u fix the grammar", "rewrite it in a friendly tone", "SHORTEN IT", "fix this", "correct this", "make it longer" and "turn this into bullet points".

As a user, the edit phrases are well covered. The one wrong answer was a bare "fix this" or "fix it" on a selected stack trace or code. It ran the grammar checker, which has nothing useful to say about an error.

Fixed: selectionTask now takes the selection kind. A bare "fix this", "fix it" or "correct that" means the likely fix on a stack trace and the bug check on code, and stays a grammar fix on prose. "Fix my grammar" is unchanged on any kind. Test added in test/voice.test.js.

Left for later: "make it longer", "expand this", "more detailed", "turn this into bullet points", "make it punchier" and "make it sound smarter" have no edit task and go to the model as free questions, so the result cannot be swapped into a text field. The 6 failures in `npm test` are the WordNet and demo ones from the sandbox install.

## 2026-12-08 — onboarding, "Get to know you" (fifth pass)

Tried 51 answers for the name, allergy and interest boxes, such as "just Ada", "Ada - thanks", "I avoid pork", "sulfites?", "Peanuts / Sesame", "nuts (mild)", "🥜 peanuts" and "李雷".

As a user, the worst problem was "I avoid pork" typed into the allergy box becoming "I'm allergic to I avoid pork", which goes to the model with every food question. "just Ada" became "Call me just Ada", "Ada - thanks" became "Call me Ada -" and "sulfites?" kept its question mark.

Fixed: "I avoid" and "I never eat" count as avoided foods, a leading "just" and trailing dashes are dropped from names, and a trailing question mark is dropped from list items. Test added in test/conversations.test.js and checked to fail before the change.

Left for later: "peanuts. also soy" stays one item, "i dunno maybe nuts" is kept whole, and "I like to read and write" becomes "interested in read and write". The failures in `npm test` here are the usual WordNet and demo ones from the sandbox install.

## 2026-12-08 — reminders and timers, typed time shorthand (twenty-ninth pass)

Tried 64 typed asks such as "remind me in half an hour", "remind me at 12am", "remind me december 31 at 11pm", "remind me saturday morning to run", "reminder: dentist friday 2pm", "timer for 1 hr 30 min", "set alarm for 6:30" and "remind me at 7:15a". Cancel, list and snooze asks already get the honest Reminders app answer, and "every hour" reminders already become routines.

As a user, nearly everything held up. The one miss was shorthand like "7:15a" or "5p". The time was not read, so the reminder had no time and a title of "at 7:15a".

Fixed: extractWhen in brain/commands.js rewrites "7:15a" and "5p" to am and pm before chrono reads them. Test added in test/assistant.test.js and checked to fail before the change.

Left for later: "remind me at 25:00", "remind me in 0 minutes" and "remind me after lunch" keep the odd time text in the title with no time. A leading emoji ("📌 remind me …") makes the whole ask fall through to the model. The 6 failures in `npm test` here are the WordNet and demo ones from the sandbox install.

## 2026-12-08 — food and menu, thousands separators (thirtieth pass)

Tried 8 menus in yen, won, euro, baht, rupee and dollars with dishes like ramen, bibimbap, pad thai, tikka, omelettes and risotto, asking for lightest and highest protein picks.

As a user, the worst problem was wrong numbers on any yen or won menu. "Tonkotsu Ramen ¥1,200" became a dish called "Tonkotsu Ramen 0" costing ¥1.20, and "Bibimbap ₩12,000" became "Bibimbap 0" at ₩12. The answer also printed whole-currency prices with two decimals.

Fixed: the menu price reader in brain/food.js accepts a thousands separator (1,200 is twelve hundred, 11,50 is still a decimal comma), and yen and won prices print as whole numbers with a separator. Test added in test/modes.test.js. The names and prices checked by hand before the change were the broken ones above.

Left for later: "Chicken Tikka 14.99" next to a rupee dish gets a dollar sign, and "Napoli" still counts as vegetarian. The 6 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-12-08 — translation and definitions (twenty-seventh pass)

Tried about 80 phrasings through dictionaryTerm, synonymTerm, antonymTerm and the intent router. They included shouting, quotes, "wut does", "what does X mean again lol", "hey loon", accented words, "x-ray", numbers, "define X in simple terms", and typed translation asks into Spanish, French, German, Italian and Japanese.

Nothing worth fixing turned up. Every dictionary, synonym and antonym phrasing reached the right term or fell through to the model on purpose (two-word lists, "in simple terms", "in spanish"). Typed translation into a language other than English goes to the model with the selection, which is the intended design.

I could not check the WordNet lookups themselves, because the sandbox install skips the WordNet index files. No code change in this run.

## 2026-12-08 — selection chips and classification (twenty-seventh pass)

Tried 58 selections such as "at Foo.bar (file.js:10:5)", "$1,200 USD", "192.168.1.1", "COVID-19", "state-of-the-art", "Привет", "你好世界", "git commit -m", "SELECT * FROM users" and "O(n log n)".

As a user, two were wrong. A single JavaScript stack frame like "at Foo.bar (file.js:10:5)" offered Define, and a price with a currency code like "$1,200 USD" also offered Define.

Fixed: extension/lib/classify.js treats a lone JavaScript stack frame as an error, and a currency symbol with an amount and optional code as not a word. Test added in test/browser.test.js and checked to fail before the change.

Left for later: "ISBN 978-3-16-148410-0" and "Dr. Smith" still count as words. The 6 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-12-08 — history, naming a chat by topic (eighth pass)

Tried 33 asks such as "find chat about react", "continue the docker chat", "go back to the docker chat", "my chats", "what was my first question", "show my last 5 questions" and "what did I ask yesterday".

As a user, most asks worked. "Find chat about react" with no article searched the disk for a file, and "continue the docker chat" or "go back to the docker chat" reached the model, which cannot reopen anything.

Fixed: the find-a-chat rule in brain/commands.js accepts a singular chat or conversation with no article, and a new rule reads "continue", "resume", "reopen" or "go back to" plus a topic and a chat, then searches the history and points to Settings → History → Continue. Tests extended in test/assistant.test.js and checked to fail before the change.

Left for later: "my chats", "what was my first question", "how many questions have I asked" and a misspelled "whaat did i ask" still go to the model. The 6 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-12-08 — open and launch commands (sixteenth pass)

Tried 66 asks such as "open safari", "open vs code", "open the browser", "open itunes", "open docker desktop", "open activity monitor", "open ~/Desktop", "open safari and go to google.com" and "opne spotify".

As a user, "open the browser" and "open my browser" showed a confirm card for an app called "browser", which macOS cannot find, so it failed only after I pressed confirm. "open itunes" and "open docker desktop" did the same, because iTunes is now Music and the app is just called Docker. "open web browser" was read as an app called "web".

Fixed: browser and web browser now map to Safari, itunes to Music and docker desktop to Docker, and the "X browser" shortcut no longer eats "web". The confirm card names Safari, so it is clear which app opens. Tests extended in test/assistant.test.js and checked to fail before the change.

Left for later: Loon cannot read the default browser, so "open the browser" always means Safari. "open cal" and "opne spotify" (typo) are not handled. The 6 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-12-08 — memory and privacy, redaction (twenty-seventh pass)

Tried 23 snippets such as SSNs with spaces, cards with expiry dates, IBANs, "cvv 123", .env lines, "pw:hunter2", "mdp:", a curl header with an API key, a passport number and an AWS key pair pasted from the console.

As a user, almost everything was hidden. The miss was the AWS secret key when it follows the bare word "secret" (as the console shows it). The access key id was hidden but the 40 character secret next to it went to the model.

Fixed: a new rule hides a 40 character mixed-case secret after "secret", "secret key" or "secret access key". The length and the mixed characters keep "secret recipe" readable. Test added in test/browser.test.js and checked to fail before the change.

Left for later: emails, phone numbers and dates of birth are never redacted. That looks deliberate, but it should be decided and written down. The 6 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-12-08 — routines (nineteenth pass)

Tried 32 phrasings such as "every day", "every morning at 8 stretch", "every sunday", "every 15 min", "every 2 hours drink water", "watch the price of this daily", "every mon wed fri at 6am gym", "every 1st and 15th pay rent", "every day at 9 and 5 stretch" and "tous les jours à 9h".

As a user, the empty cases already land on a confirm card marked as not fully understood, so those are safe. The worst problem was "every 1st and 15th pay rent". It became a monthly routine on the 1st with the message "15th pay rent", so the card showed a schedule and a message I never asked for.

Fixed: parseSchedule now declines a list of two month days, the same way it declines "every 3rd thursday". Test added in test/routines.test.js and checked to fail before the change.

Left for later: two dates a month, "twice a day at 9 and 5" style times and non-English phrasing are not supported. The 6 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-12-08 — settings UI, reply style feedback (twenty-second pass)

Tried 45 style requests such as "keep it brief", "too wordy", "tldr", "stop using emojis", "reply in german", "talk to me in hindi", "don't be so sassy", "stop being so long", "call me Sam", "bullet points please" and "explain like I'm five".

As a user, the worst problem was that "don't be so sassy" and "stop being so long" were ignored and went to the model, while "stop being so sassy" already worked. The same complaint in a different shape got a different result.

Fixed: parseFeedback now accepts "don't be" and "do not be" wherever "stop being" was accepted for sass and wordiness, and "long" counts as wordy. Test added in test/personal.test.js and checked to fail before the change.

Left for later: "be nicer", "be blunt", "use simple words", "bullet points please" and "call me Sam" are not style settings, so they go to the model and are forgotten next turn. The 6 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-12-09 — developer help, error table (pasted errors)

Tried 56 pasted errors such as JavaScript type errors, git push and auth failures, Python tracebacks, Rust borrow errors, npm and pip failures, Docker, TLS, React warnings, TypeScript codes and bare HTTP statuses.

As a user, the table held up well. 53 of 56 got the right entry. The misses were a bash "syntax error near unexpected token `fi'" and a bare AssertionError from a test, which both went to the model. "The above error occurred in the component" is a React wrapper line and has no useful fixed answer, so I left it.

Fixed: two new entries, Shell syntax error and Assertion failed. Test added in test/modes.test.js and checked to fail before the change.

Left for later: nothing else stood out in this area. The 6 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-12-09 — page kinds, JSON-LD articles (thirty-first pass)

Tried 20 small pages such as short news posts, blog posts, product pages, menus and forms, with and without an article tag and with JSON-LD types.

As a user, the worst problem was that a short news or blog page with no article tag, which names itself NewsArticle or BlogPosting in its JSON-LD, read as other. Loon then offered no article actions such as summarize.

Fixed: the page kind detector in extension/lib/page-kind.js now reads Article, NewsArticle, BlogPosting and ScholarlyArticle JSON-LD as an article. Shopping, code and menu still win first. Test added in test/browser.test.js and checked to fail before the change.

Left for later: a grocery page with five prices and food words reads as a menu even with an add to cart button. leetcode.cn is not treated as a LeetCode page, and the problem fetch only knows leetcode.com. The 6 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-12-09 — follow-up conversations, closers (twenty-eighth pass)

Tried 50 short replies inside a thread such as "ok thx", "no thanks", "np", "you're welcome", "k", "nope", "stop", "try again", "are you sure" and "you're cute".

As a user, the worst problem was that closing a thread politely cost a model call. "no thanks", "np" and "you're welcome" went to the language model, which answers with a paragraph or asks what I need. Thanks and goodbyes were already instant.

Fixed: "no thanks", "no thank you" and "nah thanks" now get the same instant reply as "never mind". "np", "no problem", "no worries", "you're welcome", "welcome" and "yw" get the short acknowledgement. Test added in test/brain.test.js. Longer requests such as "no thanks, explain udp" still go to the model.

Left for later: "k", "nope", "yes please" and "you're cute" are ambiguous replies to a model question, so they still go to the model. "try again", "are you sure" and "shorter please" need the earlier answer and belong with the model. The 6 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-12-09 — typed questions, math and currency (fifth pass)

Tried 35 inputs such as "15% of 80", "what's 15% tip on $47.50", "100 usd to eur", "$50 in euros", "72 f to c", "$20 split 3 ways", "10% off 59.99", "√81", "how many oz in a cup" and "1e3 + 1".

As a user, the worst problem was currency. "100 usd to eur" and "$50 in euros" fell through to the language model, which has no exchange rates and would make one up. Everything else numeric gave correct answers.

Fixed: calc now answers currency conversions in code and says it has no live rates, so the model never invents one. Cases added to the calc test in test/brain.test.js. The 6 failures in `npm test` are the same WordNet and demo ones as on main in this sandbox.

Left for later: "√81", "1e3 + 1" and "3 dozen eggs minus 5" are not parsed and go to the model. "how many oz in a cup" is ambiguous between weight and fluid ounces and also goes to the model.

## 2026-12-09 — shopping and unit price (thirtieth pass)

Tried 36 size strings, 13 price strings and a rice list that mixed dollars and yen, such as "1 pint", "1 dozen", "6 pack 12 oz", "half gallon", "€1.299,99", "$5.00 - $7.00" and "99¢".

As a user, parsing held up. The bad part was a list with two currencies. A 900 yen rice was ranked against dollar rice, and the verdict said one item "costs 14900% more", which is nonsense with no exchange rate behind it.

Fixed: analyze in brain/shopping.js now ranks only the most common currency and adds a page warning saying how many items were left out. Test added in test/modes.test.js and checked to fail before the change.

Left for later: a price range ("$5.00 - $7.00") still uses the low end, "1.000 g" reads as 1 g, and "8 oz, 3 count" reads as one 8 oz item. The 6 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-12-09 — developer help, JSON to DTO (twenty-fifth pass)

Tried 6 pastes through the Java, TypeScript and Kotlin generators, including a 20 digit integer, a mixed array, nested objects, decimals, a UUID and a timestamp.

As a user, the types were right except for one visible oddity. A mixed array like `[1, "two", null]` gives a helper class that starts with an unused `import java.io.IOException;`, left over from quicktype's trimmed converter code. It looks like a bug in the generated code.

Fixed: the Java output drops that import when nothing else uses IOException. Test added in test/modes.test.js and checked to fail before the change.

Left for later: a 20 digit integer is still typed as double, which loses precision. The mixed array class still uses public fields without getters. The 6 failures in `npm test` are the usual WordNet ones from the sandbox install.

## 2026-12-09 — history (ninth pass)

Tried 28 asks such as "what did I ask at 3pm", "what questions did I ask today", "did i google pandas", "any chats about python", "what was my first question", "how many questions have i asked" and "hisotry".

As a user, "what did I ask at 3pm" searched the history for the words "at 3pm" and found nothing. "What questions did I ask today" and "did i google pandas" were not understood, so they reached the model, which cannot see the history and may make an answer up.

Fixed: the history search drops clock times and "this afternoon", "this evening" and "last night". "What questions, things or searches did I ask today" shows recent history, and "did I google X" searches for X. Tests extended in test/assistant.test.js.

Left for later: "any chats about python", "what was my first question" and "how many questions have i asked" still reach the model. The 6 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-12-09 — food and menu, desserts (thirty-first pass)

Tried 45 menu lines across three menus, including Indian, Thai, Mexican, café and dessert items, "(V)" marks, "&" in names and a "market price" line with no number.

As a user, the worst problem was that desserts looked light. A brownie sundae, cheesecake, apple pie and tiramisu all scored zero, so "lightest" listed them next to the salad. A cheeseburger and a pulled pork sandwich scored zero too, because only the separate word "cheese" counted.

Fixed: the heavy word list now includes brownie, sundae, cheesecake, tiramisu, milkshake, ice cream, pie, cinnamon roll, cheeseburger and pulled pork. Test added in test/assistant.test.js and checked to fail before the change.

Left for later: "tikka masala" is creamy but only gets the generic masala weight. Pad Thai counts as vegetarian when it says tofu, though it often has fish sauce and egg. The 6 failing tests in `npm test` here are the WordNet ones from the sandbox install.

## 2026-12-09 — writing tools, make it longer (second typed edits pass)

Tried 34 typed edit asks next to a selection, such as "make it longer", "expand this", "more detailed", "turn this into bullet points", "make it punchier", "paraphrase", "polish this", "fix the typos" and "make it clearer".

As a user, the shorter, tone and grammar edits all work. The gap noted last time was real. "Make it longer" and "expand this" went to the model as free questions, so the answer could not replace my selection in a text field.

Fixed: a new `longer` edit task with templates for "make it longer", "expand this", "elaborate on it", "more detailed" and "add more detail". It is replaceable, counts as writing, and never escalates on confidence like the other rewrites. Test added in test/voice.test.js.

Left for later: "turn this into bullet points", "make it punchier", "make it sound smarter", "make it funnier" and "add emojis" still go to the model as free questions. The 6 failures in `npm test` are the WordNet and demo ones from the sandbox install.

## 2026-12-09 — memory commands, names and stop-remembering (seventeenth pass)

Tried 30 phrasings such as "remember me as Sam", "never remember my passwords", "don't remember anything from now on", "remember i like coffee, forget i like tea", "pls remember my sister is called Priya", "keep in mind i'm a beginner", "forget that i said that" and "remember everything i say".

As a user, "remember me as Sam" saved the fact "me as Sam", which later reads oddly in prompts. "don't remember anything from now on" went to the model, which could claim it had stopped remembering when no switch had changed.

Fixed: "remember me as Sam" saves "Call me Sam" like "call me Sam" does. "don't remember anything" and "never remember anything" now also match with "from now on", "anymore" or "going forward" and point to the privacy switch. Test added in test/assistant.test.js and checked to fail before the change.

Left for later: "never remember my passwords" goes to the model. "remember my wifi password is hunter2" parses as a save, so it relies on the later secret check. A two-part ask like "remember i like coffee, forget i like tea" is still saved as one fact. The 6 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-12-09 — reminders, timers and focus (thirtieth pass)

Tried 73 asks such as "remind me at 8 to call mom", "remind me in 1.5 hours", "timer for 1 minute 30 seconds", "remind me on 12/25", "wake me up at 6:30", "focus for an hour", "remind me every monday to do laundry" and "cancel my timer".

As a user, durations, dates, timers, alarms and focus all read well. The one that bit me was "remind me at 8 to call mom" asked at 10am. It set 8am tomorrow, so I would have missed the call tonight. Only hours below 7 were treated as evening.

Fixed: a bare hour from 7 to 11 with no am/pm, asked after that hour has passed today, now means tonight when the evening time is still ahead. Explicit "8am", "tomorrow at 8" and alarms keep the morning. Test added in test/assistant.test.js and checked to fail before the change.

Left for later: "remind me yesterday to call" and "remind me to call at 25:00" make a reminder with no time. "remind me that i need milk" keeps "that" in the title. "don't disturb me for 30 minutes" is not read as focus. "remind me every monday" is fine in the app because routines read it first. The 6 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-12-09 — translation and definitions (twenty-ninth pass)

Tried about 70 typed asks through dictionaryTerm and synonymTerm. They included "what does ASAP stand for", "what does CPU stand for", "whats mean ephemeral", "wat does ephemeral mean", "meaning of ephemeral in hindi", "what does gracias mean", "what does bonjour mean in english", "define ephemeral, ubiquitous", "what does it mean to be ephemeral" and "what does 'it depends' mean".

Nothing worth fixing turned up. The odd terms ("ASAP stand for", "ephemeral in hindi", "of") are looked up, find nothing in WordNet and fall through to the model, so the user still gets an answer. I could not check the WordNet lookups themselves, because the sandbox install skips the index files.

Left for later: abbreviation questions have no instant answer, and "what does mean" or a bare "meaning of" do a pointless lookup. No code change in this run.

## 2026-12-10 — selection chips and classification (twenty-eighth pass)

Tried 60 selections such as "ISBN 978-3-16-148410-0", "src/index.js:42", "List<String>", "SpringBootApplication", "+1 (555) 123-4567", "Section 4.2", "GPT-4", "C++", "@Autowired" and "Dr. Smith".

As a user, three were wrong. An ISBN and a file reference with a line number ("src/index.js:42") offered Define, and a Java generic type like "List<String>" offered Define instead of the code chips.

Fixed: extension/lib/classify.js treats an ISBN and a file path with a line and column as not a word, and a capitalised generic type as code. Test added in test/browser.test.js.

Left for later: "Dr. Smith" still counts as a word because an existing test asks for that. "SpringBootApplication" (PascalCase class names), "Section 4.2", "Figure 3" and "Aug 5-7" still offer Define. The 6 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-12-10 — routines (twentieth pass)

Tried about 60 inputs, 32 routine phrasings ("every weekday at 9am open gmail.com", "twice a day take pills", "every tuesday at 9am and 3pm standup", "every day at 25:00 do x", "mornings at 8 coffee") and 27 management commands ("pause my morning routine", "cancel all routines", "run water routine", "snooze the gym routine", "delete routine").

As a user, creating routines held up well. Unsupported shapes land on a card marked as not fully understood or fall through. The one real problem was in naming a routine to change. Words that merely start like the schedule filler matched every routine, so "cancel everything" or "delete everyone's drafts" was taken over by Loon with a "Which one?" list of my routines.

Fixed: matchRoutines now ignores schedule filler words ("every", "at", "of", "and", "between", "other") in a routine's description. Test added in test/routines.test.js and checked to fail before the change.

Left for later: "run my morning routine now", "snooze the gym routine", "rename the water routine" and "don't remind me about the gym anymore" are not routine commands and go to the model, which may claim it did them. "delete routine" with no name says it has no routine like "routine" instead of asking which one. The 6 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-12-10 — onboarding, "Get to know you" (sixth pass)

Tried 31 answers for the allergy and interest boxes, such as "peanuts. also soy", "i dunno maybe nuts", "not sure, maybe shellfish", "shellfish (shrimp, crab)", "strawberries - hives", "not much" and "I like to read and write".

As a user, the worst problems were hedges and sentence breaks. "i dunno maybe nuts" was saved as "I'm allergic to i dunno maybe nuts", and "peanuts. also soy" stayed one item. "not much" in the interests box became "I'm interested in not much", which would then sit in memory.

Fixed: a leading hedge ("maybe", "i think", "not sure,", "i dunno") is dropped, a new sentence starts a new item ("e.g." and "etc." do not), and "not much" counts as a decline. Test added in test/conversations.test.js and checked to fail before the change.

Left for later: "I like to read and write" still becomes "interested in read and write" because the verb needs a gerund. "strawberries - hives" keeps the symptom text. The 6 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-12-10 — memory and privacy, redaction (twenty-eighth pass)

Tried 31 snippets such as "my password is swordfish99", cards with expiry dates, connection strings, JSON style secrets, a reset link with a token, a Wi-Fi password, a German "passwort:", a cookie header, an OpenSSH private key, an IBAN and a pasted sort code.

As a user, nothing sensitive that I would call a clear secret got through. Three things stood out. A spoken style passphrase such as "password: correct horse battery staple" hides only the first word. "api key: 12345" is left alone because the value is short. A cookie header also hides harmless values such as "theme=dark", which errs on the safe side.

Fixed: nothing. Hiding the rest of a multi-word value after "password:" would also hide ordinary sentences like "password: required for login", so it needs a deliberate decision. I made no code change.

Left for later: the multi-word password case, short api key values, and the date of birth, email and phone question from the last pass.

## 2026-12-10 — settings by typing, reply style (twenty-third pass)

Tried 90 style requests such as "answer briefly", "reply shortly", "too lengthy", "i prefer short answers", "i prefer detailed answers", "stop emojis", "no essays", "be nicer", "be blunt", "use bullets" and "explain simpler".

As a user, the length and emoji settings were mostly well covered, but plain ways of saying the same thing were ignored and went to the model, which cannot change a setting and is forgotten next turn. "answer briefly" and "stop emojis" were the clearest misses.

Fixed: parseFeedback now accepts "answer/reply/respond briefly, shortly or concisely", "too lengthy", "i prefer/like/want short answers", "no essays", "i prefer/like detailed answers" and "stop emojis". Test added in test/personal.test.js and checked to fail before the change.

Left for later: "be nicer", "be blunt", "use bullets", "no bullets", "explain simpler", "keep it simple" and "go in depth" are not settings yet. "explain more" and "elaborate more" look like follow-ups, so I left them alone. The 6 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-12-10 — history, forgetting by phrase (tenth pass)

Tried 30 history phrasings such as "what did I ask yesterday", "did I ask about kubernetes", "go back to the docker chat", "what did I look up this morning", "hisotry" and "forget what I asked today".

As a user, recall and search were well covered. The miss was forgetting. "forget what I asked today", "forget what we talked about", "forget my last question" and "forget the chat about docker" were treated as a saved fact to delete, so Loon answered "I didn't have anything like that saved". That reads as if my history was cleared or never kept.

Fixed: the forget command now sends those phrases to the history reply that points at Settings → History. "forget what I said about pork" still forgets a memory. Test added in test/assistant.test.js and checked to fail before the change.

Left for later: "show my searches from last week", "what was my first question", "how many questions have I asked" and the typo "hisotry" go to the model. The 6 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-12-10 — developer help, error table (pasted errors, third pass)

Tried 50 pasted errors from Java, Spring, JavaScript, Python, Rust, Go, git, npm and SQL, in the short form people copy from a terminal.

As a user, most were answered at once. Four very common ones fell through to the model, which is slow and can be wrong. They were "Cannot destructure property 'a' of 'undefined'", Python's UnboundLocalError, "list indices must be integers or slices, not str" and "too many values to unpack".

Fixed: added four entries to the error table in brain/errors.js, each with a plain explanation and fixes. Tests added in test/modes.test.js.

Left for later: Java NoSuchElementException ("No value present"), a bare UnsupportedOperationException, and Python's "Object of type datetime is not JSON serializable" still go to the model. The 6 WordNet and demo test failures in this sandbox are the known ones from skipping install scripts.

## 2026-12-10 — shopping and unit price (thirty-first pass)

Tried 20 size strings such as "1.000 g", "2.500 ml", "0.500 kg", "1,5 kg", "1.000 sheets", "8 oz, 3 count", "Pack of 6, 4 oz each" and "10 oz (Pack of 4)".

As a user, the bad case was a thousands dot. "1.000 g" was read as 1 g, which made a kilo of flour look a thousand times too expensive per gram. "1.000 sheets" was read as 0 count, because the count rule matched only the digits after the dot.

Fixed: parseQuantity in brain/shopping.js now drops a dot that groups thousands before g, ml, mg or a count unit. "0.500 kg" and "1.500 l" stay decimals. Test added in test/modes.test.js and checked to fail before the change.

Left for later: a price range still uses the low end, and "8 oz, 3 count" reads as one 8 oz item, which could mean 3 x 8 oz. The 6 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-12-10 — typed questions, time in other places (sixth pass)

Tried 40 inputs such as "what time is it in pst", "time in est", "what time is it in houston", "what time is it in canada", "what day is christmas", "how many weeks until christmas", "what day is it tomorrow" and "what week is it".

As a user, the worst problem was zone abbreviations and common cities. "What time is it in PST" and "time in EST" fell through to the language model, which has no clock and would guess. Houston, Washington, Vienna, Kyiv and similar cities missed too.

Fixed: worldTime now knows the US and common zone abbreviations (PST, EST, CST, MST, CET, IST, JST and friends) and about 30 more cities, and shows abbreviations in capitals. Cases added to the ladder test in test/brain.test.js.

Left for later: "what time is it in canada" and other countries with several zones are ambiguous and still go to the model. "what day is christmas", "how many weeks until christmas" and "what is the date next friday" are not parsed. The 6 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-12-10 — follow-up conversations, goodbyes (twenty-ninth pass)

Tried 90 short replies inside a thread such as "yes please", "k", "stop", "cya later", "see ya around", "catch you later", "laters", "adios", "have a good one", "haha nice", "undo" and "right".

As a user, the worst problem was that natural goodbyes cost a model call. "cya later", "see ya around", "catch you later", "laters", "adios", "bye for now", "talk soon", "have a nice day" and "sleep tight" went to the language model, while "cya" and "see ya later" were already instant.

Fixed: the goodbye rule in brain/resolve.js now covers those wordings. Test added in test/brain.test.js (the existing instant answers test).

Left for later: "haha nice", "stop", "cancel", "oops", "right" and "that's it" still go to the model. "stop" and "cancel" can mean a timer, and the others are ambiguous. The 6 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-12-10 — page kinds, grocery shelves (thirty-second pass)

Tried 8 small pages such as a grocery list with food names and a cart button, a restaurant ordering page with a cart button, a plain menu, a recipe article and the same pages on tesco.com and doordash.com.

As a user, the worst problem was a grocery page with six food items, prices and an add to cart button reading as a menu. Loon then offered menu picks such as lowest fat instead of unit price comparison. This was the gap noted in the thirty-first pass.

Fixed: the page kind detector in extension/lib/page-kind.js no longer picks menu from prices and food words when three or more pack sizes ("16 oz", "500 g", "12 ct") sit next to a cart button. Restaurant ordering pages have no pack sizes and stay menus. Test added in test/browser.test.js and checked to fail before the change.

Left for later: a restaurant page that lists sizes in ounces for drinks and has a cart button could read as shopping. leetcode.cn is still not treated as LeetCode. The 6 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-12-10 — developer help, JSON to DTO (twenty-sixth pass)

Tried 11 pastes through the Java, TypeScript and Kotlin generators, including snake_case keys, nested objects, arrays of objects with optional fields, null and empty values, keys like "1st", uppercase keys, UUIDs and date strings.

As a user, the Java and Kotlin output looked right. The TypeScript output typed any date-looking string as `Date`. JSON.parse only gives strings, so `row.createdAt.getTime()` compiles and then fails at runtime.

Fixed: TypeScript output no longer infers dates, so those fields are `string`. Java and Kotlin keep OffsetDateTime and LocalDate because Jackson maps them. Test added in test/modes.test.js and checked to fail before the change.

Left for later: a null value is typed as `Object` in Java and `Any?` in Kotlin, which is honest but vague. Big integers are still `long`.

## 2026-12-11 — writing tools, bullets and punchier (third typed edits pass)

Tried 35 typed edit asks next to a selection, such as "turn this into bullet points", "make it a list", "make it punchier", "make it sound more confident", "make it more direct", "make it funnier", "add emojis", "tighten this" and "rewrite as an email".

As a user, the usual shorter, tone and grammar asks work. "Turn this into bullet points" and "make it punchier" went to the model as free questions, so the answer could not replace my selection in a text field.

Fixed: two new replaceable edit tasks, `bullets` and `punchier`, with templates for the common wordings. They count as writing and never escalate on confidence. Test added in test/voice.test.js.

Left for later: "make it funnier", "make it sound smarter", "add emojis", "rewrite as an email", "soften this" and "make it more concise and professional" still go to the model. The 6 failures in `npm test` are the WordNet and demo ones from the sandbox install.

## 2026-12-11 — food and menu, promos and drinks (thirty-second pass)

Tried 4 messy menus (diner, euro pizzeria with decimal commas, a menu with printed calories, a mixed brunch and Indian menu) through extractMenu and all three goals.

As a user, "Lightest picks" on a menu with listed calories put Coke first, because a soda has the fewest calories. "Tuesday special - 2 for 1" was read as a dish and showed up as a likely vegetarian pick. Water and wine would do the same.

Fixed: lines with "2 for 1" or "BOGO" are no longer dishes, and recommend leaves out items whose whole name is a plain drink (Coke, water, latte, house wine). "Beer-battered Cod" and "Coffee Cake" stay dishes, and a drinks-only menu still answers. Test added in test/modes.test.js and checked to fail before the change.

Left for later: "Soup of the day" counts as likely vegetarian with no ingredients to go on. The 6 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-12-11 — translation and definitions (thirtieth pass)

Tried about 65 inputs. About 45 typed asks went through the intent router and the dictionary matchers ("translate this to spanish", "what language is this", "what's ephemeral", "pronounce ephemeral", "affect vs effect", "defin serendipity"). About 20 selections went through the translator with a stub worker, including single words, emoji, numbers, Cyrillic, Japanese and short German, French and English phrases.

As a user, the worst problem was short Latin text. The language detector guessed wildly, so "Guten Morgen" was read as Swedish and "Hello world" as Dutch. Loon then sent the wrong source language to the translator and showed a wrong or unchanged result as an instant answer, with no hint it was a guess.

Fixed: Translator.detect now returns nothing for Latin text under 30 characters, so those selections go to the model, which can tell the language. Cyrillic, CJK and other scripts still detect from a word or two. Test added in test/translate.test.js and checked to fail before the change.

Left for later: "what language is this" has no instant answer, and "what's ephemeral" is not read as a dictionary ask because "what's X" is also how people ask about things. The 6 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-12-11 — reminders, timers and focus (thirty-first pass)

Tried 25 asks such as "remind me that i need milk", "remind me to call at 25:00", "don't disturb me for 30 minutes", "quiet for 20 minutes", "timer 5", "pomodoro", "remind me at midnight to sleep" and "remind me to call mom tmrw at 5".

As a user, timers, alarms and clock times held up. Two things bit me. "Don't disturb me for 30 minutes" was not understood, so it went to the model, which cannot silence anything. "Remind me that i need milk" made a reminder titled "that i need milk".

Fixed: parseCommand reads "don't disturb (me) for X" and "quiet for X" as focus mode, and drops a leading "that" from reminder titles. Tests added in test/assistant.test.js.

Left for later: "remind me to call at 25:00", "remind me after lunch" and "remind me to call mom tomorow" keep the odd time text in the title with no time. A leading emoji ("📌 remind me …") still falls through to the model. The 6 failures in `npm test` here are the WordNet and demo ones from the sandbox install.

## 2026-12-11 — routines (twenty-first pass)

Tried 23 management phrasings such as "delete routine", "delete my routines", "stop routine", "pause routines", "run water routine", "snooze the gym routine", "skip gym today", "stop the gym one" and "Delete Gym Routine!!".

As a user, naming a routine worked. The annoying case was a command that names no routine. "Delete routine" or "stop the routines" answered "I don't have a routine like "routine"", which sounds like Loon searched and failed.

Fixed: parseRoutineCommand now returns an empty query when the name holds only filler words, and the routines handler asks "Which routine?" with a pointer to "show my routines". Timed pauses keep their query. Tests added in test/routines.test.js and checked to fail before the change.

Left for later: "run my morning routine now", "snooze the gym routine", "skip gym today" and "stop the gym one" are not routine commands and go to the model, which may claim it did them. The 6 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-12-11 — notes (second pass)

Tried 30 typed note phrasings such as "add to my notes: dentist", "add buy milk to my notes", "put this in my notes: call bob", "note down call plumber", "new note: buy milk", "write a note to self: stretch", "save it to notes: pick up kids" and "take a note about the meeting".

As a user, the most annoying result was that saying where the note goes ("add buy milk to my notes") did nothing and went to the model, which might claim it saved something. "take a note about the meeting" saved the text "about the meeting".

Fixed: parseCommand now reads "add/put/save X to/in my notes", "add to my notes: X", "note down X", "new note" and "write a note (to self)", and drops "about" after "take a note". A bare "this" or "it" is left alone because it means the selection. Test added in test/assistant.test.js.

Left for later: "show my notes", "search my notes for taxes", "notes: eggs" and "noted: milk" are not matched. "open my notes" opens Apple Notes, not Loon's notes folder. The 6 failing tests in `npm test` are the WordNet and demo ones from the sandbox install.

## 2026-12-11 — open and launch commands (seventeenth pass)

Tried 100 asks such as "open the 'Notes' app", "open cal", "fire up chrome", "start spotify", "switch to safari", "open x", "launch spotify pls", "can you open spotify for me" and "open safari 🙂".

As a user, the confirm card for `open the 'Notes' app` named an app called 'Notes' with the quotes included, so macOS would not find it after I pressed confirm. "fire up chrome" went to the language model, which cannot open anything.

Fixed: quotes are now stripped after "the" and "app" are removed, and "fire up", "boot up" and "start up" open apps like "open" does. Test added in test/assistant.test.js and checked to fail before the change.

Left for later: "start spotify", "switch to safari", "go to safari", "open cal" and typos such as "opne spotify" still go to the model. "start" clashes with timers and focus, so it needs a known-app list. "open x" tries an app called x. The 6 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-12-11 — memory commands, stop-remembering and erase (eighteenth pass)

Tried 35 phrasings such as "remember I'm vegetarian", "remember that i work at Acme 🙂", "forget about the dog", "forget the vegetarian thing", "remove my allergy from memory", "stop remembering that I like tea", "un-remember my address" and "erase what you know about my job".

As a user, saving and the usual forgets worked. The annoying part was that "stop remembering that I like tea", "un-remember my address" and "erase what you know about my job" went to the model, which can claim it forgot something when nothing was deleted.

Fixed: these phrasings now become a normal forget of the named fact, through the same path as "forget X". "stop remembering my stuff" still points to the privacy switch. Test added in test/assistant.test.js and checked to fail before the change.

Left for later: "remember the milk" saves "the milk" as a fact. A two-part ask like "remember i hate cilantro, and forget i like tea" is still saved as one fact. The 6 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-12-11 — notes (third pass)

Tried 34 typed note asks such as "show my notes", "list my notes", "search my notes for taxes", "notes: eggs", "noted: milk", "jot down milk", "make a note buy milk", "clear my notes" and "find my note about taxes".

As a user, saving a note worked for most phrasings. "notes: eggs" and "noted: milk" went to the model, which may say it saved something when nothing was saved.

Fixed: the note matcher now reads "notes:" and "noted:" like "note:". Plain "notes on chapter 3" still goes to the model. Test added in test/assistant.test.js and checked to fail before the change.

Left for later: "show my notes", "list my notes", "search my notes for taxes" and "clear my notes" have no command and go to the model. "find my note about taxes" runs a file name search for "note about taxes", which finds nothing. "open my notes" opens Apple Notes, not Loon's notes folder. The 6 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-12-11 — settings UI, reply style feedback (twenty-third pass)

Tried 75 style requests such as "be less sassy", "be less snarky", "be a bit less sarcastic", "be more sassy", "répondez en français", "eli5", "call me Sam", "reset your style" and "verbose".

As a user, the worst problem was that "be less sassy" was ignored and went to the model, while "less sassy" and "stop being sassy" worked. It is the most natural way to say it, and the cat kept being sassy.

Fixed: the plain tone rule now accepts a leading "be" before "less sassy", "less snarky", "less sarcastic", "less silly" and "less cute", and "be more sassy" or "more snarky" now turns the playful tone back on. Test added in test/personal.test.js and checked to fail before the change.

Left for later: "be sassy again", "be less jokey", "be nicer", "be blunt", "use simple words", "eli5" and "bullet points please" are still not style settings. French-language requests such as "répondez en français" are not read.

## 2026-12-11 — typed questions, math and unit questions (seventh pass)

Tried 90 inputs such as "how many hours is 90 minutes", "how long is 90 minutes in hours", "8.5% tax on 120", "sales tax 8% on $50", "what is 2 to the 8", "1,250 * 12%", "5k in miles" and "2(3+4)".

As a user, the worst gaps were two common everyday questions. "How many hours is 90 minutes" and "how long is 90 minutes in hours" fell through to the language model, and "8.5% tax on 120" did too, even though the same question about a tip worked.

Fixed: the "how many X is N Y" and "how long is N X in Y" wordings now reach the unit converter, and the tip rule also answers "tax", "sales tax" with the tax and the total. Cases added to the calc list in test/brain.test.js and checked to fail before the change.

Left for later: "plus 8% tax on 50", "1,250 * 12%", "what is 2 to the 8", "2(3+4)", "3 and a half times 4", "5k in miles" and "what day is christmas" are not parsed. The 6 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-12-11 — selection chips and classification (twenty-ninth pass)

Tried 40 selections such as "SpringBootApplication", "UserRepository", "Section 4.2", "Figure 3", "Aug 5-7", "Ctrl+C", "$19.99", "café", "192.168.1.1", "v2.3.1", "日本語" and "tbh lol".

As a user, four kinds of selection offered Define when it makes no sense. A long class name like "SpringBootApplication", a reference like "Section 4.2" or "Figure 3", a date range like "Aug 5-7" and a key combo like "Ctrl+C".

Fixed: extension/lib/classify.js treats a name with three or more capitalised parts as code, and treats references, date ranges and key combos as not a word. Two-part names such as "PayPal" and "YouTube" stay brands. Test added in test/browser.test.js.

Left for later: "UserRepository" (two parts) still offers Define because it looks like a brand. "Mr. Jones" still counts as a word. The 6 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-12-12 — onboarding, interests box (seventh pass)

Tried 15 answers for the interests box such as "I like to read and write", "i love to cook", "I enjoy to sing", "reading, hiking", "I'm into AI and robots" and "i like making music 🎵".

As a user, any answer that starts with "like to", "love to" or "enjoy to" was saved as "I'm interested in read and write" or "I'm interested in cook". That sentence then sits in memory and is fed to the model on later questions.

Fixed: when the answer lists verbs after "I like/love/enjoy to", the fact is saved as "I like to read and write". Other answers keep the "interested in" wording. Test added in test/personal.test.js and checked to fail before the change. One older assertion expected "interested in hike" and now expects "I like to hike".

Left for later: filler answers such as "anything really" and "stuff" are still saved as interests. The 6 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-12-12 — reminders, timers, calendar and focus commands (thirty-first pass)

Tried 58 phrasings such as "timer 90 seconds", "set a 3 minute timer for the eggs", "remind me in half an hour to stretch", "wake me up at 6:30", "add dentist to my calendar tomorrow at 3pm", "dnd for an hour", "quiet mode for 30 minutes" and "create a calendar event team sync tomorrow 10am to 11am".

As a user, timers, reminders and plain calendar asks worked well. Two things annoyed me. "dnd for 30 minutes" and "quiet mode for 30 minutes" were not read as focus, so they went to the model. "Create a calendar event team sync" made an event titled "calendar event team sync".

Fixed: the do-not-disturb rule now also accepts "dnd" and "quiet mode", and the event title drops a leading "calendar event" or "event:". Test added in test/assistant.test.js and checked to fail before the change.

Left for later: "cancel my timer", "pause timer" and "how much time is left" have no command and go to the model, which may promise something Loon cannot do. "new calendar event: dentist friday 3pm" and "focus mode for an hour and a half" are not read. "book a table for friday at 7pm" gives an event titled "table". The 6 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-12-12 — developer help, error table (fourth pass)

Tried 25 pasted errors from Java, Python, Node, git and Postgres in the short form people copy from a terminal.

As a user, three common ones from the last pass were still going to the model, which is slow and can be wrong. They were Java's "NoSuchElementException: No value present", a bare UnsupportedOperationException, and Python's "Object of type datetime is not JSON serializable".

Fixed: added three entries to the error table in brain/errors.js with a plain explanation and fixes. Test added in test/modes.test.js and checked to fail before the change.

Left for later: "error: cannot find module" in lower case and "IllegalArgumentException: bound must be positive" still go to the model. The 6 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-12-12 — history (eleventh pass)

Tried 30 history phrasings such as "remind me what we discussed", "find the chat where we talked about spring boot", "any chats about python", "list my past questions", "show my searches from last week" and "continue where we left off".

As a user, two of these did the wrong thing. "remind me what we discussed" made a reminder titled "what we discussed", and "find the chat where we talked about spring boot" searched my files for that sentence. "any chats about python" went to the model, which cannot see the history.

Fixed: "remind me what we discussed or talked about" now shows the history, and "find the chat where we talked about X" and "any chats about X" search the history for X. Tests added in test/assistant.test.js and checked to fail before the change.

Left for later: "what was my first question", "how many questions have I asked", "list my past questions", "show my searches from last week", "continue where we left off" and the typo "hisotry" still go to the model. The 6 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-12-12 — shopping and unit price (thirty-second pass)

Tried 70 size strings and 15 price strings such as "500ml x 6 bottles", "1 lb. 8 oz.", "16.9 fl oz (Pack of 24)", "Case of 24 (8 oz)", "5-lb bag", "1 kg 200 g", "$12.99 - $19.99" and "₹1,299.00". Most were already right.

As a user, two gave wrong numbers. "500ml x 6 bottles" was read as one 500 ml bottle, so a six pack looked six times too expensive per ml. "1 lb. 8 oz." with a dot after lb was read as 1 lb, which dropped the 8 oz.

Fixed: in parseQuantity in brain/shopping.js a trailing "x 6" now counts when a count word like bottles, cans or packs follows, and two measures separated by a dot now add up. Test added in test/modes.test.js and checked to fail before the change.

Left for later: "2 - 12 oz cans" reads as one can, "8 oz, 3 count" reads as one 8 oz item, a price range still uses the low end, and "pack of twelve" and "500 mcg" are not read. The 6 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-12-12 — memory and privacy, redaction (twenty-ninth pass)

Tried 40 snippets such as pins, cards with expiry and cvv, short api keys, SSNs with spaces, connection strings, JSON secrets, reset links, bank numbers, one-time codes, AWS secrets and "pwd is 12345678".

As a user, nearly everything clear was hidden. One miss stood out. "pwd is 12345678" and "passwd is ..." went through untouched, while "password is ..." was hidden.

Fixed: the password rule now knows `pwd` and `passwd`. Test added in test/browser.test.js and checked to fail before the change. `npm test` shows the same 52 failures with and without the change, all from the sandbox install (WordNet data and dependencies).

Left for later: "code 482910 is your verification code" (value before the label), "api key: 12345" and "secret: shh" (short values), "password: correct horse battery staple" (only the first word hidden), and date of birth, phone and email, which need a deliberate decision.

## 2026-12-12 — follow-up conversations, closers (thirtieth pass)

Tried 50 short replies inside a thread such as "got it thanks!", "thanks 🙏", "k thx bye", "thanks bud", "ty ty", "i'm good", "all good thanks", "nope all good", "that's enough", "good kitty" and "wonderful".

As a user, most acknowledgements were already instant. The ones that still cost a model call were the natural ways to say I am done, such as "i'm good", "all good thanks", "nope all good" and "that's enough", plus "k thx bye", "thanks bud" and "ty ty".

Fixed: the dismissal rule in brain/resolve.js now covers "i'm good", "all good", "we're good", "that's enough" and "enough". The goodbye rule accepts a leading "k", and the thanks rule accepts "bud" and a repeated "ty" or "thanks". Test extended in test/brain.test.js, with "all good points, explain more" and "i'm good at python, now what" kept going to the model.

Left for later: "dankjewel", "yes" and "no" still go to the model, which is right for the last two since they answer a question. The 6 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-12-12 — reminders and timers, cancelling (thirty-second pass)

Tried 14 phrasings such as "cancel my timer", "pause timer", "stop the timer", "clear my timers", "how much time is left", "what timers do i have" and "cancel the 5 minute timer".

As a user, the worst one was "cancel the 5 minute timer". Loon read it as a request for a new 5 minute timer, so I asked to cancel and got a second reminder. The other phrasings return nothing from the command parser and go to the model.

Fixed: in brain/commands.js a cancel, stop, pause, delete, remove, clear or reset request that names a timer is no longer parsed as a timer. "stop the focus timer" still ends focus. Test added in test/assistant.test.js and checked to fail before the change.

Left for later: these phrasings now reach the model, which may promise to cancel a Reminder that Loon cannot cancel. A fixed honest reply ("I can't cancel a Reminder, open the Reminders app") would be better, as would "how much time is left" and "list my timers". The 6 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-12-12 — developer help, error table (fifth pass)

Tried 50 pasted errors from Java, Spring, Node, Python, git, Go, Rust, Postgres, Docker and Kubernetes.

As a user, four common ones still went to the model. They were the lowercase "error: cannot find module 'express'", Docker's "port is already allocated", Java's "SocketTimeoutException: Read timed out" and the TLS "PKIX path building failed".

Fixed: the existing entries in brain/errors.js now match these four, so they get the instant answer. Test added in test/modes.test.js and checked to fail before the change.

Left for later: "IllegalArgumentException: bound must be positive", the Spring "Whitelabel Error Page" 404 text and Go's "cannot use x (type int) as type string" still go to the model. The 6 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-12-12 — writing tools, softening asks (fourth typed edits pass)

Tried 36 typed edits on a selection, such as "make it shorter pls", "tone it down", "soften this", "make it less harsh", "make this sound less rude", "fix grammar and make it shorter", "cut it in half", "make it 50 words" and "draft a reply".

As a user, the most common miss was asking to soften a message. "Soften this", "tone it down" and "make it less harsh" went to the free model instead of the cached edit, so they were slower and the result could not be replaced in place.

Fixed: these wordings now map to the existing warmer task. Test added in test/voice.test.js.

Left for later: combined asks ("fix grammar and make it shorter"), length targets ("make it 50 words", "cut it in half"), "make it a tweet", "draft a reply" and "make it sound smarter" still go to the model, which is fine for now. The 6 failing tests in `npm test` here are the WordNet and demo ones from the sandbox install.

## 2026-12-12 — typed questions, percent phrasings (calculator pass)

Tried 47 typed sums such as "15% tip on $64.50", "what's 30 percent off 49.99", "5 ft to cm", "sqrt(144)", "half of 50", "80 with 10% off", "add 20% to 50" and "1000 minus 15%". Most were already instant and right.

As a user, three natural ways to ask for a discount or a markup got no instant answer and went to the model. They were "80 with 10% off", "add 20% to 50" and "subtract 15% from 200", plus "take 10% off 80".

Fixed: in brain/calc.js these wordings are rewritten into the forms the calculator already handles, so the number comes from code. Cases added to the calc test in test/brain.test.js.

Left for later: "120 / 4 people", "3 dozen", date gaps such as "days until 2027-01-01", "1e3 + 5", full-width digits and "18% of 250 plus 250" still go to the model. Answers like "12." for "15% of 80" are terse but correct.

## 2026-12-13 — page kinds, single product pages (thirty-third pass)

Tried 20 small pages such as a drinks menu with sizes and a cart button, a recipe article, a job board, a flight list, a pricing page, search results with cart buttons, an order confirmation, a sign-up form and a handful of hosts.

As a user, the worst problem was a plain product page with one price and an Add to cart button reading as "other" when the site has no JSON-LD. That is the most common shopping page, and Loon stayed quiet on it instead of offering price and review help.

Fixed: the page kind detector in extension/lib/page-kind.js now reads one or two prices next to an explicit "add to cart" or "buy now" button as shopping, unless the page has an article element. "Checkout" alone still does not count, so an order confirmation stays "other". Tests added in test/browser.test.js and checked to fail before the change.

Left for later: a restaurant page that lists drink sizes in ounces with a cart button reads as shopping. leetcode.cn is still not treated as LeetCode. The 6 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-12-13 — food and menu, non-dish lines (thirty-third pass)

Tried 4 messy menus (starters with a kids line and gift cards, a euro pizzeria, a one-line combo menu, a Vietnamese menu with opening hours) through extractMenu and all three goals.

As a user, "Open daily 11" showed up as a likely vegetarian pick and "Mon-Fri 8 - 5" and "Gift cards available 25" were read as dishes. "Soup of the Day 6" was dropped as a real dish because "Day 6" looked like a day count.

Fixed: lines with opening hours, weekday ranges, gift cards or reservations are no longer dishes, and "of the day" prices are kept. Test added in test/modes.test.js and checked to fail before the change.

Left for later: a one-line combo like "Burger 12 - Fries 4 - Shake 5" becomes one odd item. "Soup of the Day" still counts as likely vegetarian with no ingredients. The 6 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-12-13 — developer help, error table (sixth pass)

Tried 60 pasted errors from Java, Spring, Node, Python, Rust, Go, git, SQL, React and shell tools.

As a user, the table held up well. Two common ones still went to the model. They were Java's "IllegalArgumentException: bound must be positive" (and any other IllegalArgumentException) and Go's "cannot use x (variable of type int) as string value".

Fixed: two entries added at the end of the table in brain/errors.js, so more specific entries such as NumberFormatException keep priority. Test extended in test/modes.test.js and checked to fail before the change.

Left for later: Lombok "getter not generated" messages still go to the model. The "Whitelabel Error Page" answer says 404 without mentioning that it is Spring's fallback page.

## 2026-12-13 — translation and definitions (thirty-first pass)

Tried about 70 typed asks. These were translate phrasings ("translate to spanish", "translate this to german", "in spanish", "how do you say thank you in french"), dictionary asks, synonym asks and antonym asks, including a polite prefix, a colon, quotes and a trailing "lol".

As a user, the dictionary matchers held up well. Two natural phrasings still went to the model. "definition of: ephemeral" with a colon after "of" found no term, and "antonym hot" or "opposite hot" without "of" found no antonym lookup.

Fixed: the dictionary matcher accepts a colon after "definition of", and the antonym matcher no longer needs "of", "for" or "to". Test added in test/brain.test.js and checked to fail before the change.

Left for later: typed "translate this to german" and "in spanish" still go to the model as plain questions, since the offline translator only targets English or Spanish. "what language is this" has no instant answer. The bare "the opposite" matches the antonym rule with the term "the", which is harmless but wrong. The 6 failures in `npm test` are the usual WordNet and demo ones from the sandbox install, same as before my change.

## 2026-12-13 — routines, "tell me" asks (twenty-second pass)

Tried 30 routine phrasings such as "every morning at 8 tell me the weather", "every day at 9 am tell me a joke", "every hour on the hour stretch", "twice a day remind me to drink water", "every 30 min remind me to blink", a Spanish ask and a typo ("evry monday").

As a user, schedules and reminders read back correctly. The odd case was "tell me the weather" or "show me a joke". Loon saved a routine that would pop up a notification reading "The weather", which promises content it never produces.

Fixed: in parseAction, "tell me" and "show me" followed by "the", "a", "an" or "some" now become an ask routine that runs the question at fire time. "tell me lunch time" and "tell me to ..." still notify. Test added in test/routines.test.js and checked to fail before the change.

Left for later: "every weekday at 7:15am ask me what's my top priority" keeps "me" in the question. A typo like "evry" and Spanish phrasing are not parsed. The 6 failures in `npm test` are the usual sandbox ones.

## 2026-12-13 — selection chips and classification (thirtieth pass)

Tried about 60 selections such as "@Autowired", "@RestController", "public static void main", "UserRepository", "Mr. Jones", "LGTM", "C++", "$5/mo", "Q3 2025", "COVID-19", emoji, paths, errors and short commands.

As a user, Spring annotations and Java declarations are what I select most while coding, and none of them got the code chips. "@Autowired" and "public static void main" were treated as plain sentences.

Fixed: extension/lib/classify.js treats common Spring annotations by name, any capitalised annotation with arguments, and public, private or protected declarations with static, final, void, class, interface or abstract as code. "@Sarah", "@user" and "public school" stay as they were. Test added in test/browser.test.js and checked to fail before the change.

Left for later: "UserRepository" and "C++" still offer Define. A lone "Why?" counts as a word. "$5/mo" and "Q3 2025" offer Define. The 6 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-12-13 — settings by typing, reply length (twenty-fourth pass)

Tried 40 style requests such as "be nicer", "use bullets", "reply in short", "answer in detail", "i like long answers", "give me thorough answers", "eli5", "no jargon" and "speak simply".

As a user, "reply in short" and "i like long answers" were ignored by the code and went to the model, which says okay and forgets by the next turn. That is a small lie about a setting Loon can really change.

Fixed: parseFeedback now accepts "reply/answer/respond in short", "answer/reply in detail", "long, lengthy, thorough, in-depth or full answers" and "longer answers". Bare words such as "detail" or "full" stay out on purpose. Tests added in test/personal.test.js.

Left for later: bullets, "be nicer", "be blunt", "explain simpler", "eli5" and "no jargon" are still not settings, since there is no field for them. The 6 failures in `npm test` are the usual WordNet and demo ones.

## 2026-12-13 — developer help, JSON to DTO (twenty-seventh pass)

Tried 20 pasted payloads such as nested objects, snake_case keys, arrays of objects with a null field, empty arrays and objects, nested arrays, concatenated objects, a curl line, keys like "1st" and "my key", mixed-case keys and curly quotes, each as Java, TypeScript and Kotlin.

As a user, the one bad result was Kotlin for `{"1st": 1, "my key": 2}`. I got `class Root(elements: Map...) : HashMap` calling a `mapper` that does not exist, and no fields. Java and TypeScript already gave a class with fields for the same input.

Fixed: the retry that reads an object as fields instead of a map now also fires when Kotlin comes back as a HashMap class. Test added in test/modes.test.js and checked to fail before the change.

Left for later: integers too large for a long become double. The 6 failures in `npm test` are the usual WordNet and demo ones.

## 2026-12-13 — onboarding, filler answers (eighth pass)

Tried 26 answers for the interests box and 9 for the allergy box, such as "anything really", "stuff", "various", "a bit of everything", "tbd", "hmm", "whatever", "you tell me" and "reading, anything really".

As a user, a throwaway answer was saved as a pinned fact. "stuff" became "I'm interested in stuff", "tbd" became "I'm allergic to tbd" and "whatever" became "I'm allergic to whatever". Those facts are fed to the model and shown in food answers.

Fixed: the shared no-answer rule in brain/personal.js now also treats these filler words as no answer, alone or as one item in a list. Test added in test/personal.test.js and checked to fail before the change.

Left for later: "everything" and "same as you" are still saved, because "everything" can be a real allergy answer. "not sure yet" is saved as "yet" because the hedge rule strips "not sure" first. The 6 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-12-13 — memory, asking what Loon knows (thirtieth pass)

Tried 60 memory phrasings such as "remember that…", "forget that…", "stop remembering things", "what do you know about me", "what do you remember about me?", "what's my name", "what have i told you" and typos like "rember".

As a user, the saving and forgetting commands held up well. The bad one was "what do you know about me?!" (or with "!" or "myself" or "then"). It was read as a lookup for a topic called "me" and answered "I don't know anything about "me" yet", even when Loon had saved facts. That is a wrong answer about my own data.

Fixed: the facts list now matches "about me" and "about myself" with trailing punctuation and "so far" or "then", and "what do you remember" with punctuation too. Test added in test/assistant.test.js and checked to fail before the change.

Left for later: "what's my name", "what have i told you", "who am i", "what are my preferences", "forget that" with nothing else, and typos like "rember that" still go to the model. The 6 failures in `npm test` are the usual WordNet and demo ones.

## 2026-12-13 — reminders, timers and calendar events (thirty-third pass)

Tried 57 typed asks such as "remind me to call mom in 2 hours", "remind me at midnight", "timer for an hour and a half", "set alarm 7:15am", "put a meeting on my calendar tomorrow at 2pm called standup", "schedule a call with mom tomorrow at 10 for 30 minutes" and "add flight to nyc on jan 3 at 6:45am to my calendar". Reminders and timers came out right.

As a user, calendar event names were the weak spot. "a meeting on my calendar called standup" was titled "meeting on my calendar called standup", "an event called birthday party" kept the word "called", and the flight example ended in a dangling "on".

Fixed: the event title in brain/commands.js now drops "on my calendar" wherever it sits, the "called/named/titled" lead-in and a trailing preposition. Test added in test/assistant.test.js and checked to fail before the change.

Left for later: "schedule a call … tomorrow at 10 for 30 minutes" and "a 1 hour meeting tomorrow at 3" read the duration as the start time, so the event lands today and the title keeps "tomorrow at 10". "calendar: gym tomorrow 6am", "new event …", "block off friday 2-4pm" and "set up a meeting with the team" are not matched. "remind me to take meds at 8am and 8pm" makes one reminder titled "take meds and 8pm". `npm test` still shows 6 WordNet and demo failures from the sandbox install.

## 2026-12-14 — writing tools, typed edits (fifth pass)

Tried 68 typed edits on a selection, such as "make it profesional", "mkae it shorter", "make it sound more professional for work", "fix grammer", "hey loon make it shorter", "make it a tweet", "make it sound smarter" and "draft a reply".

As a user, the tone and length edits were solid. Two common wordings missed the cached edit. A misspelled "profesional" and a trailing "for work" or "for my boss" sent the ask to the free model, which is slower and cannot replace the text in place.

Fixed: the router now corrects the usual misspellings of "professional" and drops a trailing "for work", "for my boss", "for an email" or "for email" before matching. Test added in test/voice.test.js and checked to fail before the change.

Left for later: "make it sound smarter", "less robotic", "more persuasive", "more engaging" and "make it a tweet" are not mapped on purpose, because the generic rewrite would ignore the tone asked for. Typos in other words ("shortr", "mkae") still go to the model. "Draft a reply" and "respond to this email" have no task of their own. The 6 failing tests in `npm test` here are the WordNet and demo ones from the sandbox install.

## 2026-12-14 — calendar events, durations (thirty-fourth pass)

Tried 8 typed events such as "schedule a call with mom tomorrow at 10 for 30 minutes", "add dentist friday at 2pm for 1 hour", "book a meeting tomorrow at 3pm for an hour" and "add gym tomorrow 6am to 7am".

As a user, any event with "for 30 minutes" or "for an hour" was wrong. The length was read as a start time ("in 30 minutes"), so the event landed today at the wrong hour and the title kept "tomorrow at 10". Calendar cards would have shown a plain mistake.

Fixed: the event branch in brain/commands.js now takes "for N minutes/hours" or "for an hour" out first and uses it as the event length. Test added in test/assistant.test.js and checked to fail before the change.

Left for later: "a 1 hour meeting tomorrow at 3" is not matched at all, and "calendar: gym tomorrow 6am", "new event …" and "block off friday 2-4pm" still go to the model. `npm test` still shows 6 WordNet and demo failures from the sandbox install.

## 2026-12-14 — memory, asking about saved facts (thirty-first pass)

Tried 15 phrasings such as "what's my name", "whats my name", "what is my diet", "what have i told you", "what have you learned about me", "who am i", "what are my preferences" and "what did i tell you about my allergies".

As a user, "what's my name" and "what have i told you" went to the model, which cannot see my saved facts and can make a name up. "do you remember my name" already read the memory, so the same question gave different answers by wording.

Fixed: "what's/what is my name, diet, allergy, job, birthday or favorite X" now reads the saved facts, and "what have I told you" and "what have you learned about me" list them. Test added in test/assistant.test.js and checked to fail before the change.

Left for later: "who am i", "what are my preferences", "what did i tell you about my allergies", "show what you remember" and a bare "forget that" still go to the model. `npm test` still shows 6 WordNet and demo failures from the sandbox install.

## 2026-12-14 — typed questions, time zone and leap year (calendar pass)

Tried 30 typed questions such as "what year is it", "how many days till new years", "what week is it", "is it a leap year", "what time zone am i in", "100 f to c", "sqrt of 144" and "what is my ip".

As a user, the clock and date answers were solid. "What time zone am I in" and "is it a leap year" went to the small model, which cannot know the zone of this Mac and can slip on leap year rules.

Fixed: both are now instant code answers. The zone comes from the system, and the leap year check handles this year or a named year with the right tense. Test added in test/brain.test.js.

Left for later: temperature answers read "100 f is about 37.7778 c", with no degree sign and four decimals. Existing tests lock that format, so it needs a deliberate change. "What week is it" has two meanings (ISO or US numbering) and still goes to the model. "How many weeks until 2027" and "days between jan 1 and mar 1" are not parsed. "Is it a leap year in 2028" is not matched.

## 2026-12-14 — history (twelfth pass)

Tried 30 history phrasings such as "list my past questions", "show my searches from last week", "show chats about python", "did i look up spring boot before", "what questions did i ask about java" and "continue where we left off".

As a user, most history asks were instant. "list my past questions" and "show my searches from last week" went to the model, which cannot see the history, so it could only guess.

Fixed: "list" now works like "show" for past questions and chats, "show or list my questions, searches, chats or conversations from today, yesterday, last week or last month" opens the history, and "show my chats about X" searches it. "show questions about X" without "my" is left alone because it can be a quiz ask. Tests added in test/assistant.test.js.

Left for later: "what was my first question", "how many questions have I asked", "continue where we left off", "what questions did i ask about java" and the typo "hisotry" still go to the model. The 6 failing tests in `npm test` are the WordNet and demo ones from the sandbox install.

## 2026-12-14 — settings by typing, reply style (twenty-fifth pass)

Tried 40 style requests such as "make your answers longer", "casual tone", "turn off the cat puns", "be brief", "reply in 简体中文", "talk like a pirate" and "explain like im 5".

As a user, "make your answers shorter" worked but "make your answers longer" did not, and "casual tone" and "turn off the cat puns" went to the model, which agrees and forgets.

Fixed: parseFeedback now accepts "make your answers/replies longer or more detailed", "casual tone" and "turn off the (cat) jokes/puns". Tests added in test/personal.test.js.

Left for later: non-English commands such as "répondez en français", "talk like a pirate", "use simple words" and "less cat" have no setting behind them. The 6 failures in `npm test` are the usual WordNet and demo ones.

## 2026-12-14 — shopping and unit price (thirty-third pass)

Tried 36 size strings and 8 price strings such as "2 - 12 oz cans", "8 oz, 3 count", "500ml×6", "pack of twelve", "half gallon", "1/2 gallon", "12-pack of 12 oz" and "$12.99 - $19.99". Most were already right.

As a user, two gave wrong numbers. "500ml×6" with the multiplication sign was not read at all, so the product dropped out of the unit price ranking. "2 - 12 oz cans" was read as one can, so a two pack looked twice as expensive per gram.

Fixed: in parseQuantity in brain/shopping.js the multiplication sign now becomes " x " so it works with or without spaces, and "N - M unit cans" counts N cans. Test added in test/modes.test.js and checked to fail before the change.

Left for later: "8 oz, 3 count" and "12 ct 8 oz" still read as one 8 oz item, but the wording is ambiguous so I did not guess. "pack of twelve", "18 eggs" and "500 mcg" are not read. The 6 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-12-14 — voice intents, menu asks (twenty-first pass)

Tried 45 spoken asks such as "what is the lightest thing on the menu", "what's the lowest fat option", "which has the least calories", "what has the most protein", "is this vegetarian", "pick the cheapest" and "shh loon". Most page and edit asks were already instant.

As a user, the menu questions I would actually say on a menu page went to the model, which cannot see the page. "What's the lowest fat option" and "which has the least calories" are the same ask as the Lightest chip.

Fixed: the lightest template in brain/intents.js now takes "the lightest thing or dish on the menu", "lowest fat", "lowest calories" and "least calories" phrasings, and "what has the most protein" runs the protein chip. Test added in test/voice.test.js.

Left for later: "is this vegetarian" and "any vegan options" have no task behind them. "which is the healthiest", "what's the price per ounce", "is this a good deal" and "translate this to spanish" go to the model. "start private mode" is read as a forget command with a privacy flag, which I did not dig into. The 6 failures in `npm test` are the usual WordNet and demo ones.

## 2026-12-14 — follow-up conversations, copy and save asks (thirty-first pass)

Tried 105 short messages inside a thread such as "try again", "tell me more", "undo that", "copy the code", "can u copy that", "save this as a note", "note that down", "read it to me", "say it out loud", "mute", "shut up" and "👍".

As a user, thanks, praise, goodbyes and dismissals were already instant. The annoying ones were natural ways to ask for copy, save and read aloud. "Copy this answer", "can u copy that", "save this as a note" and "add that to my notes" went to the model, which can claim it copied or saved something when it cannot.

Fixed: the copy, save and read rule in brain/resolve.js now accepts "can u", "would you", more objects (this answer, the code, the reply), note destinations ("as a note", "to my notes"), "add that to my notes", "note that down" and "say it out loud". They point at the real Copy and Save to notes buttons. Test extended in test/brain.test.js and checked to fail before the change.

Left for later: "remember that", "pin that", "mute", "be quiet", "stop talking" and "translate that to french" still go to the model. Bare "ok", "yes" and "sure" stay with the model on purpose since they can answer a question Loon asked. The 6 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-12-14 — developer help, error table (twenty-seventh pass)

Tried 50 pasted errors from Node, Python, Java, Docker, git, SQL, shell and GPU tools.

As a user, the worst problem was a wrong answer given with confidence. The classic `/bin/bash^M: bad interpreter: No such file or directory` (a script saved with Windows line endings) was explained as a missing file, which sends people hunting for a path that exists. Four other common errors went to the model, which were Node's "socket hang up", Docker's "pull access denied", CUDA "out of memory" and "Cannot convert undefined or null to object".

Fixed: a Windows line endings entry at the top of the table in brain/errors.js so it wins over the file-not-found entries, and four entries at the end. Test extended in test/modes.test.js.

Left for later: Spring's Whitelabel Error Page, HttpMediaTypeNotSupportedException, pandas ParserError, pnpm peer dependency errors, Oracle ORA codes and API rate limit text still go to the model. `npm test` shows 6 failures here, all WordNet or demo tests that need the built dictionary data, the same as earlier runs.

## 2026-12-14 — notes, showing and searching saved notes (fourth pass)

Tried 21 note asks such as "show my notes", "list my notes", "search my notes for taxes", "what notes do i have", "read my notes", "find my note about taxes", "open my notes" and "clear my notes".

As a user, I could save notes by typing but never read them back. "show my notes" and "search my notes for taxes" went to the model, which cannot see the notes folder and may invent an answer. "find my note about taxes" ran a file name search for "note about taxes" and found nothing.

Fixed: parseCommand has a read-only notes action for show, list, read and search wordings, and Actions answers it from the saved notes (recent ones, or a search) without a confirm card, like history. Test added in test/assistant.test.js.

Left for later: "clear my notes" and "delete my notes" have no command, and "open my notes" still opens Apple Notes. "where are my notes" goes to the model. The 6 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-12-15 — notes, deleting notes (fifth pass)

Tried 15 asks such as "delete my notes", "clear my notes", "wipe my notes", "trash my notes", "remove the note about milk", "forget my notes" and "where are my notes".

As a user, none of the delete wordings did anything useful. They went to the model, which cannot touch the notes folder and may say it deleted them. "forget my notes" searched memories for a fact called "my notes" and reported nothing saved.

Fixed: parseCommand now recognises delete, clear, wipe, trash and forget asks about notes, and Actions answers that notes are plain files and points to Settings → Notes → Open notes folder. Loon still never deletes notes itself, and memory is left alone. Test added in test/assistant.test.js and checked to fail before the change.

Left for later: "where are my notes", "where do you save notes" and "how many notes do i have" still go to the model. The 6 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-12-15 — food and menu, calories and Spanish words (thirty-fourth pass)

Tried 9 menus such as a one-line combo, a euro pizzeria, dot leaders, all caps lines, a Spanish menu, a menu with "| 480 cal" on every line and a coffee size line, through extractMenu and all three goals.

As a user, the worst problem was in menus that print calories. The next dish line ("Veggie Bowl 12 | 480 cal") became the description of the dish above it, so "Chicken Bowl" got a "veggie" lightness reason and a likely wrong rank. On a Spanish menu "Ensalada César" and "Paella de mariscos" style dishes were hard to judge, and "César" was offered as a vegetarian pick because the accent hid the Caesar rule.

Fixed: a next line only counts as a description when it has no price once its calories are removed. The meat list knows César and common Spanish meat and fish words (mariscos, pollo, jamón, pescado, cerdo, ternera, atún, gambas, calamares and a few more). Test added in test/modes.test.js.

Left for later: a one-line combo "Burger 12 - Fries 4 - Shake 5" is still one odd item. A size line like "Latte S 3.50 M 4.00 L 4.50" becomes one item. The 6 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-12-15 — routines, creating and managing (twenty-third pass)

Tried 30 routine phrasings such as "every weekday at 9am open github.com", "twice a day remind me to take meds", "every other day at 8am stretch", "everyday at 9 remind me", "every day except friday" and "every quarter", plus 19 management commands such as "pause routines for a week", "snooze my routines for 2 hours", "delete all my routines please" and "run the gym routine now".

As a user, creating routines held up well. The one clear gap was "snooze my routines for 2 hours", which was not understood and fell through to the model, even though "pause routines for 2 hours" works.

Fixed: "snooze" is now a timed pause when the text names routines. Bare "snooze" and "snooze my alarm" still go to the Reminders answer. Test added in test/routines.test.js and checked to fail before the change.

Left for later: "run the gym routine now" and "rename gym routine to workout" are not typed commands. "every quarter" and "every year on march 3" are not understood and the card asks. "delete all my routines please" searches for a routine named "all my routines please". The 6 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-12-15 — memory and privacy, redaction (thirtieth pass)

Tried 50 snippets such as passwords, cards, SSNs, connection strings, API keys, OTP and backup codes, order numbers, hashes and UUIDs. Nearly everything was hidden, and ordinary numbers like tracking ids, hashes and totals stayed readable.

As a user, the one real miss was a pasted list of backup codes ("backup codes: 8a7b-9c0d 1e2f-3a4b"). Only a single code after "backup code" was hidden, so the rest of the list went to the model.

Fixed: the code rule now accepts "codes" and a list of codes separated by spaces or commas, each with a digit so prose like "recovery codes are stored safely" is untouched. Test added in test/browser.test.js and checked to fail before the change.

Left for later: codes made only of letters ("ABCD-EFGH-IJKL") are not hidden. "my password is long" is hidden although it is prose, which errs on the safe side. Phone numbers and emails are still left alone on purpose. The 6 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-12-15 — page kinds, shop pages in other languages (thirty-fourth pass)

Tried 28 small pages such as mail hosts, GitHub and LeetCode urls, a recipe article with prices, a euro menu, bank hosts, a sign-up form and a product page with one price and a button in ten languages.

As a user, a product page with one price and a button like "In den Warenkorb", "Ajouter au panier" or "Añadir al carrito" read as "other", so Loon stayed quiet on a shop in German, French, Spanish, Italian, Dutch or Portuguese. Only English buttons counted when the page had one or two prices.

Fixed: the add-to-cart and buy-now phrases for those languages now live in one shared pattern in extension/lib/page-kind.js, used both for the many-prices check and the single-product check. "Checkout" still counts only on pages with several prices. Test added in test/browser.test.js and checked to fail before the change.

Left for later: leetcode.cn is still not treated as LeetCode. ing.com.au is not in the sensitive list. A long article in a main element under 600 words stays "other". The 6 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-12-15 — onboarding, hedged filler answers (ninth pass)

Tried 6 hedged answers for the interests and allergy boxes, such as "not sure yet", "not sure at all", "not really sure", "not sure yet lol" and "not sure, maybe chess".

As a user, "not sure yet" was saved as the pinned fact "I'm interested in yet", and "not really sure" was saved as itself. "not sure at all" became "I'm interested in at all". Those facts go to the model and show in answers.

Fixed: the shared no-answer rule in brain/personal.js now accepts "not (really) sure" with trailing "yet", "at all", "lol" or "haha". A hedge before a real answer still works. Test added in test/personal.test.js and checked to fail before the change.

Left for later: "everything" and "same as you" are still saved. The 6 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-12-15 — selection chips and classification (thirty-first pass)

Tried about 65 selections such as "git rebase -i HEAD~3", "docker compose up", "git stash pop", "$5/mo", "Q3 2025", "COVID-19", "k8s", "CI/CD", emoji, SQL and short code lines.

As a user, "git rebase -i HEAD~3" was treated as a sentence and "docker compose up" got Define, because only a short list of subcommands counted as shell. "$5/mo" got Define too.

Fixed: extension/lib/classify.js knows more git, docker and kubectl subcommands (rebase, merge, log, diff, reset, stash, branch, fetch, compose, ps, logs, describe and a few more), and a price with a period such as "$5/mo" or "$12.99/month" is a price, not a word. Test added in test/browser.test.js and checked to fail before the change.

Left for later: "UserRepository", "C++" and "Q3 2025" still offer Define. A lone "why?" stays a word because an existing test asks for that. The 6 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-12-15 — translation and definitions (thirty-second pass)

Tried about 70 typed asks such as "translate hello to spanish", "translate this into German please", "say this in french", "what is this in spanish", "define: x", "what does lol mean", "what does ASAP mean", "define ephemeral and transient", "ephemeral meaning", plus synonyms and antonyms for happy, big, fast, cold, smart, run and angry.

As a user, the definition and translation routing held up. Asks with a target language other than English skip the offline translator and reach the model, which is the right tier, and unknown slang or a two word term returns nothing from WordNet and falls through to the model. The weak spot is the quality of the WordNet lists. "fast" lists the noun "abstaining from food" before the adjective, "ephemeral" shows the noun sense first, "fast" synonyms start with "debauched, degenerate", "big" lists "bad", and the antonym of "angry" is "unangry".

Tried to fix it by listing adjectives and verbs before nouns in `synonyms`. It made some words better ("test", "book") and others worse ("run" became "scat, scarper", "fast" still began with "debauched"), because the sense order wordpos returns is not by frequency and the index counts are not exposed. Reverted, no code change.

Left for later: a frequency source for senses (the WordNet tag counts in the index files, read directly) would fix the order for definitions and synonyms together. "give me a word for happy" and "translate it to en" are not recognized. The failures in `npm test` here are the usual sandbox ones.

## 2026-12-15 — writing tools, typed edits (sixth pass)

Tried 100 typed edits on a selection, such as "fix punctuation", "fix capitalization", "proof read this", "polish it up", "bullet this", "convert to bullets", "list this", "any mistakes?" and "make it sound human".

As a user, tone, length and grammar asks were solid. A few common wordings missed the cached edit and went to the free model. Asking to fix punctuation or capitalization, writing "proof read" as two words, "polish it up", and short bullet asks without an object ("convert to bullets", "bullet this").

Fixed: these wordings now map to the existing grammar, rewrite and bullets tasks. Test added in test/voice.test.js and checked to fail before the change.

Left for later: "make it shorter and simpler" (two edits at once), "make it sound human" and "less robotic", "remove filler words", "any mistakes?" and "flesh this out" still go to the model. The 6 failing tests in `npm test` here are the WordNet and demo ones from the sandbox install.

## 2026-12-15 — typed questions, bill splitting (calculator pass)

Tried 30 typed math and conversion asks such as "5 miles in km", "20% tip on $45", "split 87.50 3 ways", "half of 90", "100 kmh in mph", "1e3 + 5" and "how many days until christmas".

As a user, most answers were right. The miss was bill splitting worded as "split $120 4 ways", "split the bill 120 in 4" or "$120 divided among 4 people". Those went to the language model, which should not do the arithmetic.

Fixed: the split rule in brain/calc.js accepts these wordings. Cases added in test/brain.test.js and checked to fail before the change.

Left for later: "1e3 + 5", "how many days until christmas" and "1 light year in km" still go to the model. Answers like "33.3333." and "709.7647 ml" show more decimals than a person wants. The 6 failing tests in `npm test` here are the WordNet and demo ones from the sandbox install.

## 2026-12-15 — developer help, DTOs and error table (twenty-eighth pass)

Tried 12 JSON samples through the DTO generator for Java and TypeScript (snake case, hyphen and digit keys, the `class` keyword, mixed arrays, nulls, plain values, JSON lines) and 30 pasted errors.

As a user, the DTO output held up. Keys that need `@JsonProperty` got it and plain values got an honest message. Three well known errors still went to the model, which were Spring's Whitelabel Error Page, Oracle ORA codes and pandas "Error tokenizing data".

Fixed: three entries at the end of the table in brain/errors.js. Test extended in test/modes.test.js and checked to fail before the change.

Left for later: HttpMediaTypeNotSupportedException and pnpm peer dependency errors still go to the model. `npm test` shows the same 6 WordNet and demo failures as earlier runs, caused by the sandbox install.

## 2026-12-15 — history (thirteenth pass)

Tried 30 history phrasings such as "continue where we left off", "pick up where we left off", "what questions did i ask about java", "remind me what we were talking about", "did we talk about docker", "show older chats" and "delete the docker chat".

As a user, the worst problem was "remind me what we were talking about", which created a reminder titled "what we were talking about" instead of looking at the history. "continue where we left off" and "what questions did i ask about java" went to the model, which cannot see the history or reopen a chat.

Fixed: parseCommand in brain/commands.js sends these to the history search, and the "where we left off" phrasings reopen the last chat. Test extended in test/assistant.test.js and checked to fail before the change.

Left for later: "what was my first question", "how many questions have I asked", "show older chats", "delete the docker chat" and the typo "hisotry" still go to the model or nowhere. The 6 failing tests in `npm test` are the WordNet and demo ones from the sandbox install.

## 2026-12-16 — settings by typing, language and tone (twenty-sixth pass)

Tried 58 phrasings such as "stop replying in spanish", "no more spanish", "talk formally", "in english please", "emojis please", "explain in depth", "verbose mode" and "répondez en français".

As a user, the worst problem was "stop replying in spanish" after setting Spanish replies. It went to the model, which agrees and then forgets, so the setting stayed on. "talk formally" and "in english please" were also not understood.

Fixed: parseFeedback in brain/personal.js reads "stop (replying/speaking) in X", "no more X" and "don't reply in X" as back to English when X is the current reply language. "talk formally", "speak formally" and "write professionally" set the formal tone, and "in english please" works. Tests added in test/personal.test.js.

Left for later: "emojis please", "explain in depth", "verbose mode" and non-English commands still go to the model. The 6 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-12-16 — focus commands (focus pass)

Tried 39 typed focus asks such as "focus for 45", "focus for half an hour", "help me focus for 20 minutes", "focus for 1h30", "pomodoro 25", "do not disturb for an hour", "stop focus", "focus till 3pm" and "how long is left on focus".

As a user, plain minute and hour lengths, "dnd 1h", "stop focus" and "focus off" all worked. "focus for half an hour" and "focus for an hour and a half" were not understood, and "help me focus for 20 minutes" fell through to the model, which cannot start focus mode.

Fixed: parseCommand in brain/commands.js reads half an hour, an hour and a half, "1h30" and "1 hour 15 min", and accepts the "help me / let me / I need to" lead in. Tests added in test/assistant.test.js and checked to fail before the change.

Left for later: "pomodoro 25", "focus till 3pm", "extend focus by 10 minutes", "how long is left on focus", "pause focus", "shh" and "start focusing" are still not commands. The 6 failing tests in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-12-16 — open and launch commands (eighteenth pass)

Tried 90 asks such as "open bing", "open finder window", "open keychain", "open wifi", "open spotify!", "opne spotify", "open terminal and run ls", "open safari and go to apple.com" and a long list of Mac apps and websites.

As a user, a few asks reached the confirm card and then failed. "open bing" tried an app called bing, "open finder window" an app called "finder window", "open keychain" an app that is really named Keychain Access, and "open wifi" an app called wifi. Pressing confirm on those does nothing useful.

Fixed: bing, duckduckgo, quora and imdb open as websites, "keychain" opens Keychain Access, a trailing "window" is dropped, and bare settings panes such as wifi, bluetooth and vpn go to the chat instead of a confirm card. Test added in test/assistant.test.js and checked to fail before the change.

Left for later: typos such as "opne spotify" and "can you launch spotify for me real quick" still go to the model. The 6 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-12-16 — reminders and timers (reminder pass)

Tried 43 phrasings such as "set a timer for 10 minutes", "timer for an hour and a half", "remind me in half an hour", "remind me at midnight to sleep", "wake me at 7", "ping me in 20 min", "alert me in 10 minutes to check the oven", "nudge me at 3pm to stretch", "remind me again in 10 minutes", "cancel my timer" and "notify me when the price drops". Recurring asks such as "remind me to take meds every day at 8am" already reach the routines parser first, so they are fine.

As a user, "ping me in 20 min" and "alert me at 3pm to stretch" did nothing in code and went to the model, which could say it set something. "remind me again in 10 minutes" made a reminder titled "again".

Fixed: in parseCommand, "ping", "alert", "notify", "nudge" and "buzz" me followed by a time now become a reminder. Without a time ("notify me when the price drops") they stay with the model, since Loon cannot watch for events. "again" counts as no task text, so the title is "Reminder". Test added in test/assistant.test.js and checked to fail before the change.

Left for later: "text me in an hour" and "give me a reminder in 10 min to stretch" still go to the model. The 6 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-12-16 — routines, monthly dates (twenty-fourth pass)

Tried 24 management commands such as "delete all my routines please", "pause everything", "clear my routines", "cancel the 9am one" and "pause routines until monday", plus 20 routine phrasings such as "nightly at 10pm remind me to sleep", "every other monday remind me to pay rent" and "first of every month remind me to pay rent".

As a user, "first of every month remind me to pay rent" gave a card titled "1th of remind me to pay rent" with the 16th as the date, which is today's date plus one. "15th of every month" did the same. Only the form with "the" in front worked.

Fixed: the monthly date reader in brain/routines.js now accepts the date without "the". Two cases added to test/routines.test.js and checked to fail before the change.

Left for later: "clear my routines", "wipe my routines" and "stop reminding me" go to the model. "tous les jours à 9h rappelle-moi de boire" is not read as a routine. The 6 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-12-16 — follow-up conversations, reactions (thirty-second pass)

Tried 75 short replies after an answer such as "ok", "more", "shorter", "eli5", "why?", "again", "are you sure?", "source?", "lol", "👍", "👎", "meow", "interesting", "bet" and "stop".

As a user, nearly everything reached the model, which is right for "shorter", "why?" and "are you sure?". The odd one was a lone 👎 (or 🙄, 😕). The model got an emoji with nothing to answer and guessed, while the 👍 reply was instant.

Fixed: a lone 👎, 😒, 🙄, 😕 or 😞 now gets an instant reply asking what was off. The 👎 button under the answer is unchanged. Test added in test/brain.test.js and checked to fail before the change.

Left for later: "interesting", "true", "exactly", "bet" and "fair" still cost a model call and have no short reply. Bare "stop" and "cancel" stay with the model on purpose. The 6 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-12-16 — shopping and unit price (thirty-fourth pass)

Tried 60 size strings, 26 price strings and a few mixed lists, such as "12 x 12 fl oz", "Pack of 2, 32 oz", "1 pt 2 fl oz", "$4.99/lb", "1.299 €", "12.345 Kč" and lists with ties, weak ratings and mixed currencies. Sizes held up.

As a user, the bad case was a euro price without decimals. "1.299 €" (the usual German shop style) was read as 1.29, so a laptop looked like a one euro item and won every ranking. The same happened with kr, Kč, zł, TL, Ft and ₽ prices.

Fixed: parsePrice in brain/shopping.js now treats a dot before exactly three digits as a thousands separator when the price carries one of those currencies. Dollar and pound prices keep the dot as a decimal. Test added in test/modes.test.js and checked to fail before the change.

Left for later: "6 ct 4 oz" reads as one 4 oz, "Size: 12 oz Count: 6" drops the count, "18 eggs" has no size, and "$4.99 $3.99" with no label takes the first price. The 6 failing tests in `npm test` are the WordNet ones from the sandbox install.

## 2026-12-16 — typed questions, math and conversions (eighth pass)

Tried about 100 inputs such as "-2^2", "2^3^2", "1,000 + 2,500", "half of 50", "5 ft 3 in in cm", "1.5 hours in minutes", "-5 c to f", "$20 - $5.50", "what percent of 80 is 20", "pi * 2", "one plus one" and "8 oz to ml".

As a user, almost everything was already answered in code. The one wrong answer was "-2^2", which said 4. Most calculators and every maths class say -4, because the minus applies after the power. A wrong number stated with confidence is worse than a model call.

Fixed: the arithmetic parser now applies a leading minus after the power, so "-2^2" is -4, "(-2)^2" is 4 and "2^-1" is 0.5. Test added in test/brain.test.js and checked to fail before the change.

Left for later: "what percent of 80 is 20", "10 to the 2", "pi * 2", number words ("one plus one"), "5 + 5 equals" and "5/20 as a percent" still go to the model. "8 oz to ml" falls through, which is honest because ounces are ambiguous between weight and volume. The 6 failures in `npm test` are the WordNet and demo ones from the sandbox install and fail the same way without this change.

## 2026-12-16 — writing tools, typed edits (seventh pass)

Tried 40 typed edits on a selection, such as "cut the fluff", "shrink this", "too wordy", "remove filler words", "flesh this out", "any mistakes?", "less robotic", "fix the tone" and two Spanish asks.

As a user, the common tone and length asks were fine. Several natural ways to ask for a shorter or fuller text missed the cached edit and went to the free model.

Fixed: "shrink this", "cut the fluff", "remove filler words", "too wordy" and "it's too long" now map to the shorter task, and "flesh this out" maps to longer. Test added in test/voice.test.js and checked to fail before the change.

Left for later: "any mistakes?", "less robotic", "fix the tone", "make it shorter and simpler", "rewrite as an email" and Spanish edit asks still go to the model. `npm test` shows the same 6 sandbox failures as earlier runs.

## 2026-12-16 — memory commands (nineteenth pass)

Tried 30 phrasings such as "remember the milk", "remember my wifi password is hunter2", "remember tomorrow is my sister's wedding", "forget my name", "forget i said that", "do you remember my dog's name" and "remember to forget nothing".

As a user, the saves, forgets and recalls mostly worked, and secrets are still refused at save time. The annoying one was "remember the milk", which saved a fact called "the milk" and never reminded me of anything.

Fixed: "remember the/a/an" plus one or two words becomes a reminder to get that thing. Sentences with a verb such as "the sky is blue" still save as facts. Test added in test/assistant.test.js.

Left for later: "remember i hate cilantro, and forget i like tea" is saved as one fact. It needs a two-step command. The 6 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-12-16 — memory and privacy, redaction (thirty-first pass)

Tried 24 snippets such as pins, cvv, security codes, wifi keys, seed phrases, routing and account numbers, IBANs, otp and 2FA codes.

As a user, two codes that I would read off my phone went to the model. "security code 789" without a colon was kept, and a code shown as two groups of three ("2FA code: 118 442") was kept because the generic code rule needs four characters.

Fixed: the security code rule now accepts a space or "is" instead of a colon, and a new rule hides codes written as two groups of three after words like verification, 2FA, login and otp. Test added in test/browser.test.js and checked to fail before the change.

Left for later: codes made only of letters ("ABCD-EFGH-IJKL") and "wi-fi key is correct-horse-battery" are still not hidden. Both need a looser rule that could hide normal prose. The 6 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-12-16 — typed questions, world time and date math (ninth pass)

Tried 36 phrasings such as "time in the uk", "what time is it in germany", "what time is it in california", "what day is 100 days from now", "what's the date 10 days from now", plus cities, zones and holidays.

As a user, asking for the time in a country or state fell through to the model, which cannot know the time. "What day is 100 days from now" (without "it") also missed the instant answer.

Fixed: worldTime now knows single-zone countries and a few states, and shows "UK" and "UAE" in capitals without "The". dateMath accepts "what day is N days from now" and "what's the date N days from now". Test added in test/brain.test.js.

Left for later: "time difference between london and tokyo", "is it morning in tokyo", multi-zone countries (US, Canada, Brazil, Australia, Russia) and misspellings like "tokio". The 6 other failures in `npm test` are the WordNet and demo ones from the sandbox install.

## 2026-12-17 — food and menu, other currencies (thirty-fifth pass)

Tried 6 menus such as a Swedish menu with "kr 129" and "189 kr", a Polish "22 zł" line, "Rs. 250", "R$ 45,90", a market price lobster roll, a "Half 8 / Full 14" line and a coffee size line.

As a user, the worst problem was non-dollar prices. "Köttbullar kr 129" became a dish called "Köttbullar kr", "Feijoada R$ 45,90" became "Feijoada R" shown at "$45.90", and "Grillad lax 189 kr" and "Pierogi 22 zł" were dropped, so the cat said nothing about half the menu.

Fixed: the price reader knows kr, Rs, R$, zł, Kč, the other common currency symbols and a few more ISO codes, so names stay clean and the picks show the right currency. Test added in test/assistant.test.js and checked to fail before the change.

Left for later: "13.-" Swiss style prices, "MP" market price lines, half and full portion lines and size lines such as "Latte S 3.50 M 4.00 L 4.50" are still odd or dropped. The 6 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-12-17 — translation and definitions, typed asks (thirty-third pass)

Tried 28 asks on a selection such as "translate to english", "translate it to en", "to english", "english pls", "what language is this", "say it in french", "traduce esto", "tranlate" and "can you translate this".

As a user, most English translate asks worked. "to english", "into english" and "translate it to en" did not match, so they went to the model as a plain question instead of the offline translator.

Fixed: the translate intent now accepts "to/into english" on its own and "en" as the target. Test added in test/voice.test.js and checked to fail before the change.

Left for later: "what language is this" has no instant answer even though the translator can detect the language. Asks with another target language ("say it in french") go to the model, which is the right tier. A typo like "tranlate" goes to the model. The failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-12-17 — page kinds, bank and LeetCode hosts (thirty-fifth pass)

Tried 30 pages such as Gmail, GitHub, Gist, Codeberg, a UK building society, several ING sites, a LeetCode contest page, leetcode.cn, an icon-only cart button, Google Docs and a pharmacy site.

As a user, the worst problem was privacy. ing.com.au (and other ING country sites like ing.be and ing.pl) was read as an ordinary page, so Loon stayed active on a bank login. LeetCode problems on leetcode.cn and inside contests were also read as "other", so the coding chips never showed.

Fixed: seven ING country hosts are now in the sensitive list, and the LeetCode check accepts leetcode.cn and /contest/name/problems/ paths. Test added in test/browser.test.js and checked to fail before the change.

Left for later: pages with a price and only an icon cart button, a bank on an unknown host with "sign in" in the title, gmx mail and docs.google.com are still "other". The 6 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-12-17 — reminders, timers and focus (twenty-eighth pass)

Tried 70 phrasings such as "remind me in half an hour", "timer 1h30", "wake me up at 7am", "remind me at noon to eat", "dnd for 2 hours", "focus until 3pm", "remind me on 12/30 to renew" and "remind me in 2 hours to move car 🚗".

As a user, reminders and timers held up well. "focus until 3pm", "dnd until 5pm" and "quiet mode until noon" were not understood, so they went to the model, which cannot start focus mode.

Fixed: focus and its do-not-disturb forms now accept "until", "till" and "til" with a clock time. The length is the minutes from now, capped at 240 like the other focus commands. Test added in test/assistant.test.js and checked to fail before the change.

Left for later: "focus for the next hour", "cancel reminders" and "what are my reminders" still go to the model. The 6 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-12-17 — onboarding, refusals in the name and list boxes (tenth pass)

Tried 47 answers to the first-run boxes, such as "priya sharma", "Mary-Jane O'Neil", "hi! I'm Sam", "Akankshya (Aki)", "no known allergies", "soy & sesame", "K-pop, anime & F1" and "not sure yet".

As a user, names and lists held up well. The one bad case was a pushy refusal. "none of your business" in the name box saved "Call me none of your business", which Loon would then say back to me.

Fixed: "none of your business", "that's none of your concern" and "private" now count as declining to answer, in the name, allergy and interest boxes. Test added in test/conversations.test.js and checked to fail before the change.

Left for later: a lowercase name like "priya sharma" is kept as typed, and "the cat" is accepted as a name. The 6 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-12-17 — history (fourteenth pass)

Tried 30 history phrasings such as "history from last week", "find chat about java from last week", "show older chats", "what was my first question", "delete my last chat" and "hisotry".

As a user, the most visible problem was that a date phrase left a stray "from" behind. "history from last week" searched for the word "from" and "find chat about java from last week" searched for "java from", so the results were empty or wrong.

Fixed: recallQuery in brain/commands.js drops a trailing "from", "since" or "during" once the date words are removed. Test added in test/assistant.test.js and checked to fail before the change.

Left for later: "show older chats", "show me yesterday's chats", "show my 5 last questions", "what was my first question", "delete my last chat" and "open previous conversation" (which lists instead of reopening) still miss. The 6 failing tests in `npm test` are the WordNet and demo ones from the sandbox install.

## 2026-12-17 — writing tools, typed edit asks (third pass)

Tried 85 typed edit asks on a selection, such as "pls make this shorter 🙏", "can u make this shorter", "fix gramar", "make this more profesional", "shorten it a lot", "improve the grammar", "make it professional but friendly" and "write this in a friendlier way".

As a user, almost everything already reached the right chip. Two plain asks fell through to the slow free question path, "improve the grammar" and "shorten it a lot". The misspelling "gramar" also missed.

Fixed: the grammar template accepts "improve" and "gramar", and the shorter template accepts "a lot". Test added in test/voice.test.js and checked to fail before the change.

Left for later: "write this in a friendlier way", "make it funnier", "make it sound less robotic" and "summarize this in one sentence" still go to the model, which is fine for open asks. Asks that combine two edits ("shorter and more professional") go to the model on purpose. The 6 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-12-17 — developer help, error table (twenty-ninth pass)

Tried 82 pasted errors across git, Python, Node, Java, Rust, Go, SQL, Docker, Kubernetes and C builds.

As a user, almost everything was answered instantly and correctly. Three common ones still went to the model. GitHub's "Support for password authentication was removed" was only half handled, a PHP "1062 Duplicate entry" line without "for key" missed the duplicate rule, and Rust's "cannot find value in this scope" had no entry.

Fixed: a new GitHub password entry, a looser Duplicate entry match, and a Rust name-not-found entry in brain/errors.js. Test extended in test/modes.test.js and checked to fail before the change.

Left for later: HttpMediaTypeNotSupportedException, Go "undefined: foo", C++ "does not name a template type", `ld: library not found`, "Unable to access jarfile" and Maven BUILD FAILURE with no cause still go to the model. `npm test` shows the same 6 WordNet and demo failures as earlier runs, caused by the sandbox install.

## 2026-12-17 — selection chips and classification (thirty-second pass)

Tried about 75 selections such as "serendipity", "C++", "Q3 2025", "50% off", "£5.99", "this.state", "Node.js", "UserRepository", dates, phone numbers, CJK text, quoted words and shell commands.

As a user, most selections got the right chips. "C++", "C#" and "Q3 2025" or "FY'25" offered Define, which finds nothing for them.

Fixed: NOT_A_WORD in extension/lib/classify.js now covers one-letter languages with ++ or #, and fiscal periods such as Q3 2025, H1 2026 and FY'25, so they get Explain. Test added in test/browser.test.js and checked to fail before the change.

Left for later: "UserRepository" (two humps) still offers Define, and "this.state" and "foo.bar" are treated as words because an existing test expects "node.js" to be a word. `npm test` here shows 53 failures on the branch without my change, caused by the sandbox having no installed dependencies, and the count is the same with it.

## 2026-12-17 — memory suggestions and style feedback (allergy pass)

Tried 25 style feedback phrases such as "use bullet points", "be blunt", "use metric units", "call me Sam" and "explain like I'm five", plus 15 personal statements. I also tried about 35 routine schedules such as "every day at 8am and 8pm remind me to take meds". Those already end in a confirm card instead of a silent wrong schedule, so I made no change there.

As a user, the worst problem was that "I have a peanut allergy" was never offered as a memory, although "I'm allergic to peanuts" was. The cat would then forget an allergy when I asked about a menu. "I'm on a keto diet" was missed the same way.

Fixed: the statement rules in brain/personal.js now cover "I have a X allergy", "I have food allergies" and "I'm on a X diet", and skip "a diet of rice". Test added in test/personal.test.js and checked to fail before the change.

Left for later: "use bullet points", "be blunt", "use metric units", "call me Sam" typed as feedback and "explain like I'm five" are not understood as style settings. "I'm trying to lose weight" is not offered as a memory. `npm test` shows the same 6 WordNet and demo failures as earlier runs, caused by the sandbox install.

## 2026-12-17 — typed questions, math and conversions (third pass)

Tried about 90 typed sums, percentages, tips, splits and unit conversions such as "what's 15% of 200", "split 120 between 4", "5'10 in cm", "how many tablespoons in a cup", "1.5k * 3" and "100/0".

As a user, nearly everything was answered in code. "pi * 2" and "what is pi" went to the model, which can get digits wrong, and "remainder of 17 / 5" also missed.

Fixed: brain/calc.js now treats pi as a number inside sums and answers "what is pi", and reads "remainder of A / B" as a modulo. Test added in test/brain.test.js and checked to fail before the change.

Left for later: "$5 in pounds" and "50 to 75 percent change" miss. Sums with spaced thousands such as "5 000 + 1", "30% off then 10% off 100", "3 km in m and cm", "light year" units and "dozen" go to the model. Exact conversions say "about" ("12 inches is about 1 feet"). `npm test` shows the same 6 WordNet and demo failures as earlier runs, caused by the sandbox install.

## 2026-12-17 — routines, clear and wipe (twenty-fifth pass)

Tried 30 phrasings such as "clear my routines", "wipe my routines", "cancel the stretch routine", "no more routines", "routines off", "stop reminding me", "every tuesday and thursday at 6pm remind me to go gym" and "every night at 11 remind me to lock up 🔒".

As a user, creating routines worked well in every case. But "clear my routines" and "wipe the stretch routine" were not understood as management commands and went on to the model, while "delete" and "remove" worked.

Fixed: the routine command reader in brain/routines.js now treats clear, wipe, erase and "get rid of" like delete. Non-routine text such as "clear my history" is still left alone because the handler checks for a routine word. Two cases added to test/routines.test.js and checked to fail before the change.

Left for later: "routines off", "no more routines" and a bare "stop reminding me" still go to the model. The 6 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-12-18 — settings by typing, cat controls (twenty-seventh pass)

Tried 24 typed asks such as "make the cat bigger", "be quiet", "mute yourself", "switch to shopping cat", "developer cat mode", "stop being judgy", "turn off sounds", "put a hat on", "hide", "go away" and "quit".

As a user, every one of them went to the model, which answered "sure, done!" while nothing changed. Size, mode, judgment and sounds are menu and Settings switches, and Loon cannot flip them from a typed line.

Fixed: brain/resolve.js has a new instant answer that points at the real switch (right-click for size, Mode and Judgmental, Settings for Retro sounds, Quit Loon for quitting). Bare "mute", "quit", "hide" and similar only match as the first message, so "how do I quit vim" and mid-chat words still reach the model. Test added in test/assistant.test.js and checked to fail before the change.

Left for later: "be quiet", "shush", "go to sleep", "dark mode", costume asks ("wear a santa hat"), "turn on duo mode" and "what mode are you in" still go to the model and can promise a change. The 6 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-12-18 — developer help, error table (thirtieth pass)

Tried 30 pasted errors such as Python ValueError and KeyError, Node EADDRINUSE and heap limit, git push rejects, Rust borrow errors, Spring HttpMediaTypeNotSupportedException, Go "undefined: foo", C++ "does not name a type", `ld: library not found` and "Unable to access jarfile".

As a user, almost all of them were answered instantly. Four common build errors still went to the model, which is slow and can guess. They were Go undefined names, C++ unknown types, linker "library not found" and Java "Unable to access jarfile".

Fixed: four new entries in brain/errors.js with plain causes and fixes. Tests added in test/modes.test.js and checked to fail before the change.

Left for later: HttpMediaTypeNotSupportedException and a bare Maven "BUILD FAILURE" with no cause line still go to the model. `npm test` shows the same 6 WordNet and demo failures as earlier runs, caused by the sandbox install.

## 2026-12-18 — shopping and unit price (thirty-fifth pass)

Tried 23 size strings and 14 price strings such as "6 ct 4 oz", "Size: 12 oz Count: 6", "500g x 3", "12-pack of 12 fl oz cans", "8 oz (6 count)", "Was $5.99 Now $3.99", "5 for $10" and "$4.99 (was $6)". Most held up.

As a user, the bad case was the variant line shops show after you pick an option, such as "Size: 12 oz Count: 6". It was read as one 12 oz, so a six pack looked six times cheaper per ounce than it is and won the ranking.

Fixed: parseQuantity in brain/shopping.js now multiplies a labeled Count, Item count, Pack size, Qty or Quantity by a labeled Size. Test added in test/modes.test.js and checked to fail before the change.

Left for later: "6 ct 4 oz" with no label is ambiguous (total or each), so it still reads as one 4 oz. "18 eggs" has no size, "$4.99 $3.99" with no label takes the first price and "5 for $10" reads as 2. `npm test` shows the same WordNet and demo failures as earlier runs, caused by the sandbox install.

## 2026-12-18 — follow-up conversations, acknowledgements (thirty-third pass)

Tried 63 short replies after an answer such as "interesting", "true", "exactly", "fair", "bet", "k", "okie", "I see, thanks", "that makes sense thanks", "very helpful, thank you", "never mind thanks", "haha nice", "yes", "no" and "hmm".

As a user, the plain acknowledgements ("interesting", "true", "exactly", "k") each cost a model call and a wait, and a small model tends to answer them with another paragraph. "I see, thanks" and "never mind thanks" also missed the instant replies that "got it, thanks" already had.

Fixed: those acknowledgements now get the short tail-flick reply, the thanks and never-mind patterns accept the extra lead-ins. Test added in test/brain.test.js and checked to fail before the change.

Left for later: "yes", "no", "sure", "right", "hmm", "huh?" and "done" stay with the model on purpose, since they can answer a question Loon just asked. The 6 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-12-18 — voice intents and trust questions (twenty-second pass)

Tried 55 spoken phrasings such as "what's the gist", "uh explain this please", "shut it", "read this out loud", "copy that", "save that to notes", "zoom in", "scroll down", "are you listening", "can you see my screen" and "are you recording me".

As a user, the worst gap was trust questions. "Can you see my screen", "are you listening" and "are you recording me" went to a small model that cannot know what Loon reads, so it could answer with a confident yes or no. Copy, save and read-aloud asks already get honest code answers.

Fixed: a new instant answer in brain/resolve.js says what Loon reads (highlighted text, a page you ask about, the screen only on ⌥⇧S or ⌥⇧T) and when the mic is open. Test added in test/brain.test.js, with technical questions such as "can you see the difference between let and var" still going to the model.

Left for later: "scroll down", "click the button", "refresh the page", "zoom in", "pin this" and "dark mode" still reach the model, which may claim it did them. "what is this saying" and "can you tell me what this says" are not matched as explain. "repeat that" and "say that again" go to the model. The 3 failures in `npm test` are the usual WordNet ones from the sandbox install.

## 2026-12-18 — typed questions, dates (tenth pass)

Tried 30 typed questions such as "whats 15% of 80", "tip on $64.50 at 18%", "100 f in c", "how many tbsp in a cup", "what time is it in tokyo", "how many days until new year", "how many weeks until march 1" and "what day is christmas". Math, tips, conversions and world time were answered instantly.

As a user, date questions about a named day went to the model, which has no clock. "What day is Christmas", "when is Halloween" and "how many weeks until March 1" could get a confident wrong answer.

Fixed: dateMath in brain/worldtime.js now answers the weekday and date of a fixed date or holiday, and counts weeks as well as days. Test added in test/brain.test.js and checked to fail before the change.

Left for later: "how many oz in a cup" (no unit kind), "a quarter cup" fractions, "half of 3/4 cup in tbsp" and "$12.99 for 3 how much each" still go to the model. Movable holidays such as Thanksgiving are not handled. `npm test` shows the same 6 WordNet and demo failures as earlier runs, caused by the sandbox install.

## 2026-12-18 — food and menu, notes after the price (thirty-sixth pass)

Tried 10 messy menus such as size lines, Swiss "13.-" prices, emoji dishes, dotted leaders, "$12 Burger" price-first lines, bullet separated dishes and dishes tagged "(v)" or "[VG]" after the price.

As a user, the worst problem was that any dish with a tag after the price vanished. "Pepperoni Pizza 14.5 (v)", "Curry 12 [VG]" and "Tacos 10 (3 pcs)" were dropped, so the cat never suggested them, and vegetarian dishes marked that way were lost from the vegetarian list.

Fixed: a short bracketed note after a single price is set aside while the price is read and kept on the dish name, so "(v)" still counts for the vegetarian pick. Test added in test/assistant.test.js and checked to fail before the change.

Left for later: Swiss "13.-" prices and price-first lines such as "$12 Burger" are still dropped. Size lines such as "Latte S 3.50 M 4.00 L 4.50" and "Cup 5 / Bowl 8" give a messy dish name. Several dishes on one bullet separated line become one dish. The 6 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-12-18 — writing tools, fix grammar (sixth pass)

Tried 40 texts such as "see you tonite", "untill friday", "wensday", "definetly comming", "nite nite", "Its important to to note this", "Thanks for you're help" and chat lines with emoji.

As a user, the worst problem was a fix that changed the meaning. "see you tonite" became "see you tone" and "untill friday" became "distill Friday", and the cat would offer to replace my selection with that.

Fixed: a spelling fix that shortens a word by two letters or more is skipped, and a long single word is not swapped for a distant word (edit distance over 2) when Harper calls it a word choice. Phrases like "Should of" still become "Should have". Test added in test/modes.test.js and checked to fail before the change.

Left for later: "wensday" becomes "weekday", "definetly" becomes "defiantly" and "nite" becomes "nice" because Harper lists the wrong word first. "Its important to to note" and "your welcome" are not caught. "ill", "wont", "cant" and "im" are left alone. The 6 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-12-18 — onboarding, allergy wording and chatty names (eleventh pass)

Tried 60 answers to the first-run boxes, such as "Dr. Priya Sharma", "Aki 🐱", "it's Sam lol", "peanut allergy (severe)", "not allergic to anything", "fish & chips", "I like to read" and "coding and, like, music".

As a user, refusals and plain lists held up well. Two answers were saved wrongly. "peanut allergy (severe)" became "I'm allergic to peanut allergy", which is a bad line to feed the model on every food question. "it's Sam lol" became "Call me Sam lol".

Fixed: the severity note in brackets is removed before the word "allergy", and a trailing "lol" or "haha" is dropped from the name. Test added in test/conversations.test.js and checked to fail before the change.

Left for later: "O'Brien, Sean" keeps only "O'Brien", "nobody" and "x" are accepted as names, "just dust" is saved as an allergy, and filler such as "like" stays in an interests list. The 6 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-12-18 — memory and privacy, redaction (thirty-second pass)

Tried 27 snippets such as "my password is swordfish99", "pw:", SSNs with spaces, cards with expiry dates, .env lines, curl headers, German and Spanish labels, a Canadian SIN and a UK National Insurance number.

As a user, most of these were already hidden. The two that were not were identifiers other countries use, "my SIN is 046 454 286" and "NI number AB123456C". Both went to the model as they were.

Fixed: a new rule in brain/redact.js hides a SIN or National Insurance number only when it follows its label and has the right shape, so words like "ni" and "sin" in normal sentences stay readable. Test added in test/browser.test.js and checked to fail before the change.

Left for later: "username: bob password: p@ss w0rd" hides only the first word of a password with a space in it. Driving licence numbers, dates of birth and phone numbers are not hidden on purpose, since they are common in normal text.

## 2026-12-18 — developer help, errors in terminal output (thirty-first pass)

Tried 55 inputs, 30 real errors and 25 near misses, such as Python import errors, pip, git, Docker, Spring bean failures, CORS, Rust borrow errors, "Build succeeded with 0 errors", "0 failed, 12 passed" and prose with "404" in it. The known-error table answered every real error I sent.

As a user, the worst miss was copying a line from a TypeScript build. `src/a.ts(3,5): error TS2304: Cannot find name 'x'.` is how tsc prints it, but the cat only knew the line when it started with "error TS", so I got word chips instead of Explain error. The Android line "E/AndroidRuntime: FATAL EXCEPTION: main" had the same problem.

Fixed: the selection classifier now finds `error TS…:` anywhere in the line and knows "FATAL EXCEPTION". Test added in test/browser.test.js and checked to fail before the change.

Left for later: "Killed: 9" and a HikariPool timeout have no table entry, so they go to the model. "Permission denied to enter the club" gets the file permission answer if someone asks to explain an error on prose, which only happens by hand. The 6 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-12-18 — history (fifteenth pass)

Tried 25 history phrasings such as "chats about python", "what was that thing about css", "show older chats", "show me yesterday's chats", "recall", "wat did i ask", "historia" and "delete my last chat".

As a user, the most visible problem was that plain wordings like "chats about python" and "what was that thing about css" went to the language model, which cannot see past chats. "show older chats" and "show me yesterday's chats" did the same.

Fixed: parseCommand in brain/commands.js reads these as a history search or list. Tests added in test/assistant.test.js, and the parse returned null for all of them before the change.

Left for later: "show my 5 last questions", "what was my first question", "delete my last chat" and "show conversations from monday" still miss. The 6 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-12-19 — page kinds, sensitive hosts (twentieth pass)

Tried 52 hosts such as bank, wallet, health portal and account pages, plus look-alikes such as bing.com and smile.amazon.com.

As a user, the worst problem was private pages that Loon would still read. accounts.google.co.uk and myaccount.google.de (Google sign-in on country domains), myaccount.microsoft.com, login.xero.com, app.quickbooks.intuit.com and the Cleveland Clinic patient portal were all treated as ordinary pages.

Fixed: a Google account rule for country domains in extension/lib/page-kind.js, and the other hosts added to the sensitive list. Test added in test/browser.test.js, and these hosts were not sensitive before the change.

Left for later: other health system portals (Sutter, HealthPartners, UHS) and generic names such as "netbanking.example.com" are not caught, because a generic "secure." or "online." rule would hide normal shops. The 6 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-12-19 — routines, switches without a name (twenty-sixth pass)

Tried 34 phrasings such as "routines off", "no more routines", "pause all routines", "stop my routines", "mute all routines", "turn routines back on", "stop the stretch routine for today", "delete the 9am routine" and "kill the stretch routine".

As a user, "routines off" and "no more routines" went to the model, which cannot touch my routines and would just chat. Also "pause the gym routine for a week" got an honest answer that pauses have no timer, but "stop the stretch routine for today" quietly paused it with no end date.

Fixed: parseRoutineCommand in brain/routines.js now reads "routines on", "routines off" and "no more routines" as switches with no name, so the cat asks which routine. "stop ... for today" is marked as timed like "pause ... for today". Cases added to test/routines.test.js and checked to fail before the change.

Left for later: "kill the stretch routine", "skip the gym routine today" and "pls pause the water reminder" still go to the model. The 6 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-12-19 — translation and definitions (thirty-fourth pass)

Tried 66 inputs such as "wat does ephemeral mean?", "define: ephemeral 🙂", "what does 'break a leg' mean", "another word for big", "what's the opposite of hot", "translate 🙂", "translate this to spanish", "how do you say hello in french", "traducir" and a set of word forms like "biggest", "lying" and "wolves".

As a user, the phrasings were all read well. Questions about languages other than English go to the model on purpose. The weak spot was word forms, since "bigger", "biggest", "saddest" and "lying" never reached the base word. The dictionary tried "bigg" and "ly", so the cat said nothing useful for common words.

Fixed: candidates in brain/define.js now undoes a doubled consonant before "er" and "est" and turns "ying" into "ie". Test added in test/brain.test.js and checked to fail before the change.

Left for later: "colour" and other British spellings find nothing in WordNet, "what does ASAP stand for" is read as a dictionary term and then falls to the model, and typos like "tranlsate this" go to the model as plain questions. The 6 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-12-19 — typed questions, math and conversions (fourth pass)

Tried 80 inputs such as "what's 15% of 80", "20% tip on $45.50", "split 120 between 5", "5'10 in cm", "$1,299.99 - 10%", "12 is 15% of what", "what percentage is 3 of 12", "avg 4 8 12", "0/0" and "1,5 + 2".

As a user, the arithmetic, tips, conversions and divide by zero cases all gave right answers. The gaps were on the percent side. "12 is 15% of what" went to the model, which is slow for a sum. "what percentage is 3 of 12" missed because only the word "percent" was understood. "avg 4 8 12" missed because only "average of" was.

Fixed: a reverse percent answer ("12 is 15% of 80"), "percentage" read like "percent", and "avg" with or without "of". Test added in test/brain.test.js and checked to fail before the change.

Left for later: "25% of 200 plus 5", "18% of 250 plus 5", number words ("two plus two"), "40 hours at $22.5/hr", "1 mile in km and m" and decimal commas ("2,5 * 4") still go to the model. The 6 failures in `npm test` here are the WordNet ones from the sandbox install.

## 2026-12-19 — writing tools, your and you're (eighth pass)

Tried 34 typed edit asks on a selection, such as "make it shorter pls", "could you make it warmer?", "mke it shorter", "make it 2 sentences", "reply to this" and "turn this into a tweet", and 36 texts for Fix grammar, such as "Your the best", "your welcome!", "Your going to love it", "me and him goes to school" and "Thankyou so much!!".

As a user, the typed asks reached the right chip or fell to the model on purpose. The fixer was the weak spot. "your welcome!", "Your going to love it" and "Your a star" came back unchanged with "no changes", which is the most common mistake people make and the one a grammar tool is for.

Fixed: fixGrammar in brain/devtools.js now turns "your" into "you're" before "the", "a", "an", "going", "not" and "welcome" at the end or before "to". "your welcome message" and "your not-for-profit" stay as written. Test added in test/modes.test.js and checked to fail before the change. The old test that kept "Your the best" unchanged was about Harper deleting a word, so it now checks that the word "the best" survives.

Left for later: "me and him goes to school", "I seen him", "Thankyou" and "to to" are still missed by Harper. "I recieved you're email" fixes the spelling but not "you're". The 6 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-12-19 — reminders and timers (twenty-ninth pass)

Tried 75 phrasings such as "remind me in half an hour", "remind me at midnight", "remind me next monday", "set a timer for 1 hour 30 minutes", "alarm for 5:15 pm", "remind me tomorow to call", "remind me every monday to take out trash" and "remind me in 1h30 to x".

As a user, almost everything held up. Recurring reminders go to the routine parser first, so the odd title from parseCommand alone never reaches the card. The one real miss was "remind me in 1h30 to call mom". The timer path understood "1h30" but reminders did not, so the card showed no time and the title "in 1h30 to call mom".

Fixed: the "1h30" and "1h 15 min" reading now lives in extractWhen, so reminders, timers and alarms share it. Test added in test/assistant.test.js and checked to fail before the change.

Left for later: "remind me 10 minutes before the meeting" has no time and cannot know the meeting time. A typo like "tomorow" keeps the typo in the title with no time. "cancel my timer" and "what are my reminders" still go to the model. The 6 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-12-19 — memory commands (twentieth pass)

Tried 38 phrasings such as "remember I'm allergic to peanuts", "pls remember i work at Acme", "forget my allergy", "what do you know about me", "can you remember that I like tea" and "forget i'm vegetarian and remember i'm vegan".

As a user, the plain saves and forgets worked. The bad one was changing my mind in one sentence. "forget i'm vegetarian and remember i'm vegan" searched memory for the whole sentence, found nothing, and never saved that I am vegan.

Fixed: "forget X and remember Y" (also with a comma or "then") is now one command. It forgets X, then saves Y, and still refuses a secret. The confirm label shows both parts. Test added in test/assistant.test.js.

Left for later: "rember"/"remeber" typos, "could u remember …", "update my name to Sam" and "actually I'm vegan now" go to the model, which may claim it updated memory. "what did i tell you about my dog" is not a recall command. The 6 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-12-19 — selection chips and classification (thirty-third pass)

Tried about 80 selections such as "ephemeral," in quotes and brackets, "1,234.56", phone numbers, "ctrl+c", "UserRepository", "TL;DR", "March 2025", "v2", "HTTP 200", emoji, Spanish and French phrases and error names.

As a user, most selections got the right chips. "March 2025" and a bare version like "v2" offered Define, which only finds the month or nothing.

Fixed: a month with a year now counts as a date and "v2" counts as a version, so both get Explain. Test added in test/browser.test.js and checked to fail before the change.

Left for later: "HTTP 200", "fix the bug" and "UserRepository" still offer Define. `npm test` here shows the same 6 WordNet failures with and without the change, caused by the sandbox install.

## 2026-12-19 — settings by typing, quiet and mode questions (twenty-eighth pass)

Tried 20 typed asks such as "be quiet", "shush", "go to sleep", "nap time", "what mode are you in", "which mode am i in", "dark mode", "wear a santa hat" and "turn on duo mode".

As a user, "be quiet" and "go to sleep" went to the model, which answered "okay, shhh" while nothing changed. Focus mode is the real switch for that. "What mode are you in" also went to the model, which cannot know.

Fixed: the cat controls instant answer in brain/resolve.js now points "be quiet", "be silent", "shush", "hush", "go to sleep" and "take a nap" at Focus mode and Retro sounds, and "what mode are you in" at the Mode menu. Bare "shush", "hush" and "nap time" only match as the first message. Test added in test/assistant.test.js.

Left for later: "dark mode", costume asks and "turn on duo mode" still go to the model and can promise a change. `npm test` shows the same 6 WordNet and demo failures as earlier runs, caused by the sandbox install.

## 2026-12-19 — food and menu, Swiss prices and bullet lines (thirty-seventh pass)

Tried 8 messy menus such as price-first lines, Swiss "13.-" prices, size lines, emoji dishes, euro prices with a decimal comma, bullet separated dishes and "MP" prices.

As a user, the worst problems were that a Swiss menu gave no dishes at all, and that "Burger 12 • Salad 9 • Grilled Chicken 14" became one dish named "Burger 12 • Salad 9 • Grilled Chicken" at the last price.

Fixed: "13.-" and "24.–" are read as whole prices, and a line whose bullet separated parts each hold a price is split into one dish per part. Calories after a bullet ("$28 • 1,150 cal") still stay with their dish. Test added in test/assistant.test.js and checked to fail before the change.

Left for later: size lines such as "Latte S 3.50 M 4.00 L 4.50" and "Cup 5 / Bowl 8" still give a messy dish name. Price-first lines already work, so that earlier note is out of date. The 6 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-12-19 — onboarding first run, name box (ninth pass)

Tried 27 things a person types into the "Call me" box, such as "Dr. Ada Lovelace", "Ada, 28", "Ada!!", "it is Ada", "im Ada", "Ada from Ohio", "j.r.r. tolkien", names with accents and Chinese characters, and "prefer not to say".

As a user, "it is Ada" was saved as "Call me it is Ada" and "Ada from Ohio" as "Call me Ada from Ohio". That fact is pinned and sent with every question.

Fixed: onboardingResult strips a leading "it is" and cuts the name at "from". Test added in test/personal.test.js, it fails without the change. I first tried cutting at "/" too, but it broke the existing "N/A" and "Ada & Bob" tests, so I left that alone.

Left for later: "Ada/Bob" still becomes "AdaBob". "Ada the great" keeps the title. The 6 failures in `npm test` are the WordNet and demo ones from the sandbox install.

## 2026-12-20 — developer help, JSON to DTO (third pass)

Tried 42 pasted payloads in Java, TypeScript and Kotlin, such as snake_case keys, keyword keys (class, default), numeric keys ("1st"), `$ref` and `@type`, non-ASCII keys, dates and times, null and empty arrays, mixed arrays, objects whose shape differs per array item, recursive parents, huge integers, `10.0` prices and class names that clash with Java types (List, String, Object, Item vs item).

As a user, nothing wrong or dishonest turned up. Names are annotated with the original key whenever plain getters would not bind, optional fields come out as nullable, clashes get a distinct class name, and truncated or non-JSON input gets a plain "isn't valid JSON" reply.

No code change this run.

Left for later, all rare. Non-ASCII keys give odd field names (`empty`, `root`) though the `@JsonProperty` is correct. A Java mixed array like `[1,"a"]` becomes a union class with public fields that Jackson will not fill. An integer beyond 64 bits becomes `double`. A time-only string stays `String`.

## 2026-12-20 — memory and privacy, redaction (thirty-third pass)

Tried 30 snippets such as Wi-Fi passwords, PGPASSWORD env lines, JSON and curl headers, split card numbers, amex, SSNs with spaces, Mongo URLs, Spanish and German phrasing and a "password reset" sentence.

As a user, almost everything was caught. The one real miss was a full-width colon, which phone and CJK keyboards type ("Password：hunter2"). The secret stayed visible.

Fixed: the two main secret rules accept the full-width colon. Test added in test/browser.test.js and checked to fail before the change.

Left for later: an unquoted multi-word Wi-Fi password ("password: blue horse stapler") only hides the first word. Hiding the whole line risks eating normal sentences, so it needs a deliberate decision.

## 2026-12-20 — history (sixteenth pass)

Tried 30 history phrasings such as "my chats", "show my last 3 chats", "show my 5 last questions", "chats from last week", "chats today", "find the chat about docker", "clear my chats" and "continue my last chat".

As a user, the most visible problem was that short wordings like "my chats", "show my last 3 chats" and "chats today" went to the language model, which cannot see past chats and may make something up.

Fixed: parseCommand in brain/commands.js reads these as a history list. Test added in test/assistant.test.js, and the parse returned null for all of them before the change.

Left for later: "what was my first question", "delete my last chat" and "show conversations from monday" still miss. The 6 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-12-20 — shopping and unit price (thirty-sixth pass)

Tried 17 size strings and 9 price strings such as "8 oz, 3 count", "Pack of 6, 8 oz each", "Case of 24 (12 oz)", "pack of twelve 12 oz", "32 oz (2 lb)", "From $5", "$5.00 - $7.00", "Free" and "¥1,200". I also read through analyze and verdict for ranking edge cases.

As a user, nothing new broke. The size and price readers gave the right numbers for every case that has one clear meaning. The cases that still read oddly are "8 oz, 3 count", "12 count, 8 oz" and "5 oz, 100 count". They can mean the weight of the whole pack or the weight of each item, and a wrong guess would state a confident wrong unit price, so I made no change.

Fixed: nothing, no code change this run.

Left for later: the same items as before. A price range still uses the low end, and a count next to a single size is read as one item of that size. Both need a deliberate product decision, for example saying "price range, not compared" in the table.

## 2026-12-20 — follow-up conversations, typing without apostrophes (thirty-fourth pass)

Tried 37 short follow-up asks after an answer such as "scroll down", "click the button", "repeat that", "say that again", "bookmark this page", "turn on dark mode", "whats the weather like", "hows the weather" and "what did i ask earlier", plus 20 pairs written with and without the apostrophe.

As a user, the clear gap was typing speed. "whats the weather like", "hows the weather", "thats all", "youre great", "whats the score" and "whats on my calendar" missed the instant answers that the apostrophe versions get, so a small model guessed at weather or a score. Scroll and click asks looked like a gap too, but Loon has a screen-control agent for them, so an instant "I can't" would have been wrong. I tried that answer, saw it was dishonest and reverted it.

Fixed: the shared instantKey now restores the apostrophe in whats, hows, thats, whos, theres, heres, youre, theyre, dont, cant, didnt, isnt and doesnt, and "what's" in the weather rule accepts a missing apostrophe. Test extended in test/brain.test.js and checked to fail before the change.

Left for later: "repeat that" and "say that again" go to the model, which has the thread and usually copes. "bookmark this page", "dark mode" and "pin this" still reach the model, which may claim it did them. The 6 failures in `npm test` are the usual WordNet ones from the sandbox install.

## 2026-12-20 — developer help, error table (thirty-second pass)

Tried 40 real error lines from Node, Java, Python, git, Docker, Kubernetes, Rust, Go and SQL. The known-error table answered 36.

As a user, the most common miss was git over HTTPS behind a proxy, "SSL certificate problem", which has its own wording and skipped the certificate entry. A bare "Killed: 9" from a shell also went to the model.

Fixed: the certificate entry now matches "SSL certificate problem", and a line that is only "Killed" or "Killed: 9" maps to the exit 137 entry. Tests added in test/modes.test.js and checked to fail before the change.

Left for later: a HikariPool timeout, "Operation not permitted", PHP SQLSTATE codes and MaxListenersExceededWarning have no entry. The 6 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-12-20 — typed questions and instant answers (fifth pass)

Tried 45 typed questions about the time, date, world time, math, conversions, small talk and identity, such as "what time", "what's the time rn pls", "TIME", "time in new york now", "two plus two", "2,5 * 4", "is it the weekend" and "what week number is it".

As a user, most phrasings were answered instantly. Two common ones were not. A bare "what time" went to the model, which cannot know the time. "what's the time rn pls" missed because only one trailing filler word was removed, so "rn pls" stopped the match.

Fixed: the instant answer key now removes several trailing fillers in a row, and "what time" alone gives the time. Test extended in test/brain.test.js and checked to fail before the change.

Left for later: "what week number is it", "is it the weekend", "how long until 5pm", "two plus two" and "2,5 * 4" still go to the model. The 6 failures in `npm test` here are the WordNet and demo ones from the sandbox install.

## 2026-12-20 — translation, typed asks (thirty-fifth pass)

Tried 40 typed and spoken asks such as "translate hello to spanish", "how do you say thank you in french", "spanish for water", "translate to english please", "translate it to english for me", "tranlsate this" and "translate this page to english".

As a user, the plain "translate this to english" family was already handled. "translate it to english for me" and "translate all of this to english" were not, so they went to the model as free questions instead of the offline translator.

Fixed: the translate intent accepts "for me" after the target language and "all of" before the selection. Test extended in test/voice.test.js and checked to fail before the change.

Left for later: asks with a target other than English ("translate this to spanish", "how do you say X in french", "spanish for water") go to the model as questions, because the offline translator only targets English. Typos like "tranlsate" are not matched either.

## 2026-12-20 — calendar events, verbless asks (thirty-fifth pass)

Tried 20 phrasings such as "calendar: gym tomorrow 6am", "new event dentist friday 2pm", "event: gym tomorrow 6am", "set up a meeting with the team tomorrow at 10", "block off friday 2-4pm", "schedule a 1 hour meeting tomorrow at 3" and "add event yoga every tuesday at 6pm".

As a user, the clear gap was that people often skip the verb or put the length first. These all went to the model, which cannot create a calendar card, so I would get a chatty answer and no event.

Fixed: the event parser in brain/commands.js now accepts "set up", "block off", "new event", "calendar:" and "event:" openers, and reads a leading length such as "a 90 minute meeting". Test added in test/assistant.test.js and checked to fail before the change.

Left for later: "yoga every tuesday" creates a one-time event titled "yoga every", which hides that Loon cannot repeat events. "a 1 hour meeting tomorrow at 3" and "meeting with bob next monday at 2pm" without any opener are still not matched, since a bare noun phrase is too easy to misread. `npm test` still shows 6 WordNet and demo failures from the sandbox install.

## 2026-12-20 — page kinds, sign-up forms (twenty-first pass)

Tried 38 hosts and form shapes such as banks, mail, chat sites, look-alike domains, and password fields with different names and autocomplete values.

As a user, the clear problem was a sign-up form that names its field `user_password` or `login_password` while marking it `autocomplete="new-password"`. The identity field rule matched the name and the cat looked away on an ordinary registration page, even though the earlier fix said sign-up pages are not private.

Fixed: the identity and bank field rule in extension/lib/page-kind.js now skips fields marked new-password, like the password name rule does. A real `type="password"` field still counts. Tests added in test/browser.test.js and checked to fail before the change.

Left for later: chat pages on big sites (facebook.com/messages, instagram.com/direct, linkedin.com/messaging, x.com/messages, discord.com) are treated as ordinary pages because the detector only looks at hosts, not paths. A field named `pass_word` is not caught. The 6 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-12-20 — selection chips and classification (thirty-fourth pass)

Tried 65 selections such as single words, quoted words, emoji, prices, file names, install commands, SQL, error lines, short sentences and hyphenated terms.

As a user, the clear annoyance was selecting a file name such as "app.py", "index.html" or "Main.java" and getting a Define chip, since a file name has no dictionary entry. "npm i", "npm ci" and "pnpm i" also got Define instead of the code chips, and "$5 per lb" or "£4 / kg" were treated as a word.

Fixed: common code file extensions (with an optional :line) now count as not a word, `i` and `ci` are install subcommands, and a price with a per-unit tail is an amount. Tests added in test/browser.test.js and checked to fail before the change.

Left for later: "main.js", "Node.js" and "Next.js" still get Define, because an existing test treats them as brand names and `.js` is both. "Dockerfile" and "$3.99 each" are still read as a word. The 6 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-12-21 — routines, price watch links and "routine:" openers (twenty-seventh pass)

Tried 30 phrasings such as "every weekday at 8:30 check my email", "every other day at 9 stretch", "every friday 5pm price check https://example.com/x", "routine: water every 2 hours", "every month on the 1st pay rent" and "every 90 minutes drink water".

As a user, schedules and actions were read well. Two things were wrong. A price watch ignored a link I typed and only accepted the open Chrome page, so the card asked for a link I had just given. And "routine: water every 2 hours" produced a routine named "Routine: water".

Fixed: parseAction in brain/routines.js takes an http link from the text for a price watch, and parseRoutine drops a leading "routine:", "new routine:" or "add a routine:". Test added in test/routines.test.js and checked to fail before the change.

Left for later: "every day at 9 open github.com" is a plain notification, not an open-link routine. "every day at 7pm and 8pm", "every 2nd tuesday" and "run stretch now" or "rename stretch routine" typed commands are not understood. The 6 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-12-21 — writing tools, typed edit asks (ninth pass)

Tried 80 typed edit asks such as "make it shorter", "tighten this up", "make this less rude", "MAKE IT SHORTER!!", "shorter pls", "remove the fluff", "proofread it", "fix grammar & spelling", "proof-read" and "make it sound more natural".

As a user, nearly all common asks hit the cached edit. Two small misses went to the free model. "proof-read" with a hyphen did not match, and "fix grammar & spelling" failed because the ampersand was not read as "and".

Fixed: the proofread pattern in brain/intents.js accepts a hyphen, and the normalizer turns " & " into " and ". Test extended in test/voice.test.js and checked to fail before the change.

Left for later: asks that combine two edits ("make it nicer and shorter", "fix the grammar and make it shorter") and length targets ("shorten it to one sentence", "cut this in half") go to the model, which is acceptable. Typos in the verb ("mak it shorter", "make it shortr") are not matched. "make it funnier" and "make it sound confident" also go to the model. The 6 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-12-21 — settings by typing, reply style and language (twenty-ninth pass)

Tried 50 requests such as "reply only in spanish", "respond in French please", "can you talk in hindi", "stop replying in spanish", "bring back the emojis", "fewer emojis", "professional tone", "be concise", "way too wordy", "talk less", "reply in tamil" and "respond in hinglish".

As a user, nothing worth a code change turned up. Every clear request for a length, tone, emoji or language setting was matched by parseFeedback with the right patch, and earlier passes have covered the phrasings I would have reached for.

Fixed: nothing. No code change this run.

Left for later: "emojis please", "talk more", "explain more", "give details" and "respond in hinglish" go to the model. The first four are ambiguous (a setting or a one-off ask) and the last is not a language in the list, so I left them alone on purpose.

## 2026-12-21 — open and launch commands (nineteenth pass)

Tried 75 asks such as "open up spotify", "bring up spotify", "open calender", "yo open safari", "start spotify", "go to youtube.com", "open a terminal" and a long list of apps, sites and folders.

As a user, "open up spotify" reached the confirm card as an app called "up spotify", which fails after I press confirm. "bring up spotify" fell through to the model.

Fixed: "open up" and "bring up" are now read as the verb, so the target is the app or site. Test added in test/assistant.test.js and checked to fail before the change.

Left for later: "opne spotify", "open calender", "start spotify", "yo open safari" and "go to youtube.com" still go to the model. The 6 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-12-21 — reminders and timers (thirtieth pass)

Tried 90 asks such as "remind me at 9 tomorrow evening to take pills", "remind me in a couple of minutes", "timer 1:30", "wake me at 6", "start a 5 minute countdown", "remind me jan 5 to pay" and several typos and word numbers.

As a user, the clear problem was "remind me at 9 tomorrow evening" and "tomorrow at 9 in the evening". Both set the reminder for 9am and left "evening to ..." in the title, so the reminder fired twelve hours early with a messy name. "start a 5 minute countdown" was not understood at all.

Fixed: extractWhen in brain/commands.js turns a bare hour followed by morning, afternoon, evening or night into am or pm and drops the word from the title. A "countdown" with a length in front is read as a timer. Tests added in test/assistant.test.js and checked to fail before the change.

Left for later: "pomodoro 25", "snooze 10 minutes" and "rmind me" typos go to the model. "remind me to drink water every hour" is only caught because routines are tried first in the app. The 6 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-12-21 — food and menu, dash before calories (thirty-eighth pass)

Tried 7 messy menus such as size lines, prices without a symbol, dot leaders, all caps dishes, vegan and meat look-alikes, names with the price on the next line, and calories after a dash.

As a user, the worst problem was a menu that lists calories as "Burger 12 - 850 cal". No dish was found at all, so "lightest" said nothing on this menu looked like a match. With a "$" or a bracket around the calories it worked, so only bare prices failed.

Fixed: the leftover dash or dot after the calories are cut out is now trimmed along with the other dividers, in both places that clean it up. Test added in test/assistant.test.js and checked to fail before the change.

Left for later: a menu with the price on its own line under the dish name ("Mushroom Risotto" then "$15") gives no dishes. Size lines such as "Latte S 3.50 M 4.00 L 4.50" still give a messy name. The 6 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-12-21 — memory commands (twenty-first pass)

Tried 37 phrasings such as "remember I'm allergic to peanuts", "note to self…", "I'm vegetarian, remember that", "forget my allergies", "wipe your memory", "change my name to Sam", "from now on my name is Sam", "actually call me Sam", "remember this: wifi is hunter2" and "show my memories".

As a user, the worst problem was changing my name by typing. "Change my name to Sam", "update my name to Sam" and "from now on my name is Sam" matched nothing, so the language model answered and could say it had saved the new name when nothing was stored.

Fixed: the "call me" rule in parseCommand now also reads "change, update or set my name to X", "from now on my name is X" and a leading "actually". Test added in test/assistant.test.js and checked to fail before the change.

Left for later: "remember my pin is 4921" is saved because the secret check only knows labelled secrets. "Don't forget my passport" is saved as the fact "my passport" rather than a reminder. Typos such as "remeber" and "rember" go to the model. "Edit memory" and "what did I tell you about food" are not matched. The 6 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-12-21 — developer help, error table (thirty-third pass)

Tried 62 pasted errors, including Node, Python, Java, Rust, Go, git, Maven, Axios, Windows shell and Laravel SQL messages, plus bare codes and a few false-positive traps.

As a user, the table held up well. The most common gap was git's `index.lock: File exists` message, which fell through to the model even though the fix is the same every time. A Maven "BUILD FAILURE" line alone and a Puppeteer navigation timeout also miss, but they are too vague to answer in code.

Fixed: new "Git lock file left behind" entry, covering index.lock, config lock and "Another git process seems to be running". Test added in test/modes.test.js.

Left for later: Windows "The system cannot find the path specified" and a bare "exit code 1" have no entry. The 6 failing tests in `npm test` here are the WordNet and demo ones from the sandbox install.

## 2026-12-21 — translation and definitions (thirty-sixth pass)

Tried about 100 typed and spoken asks, including "what does ephemeral mean", "meaning of 'ubiquitous'", "def of x", "what does pain mean in french", "synonyms for big", "translate the selected text", "summarize what I highlighted" and "translate this to hindi".

As a user, the dictionary parsing held up well. The gap was how I refer to my own selection. "translate the selected text", "explain what I selected", "summarize the highlighted text" and "shorten my selection" all went to the model as free questions, so the offline translator and the instant edit tasks were skipped.

Fixed: route() now treats "the selected text", "highlighted word", "what I selected" and "my selection" as "this" before matching templates, so every template picks them up. Test extended in test/voice.test.js and checked to fail before the change.

Left for later: "defin x", "wht does x mean" and "is there a synonym for x" miss the instant dictionary. "what language is this" and "is this french" go to the model, and a small franc lookup could answer them. The 6 failing tests in `npm test` here are the WordNet and demo ones from the sandbox install.

## 2026-12-21 — typed questions, math and conversions (fifth pass)

Tried 40 typed sums such as "25% of 200 plus 5", "two plus two", "40 hours at $22.5/hr", "1 mile in km", "sqrt of 144", "$20 - 15%", "20% off 80", "3 dozen eggs times 2" and "fahrenheit to celsius 98.6".

As a user, the plain arithmetic, conversions and percent answers were right. Two everyday money sums went to the model, which is slow for a sum. A percent followed by an add or subtract ("25% of 200 plus 5") and pay at an hourly rate ("40 hours at $22.5/hr").

Fixed: calc now answers both in code, and keeps the currency symbol. Test added in test/brain.test.js and it returned no answer before the change.

Left for later: number words ("two plus two"), decimal commas ("2,5 * 4"), "72 in celsius" with no source unit, "fahrenheit to celsius 98.6" and "tip on 60" without a rate still go to the model. The 6 failures in `npm test` here are the WordNet and demo ones from the sandbox install.

## 2026-12-21 — onboarding, typed allergy and interest boxes (twelfth pass)

Tried 50 answers to the first-run boxes, such as "nobody", "x", "O'Brien, Sean", "just dust", "im allergic to eggs", "nut free", "music, like, art" and "sports lol".

As a user, the worst one was "im allergic to eggs" typed without the apostrophe. It was saved as "I'm allergic to im allergic to eggs", which goes to the model on every food question. A stray "like" in an interests list was also kept ("music, like and art").

Fixed: the lead-in removal accepts "im" as well as "i'm", and a lone "like" counts as filler. Test added in test/conversations.test.js and checked to fail before the change.

Left for later: names such as "nobody", "x" and "none of ur business" are saved as "Call me …", "O'Brien, Sean" keeps only "O'Brien", "nut free" becomes "I avoid nut", and "just dust" and "sports lol" keep their filler words. The 6 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-12-21 — selection chips and classification (thirty-fifth pass)

Tried about 130 selections, including words with accents, prices, dates, paths, emoji, question openers, exceptions and copied shell lines.

As a user, the word and sentence rules held up. Copied shell lines did not. "chmod +x run.sh", "export PATH=$PATH:/x", "./gradlew build", "> npm run dev", "cp -r a b" and "tar -xzf a.tar.gz" were offered Define as if they were English words, or Explain as a sentence, instead of the code chips.

Fixed: the shell rule in extension/lib/classify.js accepts a "$", ">" or "%" prompt, "+x" style flags, `export NAME=value`, a leading "./script", and a few more common tools (wget, chown, cp, grep, tar, nvm, uvicorn). I left out words that are common in prose, such as source, kill, touch and cat. Test added in test/browser.test.js and it failed before the change.

Left for later: "echo hello", "cat file.txt", "kill -9 1234", "source venv/bin/activate" and a bare "cd" still get Define. "go home." is read as code because "go" is a listed tool (this was already so). "Tell me more" and "Explain" alone count as a word. The 6 failures in `npm test` here are the usual WordNet and demo ones from the sandbox install.

## 2026-12-22 — history (seventeenth pass)

Tried 32 phrasings such as "delete my last chat", "show conversations from monday", "chats this week", "what was my first question", "how many chats do i have" and "show my histroy".

As a user, the worst one was "delete my last chat". It reached the model, which could say it had deleted something. Day names and "this week" in a history list ("show my chats from monday", "chats this week") also went to the model, which cannot see past chats.

Fixed: parseCommand now reads "delete my last, latest, previous or first chat" as the history wipe that points to Settings, and accepts "this week", "this month" and day names in the history list. Test extended in test/assistant.test.js.

Left for later: "what was my first question", "how many chats do i have", "show questions from last 3 days" and typos such as "hisotry" still miss. The 6 failures in `npm test` here are the usual WordNet and demo ones from the sandbox install.

## 2026-12-22 — memory and privacy, redaction (thirty-fourth pass)

Tried 27 snippets such as PINs, CVVs, SSNs with spaces, "pw:", wifi passwords, routing and account numbers, OTPs, recovery codes, seed phrases, card numbers with dashes, API keys in curl headers and .env lines.

As a user, nearly everything was hidden. The one clear leak was a letters-only recovery code like "recovery code: abcd-efgh-ijkl", because the account rule needs a digit in the value.

Fixed: a new account rule hides hyphen-grouped letter codes after "backup", "recovery" or "reset" code. Test added in test/browser.test.js.

Left for later: "wifi password: correct horse battery" hides only the first word, and a bare "token abc123def456ghi789" is not redacted. Both need a looser rule that could hide normal sentences. The 6 failing tests in `npm test` here are the WordNet and demo ones from the sandbox install.

## 2026-12-22 — follow-up conversations, repeat and recap (thirty-fifth pass)

Tried 50 short follow-ups after an answer, such as "shorter", "tl;dr", "eli5", "why?", "another example", "in spanish", "are you sure", "tell me more", "yes", "go ahead", "say that again" and "what did I just ask you".

As a user, "say that again" and "what was my last question" went to the model. A model asked to repeat tends to paraphrase, and a small one can answer the old question again. Everything else on the list is a real request for the model and has the thread history, so it is fine there.

Fixed: a new `recapFromThread` in brain/resolve.js answers "say that again", "repeat that", "what did you just say" and "what did I just ask" from the last turn of the thread, in code. It only applies when there is a previous turn. Test added in test/followup.test.js.

Left for later: a bare "yes" or "go ahead" after an answer goes to the model, which may imply it did something. Loon has no pending-action state to confirm against, so that needs a design decision. The 6 failing tests in `npm test` here are the WordNet and demo ones from the sandbox install.

## 2026-12-22 — page kinds, chat inboxes on public sites (twenty-second pass)

Tried 30 hosts and paths such as facebook.com/messages, instagram.com/direct, linkedin.com/messaging, x.com/messages, discord.com/channels/@me, plus public pages on the same sites.

As a user, the worst one was a private chat inbox on a big site. The detector only looked at hosts, so Loon treated a Messenger or Instagram DM page as an ordinary page and could offer to read it.

Fixed: extension/lib/page-kind.js now marks the chat inbox paths of those six sites as sensitive. Public pages on the same hosts (feed, profiles, server channels) are unchanged. Test added in test/browser.test.js and it failed before the change.

Left for later: a field named `pass_word` is not caught, and other chat sites with path-only inboxes (reddit.com/chat, slack.com client paths) are not listed. The 6 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-12-22 — routines, reminder-first sentences with two times (twenty-eighth pass)

Tried 37 routine phrasings such as "every weekday at 9am remind me to stand up", "twice a day remind me to take meds", "every other day at 7 remind me to water plants", "every 3rd of the month at 9", "every day @ 8 remind me to meditate 🧘", "every mon-fri at 8am open calendar" and "every quarter remind me to file taxes".

As a user, almost everything gave the right card. The worst problem was "remind me to take meds every day at 9am and 9pm". No routine card appeared. Loon made a one-off reminder for 9am today titled "take meds every day and 9pm", so the recurring part was silently lost. The same sentence worded "every day at 9am and 9pm remind me to take meds" did get a card.

Fixed: a sentence that starts with "remind me" or "tell me", names a recurrence and lists two times now gets the same fix-it routine card as the every-first wording. A routine still holds one time of day, so the card asks the user to fix it. Test added in test/routines.test.js and checked to fail before the change.

Left for later: "every morning at 8 and every evening at 6 remind me ..." keeps only the first time and puts "6 remind me ..." in the message. "every quarter" is not a schedule. The 6 failures in `npm test` are the WordNet and demo ones from the sandbox install.

## 2026-12-22 — developer help, typed DTO asks (fourth pass)

Tried 36 typed asks such as "json to dto", "java dto", "dto", "make a spring dto", "make this a ts interface", "convert to typescript", "convert this to ts", "make it a ts type", "make dto in kotlin", "java record" and "json to go struct".

As a user, the converter itself was fine, but about a third of natural phrasings never reached it and went to the language model, which writes a DTO slowly and with invented field types. The misses were "json to dto", a bare "dto", "java dto", spring and lombok variants, "make this a ts interface", "convert (this) to typescript" and "make dto in kotlin".

Fixed: one extra template per language in brain/intents.js covers these shapes. Test cases added to test/voice.test.js and checked to fail before the change. The 6 failures in `npm test` are the same WordNet and demo ones that fail on main in this sandbox.

Left for later: "java record" alone, python dataclass, Go struct and C# are not supported by the converter, so those still go to the model.

## 2026-12-22 — writing tools, typed edit asks (tenth pass)

Tried 45 typed edit asks such as "make it nicer", "tighten", "polish", "bullet point this", "make it sound more human", "make it shorter and friendlier", "hazlo más formal", "add emojis" and "make it sound like a pirate".

As a user, the common asks were all cached. Three short asks that people really type went to the model with a selection, which is slow for a one word edit. "tighten" and "polish" alone were not matched, and "bullet point this" was not matched although "bullet this" was.

Fixed: the shorter, rewrite and bullets patterns in brain/intents.js now accept "tighten" and "tighten up", "polish", and "bullet point this". Test extended in test/voice.test.js and checked to fail before the change.

Left for later: combined edits, length targets ("make it 2 sentences"), "make it sound more human", "turn it into a tweet" and non-English edit asks go to the model, which is acceptable. The 6 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-12-22 — reminders and timers (thirty-first pass)

Tried 56 asks such as "remind me in 10 mins to check oven", "timer for an hour and a half", "remind me at noon", "remind me on friday", "remind me tmw morning to gym", "remind me in the evening to read", "set alarm for 6:45 am", "pomodoro" and "remind me 10 minutes before the meeting".

As a user, times were right nearly everywhere. Two titles came out wrong. "remind me tmw morning to gym" was titled "tmw to gym" and "remind me in the evening to read" was titled "the to read", so the reminder would fire with a silly name.

Fixed: extractWhen in brain/commands.js now reads "tmw", "tmr" and "2morrow" as tomorrow and drops "in the" before morning, afternoon and evening. Test extended in test/assistant.test.js.

Left for later: "remind me 10 minutes before the meeting" asks for a time since Loon cannot see the calendar, which is honest. The 6 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-12-22 — food and menu, price on its own line (thirty-ninth pass)

Tried 10 messy menus such as a price on the line under the dish name, a bare number under the name, size lines, emoji marks, dot leaders with spaced cents, tabs, all caps and calories before the dish.

As a user, the worst problem was a menu pasted from a website where each price sits on its own line under the dish ("Mushroom Risotto" then "$15"). No dish was found at all, so every question about the menu said nothing looked like a match.

Fixed: a line that is only a price now joins the dish name above it before the menu is read. A bare number only joins under a short name with no digits, so "Table 4" and page numbers are left alone. Test added in test/assistant.test.js and checked to fail before the change.

Left for later: size lines such as "Latte S 3.50 M 4.00 L 4.50" still give a messy name. Dot leaders with a spaced decimal ("12 . 50") give a wrong price. Calories written before the dish are not read. A layout of name, description, then price attaches the price to the description. The 6 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-12-22 — shopping and unit price (thirty-seventh pass)

Tried 40 size strings and 18 price strings such as "6 x 12 fl oz", "1 pint", "1 dozen", "3 ct 5 oz", "1/2 gallon", "1.5 kg / 3.3 lb", "Net Wt 14.5 oz", "$.99", "CA$12.50" and "-$5", then ran analyze and verdict on duplicates, ties, unreadable sizes and mixed units.

As a user, the size and price readers were fine. The one visible bug was in the verdict and table text. A product that arrives without a currency, which happens when the model reads the page, was shown as "3.00 undefined" even though the ranking treats it as dollars.

Fixed: the shared money formatter now falls back to USD like analyze does. Test added in test/modes.test.js and checked to fail before the change.

Left for later: "$12.99 $9.99" reads the first price, which may be a struck-through old price. "-$5" reads as 5. Site extractors always label prices as USD, even on a euro page. The 6 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-12-22 — translation and definitions (thirty-seventh pass)

Tried 34 typed dictionary, synonym, antonym, spelling and pronunciation asks such as "define: ephemeral", "whats ephemeral mean", "what does 'ephemeral' mean in english", "what does AI mean", "define 'on the fence'", "pronounce quinoa" and "define ephemeral and ubiquitous".

As a user, the worst problem was a confident wrong answer. "what does AI mean?" was answered from WordNet with an army intelligence agency, because the lookup lowercases the term. The same would happen for "PM" and other short acronyms.

Fixed: dictionaryTerm now returns null for a typed 2 to 5 letter all-caps term when the rest of the question is not shouted, so the model answers acronym questions. "WHAT DOES EPHEMERAL MEAN" still works. Test added in test/brain.test.js.

Left for later: slang such as "what does lit mean" still gets the literature sense. "how do you spell necessary", "pronounce quinoa" and "etymology of salary" go to the model. `npm test` passes fully here (598 tests) after building the WordNet index with `npm run postinstall` in node_modules/wordpos.

## 2026-12-22 — focus and timer commands (second pass)

Tried 45 phrasings such as "focus for one hour", "focus for thirty minutes", "pomodoro 50", "focus time", "dnd", "deep work for 2 hours", "timer 1:30", "5 minute timer", "pause focus" and "extend focus by 10 minutes".

As a user, the worst problem was that lengths spoken as words did nothing. Voice typing writes "focus for one hour" or "thirty minutes", and both fell through to the language model. "pomodoro 50" also missed.

Fixed in parseCommand. Focus phrases now read number words as digits, and "pomodoro 50" starts a 50 minute session. Test added in test/assistant.test.js and checked to fail before the change.

Left for later. "dnd" alone, "focus time", "pause focus", "extend focus" and "cancel timer" are not matched. A clock time more than four hours away ("focus until 5pm" at 10am) is capped at four hours without saying so. The 6 failures in `npm test` are the WordNet and demo ones from the sandbox install.

## 2026-12-23 — focus and timer commands (third pass)

Tried 35 phrasings such as "dnd", "do not disturb", "don't disturb me", "focus time", "dnd off", "turn off do not disturb", "cancel timer", "mute for 10 minutes", "timer 1h30" and "half hour timer".

As a user, the worst problem was that the most common way to ask for quiet did nothing. "dnd", "do not disturb" and "focus time" fell through to the language model. "don't disturb me" was read as a focus length of "me" and then dropped, and "dnd off" had no way to end focus.

Fixed in parseCommand. Bare "dnd", "do not disturb", "don't disturb me" and "focus time" start a 25 minute focus session, and "dnd off", "do not disturb off" and "turn off do not disturb" end it. Test added in test/assistant.test.js and checked to fail before the change.

Left for later. "pause focus", "extend focus", "mute for 10 minutes", a bare "timer" and a trailing emoji on a timer ask are not matched. "cancel timer" correctly stays with the model since Loon cannot cancel a Reminder. The 6 failures in `npm test` are the WordNet and demo ones from the sandbox install.

## 2026-12-23 — typed questions and instant answers (sixth pass)

Tried 45 asks such as "tomorrow's date", "date tomorrow", "yesterday's date", "what day will it be tomorrow", "what's the time in sf", "what time is it in utah", "days until my birthday", "how many weeks until 2027", plus tips, splits, percentages and unit conversions.

As a user, the worst problem was a made-up date. "tomorrow's date", "date tomorrow" and "what day will it be tomorrow" went to the language model, which does not know today's date and would guess. "what's the time in sf" went to the model too.

Fixed. The tomorrow and yesterday answer in brain/resolve.js now matches those phrasings, and "sf" is a known time zone name. Tests extended in test/brain.test.js.

Left for later. "today date" and "what is the day today" still go to the model. "what time is it in utah", "time difference between london and tokyo", "what week is it" and "how many weeks until 2027" have no code answer. "100 f to c" prints "f" and "c" instead of °F and °C. The 6 failures in `npm test` are the WordNet and demo ones from the sandbox install.

## 2026-12-23 — reminders and calendar (ninth pass)

Tried 70 phrasings such as "remind me on monday morning to email sam", "remind me at 5 to leave", "remind me tmrw 9am to submit", "remind me next month to renew passport", "wake me up at 6:30", "remind me to stretch every hour" and "remind me on christmas to call".

As a user, most dates and times were read correctly. The worst problem was holidays. "remind me on christmas to call" made a reminder with no time and the title "on christmas to call", so nothing would ever fire.

Fixed in extractWhen. "on" followed by christmas, xmas, christmas eve, new year's eve or day, halloween or valentine's day is rewritten to the next such date before chrono reads it. "buy christmas gifts" keeps its title. Test added in test/assistant.test.js and checked to fail before the change.

Left for later. "remind me tomorrow at 25:00 to x" keeps "25:00" in the title and uses 10:00. "meeting with Dave on Jan 5 at 10am" with no verb is not a calendar event. "remind me at 10 to call" typed at exactly 10:00 gets no time. Holidays without "on", such as "for christmas", are not read. `npm test` passes fully here (601 tests) after `npm run postinstall` in node_modules/wordpos.

## 2026-12-23 — settings by typing, looks and sounds (thirtieth pass)

Tried 38 typed asks such as "turn the sound off", "sounds off", "no sound", "switch to the pixel cat", "classic cat", "turn on duo mode", "switch to soju", "put a santa hat on", "stop napping", "leave me alone" and "use gemini", through the resolver with a model stub that always says "Sure, done!".

As a user, the worst problem was that the sound, cat style, duo and costume asks all reached the model, which would say it changed them while nothing moved. Earlier passes pointed size, mode and "turn off sounds" at the real switch, but "turn the sound off" and "stop the sounds" slipped past.

Fixed in brain/resolve.js. A new instant answer covers sound phrasings, cat style, duo mode, companion and costume asks and names the Settings section that holds each switch. Bare "sounds off" and "no sound" only match as the first message. Test added in test/assistant.test.js and checked to fail before the change.

Left for later. "dark mode", "stop napping", "stay put", "stop following my cursor", "stop bugging me", "use gemini", "turn on voice" and "turn off hey loon" still reach the model and can promise a change. Bare "pixel cat" and "hide the cat" are not matched. The 6 failures in `npm test` are the WordNet and demo ones from the sandbox install.

## 2026-12-23 — developer help, JSON to DTO (fifth pass)

Tried 30 JSON samples through `jsonToDto` (nulls, mixed arrays, 20 digit ids, odd keys, keywords, two keys that differ only by case, unicode keys, concatenated objects, empty arrays) and 18 typed asks through the intent router.

As a user, the generated types held up. The only soft spot is a 20 digit id, which becomes a double and loses digits. The typed asks were weaker. "json to pojo", "make dtos", "make this a java class", "make it a lombok class" and "kotlin dto" were not read as DTO tasks, so they went to the model as free questions.

Fixed in brain/intents.js. Two new templates map those phrasings to the same code tier as the chips. Cases added to the existing DTO test in test/voice.test.js, which failed on them before the change.

Left for later. Numbers beyond the long range could map to BigInteger or String. "json to c#", Go structs and Python models still go to the model. `npm test` shows the same 6 sandbox failures (WordNet and demo) as before.

## 2026-12-23 — memory commands (twenty-second pass)

Tried 30 phrasings such as "remeber I like tea", "rember that I'm vegan", "don't forget my passport", "remember my pin is 4921", "forget what you know about my sister", "edit memory" and "what did I tell you about food".

As a user, the worst problem was a typo. "Remeber I like tea" went to the language model, which can say it saved the fact when nothing was stored. "Forget what you know about my sister" searched memory for the whole phrase "what you know about my sister" and found nothing, so it said it had nothing saved.

Fixed: stripPoliteness now corrects the common misspellings of "remember" at the start of a command, and the forget rule drops "what you know about" from the topic. Test added in test/assistant.test.js and checked to fail before the change. Secrets such as a pin or card number are already refused by the action, so the older note about "my pin" no longer applies.

Left for later: "edit memory" and "what did I tell you about food" are not matched. "Don't forget my passport" is still saved as the fact "my passport". The 6 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-12-23 — onboarding and reply style feedback (third pass)

Tried 70 style phrases such as "make it longer", "be casual", "respond in hinglish", "speak french", "in french please", "stop using emojis please", "eli5", plus one word messages like "short", "polish" and "use python" to look for false positives.

As a user, the style feedback is in good shape. The only miss that mattered was "in french please", which went to the model as a question instead of switching the reply language. One word messages and "use python" or "in python" do not change settings by accident, and the first turn guard in companion.js keeps follow-ups safe.

Fixed: a whole message of "in <language>" now sets the reply language, the same as "reply in <language>". Test added in test/personal.test.js and checked to fail before the change.

Left for later: "respond in hinglish" and phrases in other languages ("répondez en français") are not understood. "eli5" and "talk like a pirate" go to the model, which is fine. The 6 failures in `npm test` here are the WordNet and demo ones from the sandbox install, the same on main.

## 2026-12-23 — selection chips and classification (thirty-sixth pass)

Tried about 50 copied terminal lines and bare command words, such as "echo hello", "cat file.txt", "kill -9 1234", "tail -f log.txt", "touch a.txt", "nano ~/.zshrc", "open .", "go home." and "cat food.".

As a user, copied lines from the earlier left-for-later list still got Define or Explain instead of the code chips. Also "go home." was read as code because a trailing full stop counted as a path.

Fixed: the shell rule in extension/lib/classify.js now knows mv, touch, cat, echo, kill, head, tail, nano, vim and ruby when a flag or path follows. A path now needs a slash, a dotted file name or a lone dot, so a sentence ending in a full stop is prose. Test added in test/browser.test.js and it failed before the change.

Left for later: "echo hello", "mkdir foo", "mv a b", "source venv/bin/activate" without a path-like token and "which node" still miss, because words after them look like prose. The 6 failures in `npm test` here are the usual WordNet and demo ones from the sandbox install.

## 2026-12-23 — page kinds, articles with product data (twenty-third pass)

Tried article, blog and list pages with structured data, such as a "Top 10 pasta recipes" post with an ItemList, a news review that has a Product in its `about` field, a breadcrumb list and a recipe page.

As a user, the worst problem was a blog or news page being called a shopping page. Any page with an ItemList or a nested Product type got the shopping kind, even when the page said it was an Article. Loon would then offer price and compare chips on a recipe roundup.

Fixed: a page that declares an Article type (Article, NewsArticle, BlogPosting, ScholarlyArticle) no longer becomes shopping from ItemList, Product, ProductGroup or Offer data alone. Real prices and cart buttons still make it shopping. Test added in test/browser.test.js and checked to fail before the change.

Left for later: a long article with three prices and the word "checkout" is still read as shopping. The 6 failures in `npm test` are the WordNet and demo ones from the sandbox install.

## 2026-12-23 — history (eighteenth pass)

Tried 55 phrasings such as "what did we talk about yesterday", "search my chats for kubernetes", "delete all my chats", "resume my last conversation", "chats from 2 days ago", "how many chats do i have", "continue my chat about docker" and "continue the conversation about taxes".

As a user, the worst one was asking to continue a chat by topic. "continue my chat about docker" and "go back to the chat about taxes" reached the model, which cannot reopen anything and may pretend it did. Only "continue the docker chat" worked.

Fixed: parseCommand in brain/commands.js reads "continue, resume, reopen, go back to or back to (my, our, the) chat or conversation about X" as a resume of the matching chat. Test extended in test/assistant.test.js, and the parse returned null for all of them before the change.

Left for later: "open the docker chat" is read as opening an app called "docker chat". "chats from 2 days ago", "how many chats do i have", "export my chats" and "continue talking about docker" still miss. The 6 failures in `npm test` here are the usual WordNet and demo ones from the sandbox install.

## 2026-12-23 — writing tools, "give me a shorter version" (eleventh pass)

Tried 38 typed edit asks on a selection, such as "make it less passive aggressive", "give me a shorter version", "turn this into an email", "reply to this politely", "add emojis", "decline this politely" and "make it more casual and shorter".

As a user, the common wordings worked. The one that annoyed me was "give me a shorter version", which went to the model as a free question instead of running the Shorter edit with its cache and code tiers.

Fixed: the intent normalizer in brain/intents.js now reads "(give me) a shorter, simpler, longer, punchier, warmer or more formal version (of this)" as the matching edit. Cases added to the spoken edits test in test/voice.test.js, which failed before the change.

Left for later: replies and emails ("reply to this politely", "turn this into an email"), emoji edits, tweet or LinkedIn rewrites and two-part asks like "more casual and shorter" still go to the model, since no fixed task covers them. `npm test` shows the same 6 sandbox failures (WordNet and demo).

## 2026-12-23 — food and menu, name then description then price (fortieth pass)

Tried 9 messy menus such as name, description and price on three lines, spaced decimals, calories before the dish, size lines, euro prices with a decimal comma, a non-breaking space before the price, pound prices and "(6) $9 / (12) $16".

As a user, the worst problem was a menu pasted from a website where the price sits under the description. The description became the dish name ("Arborio rice, wild mushrooms, parmesan") and the real dish name was lost, so answers named a dish that does not exist.

Fixed: when a price-only line follows a description line, and the line above that is a short name with no commas or digits, the price now goes to the name line and the description stays under it. Test added in test/assistant.test.js and checked to fail before the change.

Left for later: size lines such as "Latte S 3.50 M 4.00 L 4.50" and spaced decimals ("12 . 50") still give a wrong name or price. A section header followed by a description-like dish line could be taken as a name. The 6 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-12-24 — developer help, error table (thirty-fourth pass)

Tried 90 pasted errors across Node, Python, Java and Spring, Rust, Go, git, Docker, Kubernetes, SQL and build tools.

As a user, the table covered most of them. The misses were common ones for a Spring and Python developer. A Python `JSONDecodeError`, Spring's "Failed to configure a DataSource", git's `src refspec main does not match any` and "have diverged" all went to the model.

Fixed: four new table entries with short fixes. Test lines added in test/modes.test.js, and the four inputs were misses before the change.

Left for later: Maven "Failed to execute goal", Gradle "Task :compileJava FAILED", JAVA_HOME not set, MySQL syntax errors, `xcode-select` errors, "git: 'comit' is not a git command" and `fatal: bad object HEAD` are still not in the table. `npm test` shows the same 57 failing tests with and without this change in this sandbox, from missing built data and dependencies.

## 2026-12-24 — routines, two schedules in one sentence (twenty-ninth pass)

Tried 28 routine phrasings such as "every sunday evening remind me to plan the week", "every other friday at 5pm remind me to submit timesheet", "every 15 minutes remind me to blink", "every day at midnight remind me to backup", "remind me every monday at 9am to send report" and "every morning at 8 and every evening at 6 remind me to stretch".

As a user, nearly everything gave the right card. The one bad case was "every morning at 8 and every evening at 6 remind me to stretch". The card showed the 8am schedule and a message of "6 remind me to stretch", so the second schedule was lost and the text was garbled.

Fixed: a sentence with a second "and every … at <time>" now gets the same fix-it card as other two-time wordings, with the message "stretch" intact. Test added in test/routines.test.js and checked to fail before the change.

Left for later: "every year on dec 25", "every christmas" and Spanish phrasings are not schedules. The 6 failures in `npm test` are the WordNet and demo ones from the sandbox install.

## 2026-12-24 — settings UI, voice, wake word and smarter answers (twenty-fourth pass)

Tried 31 typed asks such as "turn on voice", "turn off hey loon", "enable the wake word", "turn on speak replies", "dark mode", "use gemini", "switch to claude", "turn on smarter answers", "stop napping" and "open loon settings", through the resolver with a model stub that always says "Sure, done!".

As a user, the worst problem was that the voice, wake word, smarter answers and dark mode asks all reached the model, which would say it changed them while nothing moved. Earlier passes covered sounds, cat style and mode but not these Settings sections.

Fixed in brain/resolve.js. A new instant answer names the Settings section for each (Voice, Smarter answers) and says dark mode follows the Mac appearance. Bare "dark mode" and "use gemini" only match as the first message. Test added in test/assistant.test.js and checked to fail before the change.

Left for later. "stop napping", "stay put", "stop following my cursor", "open loon settings", "where are the settings" and "change the hotkey" still reach the model. "open settings" opens macOS System Settings, which may not be what a Loon user means. The 6 failures in `npm test` are the WordNet and demo ones from the sandbox install.

## 2026-12-24 — translation and definitions, synonyms of verb forms (thirty-eighth pass)

Tried 48 typed dictionary, synonym and antonym asks such as "whats ephemeral mean", "define: ephemeral", "what does 'break a leg' mean", "another word for said", "synonym happy", "opposite of 'good'", "what does ASAP stand for" and "define ephemeral and ubiquitous".

As a user, the asks themselves were all understood. The weak spot was the answer to "another word for said" and "another word for went". "said" gave "aforesaid, aforementioned" and "went" gave "go: spell, tour, turn, Adam, ecstasy, XTC, disco biscuit", because the noun and adjective senses came before the verb.

Fixed: for irregular verb forms the lemma is tried first, and for forms ending in -ed or -ing the verb senses come before the others. Test added in test/brain.test.js and checked to fail before the change.

Left for later: "walked" still gives few verb synonyms because WordNet has few for "walk". "what does lit mean" answers with the literature sense and has no slang. "what does ASAP stand for" looks up "ASAP stand for" first, which is harmless but wasted. "translate this to spanish" and "how do you say X in french" still go to the language model, since the offline translator only goes to English.

## 2026-12-24 — follow-up conversations, repeat requests (thirty-sixth pass)

Tried 20 ways to ask for a repeat after an answer, such as "huh?", "pardon", "sorry what?", "one more time", "again?", "read that back to me", "say that one more time" and "what was my first question".

As a user, the earlier recap fix covered "say that again" but not the short things people actually say when they miss an answer. "huh?", "pardon", "sorry what?" and "one more time" went to the model, which paraphrases or answers something new.

Fixed: the recap match in brain/resolve.js now also takes "huh", "pardon", "what", "sorry what", "one more time", "again", "read that back to me" and "say that one more time". They only apply when the thread has a previous turn. Test extended in test/followup.test.js and checked to fail before the change.

Left for later: "what was my first question" needs the oldest turn and still goes to the model. A bare "yes" after an answer is still undecided. The 6 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-12-24 — settings UI, focus and privacy mode, hotkeys, Settings location (twenty-fifth pass)

Tried 28 typed asks such as "turn on focus mode", "privacy mode on", "open loon settings", "where are the settings", "change the hotkey", "how do i change the shortcut", "stop napping", "stay put" and "how do i pair the browser", through the resolver with a model stub that always says "Sure, done!".

As a user, the worst problem was that "turn on focus mode" and "turn on privacy mode" got a cheerful "done" from the model while nothing changed. "change the hotkey" got the same, though the shortcuts are fixed. "open loon settings" and "where are the settings" never said where Settings is.

Fixed in brain/resolve.js. A new instant answer points at the Focus mode and Privacy mode menu checkboxes, says the four shortcuts are fixed and lists them, and says to right-click the cat and pick Settings…. Bare "focus mode on" and "privacy mode on" only match as the first message. Test added in test/assistant.test.js and checked to fail before the change.

Left for later. "stop napping", "stay put", "stop wandering" and "stop following my cursor" still reach the model, and there is no switch for them to point at. "how do i pair the browser", "where is the history" and "how do I delete my memory" also still reach the model. The 6 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-12-24 — typed questions and instant answers, ounces (seventh pass)

Tried 68 typed math and conversion asks such as "20% tip on $45.50", "half of 50", "5'11 in cm", "350 f in c", "1.5k * 3", "how many oz in a cup", "100 ml to oz" and "2 liters to oz".

As a user, the arithmetic, tips, percentages and temperatures were all right. The weak spot was ounces. "how many oz in a cup", "100 ml to oz", "12 oz to ml" and "how many oz in a liter" got no answer and went to the model, because a bare oz was only a weight.

Fixed in brain/calc.js. A bare oz next to a volume unit now means a fluid ounce, and next to a weight unit it stays an ounce. Test added in test/brain.test.js and the three lines checked against the old behavior.

Left for later: "5k in miles" and "marathon in km" are not understood, "five plus five" with number words is not understood, and "3 dozen eggs times 4" goes to the model. The 6 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-12-24 — memory and privacy, redaction (thirty-fifth pass)

Tried 80 snippets such as card numbers in several layouts, SSNs, passwords in prose, .env lines, OAuth query strings, Wi-Fi passwords and tokens in headers.

As a user, the worst miss was a card number copied from a web page. Pages often put a no-break space between the digit groups, and the card rule only knew a normal space, so the full number went to the model. The same happened to an SSN written with non-breaking hyphens.

Fixed: the card and SSN rules accept no-break space, narrow no-break space and non-breaking hyphen between groups. Test added in test/browser.test.js and checked to fail before the change.

Left for later: dotted card numbers ("4111.1111.1111.1111"), a multi-word Wi-Fi password after a colon ("blue sky" keeps "sky"), "x-auth-token abcd1234..." with only a space, and OAuth `code=` query values. The 6 failures in `npm test` are the WordNet and demo ones from the sandbox install.

## 2026-12-24 — shopping and unit price, table badges (thirty-eighth pass)

Tried 33 price strings and 34 size strings such as "$12.99 ($0.54/oz)", "Sold out - $20", "case of 24 16.9 oz", "Pack of 3, 8 oz each" and "12-pack 12oz", then ran analyze, verdict and renderTable on one product, ties, eggs against bacon, products with no sizes, euro prices and sponsored items.

As a user, the size and price readers were fine. The table was the problem. When the sentence said "I can't read the sizes, so I can't rank value" or "these are different kinds of products", the table still gave one row a 🏆 value badge, in one case a 3.2★ item with 10 reviews. A lone product also got 🏆 value and 💸 cheapest against nothing.

Fixed in brain/shopping.js. The table now only shows the value and per-unit badges when at least two products share a unit kind, and the cheapest badge only when there is more than one product. Test added in test/modes.test.js and checked to fail before the change.

Left for later. "$12.99 $9.99" reads the first price, which may be a struck-through old price. "$5.99/lb" is read as the whole price, so a per-pound produce price is not multiplied by the weight. "$1.5k" reads as 1.5. Two products tied on unit price still say "easy choice" for the cheaper one. The 6 failures in `npm test` are the WordNet and demo ones from the sandbox install.

## 2026-12-24 — writing tools, bare tone words (twelfth pass)

Tried 90 typed edit asks on a selection, such as "make it sound smarter", "casual please", "in a professional tone", "slightly shorter", "less stiff" and "humanize this".

As a user, most wordings worked. The annoying ones were the short tone asks, "casual please", "formal please" and "in a casual tone". The polite word is stripped, which left a bare "casual" that matched nothing, so the ask went to the model as a free question.

Fixed in brain/intents.js. A bare "casual", "informal", "relaxed", "professional", "formal" or "polite", and "in a (more) ... tone", now run the matching edit. Cases added to the spoken edits test in test/voice.test.js, which failed before the change.

Left for later. "slightly shorter", "a little warmer", "less stiff", "less robotic", "make it sound smarter", "humanize this" and "fix the tone" still go to the model. `npm test` shows the same 6 sandbox failures (WordNet and demo).

## 2026-12-24 — food and menu, dishes with meat hidden in the name (forty-first pass)

Tried six small menus and about 50 single dish names, such as "Zuppa Toscana", "Pot Roast", "Scotch Egg", "Pad Kra Pao", "Larb", "Chicken Satay", "Hawaiian Pizza", "Loco Moco", "Spam Musubi", "Birria Tacos" and "Souvlaki".

As a user, the worst problem was a vegetarian pick that is not vegetarian. Eleven classic meat dishes were listed under "Likely vegetarian" because the meat is not spelled out in the name. Zuppa Toscana (sausage) and Hawaiian Pizza (ham) were the most likely to bite.

Fixed: these dish names now count as meat in brain/food.js. Test added in test/modes.test.js and checked to fail before the change.

Left for later: ambiguous names such as Pad Thai, Teriyaki Bowl, Tikka Masala, Hot Pot, corn chowder and biscuits and gravy still read as vegetarian unless the description says otherwise. "Side Fries" shows up as a vegetarian pick for a full meal. The 6 failures in `npm test` are the WordNet and demo ones from the sandbox install and fail without this change too.

## 2026-12-24 — selection chips and classification, routes and citation markers (thirty-seventh pass)

Tried 80 selections such as accented words, prices, dates, versions, emoji, hashtags, URLs, SQL, identifiers, CJK and Spanish questions, "GET /api/users", "a + b" and "[1]".

As a user, the worst misses were an HTTP route like "GET /api/users" getting the Define chip as if it were a word, and a Wikipedia style citation marker "[12]" being treated as JSON data with the JSON chips.

Fixed: a method followed by a path is now code, and a lone bracketed number is prose. Real arrays such as "[1, 2]" stay JSON. Test added in test/browser.test.js.

Left for later: "a + b" and "(a)" still get Define. "x ≥ 5" style math is not looked at. The 6 failures in `npm test` here are the WordNet and demo ones from the sandbox install and also fail without my change.

## 2026-12-25 — page kinds, work chat inboxes (twenty-fourth pass)

Tried 12 small pages (recipe with prices, pricing page, signup form, empty cart, stack trace, one code block) and 32 addresses such as Slack, Teams, Reddit messages, Gmail, bank look-alikes and health sites.

As a user, the page kinds were sensible. The gap was private chats. Slack, Microsoft Teams, Skype and Reddit messages were treated as ordinary pages, so Loon would stay awake over a conversation, while WhatsApp, Telegram, Signal and Messenger already made it look away.

Fixed in extension/lib/page-kind.js. The Slack, Teams and Skype web apps and the Reddit message and chat paths now count as sensitive. Public Reddit and Slack marketing pages stay normal. Test extended in test/browser.test.js and checked to fail before the change.

Left for later. An article with three prices and a "Buy now" button is read as a shopping page. Google Docs, Drive and Notion are not treated as private. The 6 failures in `npm test` are the WordNet and demo ones from the sandbox install.

## 2026-12-25 — onboarding, name refusals (thirteenth pass)

Tried about 90 answers for the name, allergy and interest boxes, such as "dont call me anything", "whatever you want", "Max!!", "😀 Max", "Ana (she/her)", "nuts & soy", "anime/manga" and "music, films, football etc".

As a user, most answers were cleaned well. The annoying ones were name refusals. "dont call me anything" and "whatever you want" were saved as the fact "Call me whatever you want", so the cat would repeat it back.

Fixed in brain/personal.js. "whatever you want", "up to you", "doesn't matter", "don't call me anything" and "no thanks" now count as no answer. Test added in test/personal.test.js and checked to fail before the change.

Left for later. "i have a nut allergy" reads as "allergic to nut". An emoji only answer such as a peanut is dropped without a word. The 6 failures in `npm test` are the WordNet and demo ones from the sandbox install.

## 2026-12-25 — routines, morning and evening in one sentence (thirtieth pass)

Tried 30 routine sentences such as "every day at 9 remind me to take vitamins", "every other day at 7pm", "every first monday of the month", "twice a day", "every 90 minutes", "evry day", an emoji message and a Chinese one.

As a user, most were read correctly or honestly declined. The bad one was "every morning and evening remind me to brush". The card said "every day at 9:00 AM" and the evening run was dropped without a word, while "at 9am and 5pm" was already declined.

Fixed in brain/routines.js. Two parts of the day joined by "and", a comma, a slash or "&" are now declined, so the card asks instead. Test added in test/routines.test.js and checked to fail before the change.

Left for later. "every year on march 3" and "every christmas" are declined, which is honest but means no yearly routines. Typos such as "evry day" and Chinese phrasing are not read. A bare "remind me daily at noon" makes a routine with the message "Remind me". The 6 failures in `npm test` are the WordNet and demo ones from the sandbox install.

## 2026-12-25 — history, opening a chat by name (nineteenth pass)

Tried 19 phrasings such as "open the docker chat", "continue talking about docker", "how many chats do i have", "export my chats", "chats from 2 days ago", "reopen the docker conversation" and "open chat history".

As a user, "open the docker chat" was read as opening an app called "docker chat", which then failed. Every other way to resume a chat worked.

Fixed: parseCommand in brain/commands.js reads "open (my, our, the) X chat or conversation" as a resume of the matching chat. Test extended in test/assistant.test.js.

Left for later: "continue talking about docker" and "keep talking about docker" are not read as resumes, because inside a live thread they mean keep going. "how many chats do i have", "export my chats" and "chats from 2 days ago" still go to the model.

## 2026-12-25 — reminders and calendar (tenth pass)

Tried 27 phrasings such as "remind me at 10 to call mom", "remind me in an hour and a half", "remind me the day after tomorrow", "remind me eod", "remind me every monday to bin", "schedule dentist friday 2pm" and "remind me when i get home to call".

As a user, nearly all were read correctly, and recurring phrases are caught by the routine parser before the one-time path. The one clear miss was "remind me for christmas to wrap presents". It got no date and the title "for christmas to wrap presents", so it would never fire.

Fixed in brain/commands.js. "for <holiday> to ..." is now read like "on <holiday>". "buy gifts for christmas" keeps its title and gets no date. Test extended in test/assistant.test.js and checked to fail before the change.

Left for later. "remind me when i get home" has no time and keeps the whole phrase as the title. "remind me 10 minutes before the meeting" has no calendar link. "tomorrow at 25:00" keeps "25:00" in the title. `npm test` passes fully (614 tests).

## 2026-12-25 — typed questions and instant answers, number words (eighth pass)

Tried 30 typed math and conversion asks such as "five plus five", "what is twenty five times four", "5k in miles", "marathon in km", "3 dozen eggs times 4", "1e3 * 2", "how many minutes in a week", "10 stone in kg" and "a third of 90".

As a user, digits, percentages, tips, splits and unit conversions were all right. The miss was spoken style sums. "five plus five" and "twenty five times four" went to the model, which is slower for something code can do exactly.

Fixed in brain/calc.js. Number words from zero to ninety-nine are turned into digits only when the question has plus, minus, times or divided by, so "how many cups in one gallon" is untouched. Test extended in test/brain.test.js and checked to fail before the change.

Left for later. "5k in miles", "marathon in km", "3 dozen eggs times 4", "half a dozen times 3" and "1e3 * 2" are not understood. "how many days until christmas" goes to the model. The 6 failures in `npm test` are the WordNet and demo ones from the sandbox install.

## 2026-12-25 — developer help, JSON to DTO typed asks (sixth pass)

Tried 15 JSON samples through `jsonToDto` (20 digit ids, nested objects, keywords, odd keys, mixed arrays, exponents, unicode keys) and 30 typed asks through the intent router.

As a user, the generated types held up. The typed asks still missed common wording. "json to java record", "java classes from json", a bare "pojo", "create a DTO for this response" and "ts types please" went to the model as free questions instead of the code tier.

Fixed in brain/intents.js with two new templates for the Java and TypeScript tasks. Cases added to the existing DTO test in test/voice.test.js, which failed on them before the change.

Left for later. "json to python dataclass", Go structs, C# classes, "make a type for this" and "json -> java" still go to the model. A 20 digit id still becomes a double. `npm test` shows the same 6 sandbox failures (WordNet and demo) as before.

## 2026-12-25 — translation and definitions (thirty-ninth pass)

Tried 66 phrasings across typed translation asks, definitions, synonyms and antonyms, such as "translate hello to spanish", "how do you say thank you in japanese", "what does ephemeral mean in english", "words that mean sad", "a better word than good" and "dictionary ephemeral".

As a user, the dictionary rules held up well. The one miss was "lookup ephemeral" written as one word, which went to the language model while "look up ephemeral" used WordNet.

Fixed: the dictionary rule now accepts "lookup". Test extended in test/brain.test.js.

Left for later: typed translation asks ("translate hello to spanish", "how do you say thank you in japanese") are not parsed and go to the model, which is honest but slower. "whats ephemeral" and "dictionary ephemeral" are not treated as definitions, because "what is X" is ambiguous. `npm test` shows 6 failures that also appear without my change, from the missing WordNet data in this sandbox.

## 2026-12-25 — developer help, error table (thirty-fifth pass)

Tried 40 pasted errors across Maven, Gradle, Java, MySQL, git, Python, Rust, React, Docker, npm and shell, such as "Failed to execute goal org.apache.maven", "JAVA_HOME is not set", "git: 'comit' is not a git command" and "Segmentation fault".

As a user, the table held up. The misses were ones a Spring developer hits daily. A Maven "Failed to execute goal" line, a missing JAVA_HOME and a mistyped git command all went to the model, which is slow for a one line message.

Fixed: three new table entries with short fixes. Test lines added in test/modes.test.js, and the three inputs were misses before the change.

Left for later: Gradle "Task :compileJava FAILED", MySQL "ERROR 1064", `xcode-select` errors and `fatal: bad object HEAD` are still not in the table. `npm test` shows the same 6 failures with and without this change, from the missing WordNet data in this sandbox.

## 2026-12-25 — memory and privacy, redaction (thirty-sixth pass)

Tried 25 snippets such as spoken passwords, pw and PIN lines, CVV, SSN with spaces, API keys, connection strings, quoted secrets with spaces, German and Spanish labels, bank numbers and one-time codes.

As a user, nearly all of them were hidden. The one that kept leaking was a Wi-Fi password with several words, as in "wifi password: correct horse battery". Only the first word was hidden and "horse battery" went to the model.

Fixed: the multi-word passphrase rule now also covers "wifi password", "wifi pass" and "wifi pw", and runs before the generic name and value rule so it sees the whole phrase. Messages like "wifi password is wrong" stay readable. Test added in test/browser.test.js and checked to fail before the change.

Left for later: a bare "token abc123def456ghi789" with no colon, dotted card numbers and OAuth `code=` values. The 6 failures in `npm test` are the WordNet and demo ones from the sandbox install.

## 2026-12-25 — writing tools, softened and plain-language tone asks (thirteenth pass)

Tried 40 typed edit asks on a selection, such as "slightly shorter", "a little warmer", "less stiff", "less robotic", "humanize this", "less casual", "make it pro", "spice it up" and "proofread".

As a user, the plain ones worked. The softened ones did not, so "slightly shorter" and "a little warmer" went to the model as free questions. The model then rewrote my text without the replace and copy actions. "less stiff", "less robotic" and "humanize this" missed too, and "less casual" did nothing.

Fixed in brain/intents.js. A leading "slightly", "somewhat" or "a bit/little" is dropped before matching. "less stiff", "less robotic", "less corporate", "more human" and "humanize" run the warmer edit. "less casual" runs the professional edit. Cases added to the spoken edits test in test/voice.test.js, which failed before the change.

Left for later. "make it sound smarter", "spice it up", "make it pro", "fix the tone" and Spanish asks like "más corto" still go to the model. `npm test` shows the same 6 sandbox failures (WordNet and demo).

## 2026-12-25 — follow-up conversations, more ways to ask for a repeat (thirty-seventh pass)

Tried 33 ways to ask for a repeat or a recap mid-thread, such as "wait what", "once more", "tell me again", "what was that", "eh?", "I didn't catch that", "sorry, could you repeat that?", "what was my first question" and "what was your answer".

As a user, any wording the earlier recap list did not know went to the model, which paraphrases the answer or answers something new. "what was my first question" only ever knew the latest turn.

Fixed: the recap match in brain/resolve.js now takes those phrasings, and "what was my first question" or "what did I ask first" reads the oldest turn of the thread. Test extended in test/followup.test.js.

Left for later: a bare "sorry?" after an answer is read as an apology ("No worries"), because the question mark is stripped before matching. "what did I ask earlier" and "what was my question" still go to the model. The 6 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-12-26 — reminders, timers and focus (eleventh pass)

Tried 35 phrasings such as "remind me tonight to take out trash", "timer 5", "set a 25 minute pomodoro", "remind me on the 3rd to pay rent", "remind me 10 minutes before the meeting", "tmrw", "wake me up at 7am" and "remind me at midnight to sleep". Most were handled well.

As a user, the one clear miss was a bare "remind me tomorrow to email sam". It was set for the same time of day tomorrow, so typed at 1am it would ring at 1am, while "next monday" rang at noon. That is a surprise nobody would expect.

Fixed: a bare "tomorrow" with no time now rings at 9am, in extractWhen in brain/commands.js. "in 2 days" and "tomorrow at 3" are unchanged. Test added in test/assistant.test.js and checked to fail before the change.

Left for later: "remind me 10 minutes before the meeting" has no time to anchor to and is saved with no time. "remind me to drink water every hour" is still a one-time reminder with "every hour" in the title. "cancel my reminders", "what reminders do i have", "snooze 10 minutes", "stop the timer" and the typo "rimind me" are not parsed and go to the model. I also looked at writing tools first and found the typed edit asks well covered. The 6 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-12-26 — food and menu, fried snacks and sweets (forty-second pass)

Tried a 37 dish mixed menu through extractMenu and recommend for lightest, protein and vegetarian, plus 25 single dish names such as "Onion Rings", "Buffalo Wings", "Tuna Melt", "Churros", "Nachos Supreme" and "Chicken Quesadilla".

As a user, the vegetarian and protein lists looked right. The weak spot was "lightest". Most fried snacks and sweets had no weight at all, so onion rings, mozzarella sticks, wings, a tuna melt, churros and donuts ranked as light as steamed dumplings.

Fixed: the heavy word list in brain/food.js now knows onion rings, wings, nachos, quesadilla, melt, buffalo, sticks, tots, corn dog, calzone, samosas, churros, donuts, doughnuts, waffles, pancakes and French toast. Test added in test/modes.test.js and checked to fail before the change.

Left for later: "Chicken Caesar Salad" still ranks high in lightest because "salad" outweighs the dressing and cheese. Spring rolls and falafel are not weighted since they can be baked or fried. The 6 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-12-26 — typed questions and instant answers, "an inch in cm" (ninth pass)

Tried 70 typed asks such as "what is 15% of 80", "20% tip on 45.50", "5 ft 10 in to cm", "half of 150", "$45 split 3 ways", "how many tablespoons in a cup", "an inch in cm" and "1 mile is how many feet". Percentages, tips, splits and the "how many" forms all held up.

As a user, the miss was the casual conversion with an article. "an inch in cm", "a mile in km" and "a pound in grams" returned nothing and went to the model, while "how many cm in an inch" worked. "1 mile is how many feet" missed too.

Fixed in brain/calc.js. A leading "a", "an" or "one" before a unit now means 1, and "N unit is how many unit" is read as a conversion. Test added in test/brain.test.js and checked to fail before the change.

Left for later. "3 dozen", "1 000 000 / 3" with space grouping, "sin(30)", "round 3.14159" and "how many days until christmas" still go to the model. `npm test` shows the same sandbox failures as earlier passes.

## 2026-12-26 — shopping and unit price, abbreviated units (thirty-ninth pass)

Tried 75 size strings and 15 price strings, including "1 pint", "12 pack", "6 x 330ml", "1/2 gallon", "Net wt 12 oz (340g)", "Case of 24", "1 kg 200 g", "Pack of 12 - 16.9 fl oz", "$5.00 - $7.00" and "Was $20 Now $15".

As a user, almost everything parsed correctly. The misses were Indian and UK style abbreviations such as "2 kgs", "250 gms", "1 ltr" and "3 lt". Those products read as no size at all, so they dropped out of the price per unit ranking without a word.

Fixed: parseQuantity now reads kgs, gms, ltr, ltrs and lt. Test added in test/modes.test.js and checked to fail before the change.

Left for later: two bare prices in one string ("$20.00 $15.00") use the first one, and a price range uses the low end. Both should be decided deliberately. `npm test` shows the same 6 sandbox failures as earlier passes (WordNet and demo data).

## 2026-12-26 — selection chips and classification, sums and lettered markers (thirty-eighth pass)

Tried 75 selections such as "a + b", "(a)", "x ≥ 5", "x²", "O(n log n)", "Cmd+Shift+P", "COVID-19", "12/25/2026", "tl;dr", "w/o" and "FYI".

As a user, a sum like "a + b" or a lettered marker like "(a)" got the Define chip as if it were a word. Defining "x ≥ 5" makes no sense.

Fixed in extension/lib/classify.js. A spaced math operator (+ * / ≠ ≥ ≤ < > × ÷ ^ −), "(a)" and "x²" now count as not a word, so they get Explain. Test added in test/browser.test.js and checked to fail before the change.

Left for later. "E = mc²" still gets Define because an older test pins it. "Mon, Jan 5" is a word too. The 6 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-12-26 — settings UI, pairing, History and Memory (twenty-sixth pass)

Tried 28 typed asks such as "how do i pair the browser", "pair my browser", "how do I connect chrome", "how do I install the extension", "where is the history", "open history", "how do I delete my memory", "where is my memory", "stop napping", "change the model" and "how do i uninstall loon", through the resolver with a model stub that always says "Sure, done!".

As a user, the worst problem was that "pair my browser" and "how do I delete my memory" got a cheerful "Done!" while nothing happened. A person would think the browser was paired or the memory was gone. Nobody told me where pairing, History or Memory live.

Fixed in brain/resolve.js. A new instant answer points at **Pair browser…** in the cat menu (with the Load unpacked step), at the History… menu item and at Settings → Memory. Bare "open history" and "show my memory" only match as the first message. "delete all my memories" and "clear my history" were already caught by parseCommand, so they are untouched. Test added in test/assistant.test.js and checked to fail before the change.

Left for later. "stop napping", "stop following my cursor", "change the model", "how do i update loon", "how do i uninstall loon" and "where are my notes" still reach the model. The 6 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-12-26 — onboarding, name box (fourteenth pass)

Tried 50 name, allergy and interest answers such as "sam!!", "Dr. Strange", "😀 Sam", "idk", "none of your business", "my mom calls me Sam", "tree nuts; eggs", "n/a" and "-".

As a user, most answers were cleaned well. The miss was "people call me Sam" and "folks call me Sam", which Loon saved as "Call me people call me Sam". "hey loon its sam" was saved as "loon its sam".

Fixed in NAME_LEAD in brain/personal.js. "people", "folks", "my colleagues, coworkers or classmates" now count as the subject of "call me", and a greeting may name Loon. Test added in test/personal.test.js and checked to fail before the change.

Left for later. "Name - Sam" is saved with the label. The 6 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-12-26 — translation and definitions, "in simple words" tails (fortieth pass)

Tried 40 typed dictionary asks such as "whats ephemeral mean", "define: serendipity", "what does carpe diem mean", "define ephemeral 😀", "what does ephemeral mean? thanks", "meaning ephemeral" and "what does ephemeral mean in simple words".

As a user, nearly all of them returned the WordNet entry instantly. The miss was a tail that asks for plain wording. "what does ephemeral mean in simple words" skipped the instant definition and went to the model.

Fixed in dictionaryTerm in brain/define.js. The tail "in simple/plain/easy words, terms or english" is now dropped like "in english". Test added in test/brain.test.js and checked to fail before the change.

Left for later. "what is ephemeral", "what's a serendipity", "what do u mean by ephemeral" and "ephemeral meaning in hindi" still reach the model. The 6 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-12-26 — developer help, JSON to DTO typed asks (seventh pass)

Tried 41 typed asks such as "json -> java", "create dto from this json response", "java model class", "typescript type from this", "json to go struct", "json to python dataclass", "format this json" and "gimme a dto".

As a user, the common wording still missed. Arrows ("json -> java"), "json response" as the source, "java model" as a word for a DTO and "typescript type from this" all went to the model as free questions.

Fixed in brain/intents.js with three small templates. Cases added to the existing DTO test in test/voice.test.js, and they were questions before the change.

Left for later. Go, C# and Python targets, "make a type for this" and "convert this to java" still go to the model. "format this json" and "minify json" could be answered in code. `npm test` shows the same 6 sandbox failures (WordNet and demo) as before.

## 2026-12-26 — page kinds, private sites missing from the list (twenty-fifth pass)

Tried 90 hostnames a person might have open, such as budgeting apps, brokers, money transfer sites, Apple and Google account pages and admin consoles, with an empty page body.

As a user, 47 of them were not treated as private, so Loon would read the page if asked. The worst were app.monarchmoney.com, my.ynab.com, my.wealthsimple.com, app.questrade.com, webull.com, interactivebrokers.com, remitly.com, westernunion.com, account.apple.com and admin.google.com.

Fixed in SENSITIVE_DOMAINS in extension/lib/page-kind.js, adding the budgeting, broker, transfer and account admin hosts above. Test added in test/browser.test.js and checked to fail before the change.

Left for later. Pharmacy sites (walgreens.com, cvs.com), github.com settings pages, signin.ebay.com style sign-in hosts on shared domains and patient.info are not covered. The 6 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-12-26 — voice intents, things Loon cannot do (twenty-third pass)

Tried 40 spoken asks such as "scroll down", "turn up the volume", "send an email to bob", "text mom i'm late", "go back", "zoom in", "speak slower", "what's my battery" and "meow".

As a user, the worst gap was asks Loon cannot do that still reached the model, which may say it did them. "Turn up the volume" and "turn the music down" were missed because the volume rule only knew "volume up". "Send an email to bob" and "text mom I'm late" were missed because the call and text rule only accepted a bare name.

Fixed: the honest instant answers in brain/resolve.js now cover "turn up/down the volume or music", "send an email, text or message to a person" and "text mom ...". Tests added in test/brain.test.js, with "send a message to a queue in rabbitmq" and "text editor shortcuts" still going to the model.

Left for later: "refresh the page", "pin this", "zoom in", "speak slower", "louder", "what's my battery", "what's my ip" and "google pizza near me" still reach the model. The 3 failures in `npm test` are the usual WordNet ones from the sandbox install.

## 2026-12-26 — routines, bare "remind me" (thirty-first pass)

Tried 24 routine sentences such as "remind me daily at noon", "every weekday at 8:30am open github.com", "every 2 hours remind me to drink water", "every day at half past 9", "every tues at 3", "every wed & fri at 7am", "every day at 25:00" and one with an emoji.

As a user, most were read correctly. The odd one was "remind me daily at noon". The card became a plain notice reading "Remind me", not a reminder waiting for its text.

Fixed in brain/routines.js. A bare "remind me" is now a reminder with an empty message, so the card asks what to remind. Test added in test/routines.test.js and checked to fail before the change.

Left for later. "daily at 9am" alone makes a notice with an empty message. "open github.com" is a notice, not an open-link action. The 6 failures in `npm test` are the WordNet and demo ones from the sandbox install.

## 2026-12-27 — memory and privacy, redaction of contractions (thirty-ninth pass)

Tried 33 messy lines such as "my password is Tr0ub4dor&3 ok", cards with dashes, connection strings, private keys, Spanish and German password phrases, "export OPENAI_API_KEY=sk-abc123", cookies and "My password's hunter2".

As a user, nearly everything was hidden. The leak was the contraction. "My password's hunter2" and "my pin's 4821" went to the model with the secret showing.

Fixed in the "password to/was/is" rule in brain/redact.js, which now also accepts 's (straight or curly). It still needs a digit in the value, so "the password's incorrect" and "password's reset" stay readable. Test added in test/browser.test.js and checked to fail before the change.

Left for later. "pass hunter2", "pw's hunter2" and "my login is bob / hunter2" are not redacted, and values without a digit after a contraction still show. The 6 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-12-27 — developer help, error table (thirty-sixth pass)

Tried 32 pasted errors such as ValueError, EADDRINUSE, 429, Rust borrow errors, React key warnings, Hydration failures, pip not found and CORS. The table held up on 28 of them.

As a user, the four misses were the ones an earlier pass left for later. A Gradle "Task :compileJava FAILED", a MySQL "ERROR 1064", an `xcode-select` error and "fatal: bad object HEAD" all went to the model for a one line message.

Fixed: four new table entries with short fixes in brain/errors.js. Test lines added in test/modes.test.js, and the four inputs missed before the change.

Left for later: Spring "APPLICATION FAILED TO START" variants and Docker daemon errors were not checked this time. `npm test` shows the same 6 sandbox failures (WordNet and demo) as before.

## 2026-12-27 — writing tools, short tone asks (fourteenth pass)

Tried 40 typed edit asks on a selection, such as "make it sound smarter", "spice it up", "make it pro", "be more polite", "fix the tone", "make it funnier", "trim it" and "cut the fluff".

As a user, the common shorthand "make it pro" and "be more polite" went to the model as free questions, so my text came back without the replace and copy actions.

Fixed in brain/intents.js. "make it pro" and "be more polite/professional/formal" now run the professional edit. Cases added to the spoken edits test in test/voice.test.js, which failed before the change.

Left for later. "make it sound smarter", "spice it up", "fix the tone", "make it funnier", "be more concise by half" and Spanish asks like "más corto" still go to the model, which is fine for the open-ended ones. The same 6 sandbox failures (WordNet and demo) show in `npm test`.

## 2026-12-27 — translation and definitions, "what do u mean by" (forty-first pass)

Tried 45 typed asks such as "translate hello to spanish", "how do you say thank you in japanese", "spanish for dog", "ephemeral meaning in hindi", "what do u mean by ephemeral", "define the word ephemeral" and "what does ephemeral mean exactly lol".

As a user, the dictionary asks held up. The one miss was the texting spelling "what do u mean by ephemeral", which skipped the instant definition. Typed translation into other languages goes to the model, which is fine because the offline translator only translates into English.

Fixed in DICTIONARY_ASK in brain/define.js, which now accepts "u" like the other phrases do. Test added in test/brain.test.js and checked to fail before the change.

Left for later. "what is the word X", "use X in a sentence" and "how do you pronounce X" reach the model. The 6 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-12-27 — reminders, timers and calendar, "tmrw" (twelfth pass)

Tried 38 typed asks such as "remind me in 5 min to check oven", "set a timer for an hour and a half", "timer for 1h30m", "wake me up in 20 minutes", "remind me tmrw to buy milk", "add dentist to my calendar friday 3pm" and "remind me to drink water every hour".

As a user, nearly all were read correctly. The odd one was "remind me tmrw to buy milk". The shorthand "tmrw" was not understood like "tmr" and "tmw", so the reminder rang exactly 24 hours from now instead of at 9 in the morning.

Fixed in brain/commands.js, where "tmrw", "tmrrw" and "2moro" now count as tomorrow. Test added in test/assistant.test.js and checked to fail before the change.

Left for later. "cancel my timer", "how much time is left on my timer", "list my reminders" and "snooze 10 minutes" reach the model. "remind me to drink water every hour" becomes a reminder with no time and the repeat words in the title. "remind me in 0 minutes" has no time either. "tomorow" is not read as tomorrow. The 6 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-12-27 — history, first and oldest questions (twentieth pass)

Tried 37 phrasings such as "what did i ask yesterday", "did i ask about docker", "continue where we left off", "clear history", "what was my first question", "how many chats do i have" and "reopen that chat about taxes".

As a user, nearly all were read as history asks. The miss was "what was my first question" and "what was the first thing i asked you". They went to the language model, which cannot see past chats and would invent an answer.

Fixed: parseCommand reads first, earliest and oldest question wordings as a history ask with `oldest`, searchEpisodes can list oldest first, and the card is headed "Oldest". Tests added in test/assistant.test.js.

Left for later: "how many chats do i have" and "how many questions have i asked" still go to the model. "reopen that chat about taxes" and a bare "📜 history" are not matched. The 6 failing tests in `npm test` here are the WordNet and demo ones from the sandbox install.

## 2026-12-27 — follow-up conversations, repeat and recap asks (thirty-eighth pass)

Tried 29 ways to ask for a repeat or a recap after an answer, such as "repeat your answer", "repeat the last answer", "show me the reply", "wait what did u say", "what was my question", "what was the previous question", "what did i ask u" and "what was my 1st question".

As a user, a plain "repeat your answer" or "what was my question" went to the model, which can paraphrase or answer the old question again. That is slow and the wording drifts. The usual phrasings ("say that again", "huh?", "what did I just ask") already worked.

Fixed: the thread recap in brain/resolve.js now also reads "repeat/say/show the or your last answer or reply", "what did u say", "what was my or the (previous) question" and "1st question". Test extended in test/followup.test.js and checked to fail before the change. "what was the question before that" and "my last question?" still go to the model, since they need the second last turn or a bare noun phrase.

Left for later: "what did I ask you before that" and "show that again". The 6 failures in `npm test` here are the WordNet and demo ones from the sandbox install, the same as on main.

## 2026-12-27 — routines, spelled-out counts (thirty-second pass)

Tried 28 routine phrasings such as "every weekday at 8:30 open github", "every mon wed fri at 6pm gym", "every other day at 7 take vitamins", "every fortnight", "every two weeks on monday at 9 sync" and "every three days water plants".

As a user, the worst problem was a silent wrong schedule. "every two weeks on monday at 9 sync" became a weekly routine titled "Two weeks sync", and "every three days water plants" was not understood at all. Digits worked, number words did not.

Fixed in brain/routines.js. The day and week intervals now accept the same number words as the hour and minute intervals. Test added in test/routines.test.js and checked to fail before the change.

Left for later. "every half hour", "every 1.5 hours", "every couple of days" and "todos los dias" are not read, and a bare "every fortnight" picks today's weekday. The 6 failures in `npm test` are the WordNet and demo ones from the sandbox install.

## 2026-12-27 — food and menu, pizza, lasagna, cake and Caesar salad (forty-third pass)

Tried 44 single dish names such as "Pepperoni Pizza", "Lasagna", "Chocolate Cake", "Chicken Caesar Salad", "Cobb Salad", "Gelato", "Apple Crumble", "Pad Thai" and "Fish Tacos" through extractMenu and score.

As a user, "lightest" would suggest a Caesar salad, pizza or lasagna over a grilled salmon, since none of them had any weight. Caesar and Cobb salads only got the light bonus from the word "salad".

Fixed: the heavy word list in brain/food.js now knows pizza, lasagna, lasagne, cake, crumble, gelato, caesar and cobb. Test added in test/modes.test.js and checked to fail before the change.

Left for later. Biryani is read as vegetarian because nothing in the meat list names it. Tikka, tacos and burritos still carry no weight. The 6 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-12-27 — reminders, timers and calendar, misspelled tomorrow (thirteenth pass)

Tried 12 typed asks such as "remind me tomorow to buy milk", "remind me tommorow at 5pm to call mom", "remind me the day after tomorrow to call mom", "remind me tonite to sleep" and "remind me in 0 minutes to x".

As a user, two things went wrong without any warning. Misspelling tomorrow as "tomorow" or "tommorow" left the word in the title and set no day. "the day after tomorrow" was read as plain tomorrow, so the reminder rang a day early.

Fixed in brain/commands.js. The common misspellings count as tomorrow, and "day after tomorrow" becomes two days out at 9 in the morning. Test extended in test/assistant.test.js and checked to fail before the change.

Left for later. "tonite" is not read, "remind me in 0 minutes" has no time, and "every hour" repeats still become a one-off reminder with no time. The 6 failures in `npm test` are the usual WordNet and demo ones from the sandbox install.

## 2026-12-27 — typed questions and instant answers, relative dates (tenth pass)

Tried 78 typed asks such as "what time is it in tokyo", "time in la", "what is the date today", "how many days until christmas", "2 weeks from today", "what day is next monday", "when is thanksgiving", "17 mod 5", "10 km in miles" and "$1,200 * 12". Clocks, time zones, sums and conversions all answered in code.

As a user, the annoying misses were date asks that depend on today. "2 weeks from today", "a week from now", "what day is next monday" and "what is the date on friday" went to the model, which does not know today's date and can guess.

Fixed in brain/worldtime.js. A bare "N days or weeks from today" now works, and "next", "this" or "on" with a weekday gives the date. "Next" skips today and the others include it. Test added in test/brain.test.js and checked to fail before the change. The 5 other failures in `npm test` are the WordNet and demo ones from the sandbox install.

Left for later: "what week is it", "is it the weekend", "how many hours ahead is tokyo", "time in cdmx", "Rio de Janeiro", "when is thanksgiving" and "when is easter" still go to the model. "10 choose 2" and "how much is 3 dozen" too. Conversions say "about" even for exact ones like 1 day in seconds.

## 2026-12-27 — shopping comparison table (fortieth pass)

Tried 12 product lists through analyze, verdict and renderTable, including duplicate names, ties, a NaN price, a $0 item, a very low rating on the cheapest item, a "was" price, count packs and names with a pipe.

As a user, the verdicts read sensibly. The visible problem was that a product name such as "Acme | Oat Milk 1L" broke the table in the bubble. The bubble splits cells on every pipe, so the price and unit price columns shifted by one.

Fixed: renderTable swaps a pipe in a name for a slash. Test added in test/modes.test.js and checked to fail before the change.

Left for later: the same product listed twice (for example as a sponsored result) shows twice in the table. Two items with the same unit price still crown the cheaper sticker price as "the best value", without saying it is a tie. `npm test` shows the same 6 sandbox failures as earlier passes (WordNet and demo data).
