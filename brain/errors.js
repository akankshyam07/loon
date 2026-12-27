// Developer Cat errors (DESIGN.md §3.8): a curated table answers common errors instantly; everything else goes to
// the model once and is cached by a normalized fingerprint (the way Sentry groups events).
const crypto = require('crypto');

// The line that names the error: Python puts it last, most other runtimes first.
function headline(text) {
  const lines = text.split('\n').map((l) => l.trim()).filter(Boolean);
  if (/Traceback \(most recent call last\)/.test(text)) return lines.reverse().find((l) => /\w+(Error|Exception|Warning):?/.test(l)) || lines[0];
  return lines.find((l) => /(Error|Exception|error:|ERR!|panic:|fatal:|failed)/i.test(l)) || lines[0] || '';
}

// Strips everything that varies between occurrences so the same error always hashes the same.
function fingerprint(text) {
  const normalized = headline(text)
    .replace(/(["'`]).*?\1/g, '"_"')
    .replace(/(?:[A-Za-z]:)?(?:[/\\][\w.@-]+)+/g, '<path>')
    .replace(/https?:\/\/\S+/g, '<url>')
    .replace(/\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/gi, '<uuid>')
    .replace(/0x[0-9a-f]+/gi, '<hex>')
    .replace(/\d+/g, '<n>')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
  return { normalized, hash: crypto.createHash('sha256').update(normalized).digest('hex').slice(0, 16) };
}

// A status code, not a line number like app.js:404:3 or "line 500".
const status = (code) => `(?<![:.\\d]|line )\\b${code}\\b(?!:\\d)`;

const KNOWN = [
  {
    match: /bad interpreter|\^M|\$'\\r': command not found/,
    title: 'Windows line endings in a script',
    explain: 'The script was saved with Windows (CRLF) line endings, so the shell reads a stray carriage return as part of the first line or of each command. The "No such file or directory" is about `/bin/bash^M`, not your script.',
    fix: ['Convert the file: `sed -i \'s/\\r$//\' script.sh` (on macOS `sed -i \'\' \'s/\\r$//\' script.sh`) or `dos2unix script.sh`.', 'In git, set `* text=auto eol=lf` for shell scripts in `.gitattributes` so it does not come back.'],
  },
  {
    match: /NullPointerException/,
    title: 'NullPointerException (Java)',
    explain: 'Code used a variable that was `null` as if it held an object (called a method, read a field, unboxed it).',
    fix: ['Look at the first `at` line from *your* package: that line dereferences something null.', 'Find where that value is set and why it can be missing.', 'Guard with a null check, `Optional`, or fail early with `Objects.requireNonNull(x, "why")`.'],
  },
  {
    match: /ClassNotFoundException|NoClassDefFoundError/,
    title: 'Class not found (Java)',
    explain: 'A class was available at compile time but not on the classpath at runtime.',
    fix: ['Check the dependency is in the runtime scope (not `provided`/`test`).', 'Rebuild cleanly (`mvn clean package` / `gradle clean build`).', 'Look for version conflicts: `mvn dependency:tree`.'],
  },
  {
    match: /NoSuchBeanDefinitionException|No qualifying bean of type|required a bean of type .* that could not be found/,
    title: 'Spring can’t find a bean',
    explain: 'Spring was asked to inject a type, but no bean of that type is registered.',
    fix: ['Annotate the class (`@Service`, `@Component`, `@Repository`) or declare a `@Bean`.', 'Make sure its package is under your `@SpringBootApplication` package (component scan).', 'If there are several candidates, pick one with `@Qualifier` or `@Primary`.'],
  },
  {
    match: /BeanCurrentlyInCreationException|circular reference|The dependencies of some of the beans .* form a cycle/i,
    title: 'Circular dependency (Spring)',
    explain: 'Two or more beans depend on each other, so Spring can’t build either first.',
    fix: ['Move the shared logic into a third bean.', 'Inject one side lazily (`@Lazy`) as a last resort.'],
  },
  {
    match: /UnsatisfiedDependencyException|BeanCreationException|Failed to load ApplicationContext/,
    title: 'Spring couldn’t build a bean',
    explain: 'The app failed to start because a bean could not be created. The real cause is in the last `Caused by:` line.',
    fix: ['Scroll to the bottom `Caused by:` and read that one, the top lines only say "creation failed".', 'Typical causes are a missing bean, a bad property in `application.properties`, or a database that is not reachable.'],
  },
  {
    match: /HttpMessageNotReadableException|MismatchedInputException|JsonParseException|JsonMappingException|InvalidFormatException/,
    title: 'Request body can’t be read (400)',
    explain: 'Spring could not turn the JSON body into your DTO. It is malformed, has the wrong type for a field, or the body is missing.',
    fix: ['Compare the JSON with the DTO field names and types (a string sent for a number, or a bad date format).', 'Make sure the DTO has a default constructor or Jackson annotations, and the client sends `Content-Type: application/json`.'],
  },
  {
    match: /OutOfMemoryError/,
    title: 'OutOfMemoryError (Java)',
    explain: 'The JVM ran out of heap (or metaspace).',
    fix: ['Check for a collection that grows forever or a huge query result.', 'Take a heap dump (`-XX:+HeapDumpOnOutOfMemoryError`) and inspect it.', 'Only then raise `-Xmx`.'],
  },
  {
    match: /ConcurrentModificationException/,
    title: 'ConcurrentModificationException',
    explain: 'A collection was modified while being iterated.',
    fix: ['Use `iterator.remove()` or `removeIf(...)` instead of removing inside a for-each.', 'Collect changes and apply them after the loop.'],
  },
  {
    match: /Cannot read propert(y|ies)( '[^']*')? of (undefined|null)|undefined is not an object/,
    title: 'Reading a property of undefined (JavaScript)',
    explain: 'Code accessed `.something` on a value that is `undefined` or `null`.',
    fix: ['Find the variable before the dot on the reported line.', 'Check the data actually arrived (API response, props, async timing).', 'Use optional chaining `a?.b` where missing data is legitimate.'],
  },
  {
    match: /is not a function/,
    title: '"… is not a function" (JavaScript)',
    explain: 'Code called something that isn’t a function: often a wrong import, a typo, or a value that is undefined.',
    fix: ['Log the value right before the call.', 'Check default vs named imports (`import x` vs `import { x }`).'],
  },
  {
    match: /Assignment to constant variable/,
    title: 'Assignment to a const (JavaScript)',
    explain: 'The code gave a new value to a variable declared with `const`. A `const` name cannot be pointed at something else, though an object or array it holds can still be changed.',
    fix: ['Declare it with `let` if it really needs a new value.', 'Or change the contents instead (`arr.push(x)`, `obj.key = v`) and keep the `const`.', 'Check you did not mean to compare with `===` instead of assigning with `=`.'],
  },
  {
    match: /ReferenceError: [\w$]+ is not defined/,
    title: 'ReferenceError: not defined',
    explain: 'A variable name is used that doesn’t exist in this scope.',
    fix: ['Check spelling and imports.', 'In ES modules, globals like `require` or `__dirname` don’t exist.', 'For `$` or another library global, check the script tag or import loads before this code runs.'],
  },
  {
    match: /\bTS(?:2531|2532|2533|18047|18048|18049)\b|(?:Object|\w+|'[^']+') is possibly '?(?:null|undefined)/,
    title: 'Possibly null or undefined (TypeScript)',
    explain: 'TypeScript cannot prove this value is set, so it will not let you read a property of it or call it.',
    fix: ['Check first: `if (x) { … }` or `x?.prop` for optional access.', 'Give it a default with `x ?? fallback`.', 'Only if you are sure it is set, assert it with `x!` (it hides the check, it does not add one).'],
  },
  {
    match: /TS2307|Cannot find module '[^']+' or its corresponding type declarations/,
    title: 'TypeScript can’t find that module',
    explain: 'The compiler cannot resolve the import, or it found the package but has no type declarations for it.',
    fix: ['For a relative import, check the path and file name.', 'For a package, run `npm install` and add its types with `npm i -D @types/<name>` if it has none.', 'Check `include`, `baseUrl` and `paths` in tsconfig.json.'],
  },
  {
    match: /Cannot use import statement outside a module|require is not defined in ES module scope|exports is not defined in ES module scope|Unexpected token 'export'/,
    title: 'ES modules and CommonJS mixed up (JavaScript)',
    explain: 'The file uses `import`/`export` but Node or the browser is treating it as a plain script, or the other way round.',
    fix: ['In Node, add `"type": "module"` to package.json or rename the file to `.mjs`.', 'In a browser, load the script with `<script type="module">`.', 'If the project is CommonJS, use `require` and `module.exports` instead.'],
  },
  {
    match: /Cannot find module|MODULE_NOT_FOUND|ERR_MODULE_NOT_FOUND|Module not found: (Error: )?Can't resolve/i,
    title: 'Module not found (Node)',
    explain: 'Node couldn’t resolve an import: the package isn’t installed, or the path is wrong.',
    fix: ['Run `npm install` (check it’s in package.json).', 'For relative imports, check the path and file extension (ESM needs `.js`).'],
  },
  {
    match: /EADDRINUSE|Address already in use|Port \d+ (was |is )?already in use|port is already allocated/i,
    title: 'Port already in use',
    explain: 'Another process is already listening on that port.',
    fix: ['Find it: `lsof -i :PORT`.', 'Stop that process, or run yours on a different port.'],
  },
  {
    match: /ECONNREFUSED|ERR_CONNECTION_REFUSED|Failed to connect to .* Connection refused|Connection refused/,
    title: 'Connection refused',
    explain: 'Nothing is listening at that host and port (the server is down, or the address is wrong).',
    fix: ['Check the service is running.', 'Check host/port, and `localhost` vs a container name inside Docker.'],
  },
  {
    match: /ENOENT/,
    title: 'ENOENT: file not found',
    explain: 'A file or directory path doesn’t exist.',
    fix: ['Print the absolute path being used.', 'Paths are relative to the working directory, not the script, unless you use `__dirname`.'],
  },
  {
    match: /EACCES|permission denied(?! \(publickey| while trying to connect to the Docker)/i,
    title: 'Permission denied',
    explain: 'The process isn’t allowed to read, write, or execute that path or port.',
    fix: ['Check file ownership/permissions (`ls -l`).', 'Avoid `sudo npm install -g`; fix npm’s prefix instead.', 'Ports below 1024 need privileges: use a higher port.'],
  },
  {
    match: /ValueError: invalid literal|NumberFormatException/,
    title: 'Text isn’t a number',
    explain: 'Code tried to turn text into a number, but the text (often empty, or with spaces or commas) isn’t one.',
    fix: ['Print the exact value, with quotes, right before the conversion.', 'Strip whitespace and handle empty input first.', 'Wrap the conversion in try/except (or try/catch) when user input is involved.'],
  },
  {
    match: /ZeroDivisionError|ArithmeticException: \/ by zero/,
    title: 'Division by zero',
    explain: 'Code divided a number by zero.',
    fix: ['Check the divisor on the reported line, it is often an empty list length or a count that never got set.', 'Guard with `if divisor:` before dividing.'],
  },
  {
    match: /syntax error near unexpected token/,
    title: 'Shell syntax error',
    explain: 'The shell hit a word where the script structure said something else should come. The token in the message is where it gave up, the real mistake is usually just before it.',
    fix: ['Look at the line before the one reported for a missing `then`, `do`, `fi`, `done` or closing quote.', 'If the file came from Windows, strip carriage returns with `sed -i \'s/\\r$//\' script.sh`.', 'Run `bash -n script.sh` to check syntax without running it.'],
  },
  {
    match: /\bAssertionError\b/,
    title: 'Assertion failed',
    explain: 'A check in your code or a test said something must be true, and it was not. The error is the test doing its job, the bug is in what it checked.',
    fix: ['Read the line after `AssertionError` or the `expected` and `actual` values, they show what differed.', 'Decide whether the code or the expectation is wrong.', 'Print or log the value just before the assert to see what it really held.'],
  },
  {
    match: /RecursionError|StackOverflowError|Maximum call stack size exceeded/,
    title: 'Infinite recursion',
    explain: 'A function kept calling itself until the call stack ran out.',
    fix: ['Check the base case really stops the recursion.', 'Make sure each call moves closer to it (a smaller input).', 'For very deep data, loop with your own stack instead.'],
  },
  {
    match: /^(?!.*authentication failed)(?=.*connection to server (on socket|at) .*failed)/is,
    title: 'Postgres connection failed',
    explain: 'psql could not reach a Postgres server, so it is not running, or it listens somewhere other than where the client looks.',
    fix: ['Start the server (`brew services start postgresql`, `sudo systemctl start postgresql` or your Docker container).', 'Pass the host and port explicitly: `psql -h localhost -p 5432`.', 'If the message mentions a socket path, the server may be using a different socket directory.'],
  },
  {
    match: /container name .* is already in use/i,
    title: 'Docker container name already in use',
    explain: 'A container with that name exists already, running or stopped, so Docker will not create a second one.',
    fix: ['See it with `docker ps -a`.', 'Remove it with `docker rm -f <name>`, or start the old one with `docker start <name>`.', 'Or pick another name with `--name`, or add `--rm` so it cleans up after itself.'],
  },
  {
    match: /ssh: connect to host .*(Connection timed out|Operation timed out)/i,
    title: 'SSH connection timed out',
    explain: 'The host did not answer on that port, so a firewall, a wrong address or a sleeping server is dropping the traffic.',
    fix: ['Check the hostname or IP and the port (`ssh -p`).', 'Check the server is up and its firewall or security group allows port 22 from your address.', 'Try another network or turn off the VPN, then run `ssh -v` for detail.'],
  },
  {
    match: /linker `?cc`? not found/,
    title: 'C linker missing (Rust)',
    explain: 'Rust needs a C compiler to link the final program, and there is none on this machine. The "No such file" note is about that missing tool, not your code.',
    fix: ['On macOS run `xcode-select --install`.', 'On Debian or Ubuntu run `sudo apt install build-essential`.', 'Open a new terminal afterwards and run the build again.'],
  },
  {
    match: /gyp ERR! find Python|Could not find any Python installation/,
    title: 'node-gyp can’t find Python',
    explain: 'A package has native code that must be compiled, and the build tool (node-gyp) needs Python 3 to do it.',
    fix: ['Install Python 3 (`brew install python`) and open a new terminal.', 'Point npm at it with `npm config set python /path/to/python3`.', 'Check the package for a newer version that ships prebuilt binaries, so nothing has to compile.'],
  },
  {
    match: /FileNotFoundError|No such file or directory/,
    title: 'File not found',
    explain: 'The path doesn’t exist from where the program is running.',
    fix: ['Print the absolute path being opened (`os.path.abspath(path)`).', 'Relative paths depend on the working directory, not the script’s folder.', 'Check spelling and the file extension.'],
  },
  {
    match: /Cannot set propert(y|ies)( '[^']*')? of (undefined|null)/,
    title: 'Setting a property of null (JavaScript)',
    explain: 'Code assigned to `.something` on a value that is `undefined` or `null`. With `innerHTML` it usually means the element wasn’t found.',
    fix: ['Check `document.querySelector(...)` really returned an element.', 'Run the script after the page has loaded (`defer` or `DOMContentLoaded`).'],
  },
  {
    match: /: command not found|command not found:|\bsh: (?:\d+: )?[^\s:]+: not found|is not recognized as the name of a cmdlet|is not recognized as an internal or external command/,
    title: 'Command not found',
    explain: 'The shell can’t find a program with that name: it isn’t installed, or isn’t on your PATH.',
    fix: ['Check the spelling.', 'Install it (`brew install <name>` on macOS).', 'Tools like nvm or conda need their init lines in `~/.zshrc`, then open a new terminal.'],
  },
  {
    match: /Permission denied \(publickey/i,
    title: 'SSH key rejected',
    explain: 'The server did not accept any SSH key your machine offered, so git or ssh could not log in.',
    fix: ['Check a key exists and is loaded: `ssh-add -l` (add one with `ssh-add ~/.ssh/id_ed25519`).', 'Make sure the public key is added to GitHub, GitLab or the server.', 'Run `ssh -T git@github.com` (or your host) to test, and add `-v` to see which keys it tries.', 'If the remote URL is https, `git remote -v` shows it; switch it with `git remote set-url` if you meant to use SSH.'],
  },
  {
    match: /npm (?:ERR!|error) (?:code E404|404)/,
    title: 'npm package not found',
    explain: 'The npm registry has no package with that name or version, or you have no access to it. This is not a web page 404.',
    fix: ['Check the package name and version for typos (`npm view <name> versions`).', 'For a private or scoped package, log in with `npm login` and check the registry in `.npmrc`.'],
  },
  {
    match: /ENOSPC.*(?:file watchers|inotify)|inotify.*(?:limit|watch)/i,
    title: 'Too many file watchers (Linux)',
    explain: 'Your dev server or editor tried to watch more files than the system allows. The disk is not full.',
    fix: ['Raise the limit: `echo fs.inotify.max_user_watches=524288 | sudo tee -a /etc/sysctl.conf && sudo sysctl -p`.', 'Or ignore `node_modules` and build folders in the watcher config.'],
  },
  {
    match: /ERESOLVE/,
    title: 'npm dependency conflict',
    explain: 'Two packages need versions of a dependency that cannot both be installed. The lines under ERESOLVE name the packages that disagree.',
    fix: ['Read which package wants which version and update the older one.', 'If you trust the mismatch, `npm install --legacy-peer-deps` skips the peer check.'],
  },
  {
    match: /(?:npm (?:ERR!|error) )?Missing script: ["“]?[\w:.-]+/i,
    title: 'npm script not found',
    explain: 'You ran `npm run` (or `npm start`) with a script name that `package.json` does not list under "scripts".',
    fix: ['Run `npm run` with no name to list the scripts that exist.', 'Add the script to the "scripts" section of `package.json`, or use the right name.', 'Check you are in the project folder that holds the right `package.json`.'],
  },
  {
    match: /ENOSPC|No space left on device/i,
    title: 'Disk full',
    explain: 'The disk has no free space left. (Watchers can also report ENOSPC when Linux runs out of inotify watches.)',
    fix: ['Check space with `df -h` and clear caches, old builds or downloads.', 'If `df` shows free space, raise `fs.inotify.max_user_watches`.'],
  },
  {
    match: /EMFILE|too many open files/i,
    title: 'Too many open files',
    explain: 'The process hit the limit on open file handles, often a file watcher or a loop that opens files without closing them.',
    fix: ['Close files or streams when done, or limit how many run at once.', 'Raise the limit for the shell with `ulimit -n 10240`.'],
  },
  {
    match: /Segmentation fault|SIGSEGV|exit(?:ed)? (?:with )?code 139/i,
    title: 'Segmentation fault',
    explain: 'The program touched memory it does not own and the OS killed it. It is almost always a bug in native code (C, C++, Rust unsafe, a native addon).',
    fix: ['Run it in a debugger (`lldb` or `gdb`) or with AddressSanitizer to see the line.', 'Check for null pointers, freed memory and out of range array access.', 'If it comes from a package, update it or try another version.'],
  },
  {
    match: /CERTIFICATE_VERIFY_FAILED|certificate verify failed|unable to verify the first certificate|UNABLE_TO_VERIFY_LEAF_SIGNATURE|self[- ]signed certificate|x509: certificate|ERR_CERT_|PKIX path building failed|SSL certificate problem/i,
    title: 'Certificate not trusted',
    explain: 'The TLS certificate could not be verified. Common causes are a company proxy, a self-signed certificate or a missing CA bundle.',
    fix: ['Point the tool at the right CA file (`NODE_EXTRA_CA_CERTS` or `SSL_CERT_FILE`).', 'Do not turn verification off except for a local test server.'],
  },
  {
    match: /pathspec '[^']*' did not match/,
    title: 'Git cannot find that branch or file',
    explain: 'The name you gave to checkout or add is not a local branch, tag or file here.',
    fix: ['Run `git fetch` and then `git branch -a` to see the names git knows.', 'Check the spelling and the case, since branch names are case sensitive.'],
  },
  {
    match: /failed to push some refs|\[rejected\].*non-fast-forward/,
    title: 'Git push rejected',
    explain: 'The remote has commits you do not have, so git refused to overwrite them.',
    fix: ['Run `git pull --rebase` and push again.', 'Never force push to a shared branch unless you are sure.'],
  },
  {
    match: /has no upstream branch/,
    title: 'Git branch has no upstream',
    explain: 'This branch only exists on your machine, so a plain `git push` does not know where to send it.',
    fix: ['Run the command git suggests: `git push --set-upstream origin <branch>` (or `git push -u origin HEAD`).', 'After that, plain `git push` and `git pull` work on this branch.'],
  },
  {
    match: /ERR_OSSL_EVP_UNSUPPORTED|digital envelope routines::unsupported/,
    title: 'OpenSSL 3 rejects an old hash (Node)',
    explain: 'Node 17 and newer use OpenSSL 3, which dropped the old MD4 hash that older webpack and react-scripts versions use.',
    fix: ['Best fix: upgrade webpack or react-scripts to a current version.', 'Quick workaround: `NODE_OPTIONS=--openssl-legacy-provider npm start`.', 'Or switch to Node 16 with nvm.'],
  },
  {
    match: /cannot find symbol/,
    title: 'Cannot find symbol (Java)',
    explain: 'The compiler found a name it does not know. It is usually a typo, a missing import, or a method that does not exist on that type.',
    fix: ['Read the `symbol:` and `location:` lines under the error.', 'Check the spelling, the import and the type of the variable.'],
  },
  {
    match: /ELIFECYCLE/,
    title: 'npm script failed',
    explain: 'ELIFECYCLE only says an npm script exited with an error. The real cause is printed above it.',
    fix: ['Scroll up to the first error before the `npm ERR!` lines.', 'Try `rm -rf node_modules && npm install` if it started after a dependency change.'],
  },
  {
    match: /ETIMEDOUT|ECONNRESET|ESOCKETTIMEDOUT|SocketTimeoutException|(?:Read|Connect) timed out/,
    title: 'Network timeout or reset',
    explain: 'The connection hung or was dropped before a reply arrived.',
    fix: ['Check you can reach the host (`curl -v <url>`).', 'Check VPN, proxy or firewall settings.', 'Retry with a longer timeout, or with backoff if the server is busy.'],
  },
  {
    match: /ENOTFOUND|EAI_AGAIN|Name or service not known|Temporary failure in name resolution|nodename nor servname provided/,
    title: 'Host name not found (DNS)',
    explain: 'The name in the address could not be turned into an IP address, so the request never left your machine.',
    fix: ['Check the host name for typos, including in the environment variable or config that holds it.', 'Check you are online and that a VPN or custom DNS is not blocking the lookup.', 'In Docker, use the service name from compose, not `localhost`, to reach another container.'],
  },
  {
    match: /has been blocked by CORS policy|No 'Access-Control-Allow-Origin' header/,
    title: 'CORS blocked the request',
    explain: 'The browser refused the response because the server didn’t allow your page’s origin.',
    fix: ['Fix it on the server: send `Access-Control-Allow-Origin` for your origin.', 'For cookies, also `Access-Control-Allow-Credentials: true` and a specific origin (not `*`).', 'In development, use your dev server’s proxy.'],
  },
  {
    match: /Unexpected token .* in JSON|Unexpected end of JSON input|JSON\.parse|is not valid JSON/,
    title: 'Invalid JSON',
    explain: 'Code tried to parse text that isn’t JSON: often an HTML error page or an empty body.',
    fix: ['Log the raw response text before parsing.', 'Check the status code and `Content-Type` first.'],
  },
  {
    match: /Unexpected token '?<'?(?! in JSON)|<!DOCTYPE/,
    title: 'Got an HTML page instead of JavaScript or JSON',
    explain: 'The browser or your code asked for a script or data file and received an HTML page, usually the app’s index.html or an error page.',
    fix: ['Open the failing URL in a new tab: if you see a web page, the path is wrong or the server rewrote it.', 'Check the `<script src>` path, the build output folder and the dev server proxy.', 'In an API call, log the status code first, a 404 or 500 page starts with `<`.'],
  },
  {
    match: /NameError: name '\w+' is not defined/,
    title: 'NameError (Python)',
    explain: 'Python met a name it has never seen: a typo, a missing import, or a variable used before it was set.',
    fix: ['Check the spelling and capital letters of the name in the message.', 'Add the missing `import`, or define the variable above the line that uses it.', 'A name set only inside a function or `if` block is not visible outside it.'],
  },
  {
    match: /Cannot destructure property/,
    title: 'Destructuring undefined (JavaScript)',
    explain: 'Code unpacked `{ a }` from a value that is `undefined` or `null`, usually a prop or API response that has not arrived yet.',
    fix: ['Log the value on the line above: it is the object being unpacked.', 'Give it a default, like `const { a } = data ?? {}` or `({ a } = {}) =>` in a parameter.', 'If it comes from a request or a context, check it has loaded before this code runs.'],
  },
  {
    match: /UnboundLocalError/,
    title: 'Variable used before it is set (Python)',
    explain: 'A function reads a local variable before giving it a value. Assigning to a name anywhere in a function makes it local for the whole function.',
    fix: ['Set the variable before the line that reads it.', 'To change a module-level variable from inside a function, declare `global name` first, or pass it in and return it.'],
  },
  {
    match: /list indices must be integers or slices, not|string indices must be integers/,
    title: 'Wrong kind of index (Python)',
    explain: 'A list or string was indexed with something that is not a whole number, most often a key like `"name"`. The value is probably a list where you expected a dict.',
    fix: ['Print `type(x)` and `x`: a JSON response is often a list of dicts, so loop or use `x[0]["name"]`.', 'If you meant a dict, check the code that built it.'],
  },
  {
    match: /too many values to unpack|not enough values to unpack/,
    title: 'Unpacking the wrong number of values (Python)',
    explain: 'The left side of an assignment or loop names a different number of variables than the right side holds.',
    fix: ['Count the names on the left and the items on the right, the message gives both numbers.', 'Looping over a dict gives only keys, so use `for k, v in d.items()`.', 'Use `a, *rest = items` when the length can vary.'],
  },
  {
    match: /NoSuchElementException(?:: No value present)?|No value present/,
    title: 'NoSuchElementException (Java)',
    explain: 'Something asked for a value that is not there. Usually `Optional.get()` on an empty Optional, or `next()` on an exhausted iterator or scanner.',
    fix: ['Use `optional.orElse(...)`, `orElseThrow(...)` or `ifPresent(...)` instead of `get()`.', 'Check `hasNext()` before `next()`.', 'Find out why the lookup came back empty, such as a wrong id or a missing row.'],
  },
  {
    match: /UnsupportedOperationException/,
    title: 'UnsupportedOperationException (Java)',
    explain: 'The code tried to change something that cannot be changed. The usual cause is adding to a list from `List.of(...)`, `Arrays.asList(...)`, `Collections.unmodifiableList(...)` or `stream.toList()`.',
    fix: ['Copy it first: `new ArrayList<>(list)`.', 'Create the list as an `ArrayList` if you plan to add or remove items.'],
  },
  {
    match: /Object of type \w+ is not JSON serializable/,
    title: 'Not JSON serializable (Python)',
    explain: '`json.dumps` met a type it does not know how to write, most often `datetime`, `Decimal`, `set` or your own class.',
    fix: ['Pass `default=str` to `json.dumps` for a quick fix.', 'Convert it yourself, for example `dt.isoformat()` or `list(my_set)`.', 'For your own classes, dump `obj.__dict__` or use a dataclass with `asdict`.'],
  },
  {
    match: /ImportError: cannot import name/,
    title: 'ImportError (Python)',
    explain: 'The module was found, but it has nothing with that name. Either the name is misspelled, your version is older, or two files import each other.',
    fix: ['Check the name exists in that module and your installed version (`pip show <pkg>`).', 'If the message says "partially initialized module", you have a circular import: move the shared code to a third file.', 'A file of yours named like a library (`random.py`, `json.py`) hides the real one.'],
  },
  {
    match: /SyntaxError: (?:invalid syntax|'[(\[{]' was never closed|unterminated string literal|unexpected EOF while parsing|Missing parentheses in call to|expected ':')/,
    title: 'SyntaxError (Python)',
    explain: 'Python can’t read the code as written. The mistake is often on the line above the one it points to.',
    fix: ['Look at the marked line and the one before it for a missing `)`, `]`, quote or `:`.', 'Check that `print` has parentheses and `==` is used in comparisons, not `=`.', 'Let your editor’s bracket matching find the unclosed one.'],
  },
  {
    match: /ModuleNotFoundError|No module named/,
    title: 'ModuleNotFoundError (Python)',
    explain: 'Python can’t import a package: it isn’t installed in *this* environment.',
    fix: ['Check which Python runs: `python -m pip install <pkg>` installs into that one.', 'Activate your virtualenv first.'],
  },
  {
    match: /IndentationError|TabError/,
    title: 'IndentationError (Python)',
    explain: 'The indentation is inconsistent (often tabs mixed with spaces).',
    fix: ['Convert tabs to 4 spaces in your editor.', 'Check the block above the reported line.'],
  },
  {
    match: /KeyError/,
    title: 'KeyError (Python)',
    explain: 'A dictionary was read with a key it doesn’t have.',
    fix: ['Print the dict’s keys.', 'Use `d.get(key, default)` when the key is optional.'],
  },
  {
    match: /(TypeError|AttributeError): .*'NoneType'/,
    title: 'NoneType error (Python)',
    explain: 'A value was `None` where an object was expected, often a function that returned nothing.',
    fix: ['Find where the value is assigned; check functions `return` on every path.'],
  },
  {
    match: /IndexError: list index out of range|ArrayIndexOutOfBoundsException|IndexOutOfBoundsException|index out of range \[\d+\] with length/,
    title: 'Index out of range',
    explain: 'Code read past the end (or before the start) of a list/array.',
    fix: ['Check the length before indexing.', 'Watch off-by-one loops: `< length`, not `<= length`.'],
  },
  {
    match: /merge conflict|CONFLICT \(content\)/i,
    title: 'Git merge conflict',
    explain: 'Both branches changed the same lines; git needs you to choose.',
    fix: ['Open the files with `<<<<<<<` markers, keep the right code, delete the markers.', '`git add` the files, then `git commit` (or `git rebase --continue`).'],
  },
  {
    match: /fatal: not a git repository/,
    title: 'Not a git repository',
    explain: 'The command ran outside a git repo.',
    fix: ['`cd` into the project folder, or `git init` to start one.'],
  },
  {
    match: new RegExp(`${status(401)}|\\bUnauthorized\\b`),
    title: '401 Unauthorized',
    explain: 'The request had no valid credentials.',
    fix: ['Check the token is sent (header name, `Bearer ` prefix).', 'Check it hasn’t expired.'],
  },
  {
    match: new RegExp(`${status(403)}|\\bForbidden\\b`),
    title: '403 Forbidden',
    explain: 'The server knows who you are but won’t allow this action.',
    fix: ['Check the account’s roles/permissions for this resource.'],
  },
  {
    match: new RegExp(`${status(404)}|Not Found`),
    title: '404 Not Found',
    explain: 'The URL doesn’t match any resource or route.',
    fix: ['Check the path, base URL and HTTP method.', 'For APIs, check the route is registered and the id exists.'],
  },
  {
    match: new RegExp(`${status(500)}|Internal Server Error`),
    title: '500 Internal Server Error',
    explain: 'The server crashed while handling the request; the real error is in the server logs.',
    fix: ['Open the server logs around that timestamp for the stack trace.'],
  },
  {
    match: /JavaScript heap out of memory|Reached heap limit/,
    title: 'Node ran out of memory',
    explain: 'The Node process hit its heap limit, usually from loading a huge file or data set at once or from a leak.',
    fix: ['Stream or paginate large data instead of loading it all.', 'Look for caches, arrays or listeners that only ever grow.', 'As a stopgap raise the limit: `NODE_OPTIONS=--max-old-space-size=4096`.'],
  },
  {
    match: /ClassCastException/,
    title: 'ClassCastException (Java)',
    explain: 'Code cast an object to a type it is not, often from raw generics or two copies of a class loaded by different class loaders.',
    fix: ['Read the message: it names the actual class and the one it was cast to.', 'Check the code that produced the object, not the cast itself.', 'Use `instanceof` or fix the generic type instead of casting.'],
  },
  {
    match: /Cannot connect to the Docker daemon|docker daemon is not running|permission denied while trying to connect to the Docker/i,
    title: 'Docker daemon not reachable',
    explain: 'The docker command could not talk to the Docker engine, so it is probably not running or you lack access to its socket.',
    fix: ['Start Docker Desktop (or `sudo systemctl start docker` on Linux).', 'On Linux, add your user to the `docker` group and log in again.'],
  },
  {
    match: /nil pointer dereference/,
    title: 'Nil pointer panic (Go)',
    explain: 'Go code used a pointer, map or interface that was nil.',
    fix: ['Read the goroutine trace: the first line in your own package is where it happened.', 'Check errors before using the returned value.', 'Initialize maps and structs before use.'],
  },
  {
    match: /borrow of moved value|use of moved value|E0382/,
    title: 'Use of a moved value (Rust)',
    explain: 'A value was moved to another owner and then used again.',
    fix: ['Pass a reference (`&value`) instead of moving it.', 'Call `.clone()` if you really need two owners.'],
  },
  {
    match: new RegExp(`${status(405)}|Method Not Allowed`, 'i'),
    title: '405 Method Not Allowed',
    explain: 'The URL exists, but not for that HTTP method. For example a POST was sent to a route that only accepts GET.',
    fix: ['Compare the method you send with the one the route declares (`@GetMapping` vs `@PostMapping`, `app.get` vs `app.post`).', 'A redirect from http to https or a missing trailing slash can turn a POST into a GET, so check the final URL.', 'The `Allow` response header lists the methods the server accepts.'],
  },
  {
    match: /database is locked|SQLITE_BUSY/i,
    title: 'SQLite database is locked',
    explain: 'Another connection or process is writing to the same SQLite file, and this one gave up waiting.',
    fix: ['Close other programs that have the file open (a DB browser is a common one).', 'Keep transactions short and always commit or close connections.', 'Raise the wait time (`timeout=30` in Python, `PRAGMA busy_timeout`) or turn on WAL mode with `PRAGMA journal_mode=WAL`.'],
  },
  {
    match: new RegExp(`${status(502)}|Bad Gateway`),
    title: '502 Bad Gateway',
    explain: 'A proxy or load balancer got a bad answer, or none, from the app behind it.',
    fix: ['Check the app behind the proxy is running and listening on the expected port.', 'Look at the proxy and app logs at that time.'],
  },
  {
    match: new RegExp(`${status(504)}|Gateway Time-?out`),
    title: '504 Gateway Timeout',
    explain: 'A proxy waited too long for the app behind it to answer.',
    fix: ['Find the slow request: a long query or an external call with no timeout.', 'Raise the proxy timeout only after that.'],
  },
  {
    match: new RegExp(`${status(429)}|Too Many Requests`),
    title: '429 Too Many Requests',
    explain: 'You hit the server’s rate limit.',
    fix: ['Wait and retry; the `Retry-After` header says how long.', 'Slow down or batch your requests, and back off on repeated failures.'],
  },
  {
    match: new RegExp(`${status(503)}|Service Unavailable`),
    title: '503 Service Unavailable',
    explain: 'The server is up but can’t take requests right now (overloaded, restarting or down for maintenance).',
    fix: ['Retry after a short wait.', 'Check the service’s status page.'],
  },
  {
    match: /\bTS2345\b|\bTS2322\b|is not assignable to (?:parameter of )?type/,
    title: 'Type mismatch (TypeScript)',
    explain: 'A value of one type was passed or assigned where TypeScript expects a different type.',
    fix: ['Read the two types in the message: the first is what you gave, the second is what was expected.', 'Convert the value (`Number(x)`, `String(x)`) or widen the declared type if the code is right.', 'Avoid `as any`; it only hides the problem.'],
  },
  {
    match: /TS2304|TS2552|Cannot find name '/,
    title: 'Unknown name (TypeScript)',
    explain: 'TypeScript cannot see a variable, function or type with that name in this scope.',
    fix: ['Check the spelling and add the missing `import`.', 'For globals like `process` or `describe`, install the matching `@types/...` package.'],
  },
  {
    match: /TypeError: '\w+' object is not (?:subscriptable|callable|iterable)|TypeError: unsupported operand type|TypeError: can only concatenate|AttributeError: '\w+' object has no attribute/,
    title: 'Wrong type for this operation (Python)',
    explain: 'The value is not the type the code assumed (for example an int used like a list, or a str added to an int).',
    fix: ['Print `type(x)` for the variable named in the message and trace back to where it was set.', 'Convert it first (`int(x)`, `str(x)`), or fix the code that returned the wrong type.'],
  },
  {
    match: /called `(?:Option::unwrap\(\)` on a `None`|Result::unwrap\(\)` on an `Err`)/,
    title: 'unwrap on None or Err (Rust)',
    explain: 'The code called `unwrap()` on a value that was empty (`None`) or an error (`Err`), so the program panicked on purpose.',
    fix: ['Handle the empty case with `match`, `if let` or `?` instead of `unwrap()`.', 'Use `expect("why this must be set")` while debugging, so the panic says what you assumed.'],
  },
  {
    match: /Objects are not valid as a React child/,
    title: 'Object rendered as React child',
    explain: 'JSX got a plain object where it needs text or elements, often an API response or a Date placed straight into the page.',
    fix: ['Render a field of the object (`{user.name}`), not the object itself.', 'To inspect it, use `{JSON.stringify(value)}`.'],
  },
  {
    match: /xcrun: error: invalid active developer path|xcode-select: error: command line tools are not installed/,
    title: 'Xcode command line tools missing (macOS)',
    explain: 'macOS lost its developer tools, usually after an OS update, so git, clang and make cannot run.',
    fix: ['Run `xcode-select --install` and accept the install prompt.', 'Then run the failed command again.'],
  },
  {
    match: /E: Unable to locate package|Unable to locate package \S+/,
    title: 'apt can’t find that package (Linux)',
    explain: 'The package name is misspelled, or apt’s package list is out of date or lacks the repository that has it.',
    fix: ['Run `sudo apt update` and try again.', 'Check the exact name with `apt search <name>`.', 'Some packages need an extra repository enabled first.'],
  },
  {
    match: /fatal error: '[^']+\.h(pp)?' file not found|fatal error: [\w./+-]+: No such file or directory|'(iostream|vector|string|cstdio)' file not found/,
    title: 'C or C++ header not found',
    explain: 'The compiler cannot find an `#include` file. On a Mac this usually means the command line tools are missing or broken, otherwise a library is not installed or its include path is not given.',
    fix: ['On macOS, run `xcode-select --install`.', 'Check the spelling of the include.', 'Add the library’s folder with `-I/path/to/include`, or install the library first.'],
  },
  {
    match: /undefined reference to|ld: symbol\(s\) not found|Undefined symbols for architecture/,
    title: 'Linker error (C or C++)',
    explain: 'The code compiled, but the linker could not find the definition of a function or variable. It is declared but never built in, or a library is not linked.',
    fix: ['Link the library with `-l<name>` and its folder with `-L`.', 'Make sure every .c/.cpp file that defines the function is on the build line.', 'Check that the function name and signature match, including `extern "C"` for C code used from C++.'],
  },
  {
    match: /Could not build wheels? for|Failed building wheel for/,
    title: 'Python package failed to build',
    explain: 'pip had to compile this package from source and the build failed, often because a compiler, headers or a matching prebuilt wheel for your Python version is missing.',
    fix: ['Upgrade the tools with `pip install --upgrade pip setuptools wheel`.', 'Read the lines above this one for the real compiler error.', 'Try a Python version the package supports, or install the system libraries it names.'],
  },
  {
    match: /unique "key" prop/,
    title: 'Missing key prop (React)',
    explain: 'Items rendered from a list need a stable `key` so React can tell them apart between renders.',
    fix: ['Add `key={item.id}` to the outermost element inside `.map()`.', 'Use the array index only if the list never reorders.'],
  },
  {
    match: /duplicate key value violates unique constraint|E11000 duplicate key|UNIQUE constraint failed|Duplicate entry '.*'/,
    title: 'Duplicate value (SQL)',
    explain: 'An insert or update would create a second row with a value that must be unique.',
    fix: ['Check the constraint name in the message to see which column it protects.', 'Look the row up first, or use an upsert (`ON CONFLICT` / `ON DUPLICATE KEY UPDATE`).'],
  },
  {
    match: /DataIntegrityViolationException|ConstraintViolationException|violates (?:foreign key|not-null) constraint/i,
    title: 'Database constraint violated',
    explain: 'The database refused a write because it broke a rule: a duplicate unique value, a missing required column, or a foreign key that points nowhere.',
    fix: ['Read the `Caused by:` line, it names the constraint or column.', 'Check the entity has the field set and the value is not already in the table.', 'For a foreign key, save the parent row first.'],
  },
  {
    match: /cannot find (?:value|function|type|macro) `[^`]+` in this scope|E0425|E0412/,
    title: 'Name not found (Rust)',
    explain: 'Rust could not find a variable, function or type with that name where you used it. It is usually a typo, a missing `use` line, or a variable declared inside a different block.',
    fix: ['Check the spelling and the block the name was declared in.', 'Add a `use` line for it, for example `use std::collections::HashMap;`.', 'Run `rustc --explain E0425` for examples.'],
  },
  {
    match: /^(?:\S+\.go:\d+(?::\d+)?: )?undefined: \w+\s*$/m,
    title: 'Undefined name (Go)',
    explain: 'Go could not find that function, variable or type in the package. It is usually a typo, a name that starts with a lowercase letter in another package (so it is not exported), or a file that is not part of the build.',
    fix: ['Check the spelling and the capitalization. Only names that start with a capital letter can be used from another package.', 'Add the missing import, or make sure the file declaring the name is in the same package and not excluded by a build tag.', 'When you run a single file with `go run main.go`, the other files in the package are skipped. Use `go run .` instead.'],
  },
  {
    match: /does not name a type/,
    title: 'Unknown type (C++)',
    explain: 'The compiler met a type name it does not know yet. The usual causes are a missing `#include`, a missing `std::` prefix, or the type being declared further down the file.',
    fix: ['Include the right header, for example `#include <vector>` for `std::vector`.', 'Write `std::vector`, or add `using namespace std;` if you prefer.', 'Declare the type before the line that uses it, or add a forward declaration.'],
  },
  {
    match: /ld: library (?:not )?found|cannot find -l\w+/,
    title: 'Linker cannot find a library',
    explain: 'The build reached the linking step but the library named after `-l` is not installed, or the linker does not know where to look for it.',
    fix: ['Install the library, for example with `brew install openssl` on macOS or the `-dev` package on Linux.', 'Tell the linker where it lives with `-L/path/to/lib`. On Homebrew that is often under `$(brew --prefix)/lib`.', 'Check the spelling. `-lssl` looks for `libssl`.'],
  },
  {
    match: /Unable to access jarfile/,
    title: 'Java cannot find the jar file',
    explain: 'The path after `java -jar` does not point to a file Java can open from the folder you ran it in. The jar was not built, was built under another name, or you are in the wrong directory.',
    fix: ['Run `ls target` or `ls build/libs` to see what was built, and use that exact file name.', 'Build it first, for example `mvn package` or `./gradlew build`.', 'Use the full path to the jar if you are not in the project folder.'],
  },
  {
    match: /UnsupportedClassVersionError|class file (?:major )?version \d+/,
    title: 'Java version too old for this code',
    explain: 'The class was compiled with a newer Java than the one running it.',
    fix: ['Run `java -version` and compare it with the version your build targets.', 'Switch `JAVA_HOME` to the newer JDK, or compile for the older one.'],
  },
  {
    match: /would be overwritten by (?:merge|checkout)/,
    title: 'Local changes would be overwritten (git)',
    explain: 'Git will not switch or merge because it would erase edits you have not committed.',
    fix: ['Commit the changes, or `git stash` them and run the command again.', '`git stash pop` brings them back afterwards.'],
  },
  {
    match: /NoSuchMethodError/,
    title: 'Method missing at runtime (Java)',
    explain: 'The code was compiled against a version of a library that had this method, but a different version is on the classpath when it runs.',
    fix: ['Run `mvn dependency:tree` (or `gradle dependencies`) and look for two versions of the library named in the message.', 'Pin one version, exclude the other, then do a clean build.'],
  },
  {
    match: /LazyInitializationException/,
    title: 'Lazy loading outside a session (Hibernate)',
    explain: 'A lazy field or collection was read after the database session was already closed.',
    fix: ['Load what you need inside the transaction (`JOIN FETCH` or `@EntityGraph`).', 'Or map to a DTO before leaving the service method. Avoid switching on open-session-in-view just to silence it.'],
  },
  {
    match: /refusing to merge unrelated histories/,
    title: 'Unrelated histories (git)',
    explain: 'The two branches have no common starting commit, which usually means two separate repos were created.',
    fix: ['If you really want to join them, run `git pull --allow-unrelated-histories` and resolve any conflicts.', 'If it was a mistake, check the remote URL with `git remote -v`.'],
  },
  {
    match: /UnicodeDecodeError/,
    title: 'Wrong text encoding (Python)',
    explain: 'The file or bytes are not in the encoding Python assumed, usually UTF-8.',
    fix: ['Open the file with the right encoding, for example `open(path, encoding="latin-1")`.', 'For a quick workaround use `errors="replace"`, but that loses characters.'],
  },
  {
    match: /Hydration failed|Text content does not match server-rendered HTML|did not match\. Server:/,
    title: 'Hydration mismatch (React / Next.js)',
    explain: 'The HTML the server sent is different from what React rendered in the browser on first load.',
    fix: ['Look for values that differ per render, like `Date.now()`, `Math.random()` or `window` checks.', 'Move those into `useEffect`, or invalid HTML nesting such as a `<div>` inside a `<p>` can also cause it.'],
  },
  {
    match: /externally-managed-environment/,
    title: 'pip refuses to install system-wide (Python)',
    explain: 'Your OS marks its Python as managed by the system package manager, so pip will not add packages to it.',
    fix: ['Make a virtual environment: `python3 -m venv .venv && source .venv/bin/activate`, then run pip again.', 'For a command-line tool, `pipx install <name>` keeps it isolated.', 'Avoid `--break-system-packages`, it can break tools that depend on the system Python.'],
  },
  {
    match: /Access denied for user|password authentication failed for user/,
    title: 'Database login refused',
    explain: 'The database server was reached but rejected the username, password or the host you connected from.',
    fix: ['Check the username and password in your config or environment variables.', 'Make sure that user is allowed from this host, for example `\'root\'@\'localhost\'` is a different account from `\'root\'@\'%\'`.'],
  },
  {
    match: /relation "[^"]+" does not exist|Table '[^']+' doesn't exist|no such table/i,
    title: 'Table not found (SQL)',
    explain: 'The query names a table the database cannot see. It was never created, lives in another schema, or you are connected to a different database.',
    fix: ['Run your migrations, or check the table exists with `\\dt` (Postgres) or `SHOW TABLES` (MySQL).', 'Check you are connected to the right database, and that the schema is on the search path or named in the query.'],
  },
  {
    match: /Unknown column '[^']+'|column "[^"]+" does not exist|no such column/i,
    title: 'Column not found (SQL)',
    explain: 'The query names a column the table does not have. Usually a typo, a column that was renamed or never migrated, or a table alias that points at the wrong table.',
    fix: ['Check the real column names with `\\d table` (Postgres), `DESCRIBE table` (MySQL) or `PRAGMA table_info(table)` (SQLite).', 'Run your migrations if the column is new.', 'In Postgres, a column with capital letters must be double quoted.'],
  },
  {
    match: /AbortError|DOMException: The user aborted a request|The operation was aborted/,
    title: 'Request was aborted',
    explain: 'The request was cancelled on purpose, by an `AbortController`, a timeout, or the page or component going away. It is not a server failure.',
    fix: ['Catch it and ignore `error.name === "AbortError"` when the cancel was intended.', 'If it was not intended, look for a timeout or a cleanup function (like a React effect) that aborts too early.'],
  },
  {
    match: /fetch failed|Failed to fetch/,
    title: 'Network request failed',
    explain: 'The request never got a response. The server was unreachable, DNS failed, the connection was blocked, or in a browser CORS or mixed content stopped it.',
    fix: ['Look at the `cause` on the error (Node) or the browser Network tab for the real reason, like ECONNREFUSED or a certificate problem.', 'Check the URL, that the server is running, and in a browser the CORS headers.'],
  },
  {
    match: /No matching distribution found|Could not find a version that satisfies the requirement/i,
    title: 'pip can’t find that package version (Python)',
    explain: 'pip found nothing it can install for that name and version. Usual causes are a typo, a Python version the package does not support, or an index that is not reachable.',
    fix: ['Check the spelling on pypi.org.', 'Check `python --version` against the package’s supported versions, and try `python -m pip install --upgrade pip`.', 'If you use a private index or a proxy, check `--index-url` and your network.'],
  },
  {
    match: /Invalid hook call/i,
    title: 'Invalid hook call (React)',
    explain: 'A hook such as `useState` ran somewhere React does not allow. That is outside a function component, inside a loop or condition, or in a second copy of React.',
    fix: ['Call hooks only at the top level of a component or a custom `use…` function.', 'Run `npm ls react react-dom` and make sure there is only one copy and the versions match.', 'Check a library you linked locally is not bringing its own React.'],
  },
  {
    match: /Too many re-renders|Maximum update depth exceeded/i,
    title: 'Render loop (React)',
    explain: 'State is being set during every render or effect, which triggers another render, forever. React stops it after a limit.',
    fix: ['Look for `onClick={fn()}` that should be `onClick={() => fn()}`, and for `setX(...)` written directly in the component body.', 'In a `useEffect`, check the dependency array. An object or function created each render makes it run every time.'],
  },
  {
    match: /error TS2339|Property '[^']+' does not exist on type/i,
    title: 'Property does not exist on type (TypeScript)',
    explain: 'TypeScript does not think that object has that property. The type is missing it, it is wider than you expect, or the name is misspelled.',
    fix: ['Check the spelling and the type’s definition.', 'Narrow the value first with `if (\'foo\' in x)` or a type guard if it can be several types.', 'Add the field to the interface, or fix the type that is coming from a library.'],
  },
  {
    match: /error\[E0502\]|error\[E0499\]/,
    title: 'Borrow conflict (Rust)',
    explain: 'You hold a reference to a value and try to change it (or borrow it mutably) while that reference is still in use. Rust allows many readers or one writer, never both.',
    fix: ['Finish using the first reference before the mutable use, or end its scope earlier.', 'Clone the data you need (`.clone()`) or copy out the value before mutating.', 'Restructure so reading and writing happen in separate steps.'],
  },
  {
    match: /CrashLoopBackOff/,
    title: 'CrashLoopBackOff (Kubernetes)',
    explain: 'The container starts, crashes, and Kubernetes keeps restarting it with longer waits in between.',
    fix: ['Read why it died with `kubectl logs <pod> --previous`.', '`kubectl describe pod <pod>` shows the exit code and events. Exit code 137 often means it ran out of memory.', 'Check the command, environment variables, config and probes the container needs at startup.'],
  },
  {
    match: /ImagePullBackOff|ErrImagePull/,
    title: 'Image pull failed (Kubernetes)',
    explain: 'The cluster could not download the container image, so the pod never started.',
    fix: ['Check the image name and tag for typos with `kubectl describe pod <pod>`.', 'For a private registry, create an image pull secret and reference it in the pod spec.', 'Check the node can reach the registry.'],
  },
  {
    match: /exit(?:ed)? (?:with )?code 137|exit code: 137|\bOOMKilled\b|^\s*(?:\[\d+\]\s+\d+\s+)?Killed(?::\s*9)?\s*$/im,
    title: 'Process killed, probably out of memory (exit 137)',
    explain: 'Exit code 137 means the process was killed with SIGKILL. In containers that is almost always the memory limit.',
    fix: ['Raise the memory limit for the container or pod, or give Docker Desktop more memory.', 'Find the leak or the large load, like reading a big file whole.', 'Confirm with `docker inspect <id>` (`OOMKilled`) or `kubectl describe pod <pod>`.'],
  },
  {
    match: /AttributeError: (?!.*'NoneType')/,
    title: 'Missing attribute (Python)',
    explain: 'Python looked for an attribute or method that the object does not have. Usually a typo, the wrong type, or a library that renamed or removed it.',
    fix: ['Read the quoted type and name: it says which object lacked which attribute.', 'Print `type(x)` and `dir(x)` to see what it does have.', 'If it is a library, check its version and changelog (for example `numpy.int` was removed, use `int`).', 'A local file named like the library (`random.py`, `numpy.py`) can shadow it, so rename it.'],
  },
  {
    match: /(?<!object )\bis not iterable/,
    title: 'Value is not iterable (JavaScript)',
    explain: 'Code tried to spread, destructure or loop over something that is not an array or other iterable, often `undefined` or a plain object.',
    fix: ['Log the value just before the failing line: it is probably `undefined` because data has not loaded yet.', 'For a plain object use `Object.entries(x)` or `Object.keys(x)` instead of `for…of` or `[...x]`.', 'Default it: `const [a, b] = value ?? []`.'],
  },
  {
    match: /Support for password authentication was removed/i,
    title: 'GitHub no longer takes your password',
    explain: 'GitHub stopped accepting account passwords for git over https in 2021, so the push or pull was refused before it started.',
    fix: ['Create a personal access token in GitHub settings and use it in place of the password, or run `gh auth login`.', 'Or switch the remote to SSH with `git remote set-url origin git@github.com:OWNER/REPO.git`.'],
  },
  {
    match: /could not read (Username|Password) for|terminal prompts disabled|Authentication failed for 'https?:/i,
    title: 'Git can’t log in over https',
    explain: 'Git needed a username or token for the https remote but had none, or the saved one was rejected. GitHub no longer accepts account passwords here.',
    fix: ['Create a personal access token and use it as the password, or sign in with `gh auth login`.', 'Check the saved login: on macOS remove the old entry in Keychain Access (search "github.com").', 'Or switch the remote to SSH with `git remote set-url origin git@github.com:OWNER/REPO.git`.'],
  },
  {
    match: /REMOTE HOST IDENTIFICATION HAS CHANGED|Host key verification failed/,
    title: 'SSH host key changed',
    explain: 'The server answered with a different host key than the one saved in `known_hosts`. It is often a rebuilt server or a new IP, but it can also mean someone is intercepting the connection.',
    fix: ['If you expected the server to change, remove the old key with `ssh-keygen -R HOSTNAME` and connect again.', 'If you did not expect it, stop and check with whoever runs the server before connecting.'],
  },
  {
    match: /detached HEAD/i,
    title: 'Detached HEAD (Git)',
    explain: 'You checked out a commit or tag instead of a branch, so new commits belong to no branch and are easy to lose.',
    fix: ['To keep work you already made here, run `git switch -c my-branch`.', 'To go back to normal, run `git switch main` (or your branch name).', 'If you were only looking around, nothing is wrong.'],
  },
  {
    match: /Unable to create '[^']*\.lock': File exists|could not lock config file .*: File exists|Another git process seems to be running/i,
    title: 'Git lock file left behind',
    explain: 'Git keeps a `.lock` file while it works, so two commands do not edit the repository at once. Either another git process (an editor, a GUI, a stuck command) is still running, or an earlier one crashed and left the file behind.',
    fix: ['Close other git tools and wait a few seconds, then try again.', 'If nothing else is running, delete the file named in the message, for example `rm .git/index.lock`.', 'Do not delete it while a git command is still running.'],
  },
  {
    match: /Error acquiring the state lock/i,
    title: 'Terraform state is locked',
    explain: 'Another `terraform` run holds the lock on the state, or an earlier run crashed and left it behind.',
    fix: ['Check that no other apply or plan is running, including in CI.', 'If it is stale, run `terraform force-unlock LOCK_ID` with the ID from the message.'],
  },
  {
    match: /go: cannot find main module|go\.mod file not found/,
    title: 'Go can’t find go.mod',
    explain: 'Go commands need to run inside a module, and there is no `go.mod` in this folder or any parent.',
    fix: ['Change into the project folder that holds `go.mod`.', 'For a new project run `go mod init example.com/yourapp`.'],
  },
  {
    match: /UnhandledPromiseRejection|Unhandled promise rejection/i,
    title: 'Unhandled promise rejection (JavaScript)',
    explain: 'An async call failed and nothing caught the error. Since Node 15 that stops the whole process.',
    fix: ['Wrap the `await` in `try/catch`, or add `.catch(...)` to the promise.', 'Look for a promise that is started but never awaited or returned.', 'The line above the message shows the real error. Fix that, not the warning.'],
  },
  {
    match: /cannot use [^\n]+ as [^\n]+ (?:value|type) in |cannot use [^\n]+\(type [^)]+\) as type /,
    title: 'Type mismatch (Go)',
    explain: 'Go does not convert between types on its own. A value of one type was passed or assigned where another type is expected.',
    fix: ['Read the message: the first type is what you have, the second is what the code wants.', 'Convert it explicitly, for example `strconv.Itoa(n)` for int to string or `float64(n)` for int to float.', 'If the types should match, check where the variable was declared.'],
  },
  {
    match: /IllegalArgumentException/,
    title: 'IllegalArgumentException (Java)',
    explain: 'A method was called with an argument it refuses, such as a negative size or a value outside the allowed range. The text after the colon says which rule was broken.',
    fix: ['Read the message after `IllegalArgumentException:`. It usually names the bad value or the rule.', 'Open the first `at` line from your package to see the call that passed it.', 'Check the value where it is created, for example a zero or negative number that reached `Random.nextInt` or a size argument.'],
  },
  {
    match: /socket hang up|ECONNRESET/,
    title: 'Connection dropped (socket hang up)',
    explain: 'The other side closed the connection before sending a full reply. The server crashed, hit a timeout, or refused the request, so the client sees a hang up.',
    fix: ['Look at the server logs for a crash or timeout at the same moment.', 'Check the URL, port and protocol (http vs https).', 'Retry with a longer timeout, or with backoff if the server is busy.'],
  },
  {
    match: /pull access denied|repository does not exist or may require ['"]?docker login/i,
    title: 'Docker can’t pull that image',
    explain: 'Docker could not download the image. The name is misspelled, the image does not exist, or it is private and you are not logged in.',
    fix: ['Check the image name and tag for typos.', 'For a private image run `docker login` first.', 'Check the image exists on the registry for your CPU type (Apple Silicon needs an arm64 build or `--platform linux/amd64`).'],
  },
  {
    match: /CUDA out of memory/i,
    title: 'GPU out of memory (CUDA)',
    explain: 'The model and data do not fit in the graphics card’s memory.',
    fix: ['Lower the batch size first.', 'Use half precision (`.half()` or `torch.autocast`) or gradient checkpointing.', 'Run `nvidia-smi` to see if another process holds the memory.'],
  },
  {
    match: /Cannot convert undefined or null to object/,
    title: 'Object expected, got undefined or null (JavaScript)',
    explain: 'Something like `Object.keys(x)` or `Object.entries(x)` was called on a value that is `undefined` or `null`.',
    fix: ['Find the first line from your code in the stack trace.', 'Log the value just before that call to see why it is missing.', 'Default it: `Object.keys(x ?? {})`.'],
  },
  {
    match: /Whitelabel Error Page/,
    title: 'Whitelabel Error Page (Spring Boot)',
    explain: 'Spring Boot has no controller or page for the address you opened, or the controller threw an error. The page only shows the status code, so the real reason is in the console.',
    fix: ['Check the status line on the page. 404 means no mapping matched that path, 500 means the code threw.', 'Look in the console for the stack trace printed at the same moment.', 'Check the controller has `@RestController` or `@Controller` and the path in `@GetMapping`, and that the class sits under the main application class package so it is scanned.'],
  },
  {
    match: /\bORA-\d{5}\b/,
    title: 'Oracle database error (ORA code)',
    explain: 'Oracle refused the statement. The five digit code after `ORA-` says why, for example ORA-00942 means the table or view does not exist or you have no right to see it, and ORA-01017 means a wrong username or password.',
    fix: ['Search the exact code, such as `ORA-00942`, for its meaning.', 'For ORA-00942 check the table name, the schema prefix (`schema.table`) and that your user has SELECT rights on it.', 'Read the lines under the code, they often name the column or line that failed.'],
  },
  {
    match: /JSONDecodeError/,
    title: 'Invalid JSON (Python)',
    explain: 'Python tried to parse text that isn’t JSON. "Expecting value: line 1 column 1" usually means the text is empty or is an HTML error page.',
    fix: ['Print `response.status_code` and `response.text` before calling `.json()`.', 'If you read a file, check that it is not empty and is saved as UTF-8 JSON.'],
  },
  {
    match: /Failed to configure a DataSource/,
    title: 'Spring has no database settings',
    explain: 'Spring Boot found a database driver on the classpath but no `spring.datasource.url`, so it cannot connect.',
    fix: ['Set `spring.datasource.url`, `username` and `password` in `application.properties` (or the profile you are running).', 'If you do not want a database yet, remove the driver dependency or exclude `DataSourceAutoConfiguration`.'],
  },
  {
    match: /src refspec \S+ does not match any/,
    title: 'Git has nothing to push on that branch',
    explain: 'The branch name you pushed does not exist locally, usually because there is no commit yet or the branch is called something else (master vs main).',
    fix: ['Run `git branch` to see the real name and push that one.', 'On a new repo, make a first commit before pushing.'],
  },
  {
    match: /have diverged|Updates were rejected because the tip of your current branch is behind/,
    title: 'Local and remote branches have diverged (Git)',
    explain: 'Both your copy and the remote have commits the other does not, so Git cannot just fast-forward.',
    fix: ['Run `git pull --rebase` to replay your commits on top of the remote ones, then push.', 'Fix any conflicts it stops on, then `git rebase --continue`.'],
  },
  {
    match: /ParserError: Error tokenizing data/,
    title: 'CSV could not be parsed (pandas)',
    explain: 'A row in the file has more or fewer columns than the header, usually because of an extra comma, an unquoted text field, or a different separator.',
    fix: ['The message names the line. Open the file at that line and look for stray commas or quotes.', 'If the file uses semicolons or tabs, pass `sep=";"` or `sep="\\t"` to `read_csv`.', 'To skip bad rows while you investigate, use `on_bad_lines="skip"`.'],
  },
  {
    match: /Failed to execute goal org\.apache\.maven/,
    title: 'Maven build failed',
    explain: 'That line only says which Maven step stopped. The real reason is printed a few lines above it (a compile error, a failing test, a missing dependency) or after the words "Caused by".',
    fix: ['Scroll up to the first `[ERROR]` line, it names the file, line or test that broke.', 'Run `mvn -e clean verify` for the full stack trace.', 'If it says it could not resolve a dependency, check the version and that you are online or your `settings.xml` mirror works.'],
  },
  {
    match: /JAVA_HOME (?:is not set|environment variable is not defined|is set to an invalid)/i,
    title: 'JAVA_HOME is not set',
    explain: 'The tool (Maven, Gradle or a script) could not find where Java is installed.',
    fix: ['Find your JDK with `/usr/libexec/java_home` on macOS, or `which java` on Linux.', 'Set it in your shell profile, for example `export JAVA_HOME=$(/usr/libexec/java_home)`, then open a new terminal.'],
  },
  {
    match: /Execution failed for task ':|Task :[\w:-]*compile\w*(?:Java|Kotlin)\w* FAILED/i,
    title: 'Gradle compile task failed',
    explain: 'Gradle stopped because the compiler found errors in your code. The real cause is printed above this line.',
    fix: ['Scroll up to the first `error:` line and fix that one, later errors are often side effects.', 'Run `./gradlew compileJava --stacktrace` for more detail.'],
  },
  {
    match: /ERROR 1064 \(42000\)|You have an error in your SQL syntax/i,
    title: 'MySQL syntax error',
    explain: 'MySQL could not parse the query. The error quotes the text right where it got lost.',
    fix: ['Look at the text after "near" in the message, the mistake is just before it.', 'Check for a reserved word used as a column name (wrap it in backticks), a missing comma or an unclosed quote.'],
  },
  {
    match: /xcode-select: error|invalid active developer path|xcrun: error: invalid active developer path/i,
    title: 'Xcode command line tools missing',
    explain: 'macOS cannot find the developer tools that git, make and compilers need, often after a macOS update.',
    fix: ['Run `xcode-select --install` and accept the install window.', 'If it still fails, run `sudo xcode-select --reset`.'],
  },
  {
    match: /fatal: bad object (?:HEAD|refs\/)|error: object file .* is empty|fatal: loose object [0-9a-f]+ .*corrupt/i,
    title: 'Corrupt git repository',
    explain: 'Git found a broken or empty object file, usually after a crash or a sync tool touched the .git folder.',
    fix: ['Copy your working files somewhere safe first.', 'Easiest repair is a fresh `git clone` and copying your changes over.', 'If you want to try repairing, remove the empty object files named in the error and run `git fsck`.'],
  },
  {
    match: /git: '[^']+' is not a git command/,
    title: 'Mistyped git command',
    explain: 'Git does not have a command with that name. It usually suggests the closest one right below the message.',
    fix: ['Read the "The most similar command is" line under the error and use that.', 'Run `git help -a` to list real commands.'],
  },
];

function lookupKnown(text) {
  const entry = KNOWN.find((k) => k.match.test(text));
  if (!entry) return null;
  const search = `https://stackoverflow.com/search?q=${encodeURIComponent(headline(text).slice(0, 120))}`;
  return `**${entry.title}**\n\n${entry.explain}\n\n**Likely fix**\n${entry.fix.map((f, i) => `${i + 1}. ${f}`).join('\n')}\n\n[Search Stack Overflow](${search})`;
}

module.exports = { fingerprint, lookupKnown, headline, KNOWN };
