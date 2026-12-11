# Fluent: parse at runtime, or compile to JSON at build time?

`@fluent/bundle` parses Fluent source into a small runtime AST (`new FluentResource(source)`),
which `FluentBundle` formats strings from. The alternative measured here: parse at build time,
ship that AST as JSON, and at runtime `JSON.parse` it and hand it to `addResource`
([`lib-compile.ts`](lib-compile.ts), [`lib-load.ts`](lib-load.ts)).

## Results

Intel Core Ultra 7 258V, Node 22.24, Chromium 159, Firefox 159, `@fluent/bundle` 0.19.1.
Medians in milliseconds.

### Cold: the first load in a fresh process or page

| fixture | Node: FTL → JSON | Chromium: FTL → JSON | Firefox: FTL → JSON |
| --- | --- | --- | --- |
| simple (1.7 KB, 100 strings) | 0.37 → 0.13 | 0.34 → 0.10 | 0.54 → 0.15 |
| menubar (6.9 KB, 170 strings) | 0.77 → 0.14 | 0.66 → 0.10 | 0.92 → 0.19 |
| workload-low (7.7 KB, 184 strings) | 0.83 → 0.15 | 1.03 → 0.11 | 0.90 → 0.19 |
| preferences (34 KB, 454 strings) | 1.26 → 0.25 | 1.18 → 0.24 | 2.00 → 0.33 |

JSON is 3–9× faster cold, saving 0.25–1.7 ms per resource. Stripping comments
from the FTL makes no difference to its parse time beyond noise.

Formatting every string costs the same either way, since the AST is the same: 0.05–0.3 ms for
the small fixtures. For `preferences` it is ~7 ms in V8 (Node, Chromium) and ~1 ms in Firefox,
and in Node almost all of that is the first `Intl.NumberFormat` (7–8 ms on its own). That
cost has nothing to do with Fluent: any page that formats a number pays it once.

### Warm: the same work repeated until optimized

Both are under 0.2 ms for every fixture. JSON is 1.4–3.3× faster, except on `simple` in Node,
where it is slightly slower (0.018 against 0.015 ms). This only matters if a server parses per request instead of caching the bundle.

### One string

`getMessage` + `formatPattern` for one message once its resource is loaded
(`pnpm bench:strings`, [`fixtures/strings.ftl`](fixtures/strings.ftl)). It is the same
for both approaches, since the AST is the same. First: the first string a fresh process or page
formats, median milliseconds. Warm: microseconds per string once optimized.

| message | first: Node / Chromium / Firefox | warm: Node / Chromium / Firefox |
| --- | --- | --- |
| plain text | 0.044 / 0.035 / 0.004 ms | 0.02 / 0.01 / 0.01 µs |
| attribute | 0.046 / 0.035 / 0.004 ms | 0.01 / 0.01 / 0.01 µs |
| `{ $name }` | 0.14 / 0.13 / 0.034 ms | 0.13 / 0.09 / 0.23 µs |
| `{ -brand }` term | 0.17 / 0.14 / 0.036 ms | 0.11 / 0.10 / 0.27 µs |
| plural, showing `{ $count }` | 7.4 / 6.6 / 0.51 ms | 0.98 / 0.81 / 1.19 µs |
| `NUMBER()` | 7.3 / 6.6 / 0.42 ms | 1.28 / 0.79 / 1.05 µs |
| `DATETIME()` | 7.7 / 7.1 / 9.3 ms | 1.57 / 1.11 / 1.20 µs |

The same string a second time takes 1–100 µs. What a first string costs beyond that is
one-off start-up. Fluent's resolver is compiled on first use, about 0.1 ms in V8. The rest is
the engine's `Intl`. In Node, the first formatter of any kind costs 8–11 ms, the second kind
(dates after numbers, or the reverse) 2–3 ms more, and plural rules about 0.1 ms. Firefox is
cheap for numbers and dear for dates.

### Warming Intl up first

`pnpm bench:intl`: the first string again, after creating an `Intl.NumberFormat`,
`DateTimeFormat` and `PluralRules` for the locale ("create"), and after also using each once
("create + format"). Median milliseconds.

