// Selection kinds (DESIGN.md §3.2): decides which chips the bubble offers. Plain code, no model.
// Shared by the content script and the unit tests.
(function (root) {
  const STACK_TRACE = [
    /^\s*at [\w$.<>]+\(.*:\d+\)/m, // Java / Kotlin
    /^\s*at .+ \(.*:\d+:\d+\)/m, // JavaScript
    /Traceback \(most recent call last\)/, // Python
    /^\s*File ".+", line \d+/m,
    /\b\w+(Error|Exception)\b[:\s].{3,}/,
    /^\s*(Uncaught\s+)?(Error|Exception): \S/, // a bare "Error: ..." line
    /^\s*panic: /m, // Go
    /^npm ERR!/m,
    /\bSegmentation fault\b|: command not found\b/,
    /^\s*Exception in thread\b/m, // Java crash line
    /^\s*(fatal|error|FATAL|ERROR)(\[E\d+\])?: \S/m, // git, rustc (with its E0382 style code), gcc and database error lines
  ];

  // Short error lines with no trace around them: Node system error codes, HTTP status lines, build and test failures, a lone stack frame, TypeScript and browser console messages
  const ERROR_LINE = /\berror TS\d+:|\bFATAL EXCEPTION\b|\bCannot (read|set) propert(y|ies) of (undefined|null)\b|\bis not (defined|a function)\b|\bpanicked at \S|\bE(RESOLVE|LIFECYCLE|CONNREFUSED|CONNRESET|NOENT|ADDRINUSE|ACCES|PERM|TIMEDOUT|NOTFOUND|XIST)\b|\bexit(ed)? (with )?(code|status) [1-9]\d*\b|\bBUILD (FAILURE|FAILED)\b|^\s*FAILED \S+::|\bFailed to compile\b|^\s*Module not found: Error\b|\bCannot find module '|blocked by CORS policy|\bshould have a unique "key" prop\b|^\s*Failed to load resource: the server responded|^\s*\[ERROR\] Failed to execute goal|^\s*Hydration failed\b|\bUnhandled (Promise Rejection|rejection)\b|\bCould not find a version that satisfies\b|\bCompilation error\b|^\s*(zsh|bash|sh|fish): (.+: )?(permission denied|no such file or directory|command not found)|^\s*dyld: |^\s*Permission denied \(publickey|\bAccess denied for user\b|\bnet::ERR_[A-Z_]+|\b(CrashLoopBackOff|ImagePullBackOff|OOMKilled)\b|^\s*!?\s*\[rejected\]|^\s*CONFLICT \(|\bCERTIFICATE_VERIFY_FAILED\b|\bcertificate signed by unknown authority\b|^\s*Failed to fetch\s*$|\bundefined reference to\b|\bNo such file or directory\b|^\s*ssh: connect to host\b|^\s*at [\w$.<>]+\(.*:\d+\)\s*$|^\s*at .+ \(.*:\d+:\d+\)\s*$|^\s*HTTP [45]\d\d\s*$|^\s*(HTTP\/[\d.]+ |HTTP )?[45]\d\d (Bad Request|Unauthorized|Forbidden|Not Found|Too Many Requests|Internal Server Error|Bad Gateway|Service Unavailable|Gateway Timeout)\s*$/i;

  // Whole selections that are a known error message with no other words around it
  const ERROR_PHRASE = /^\s*(Traceback|(Connection|Read) (refused|reset by peer|timed out)|Out of memory|Killed(: \d+)?|Permission denied|Access is denied|No module named \S+|Cannot find symbol|(zsh: )?command not found: \S+|Error [45]\d\d|ERR_[A-Z][A-Z_]{3,}|FAIL \S+\.(test|spec)\.\S+)[.!]?\s*$/i;

  // A bare exception class name such as "NullPointerException" or "java.lang.IllegalStateException"
  const ERROR_NAME = /^[A-Za-z_][\w.]*[a-z](Error|Exception)$/;

  function looksLikeJson(text) {
    const t = text.trim();
    if (!/^[[{]/.test(t) || t.length < 2) return false;
    if (/^\[\d+\]$/.test(t)) return false; // a citation marker such as [1], not data
    try {
      JSON.parse(t);
      return true;
    } catch {
      return false;
    }
  }

  function looksLikeCode(text, { monospace } = {}) {
    const symbols = (text.match(/[{}();=<>[\]]/g) || []).length;
    const density = symbols / Math.max(text.length, 1);
    const keywords = /\b(function|const|let|var|return|class|def|import|public|private|static|void|if|else|for|while)\b/.test(text);
    if (monospace && (text.includes('\n') || density > 0.03 || keywords)) return true;
    return density > 0.06 && (keywords || text.includes('\n'));
  }

  const SQL = /^\s*(select\s+(distinct\s+)?(\*|[\w.()*`"]+(\s+as\s+\w+)?(\s*,\s*[\w.()*`"]+(\s+as\s+\w+)?)*)\s+from\s+\S|insert\s+into\b|update\s+\w+\s+set\b|delete\s+from\b|create\s+table\b)/i;
  // A known tool followed by a flag, a path or a subcommand, so "git is great" stays prose
  const SHELL = /^\s*(export\s+[A-Za-z_]\w*=\S|\.\/[\w.-]+(\s|$)|([$>%]\s+)?(sudo\s+)?(git|npm|npx|yarn|pnpm|docker|kubectl|apt|apt-get|brew|pip3?|curl|wget|ssh|chmod|chown|rm|cp|mv|mkdir|touch|cat|echo|kill|head|tail|nano|vim|ruby|ls|cd|grep|tar|nvm|uvicorn|mvn|gradle|cargo|go|make|python3?|node|java)\s+([-+]\S|\S*[/~]\S*|\S*\w\.\w\S*|\.{1,2}(\s|$)|(install|i|ci|run|add|remove|commit|push|pull|clone|checkout|status|build|update|start|test|init|up|down|exec|get|apply|clean|compile|package|rebase|merge|log|diff|reset|stash|branch|fetch|restore|switch|compose|ps|logs|describe|delete|create|config)\b))/;

  // One-line import and include statements have too few symbols for the density check
  const IMPORT = /^\s*(import\s+[\w{*][^\n]*\sfrom\s+['"]|import\s+[\w.]+(\.\*)?;|from\s+[\w.]+\s+import\s+\w|#include\s*[<"]|using\s+[\w.]+;|package\s+[\w.]+;)/;

  // Short snippets have too few symbols for the density check, so "console.log('hi')" and "x += 1" would get Define. Java annotations are listed by name so an @Sarah mention is not code
  const SNIPPET = /^[\w$.]+\(.*\);?$|^(GET|POST|PUT|PATCH|DELETE|HEAD|OPTIONS) \/\S*$|^[a-z_$][\w$.[\]]*\s*([-+*\/%|&^]|\*\*|\?\?|\|\|)?={1,3}\s*\S|=>|^[A-Z]\w*<[\w<>,.?\s\[\]]+>$|^\s*(pub\s+)?fn\s+\w+\s*\(|^<\/?[a-z][\w-]*(\s[^<>]*)?\/?>$|^@(Autowired|Override|Bean|Component|Service|Repository|Controller|RestController|Configuration|Entity|Test|Transactional|Data|Getter|Setter|Builder|RequestMapping|GetMapping|PostMapping|PathVariable|RequestBody|SpringBootApplication)\b|^@[A-Z]\w*\(.*\)$|^(public|private|protected)\s.*\b(static|final|void|class|interface|abstract)\b/;

  function looksLikeCommand(text) {
    const lines = text.split('\n').filter((l) => l.trim());
    return lines.length > 0 && (SQL.test(text) || lines.every((l) => SHELL.test(l) || IMPORT.test(l)))
      || (lines.length === 1 && SNIPPET.test(text.trim()));
  }

  // Whole selections that are not a word to look up: a URL, an email address, a file path or name, a bare web address, a version, a colour, a clock time, an @mention, a #hashtag or a Latin abbreviation such as e.g., a language such as C++ or C#, a fiscal period such as Q3 2025, a sum or equation such as a + b or x ≥ 5, a lettered marker such as (a)
  const NOT_A_WORD = /^(https?:\/\/|www\.)\S+$|^[^\s@]+@[^\s@]+\.\w+$|^(~|[A-Za-z]:\\|\.{0,2}\/)\S*[\/\\]\S*$|^[\w.-]+(\/[\w.-]+)*\/[\w-]+\.\w{1,5}(:\d+){0,2}$|^(isbn(-1[03])?:?\s*)?\d[\d-]{8,}[\dx]$|^(localhost|[\w-]+(\.[\w-]+)*\.(com|org|net|io|dev|app|ai|co|edu|gov|uk|de|fr|in|ca|au|me|tv|info|xyz))(:\d+)?(\/\S*)?$|^v\d+(\.\d+)*$|^#[0-9a-f]{3,8}$|^[@#]\w+$|^(e\.g|i\.e|vs|etc|cf|viz)\.?$|^\d{1,2}:\d{2}(:\d{2})?\s*([ap]\.?m\.?)?$|^[\w.-]+\.(md|txt|pdf|json|ya?ml|csv|png|jpe?g|gif|zip|docx?|xlsx?|pptx?|[cm]js|jsx|tsx?|py|java|kt|go|rs|rb|php|html?|css|scss|sql|sh|xml|gradle|toml)(:\d+){0,2}$|^[a-z]\+\+$|^[a-z]#$|^(q[1-4]|h[12]|fy)\s*'?\d{2,4}$|\s[+*\/≠≥≤<>×÷^−]\s|^\(\w\)$|^\w[²³]$/i;

  // A date such as "Jan 5, 2025" and a number with its unit such as "10 kg" or "2 hours ago"
  const DATE_OR_AMOUNT = /^(jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\.?\s+(\d{1,2}(st|nd|rd|th)?(,?\s+\d{4})?|\d{4})$|^\d{1,2}(st|nd|rd|th)?\s+(jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\.?(,?\s+\d{4})?$|^\d[\d.,]*\s*[^\s\d]+(\s+[^\s\d]+)?$|^[$€£¥₹]\s?\d[\d.,]*(\s*[a-z]{3})?(\/(mo|month|yr|year|wk|week|day|hr|hour|person|night)|\s*(\/|per|each|a)\s*(lb|kg|oz|g|l|ml|unit|item|pack|dozen))?$|^(sections?|figs?\.?|figures?|tables?|chapters?|pages?|pp?\.|steps?|lines?|appendix|§)\s*[\dA-Z][\w.-]*$|^(jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\.?\s+\d{1,2}\s*[-–]\s*\d{1,2}$|^(ctrl|cmd|alt|shift|opt|option|control)\s*\+\s*\S+(\s*\+\s*\S+)*$/i;

  // Code identifiers have no dictionary entry: getUserById, SpringBootApplication (three humps, so PayPal and YouTube stay brands), some_variable_name, MAX_RETRY_COUNT, __init__, --force. A one-letter prefix (iPhone, eBay) is a brand
  const IDENTIFIER = /^(__\w+__|--[a-z][\w-]*|-[a-zA-Z]|[a-z]{2,}[A-Z][a-z0-9]+\w*|[a-z][a-z0-9]*(_[a-z0-9]+)+|[A-Z][A-Z0-9]*(_[A-Z0-9]+)+|[A-Z][a-z0-9]+([A-Z][a-z0-9]+){2,})$/;

  // Question openers: "what is this" without the question mark is still a question, not a word
  const QUESTION_OPENER = /^((what|why|how|who|where|when|which|whats|what's|wtf|wth)\s+\S+|(is|are|was|were|can|could|do|does|did|should|will|would|has|have|isn't|aren't|wasn't|weren't|can't|couldn't|don't|doesn't|didn't|shouldn't|won't|wouldn't|hasn't|haven't)\s+(it|this|that|there|these|those|they|he|she|i|you|u|we)\b|(explain|summari[sz]e|simplify|translate|define)\s+(this|that|it|pls|plz|please)\b)/i;

  function classifySelection(text, { editable = false, monospace = false } = {}) {
    const t = text.trim();
    if (editable) return 'editable';
    if (looksLikeJson(t)) return 'json';
    if (STACK_TRACE.some((re) => re.test(t)) && (t.includes('\n') || /(error|exception|ERR!|fault|not found|fatal|traceback)/i.test(t))) return 'stacktrace';
    if (ERROR_LINE.test(t) || ERROR_NAME.test(t) || ERROR_PHRASE.test(t)) return 'stacktrace';
    if (looksLikeCode(t, { monospace }) || looksLikeCommand(t) || IDENTIFIER.test(t)) return 'code';
    // CJK text has no spaces, so count roughly one word per two characters
    const cjk = (t.match(/[\u3040-\u30ff\u3400-\u9fff\uac00-\ud7af]/g) || []).length;
    const words = t.split(/\s+/).filter(Boolean);
    const wordCount = cjk > 0 ? words.length + Math.floor(cjk / 2) : words.length;
    // A short question such as "What is this?" is not a word to define
    // A few words ending in a full stop, such as "this is confusing.", are a sentence too
    const isQuestion = words.length > 1 && (/\?$|^¿/.test(t) || QUESTION_OPENER.test(t) || /[.!]$/.test(t));
    // Prices, dates, emoji, links and paths have no dictionary entry, so they get Explain instead of Define
    const lookup = /\p{L}/u.test(t) && !NOT_A_WORD.test(t) && !DATE_OR_AMOUNT.test(t);
    if (wordCount <= 3 && !isQuestion && lookup) return 'word';
    if (wordCount <= 3 && !isQuestion) return 'sentence';
    const sentences = (t.replace(/\.{2,}|…/g, ' ').replace(/\b(?:mr|mrs|ms|dr|prof|st|vs|etc)\.|\b[ap]\.m\.|\b(?:e\.g|i\.e)\./gi, ' ').match(/[.!?](\s|$)|[。！？]/g) || []).length;
    if (sentences <= 1 && t.length < 260) return 'sentence';
    return 'paragraph';
  }

  const api = { classifySelection };
  root.LoonClassify = api;
  if (typeof module !== 'undefined') module.exports = api;
})(globalThis);
