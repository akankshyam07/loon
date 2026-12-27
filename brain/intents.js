// Voice intents (DESIGN.md §3.16): templates first, model last, as in Home Assistant Assist and OpenVoiceOS.
// Order matters: stop words, then yes/no (when a confirmation is pending), then templates, then commands;
// anything left is an ordinary question for the resolver ladder.
const { parseCommand, normalizeSpoken } = require('./commands');

const STOP = /^(stop( talking| speaking)?|cancel|never ?mind|shh+|quiet|be quiet|go quiet|mute|mute (it|yourself)|silence|no more talking|hush( now)?|shut up|(i said )?stop|that's enough|that is enough|enough|ok(ay)? (stop|enough|that's enough)|stop it|(thanks|thank you),? stop|(that's|that is) enough,? (thanks|thank you)|(never ?mind|forget|cancel|drop) (it|that)|stop listening|(be quiet|quiet|shush|shh+|hush|shut up|stop( talking| it)?|enough|go away) (cat|kitty|kitten|you)|go away)$/i;
const YES = /^((yes|yeah|yep|yup|sure|thing|ok(ay)?|absolutely|definitely|of course|do it|go ahead|go for it|send it|confirm|please do|please|correct|right)( |$))+$/i;
const NO = /^(oh )?((no|nope|nah)( (no|nope|nah|don't|do not|stop|cancel|never ?mind|thanks|thank you|not now))*|don't|do not|(don't|do not) do it|wrong|not now|cancel|stop|never ?mind)$/i;

// Only an interruption while Loon is talking or asking; as a plain utterance "wait" is just a word.
const HOLD = /^(no )?(wait|hold on|hang on|not yet|one (sec|second|moment))$/i;

// Fixed phrases → task/toggle. Alternatives written as regex; matched on the normalized utterance.
const TEMPLATES = [
  { re: /^explain( please)?$|^tell me what (this|that|it) means$|^(explain|what does) (this|that|it|the selection)( to me)?( mean)?$|^what does this mean$|^what('?s| is) (this|that|it) mean$|^break (this|that|it) down$|^help me understand (this|that|it)$|^i (don'?t|do not) (get|understand) (this|that|it)$/, route: { type: 'task', task: 'explain', needs: 'selection' } },
  { re: /^(simplify( this| that| it)?( for me)?|simpler|make (this|that|it) (simpler|easier|easier to (read|understand)))$|^(explain|rewrite|reword|rephrase|write|say|put) (this|that|it) (to me )?(more )?simply$|^eli5( (this|that|it))?$|^explain simply$|^what('?s| is| does) (this|that|it) mean simply$|^explain( this| that| it)?( to me)? like i'?m (5|five)( years? old)?$|^dumb (this|that|it) down$|^(use|say (this|that|it) (in|with)|rewrite (this|that|it) (in|with)|put (this|that|it) in) (simpler|easier|plainer|plain) (words|language|terms|english)$|^simplify (the|its) (wording|language)$|^(write|say|put) (this|that|it) in plain (english|language|words)$/, route: { type: 'task', task: 'simplify', needs: 'selection' } },
  { re: /^(the )?short version$|^(shorter|shorten|tighten( up)?|condense|briefer|(more )?concise|less wordy|short and sweet|be (more )?(concise|brief|short|shorter|briefer)|keep (this|that|it) (short|brief)|make (this|that|it) short and sweet|say (this|that|it) (shorter|more briefly)|make (this|that|it) ((a (bit|little)|way|much) )?(shorter|short|briefer|brief|more concise|concise|less wordy|less verbose)|(shorten|tighten|trim|condense)( up)? (this|that|it)( up| down)?( (a (bit|little)|some|a lot))?|cut (this|that|it) (down|short)|shrink( (this|that|it))?( down)?|(cut|remove|trim)( out)?( (the|all))? (fluff|filler)( words?)?|(this|that|it)('?s| is) (too )?(wordy|long|verbose)|too (wordy|verbose)|(rewrite|reword|rephrase)( (this|that|it))?( to be| to sound)? (shorter|briefer|more concise))( for me)?$/, route: { type: 'task', task: 'shorter', needs: 'selection' } },
  { re: /^(rewrite|reword|rephrase|polish)$|^(rewrite|reword|rephrase|paraphrase|improve|polish) (this|that|it)( up)?( for me)?$|^improve (my|the) (writing|text)$|^(rewrite|reword|rephrase) (this|that|it) better$|^(clean|tidy)( up)? (this|that|it)( up)?$|^write (this|that|it) better$|^(polish|improve) my (writing|text)$|^make (this|that|it) (sound |flow )?(more )?natural(ly)?$|^make (this|that|it) flow better$|^make (this|that|it) (sound )?(better|clearer|clear|more clear|more clearly)$|^(rewrite|reword|rephrase|edit)( (this|that|it))? for clarity$|^improve (the )?clarity( of (this|that|it))?$|^say (this|that|it) (differently|another way|better)$|^paraphrase$|^(clearer|more clear|make it more clear|more clearly)$/, route: { type: 'task', task: 'rewrite', needs: 'selection' } },
  { re: /^make (this|that|it) (sound )?((a (bit|little) |slightly |much )?more )?(professional|formal|polite|pro)( and (professional|formal|polite))?$|^(sound |be )?(more (professional|formal|polite|professionally|formally|politely)|politer)$|^(a )?(more )?(professional|formal|polite) tone$|^sound (professional|formal|polite)$|^(write|say) (this|that|it) (more )?(professionally|formally|politely)$|^(rewrite|reword|rephrase|say|write)( (this|that|it))? (more |to be more |to sound more |in a |in an? more )?(professionally|formally|politely|professional|formal|polite)( tone)?$|^make (this|that|it) (sound )?(a (bit|little) )?politer$|^(professional|formal|polite)$|^in an? (more )?(professional|formal|polite)( tone)?$|^(make (this|that|it) (sound )?)?(less (casual|informal|chatty|slangy))$/, route: { type: 'task', task: 'professional', needs: 'selection' } },
  { re: /^(?:(?:turn|make|put|convert|rewrite|write|change) (?:this|that|it)(?: (?:in)?to| as| into)? (?:a )?(?:bullet(?:ed)?(?: ?points?| list)?|bullets|a? ?list|dot points)|(?:(?:turn|make|put|convert|rewrite|write|change) )?(?:(?:in)?to |as |into )?(?:a )?bullet(?:ed|s)?(?: ?points?| list)?(?: version)?|(?:bullet(?: ?point)?|list) (?:this|that|it)|(?:a )?bullet(?:ed)? list|make (?:this|that|it) a list)( for me)?$/, route: { type: 'task', task: 'bullets', needs: 'selection' } },
  { re: /^(?:make (?:this|that|it) (?:sound )?(?:a (?:bit|little) |much |more )?(?:punchier|punchy|snappier|more direct|more confident|more assertive|more concise and direct|more impactful|stronger)|(?:rewrite|reword|rephrase|write|say) (?:this|that|it) (?:to be |to sound |in a )?(?:more )?(?:punchier|punchy|snappier|direct|directly|confident|confidently|assertive|assertively|impactful)(?: way)?|(?:a )?(?:bit |little )?(?:punchier|snappier|more direct|more confident|more assertive)|sound (?:more )?(?:confident|assertive|direct))( for me)?$/, route: { type: 'task', task: 'punchier', needs: 'selection' } },
  { re: /^(?:(?:make|write|say) (?:this|that|it) (?:a (?:bit|little|lot) |way |much )?(?:longer|more detailed|more detail|more in depth|fuller|more thorough)|(?:expand|elaborate|flesh (?:this |that |it )?out)(?: (?:on|upon))?(?: (?:this|that|it))?(?: a (?:bit|little))?|(?:longer|more detailed|more detail|more in depth)(?: version)?|(?:add|give) more detail(?: to (?:this|that|it))?|(?:rewrite|reword|rephrase)(?: (?:this|that|it))?(?: to be| to sound)? (?:longer|more detailed))( for me)?$/, route: { type: 'task', task: 'longer', needs: 'selection' } },
  { re: /^(make (this|that|it) (sound )?((a (bit|little) )?more |a (bit|little) )?|(rewrite|reword|rephrase)( (this|that|it))? (to be |to sound |in a )?)(warmer|friendlier|nicer|friendly|warm|nice)( tone)?$|^(a )?(more )?(warmer|friendlier|friendly|warm) tone$|^say (this|that|it) (warmer|friendlier|nicer)$|^(sound |be )?(warmer|friendlier|nicer|more friendly)$|^soften( (this|that|it))?( up)?$|^(make (this|that|it)|tone (this|that|it)) (sound )?(less|not as|not so) (harsh|rude|angry|blunt|aggressive|cold|abrupt)$|^tone (this|that|it) down$|^(make (this|that|it) (sound )?)?(less (stiff|robotic|stuffy|corporate|mechanical)|more (human|natural))$|^humani[sz]e( (this|that|it))?$/, route: { type: 'task', task: 'warmer', needs: 'selection' } },
  { re: /^(make (this|that|it) (sound )?(more |a bit more |a little more )?|(rewrite|reword|rephrase|write|say) (this|that|it) (to be |to sound |in a )?(more )?)(casual|casually|informal|informally|relaxed|chill|less formal)( tone)?$|^make (this|that|it) (sound )?less formal$|^(sound )?(more casual|less formal|more informal)$|^(a )?(more )?(casual|informal|relaxed) tone$|^(casual|informal|relaxed)$|^in an? (more )?(casual|informal|relaxed)( tone)?$/, route: { type: 'task', task: 'casual', needs: 'selection' } },
  { re: /^(grammar|spelling)[ -]?check( (this|that|it))?$|^(fix|correct|proofread|check|improve) (the |my |its |their )?(grammar|grammer|gramar|spelling|typos|punctuation|capitali[sz]ation)( and (grammar|grammer|gramar|spelling|typos|punctuation|capitali[sz]ation))?( mistakes| errors)?( only)?( (in|of) (this|that|it))?$|^(fix|correct|proofread) (this|that|it)( for me)?$|^(fix|correct) (my|the) english$|^make (this|that|it) grammatically correct$|^proof[ -]?read( (this|that|it|my (text|writing)))?$|^check (this|that|it) for (typos|spelling|grammar|mistakes|errors)( mistakes| errors)?$|^spell[ -]?check( (this|that|it))?$|^run a spell[ -]?check$|^fix (any |the |all )?(mistakes|errors)( in (this|that|it))?$|^check for (mistakes|errors)$/, route: { type: 'task', task: 'fix_grammar', needs: 'selection' } },
  { re: /^(summari[sz]e|sum up|sum) (this|that|it|the selection)( up)?( for me)?$|^(give me |what'?s |what is )the gist( of (this|that|it))?$|^gist( of (this|that|it))?$|^summari[sz]e$|^(sum up|summary|a summary|quick summary|a quick summary)( please)?$|^tl;?dr( (this|that|it))?$|^(give|show) me (a |the )?(quick |short )?(summary|tl;?dr)( of (this|that|it))?$/, route: { type: 'task', task: 'summarize', needs: 'selection' } },
  { re: /^(give me |show me )?(some )?examples( of (this|that|it))?$|^(give|show) (me )?an example$/, route: { type: 'task', task: 'examples', needs: 'selection' } },
  { re: /^translate( (all of )?(this|that|it|the selection|selection|(this |that |the )?(word|text|sentence|paragraph)))?( for me)?( (to|into) (english|en))?( for me)?$|^(to|into) (english|en)( please)?$|^(what does (this|that|it) (say|mean)|what'?s (this|that)|what is (this|that)|how (do|would) you say (this|that|it)|say (this|that|it)|put (this|that|it)|give me (this|that|it)) in english$|^(this|that|it) in english( please)?$|^in english$|^make (this|that|it) english$|^english( version)?$/, route: { type: 'task', task: 'translate', needs: 'selection' } },
  { re: /^fact[- ]?check( this| that| it)?( for me)?$|^(is|are) (this|that|it) (true|accurate|correct|right|real|legit)$|^check (this|that) claim$/, route: { type: 'task', task: 'fact_check', needs: 'selection' } },
  { re: /^(explain|walk me through) (this|that|the) (code|function|method|class|snippet|script)( to me)?$|^what does (this|that|the) (code|function|method|class|snippet|script) do$/, route: { type: 'task', task: 'explain_code', needs: 'selection' } },
  { re: /^(?:(?:make|generate|create|write|build|give|convert)(?: me)?|turn (?:this|that|it)(?: json)? (?:in)?to)(?: (?:an?|the))? (?:java (?:dto|pojo|bean|class(?:es)?|record)|(?:dto|pojo|bean|class(?:es)?|record))(?: (?:from|for|out of|of|based on)(?: (?:this|that|it|the))?(?: json)?)?$|^(?:convert |turn )?json (?:to|into) java(?: (?:dto|pojo|class(?:es)?))?$|^(?:make|turn|convert) (?:this|that|it)(?: json)? (?:into|to|as) (?:an? )?java (?:dto|pojo|class(?:es)?)$/, route: { type: 'task', task: 'make_dto_java', needs: 'selection' } },
{ re: /^(?:json (?:to|into) dto|(?:java|spring|lombok|jackson) (?:dto|pojo|record|class(?:es)?)|dto|(?:make|generate|create|write|build)(?: me)? (?:an? )?(?:spring|lombok|jackson) (?:dto|pojo|class)|(?:make|generate|create|write|build) (?:an? )?(?:dto|pojo|record) (?:in|for|using) java|(?:make|turn|convert|change|write) (?:(?:this|that|it)(?: json)?(?: (?:in)?to| as| into)?(?: an?)? |(?:in)?to (?:an? )?)(?:java )?(?:dto|pojo|record))$/, route: { type: 'task', task: 'make_dto_java', needs: 'selection' } },
  { re: /^(?:json (?:to|into) (?:pojos?|dtos?)|dtos|(?:make|generate|create|write|build) (?:(?:java|spring|lombok) )?(?:dtos|pojos)|(?:make|turn|convert) (?:this|that|it)(?: json)?(?: (?:in)?to| as| into)? (?:an? )?(?:(?:java|spring|lombok) (?:class|dto|pojo|record)|pojo|dto))$/, route: { type: 'task', task: 'make_dto_java', needs: 'selection' } },
  { re: /^(?:kotlin (?:dto|data ?class)|(?:make|turn|convert) (?:this|that|it)(?: json)?(?: (?:in)?to| as| into)? (?:an? )?kotlin (?:dto|data ?class|class))$/, route: { type: 'task', task: 'make_dto_kotlin', needs: 'selection' } },
  { re: /^(?:(?:make|generate|create|write|build|give|convert)(?: me)?|turn (?:this|that|it)(?: json)? (?:in)?to)(?: (?:an?|the))? (?:(?:typescript|ts) (?:interfaces?|types?|typings|dto)|interfaces?|types|typings)(?: (?:from|for|out of|of|based on)(?: (?:this|that|it|the))?(?: json)?)?$|^(?:convert |turn )?json (?:to|into) (?:typescript|ts)(?: (?:interfaces?|types?|typings))?$|^(?:make|turn|convert) (?:this|that|it)(?: json)? (?:into|to|as) (?:an? )?(?:typescript|ts) (?:interfaces?|types?|typings)$/, route: { type: 'task', task: 'make_dto_ts', needs: 'selection' } },
{ re: /^(?:(?:make|generate|create|write|build) (?:an? )?(?:dto|interface|type) (?:in|for|using) (?:ts|typescript)|(?:make|turn|convert|change|write) (?:(?:this|that|it)(?: json)?(?: (?:in)?to| as| into)?(?: an?)? |(?:in)?to (?:an? )?)(?:ts|typescript)(?: (?:interfaces?|types?|typings))?)$/, route: { type: 'task', task: 'make_dto_ts', needs: 'selection' } },
  { re: /^(?:(?:make|generate|create|write|build|give|convert)(?: me)?|turn (?:this|that|it)(?: json)? (?:in)?to)(?: (?:an?|the))? kotlin (?:data ?class(?:es)?|dto|class(?:es)?)(?: (?:from|for|out of|of|based on)(?: (?:this|that|it|the))?(?: json)?)?$|^(?:convert |turn )?json (?:to|into) kotlin(?: (?:data ?class(?:es)?|dto|class(?:es)?))?$|^(?:make|turn|convert) (?:this|that|it)(?: json)? (?:into|to|as) (?:an? )?kotlin (?:data ?class(?:es)?|dto|class(?:es)?)$/, route: { type: 'task', task: 'make_dto_kotlin', needs: 'selection' } },
{ re: /^(?:make|generate|create|write|build) (?:an? )?(?:dto|data ?class) (?:in|for|using) kotlin$|^(?:make|turn|convert|change|write) (?:(?:this|that|it)(?: json)?(?: (?:in)?to| as| into)?(?: an?)? |(?:in)?to (?:an? )?)kotlin(?: (?:data ?class(?:es)?|dto|class(?:es)?))?$/, route: { type: 'task', task: 'make_dto_kotlin', needs: 'selection' } },
  { re: /^(?:json (?:to|into) java records?|(?:java (?:records?|classes|dtos|pojos)|(?:records?|classes)) (?:from|for|out of|of) (?:this |that |the )?json|pojo|(?:make|generate|create|write|build) (?:an? |the )?(?:dto|pojo) (?:from|for|out of|of) (?:this |that |the )(?:json|response|payload|body))$/, route: { type: 'task', task: 'make_dto_java', needs: 'selection' } },
  { re: /^(?:(?:ts|typescript) (?:interfaces?|types?|typings)|(?:(?:ts|typescript) )?(?:interfaces?|types) (?:from|for|out of|of) (?:this |that |the )?json)$/, route: { type: 'task', task: 'make_dto_ts', needs: 'selection' } },
  // Arrows ("json -> java"), "json response" wording and "model" as a word for a DTO.
  { re: /^json (?:->|=>|→) (?:java|jvm)$|^(?:(?:make|generate|create|write|build) (?:an? |the )?(?:dtos?|pojos?|records?|java (?:models?|dtos?|classes)) (?:from|for|out of|of) (?:this |that |the )?json (?:response|payload|body)|(?:create |make |generate |write )?(?:an? )?java models?(?: class(?:es)?)?(?: (?:from|for) (?:this |that |the )?json)?)$/, route: { type: 'task', task: 'make_dto_java', needs: 'selection' } },
  { re: /^json (?:->|=>|→) (?:ts|typescript)$|^(?:(?:make|generate|create|write|build) (?:an? )?)?(?:typescript|ts) types? (?:from|for|out of|of) (?:this|that|it|the json)$/, route: { type: 'task', task: 'make_dto_ts', needs: 'selection' } },
  { re: /^json (?:->|=>|→) kotlin$/, route: { type: 'task', task: 'make_dto_kotlin', needs: 'selection' } },
  { re: /^(explain|what does) (this|that|the) (error|stack ?trace|traceback|exception)( message)?( to me)?( mean)?$|^what'?s (this|that|the) error$|^what is (this|that|the) error$|^why (am i getting|do i get|did i get) (this|that|the) error$/, route: { type: 'task', task: 'explain_error', needs: 'selection' } },
  { re: /^find (the |any )?bugs?( in (this|that|it)( code)?)?$|^(are there|any) (any )?bugs( in (this|that|it)( code)?| here)?$|^what'?s wrong with (this|that) code$|^what is wrong with (this|that) code$|^is there a bug in (this|that|it)$/, route: { type: 'task', task: 'find_bug', needs: 'selection' } },
  { re: /^how (do|can|should) i fix (this|that|it)( error)?$|^(fix|how to fix) (this|that) error$/, route: { type: 'task', task: 'likely_fix', needs: 'selection' } },
  { re: /^(turn|make) (this|the) (page|article) into (study )?notes$|^(take|make) notes (on|from|of) (this|the) (page|article)$/, route: { type: 'task', task: 'page_notes' } },
  { re: /^(turn|make) (this|the) (page|article) into (a )?(check ?list|to-?do list)$|^(make|give me) a (check ?list|to-?do list) (from|of|for) (this|the) (page|article)$|^make this page a check ?list$/, route: { type: 'task', task: 'page_checklist' } },
  { re: /^(summari[sz]e|sum up) (the |these )?reviews$|^what do (people|reviewers|customers) say( (in|about) (the|these) reviews| about (this|it))?$|^are (the|these) reviews (good|any good|ok)$/, route: { type: 'task', task: 'shop_reviews' } },
  { re: /^(summari[sz]e|sum up|explain) (this|the) (page|article|web ?page|web ?site|site)( to me| for me)?$|^summari[sz]e (page|article)$|^tl;?dr (this|the) (page|article)$|^what'?s this (page|article)$|^what'?s on (this|the) page$|^what(?: is|'?s) this (?:page|article)(?: about)?$|^(give|show) me (a |the )?(quick |short )?(summary|tl;?dr) of (this|the) (page|article)$|^tell me what this page is about$/, route: { type: 'task', task: 'page_summary' } },
  { re: /^what (do|should|must) i (do|need to do|have to do)( here| on this page)$|^what am i (supposed|meant) to do( here| on this page)$/, route: { type: 'task', task: 'page_todo' } },
  { re: /^which (one )?(is|has) (the )?(highest|most) protein( one| option)?( here)?$|^what('?s| is) (the )?(highest|most) protein( option| one)?( here)?$|^(highest|most) protein( one| option)?$|^which one has the most protein$|^what has the most protein( here)?$/, route: { type: 'task', task: 'food_protein' } },
  { re: /^what('?s| is) vegetarian( here| on this menu)?$|^which (ones? )?(is|are) vegetarian( here)?$|^(any )?vegetarian (options?|ones?)( here)?$/, route: { type: 'task', task: 'food_veg' } },
  { re: /^(which (one ?(is|'s)|is) (the )?(cheapest|best (value|deal))( one| option)?|which (one )?is (the )?cheaper|what('?s| is) (the )?(cheapest|best (deal|value))( one| option)?)( here)?$/, route: { type: 'task', task: 'shop_value' } },
  { re: /^what should i (order|eat)( here)?$|^what('?s| is) the lightest( thing| option| one| dish| item)?( here| on (this|the) menu)?$|^which (one )?(is|has) the (lightest|lowest in (fat|calories)|lowest (fat|calorie)|least (fat|calories))( one| option| dish| item)?( here)?$|^what('?s| is) the (lowest|least)[ -](fat|calories?)( option| one| dish| item| thing)?( here)?$|^which (one )?has the (lowest|least|fewest) (fat|calories)( here)?$/, route: { type: 'task', task: 'food_lightest' } },
  { re: /^(quiz me|test me)( on this( page)?)?$/, route: { type: 'task', task: 'quiz' } },
  { re: /^(what have i found|summari[sz]e my notes)$/, route: { type: 'task', task: 'research_found' } },
  { re: /^(?:(?:turn on |start )focus(?: mode)?(?: on)?|focus mode(?: on)?)$|^go to sleep$|^((turn|switch) on |enable )?(do not|don'?t) disturb( me| mode)?$/, route: { type: 'toggle', key: 'focus', value: true } },
  { re: /^(turn off |stop |exit |disable |end |leave )focus( mode)?$|^un-?focus$|^(turn )?focus (mode )?off$|^wake up$/, route: { type: 'toggle', key: 'focus', value: false } },
  { re: /^((turn|switch) on |enable )?priv(acy|ate) mode( on)?$|^(turn|switch) priv(acy|ate) mode on$|^go private$/, route: { type: 'toggle', key: 'privacy', value: true } },
  { re: /^(turn )?priv(acy|ate) mode off$|^(turn off|switch off|disable|exit|leave|end|stop) priv(acy|ate) mode$/, route: { type: 'toggle', key: 'privacy', value: false } },
  { re: /^define:? (?:the word )?(.+)$/, route: { type: 'task', task: 'define', slot: 'text' } },
];

// Numbers stay as words here ("which one is cheapest"); only commands get digits, for chrono's sake.
// Fillers and the wake phrase can come in any order ("um, hey loon, so like explain this").
const LEAD_IN = /^(?:(?:(?:hey |ok |okay )?loon|um+|uh+|er+|hmm+|so|well|like|just|actually)[,\s]+)+/i;

function normalize(transcript) {
  return transcript
    .toLowerCase()
    .replace(LEAD_IN, '')
    .replace(/^((please|pls|plz|can you|can u|could you|could u|would you|will you|like|just)[,\s]+)+/, '')
    .replace(/ & /g, ' and ')
    .replace(/[,.!?]+|\p{Extended_Pictographic}/gu, ' ')
    .replace(/\s{2,}/g, ' ')
    .trim()
    .replace(/(\s+(please|pls|plz|loon|thanks|thank you|thx|lol))+$/, '');
}

// → { type: 'stop' } | { type: 'yes' } | { type: 'no' } | { type: 'task', task, text? } | { type: 'toggle', key, value }
//   | { type: 'command', command } | { type: 'question', text } | { type: 'empty' }
function route(transcript, { awaitingConfirmation = false, speaking = false } = {}) {
  const text = normalize(transcript || '');
  if (!text) return { type: 'empty' };
  if ((speaking || awaitingConfirmation) && (STOP.test(text) || HOLD.test(text))) return { type: 'stop' };
  if (awaitingConfirmation) {
    if (YES.test(text)) return { type: 'yes' };
    if (NO.test(text)) return { type: 'no' };
  }
  if (STOP.test(text)) return { type: 'stop' };
  // "the selected text" and "what I highlighted" are "this"; "simplify this paragraph" means the same as "simplify this"; the selection is what gets edited.
  const key = text.replace(/\b(?:(?:the|my) )?(?:selected|highlighted)(?: (?:text|words?|sentence|paragraph|passage|part|bit))?\b|\bwhat i (?:selected|highlighted)\b|\b(?:the|my) (?:selection|highlight)\b/g, 'this').replace(/\b(this|that) (paragraph|sentence|text|passage|message|email|section|selection)\b/g, '$1').replace(/\ba (lot|ton) (shorter|simpler)\b/, '$2').replace(/^(?:just )?(?:slightly|somewhat|a (?:little|bit)) (?=shorter|warmer|longer|punchier|friendlier|more )/, '').replace(/^(?:(?:give|show|get) me |can i (?:get|have) |i (?:want|need) )?(?:a |the )(shorter|simpler|longer|punchier|warmer|more (?:formal|professional|casual)) version(?: of (?:this|that|it))?$/, 'make this $1').replace(/\bprof+es+ional(ly)?\b/, 'professional$1').replace(/ for (work|my boss|an email|email)$/, '').replace(/ (friend\w*|warm\w*|nice\w*|polite\w*|formal\w*|professional|casual|informal|relaxed) (way|manner)$/, ' $1 tone').replace(/ in (a )?(simple|plain|easy)( english| words| terms| language)?$/, ' simply');
  for (const { re, route: r } of TEMPLATES) {
    const m = key.match(re);
    if (m) return r.slot ? { ...r, text: m[1] } : { ...r };
  }
  const spoken = transcript.replace(LEAD_IN, '');
  const command = parseCommand(normalizeSpoken(spoken));
  if (command) return { type: 'command', command };
  return { type: 'question', text: spoken.trim() };
}

// The task a typed ask means when it is a fixed edit of the selection ("fix my grammar", "make it shorter"), else null.
// The edit then runs as the chip would, with its code and cache tiers, instead of as a free question to the model.
// A bare "fix this" is a grammar fix on prose, but on a stack trace or code it means fixing the error or the bug.
const FIX_FOR_KIND = { stacktrace: 'likely_fix', code: 'find_bug' };
function selectionTask(text, kind) {
  const r = route(text);
  if (r.type !== 'task' || r.needs !== 'selection') return null;
  const bare = /^(fix|correct) (this|that|it)\b/.test(normalize(text));
  return r.task === 'fix_grammar' && bare && FIX_FOR_KIND[kind] ? FIX_FOR_KIND[kind] : r.task;
}

// Wake phrase check for the opt-in "Hey Loon" mode (the isair/jarvis approach: keyword in a short transcript).
// STT sometimes hears "Loon" as a homophone, so a few are accepted; anything else is discarded unheard.
const WAKE = /^\s*(?:(?:hey|hi|ok|okay)[,\s]+)?(?:loon|lune|loom|lewn|luna)\b[,.!?\s]*/i;
function wakePhrase(transcript) {
  const m = (transcript || '').match(WAKE);
  if (!m) return null;
  return { rest: transcript.slice(m[0].length).trim() };
}

// A full stop after these (or after a single letter, as in U.S. and e.g.) does not end a sentence.
const ABBREVIATION = /(?:^|[\s.])(?:Mr|Mrs|Ms|Dr|Prof|St|vs|etc|approx|[A-Za-z])\.$/;

// Splits streamed model text into sentences for sentence-by-sentence speech (GLaDOS / HA voice chapter 11).
function createSentenceSplitter(onSentence) {
  let buffer = '';
  return {
    push(chunk) {
      buffer += chunk;
      const re = /[.!?]+\s+/g;
      let m;
      let start = 0;
      while ((m = re.exec(buffer))) {
        const end = m.index + m[0].length;
        const sentence = buffer.slice(start, m.index + m[0].trimEnd().length);
        if (ABBREVIATION.test(sentence) || end >= buffer.length) continue;
        start = end;
        if (sentence.trim()) onSentence(sentence.trim());
      }
      buffer = buffer.slice(start);
    },
    flush() {
      if (buffer.trim()) onSentence(buffer.trim());
      buffer = '';
    },
  };
}

// What is worth saying aloud: prose only (no tables, code or lists), at most two sentences.
function speakable(markdown, maxSentences = 2) {
  const prose = markdown
    .replace(/```[\s\S]*?```/g, ' ')
    .split('\n')
    .filter((l) => !/^\s*(\||>|[-*•]\s|\d+\.\s|#)/.test(l))
    .join(' ')
    .replace(/\]\(https?:\/\/[^)\s]*\)/g, '')
    .replace(/[*_`[\]]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  const sentences = [];
  for (const part of prose.split(/(?<=[.!?])\s+/)) {
    if (sentences.length && ABBREVIATION.test(sentences[sentences.length - 1])) sentences[sentences.length - 1] += ` ${part}`;
    else if (part) sentences.push(part);
  }
  return { text: sentences.slice(0, maxSentences).map((x) => x.trim()).join(' '), truncated: sentences.length > maxSentences || prose.length < markdown.trim().length * 0.6 };
}

module.exports = { route, selectionTask, normalize, createSentenceSplitter, speakable, wakePhrase, TEMPLATES };