| first string | Node: none / create / + format | Chromium | Firefox |
| --- | --- | --- | --- |
| plain text | 0.040 / 0.077 / 0.073 | 0.030 / 0.060 / 0.070 | 0.003 / 0.008 / 0.009 |
| plural, showing `{ $count }` | 7.36 / 0.37 / 0.36 | 6.59 / 0.33 / 0.32 | 0.51 / 0.48 / 0.13 |
| `NUMBER()` | 7.31 / 0.40 / 0.40 | 7.85 / 0.34 / 0.36 | 0.46 / 0.43 / 0.12 |
| `DATETIME()` | 7.71 / 0.43 / 0.44 | 6.93 / 0.41 / 0.39 | 9.12 / 0.71 / 0.13 |
| the warm-up itself | — / 9.18 / 9.22 | — / 7.30 / 7.41 | — / 8.08 / 9.07 |

Warming up takes a number, plural or date string's first time from about 7 ms to about 0.4 ms
in V8, and to 0.13 ms in Firefox. Creating the formatters is enough in V8. Firefox puts off part
of the work until a formatter is first used, so it needs "+ format". The warm-up costs as
much as it saves: it moves the cost to a moment nobody is waiting, rather than removing it.

### Weight, in bytes

| fixture | FTL raw / gzip / brotli | FTL without comments | JSON |
| --- | --- | --- | --- |
| simple | 1,735 / 484 / 244 | 1,680 / 423 / 206 | 4,981 / 520 / 297 |
| menubar | 6,887 / 1,989 / 1,667 | 6,152 / 1,612 / 1,376 | 9,552 / 1,812 / 1,550 |
| workload-low | 7,731 / 2,044 / 1,725 | 6,790 / 1,550 / 1,348 | 10,847 / 1,744 / 1,525 |
| preferences | 34,194 / 9,270 / 7,754 | 27,356 / 6,964 / 5,911 | 42,275 / 7,746 / 6,576 |

JSON is 1.2–2.9× the FTL raw. Compressed (brotli), it is 7–15% smaller than the three
Firefox files as written, because their comments drop out, but 22% larger than `simple`, which
has few. Against FTL with its comments stripped it is 11–13% larger (44% on `simple`).

The JS a page needs (`pnpm bench:bundle`, esbuild, minified):

| | raw | gzip | brotli |
| --- | --- | --- | --- |
| parses Fluent | 11,217 | 4,076 | 3,692 |
| loads JSON (the parser is tree-shaken out) | 7,364 | 2,572 | 2,330 |

Leaving the parser out saves ~1.4 KB brotli per page, which outweighs JSON's overhead over
comment-free FTL up to about two `preferences`-sized files per page. For one such page
(brotli): FTL + parser 11,446; comment-free FTL + parser 9,603; JSON + runtime 8,906.

A compact encoding (`[id, value]` tuples, empty attributes left out) brings JSON to about 7%
over comment-free FTL compressed, and shrinks it 20–60% raw. It is not built here.

## Caveats

- The runtime AST is internal to `@fluent/bundle` ("implementation-specific; treated as black
  boxes", `ast.d.ts`). The compiler and the runtime must use the same version of it, or strings
  break without an error.
- The runtime parser gives attributes no prototype. `loadResource` restores that with a copy
  loop rather than `Object.assign`, which costs Firefox about 10× as much cold.
- A build step can reject syntax errors (`@fluent/syntax`), which the runtime parser
  silently skips.

## Method

- Fixtures and arguments are fluent.js's own perf fixtures (`tools/perf/fixtures` at
  `9a925d2`), Firefox's strings, MPL-2.0.
- `compile.ts` checks that the JSON gives back exactly the parsed resource (deep-equal, with
  prototypes), and that all three forms format every message and attribute identically.
- Cold: a fresh Node process per sample (40 per cell), or a fresh browser context (30 per
  cell). Each run starts from a collected nursery (Node, Chromium). It is primed with work that
  is not Fluent: a clock read, a hot loop, a `JSON.parse` and a regex. Without that,
  Firefox's first `performance.now()` adds ~0.8 ms to whatever is timed first. Pages are
  cross-origin isolated and Firefox's timer clamping is off, for fine-grained timers.
- Warm: 200 runs to warm up, then 500 (Node) or 300 (browsers) measured.

## Running it

```sh
pnpm bench:compile    # compile to bench/out/, check, print sizes
pnpm bench [n]        # Node, cold and warm
pnpm bench:browser [n] # Chromium and Firefox (Playwright's browsers)
pnpm bench:bundle     # JS each approach ships
pnpm bench:strings [n] # one string, by kind of message
pnpm bench:intl [n]   # the same, after warming Intl up
```
