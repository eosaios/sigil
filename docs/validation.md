# Application validation

This is an unreleased source snapshot. The CLI package still reports version 0.1.0 in Cargo metadata. Pin the tested commit when consuming it.

## Audit

The starting checkout was `84e1e459bd3103028c6e9086f072484dfd5d911f`. Its changelog included 0.1.0 and subsequent unreleased changes. It had signals, effects, DOM patching, a router, UI helpers, a TSX compiler and a development server. All 17 Rust tests and 37 runtime tests passed, including strict handle checking. Building the demo still produced invalid JavaScript. The comment stripper turned the first copyright line into code, and the shipped UI module retained its development import.

| Area | What changed and what was exercised |
| --- | --- |
| Compilation | Resolve framework identifiers after JSX lowering. Preserve keys, attribute names, spread order, text spacing, explicit imports and nested expressions. Verify source positions after import injection, development maps, literal module paths and typed TS modules. |
| CLI | Embed assets in the executable, preserve runtime source and license, stage output before replacing a marked build. Exercise a generated project outside the checkout, static assets, two byte-identical builds and a failing rebuild. |
| Runtime | Rebind effects to patched nodes, clean up removed lists and scopes, propagate derived state, recover from failed views, cancel or ignore stale work. Exercise key zero, insertions, movement, reactive text, controlled values, checkbox state and focus. |
| Navigation | Exercise query and parameter decoding, wildcard and fallback routes, base paths, direct entry, Back, Forward and teardown. Session state lives outside each page. |
| SigUI | Exercise external palette variables, responsive shell, disclosures, tables, pagination, inputs, dialog, drawer, popover, keyboard dismissal and focus return. Exercise a 10,000-item fixed-height list at row 6,000 with a bounded DOM window. |
| Rendering | Render markup-shaped text and inspect the result. Reject inline event strings, active URL examples and srcdoc. No arbitrary rich HTML renderer is provided. |
| Application | Field Atlas uses 1,200 synthetic records across five views. Exercise filtering, page selection, saved collections, role display, error/retry, loading, empty results, long detail content and theme persistence. Also revisit the docs counter, filter the older demo and click the generated starter. |

## Additional regression checks

- Exercise nested effect teardown, rejected tick callbacks, failed resource keys, direct computed bindings inside error boundaries and recovery in `tests/lifecycle.test.mjs`.
- Check input focus and selection after a keyed move, controlled disclosure state and dynamic select options in `tests/controls.mjs` on both static browser engines.
- Cover custom and inline entry scripts, missing modules, typed modules with dotted names, helper name collisions, JSX-valued props and multiline text with `cargo test --locked`. A failed local dependency check preserves the previous output.
- Independent probes ran 500 randomized list mutations per engine and loaded nine compiled fixtures in Chromium. The fixtures covered localized helper names, custom entry points, text containing framework path names, nested markup, entities and spacing.

## Reproduce

Run the README checks first. For the longer run, on a POSIX shell from the repository root, use

```sh
cargo build --release --locked
mkdir -p test-results
SIG=target/release/sig SIG_SCREENSHOTS=test-results SIG_SOAK_SECONDS=65 npm run test:browser
```

The script starts temporary loopback servers. The default run performs four batches of 500 mount, update and disposal cycles per production engine. The timed run repeats batches with pauses. Chromium reports garbage-collected heap and DOM counters via its debugging protocol. Elapsed batch time includes JavaScript and DOM operations with microtask waits. It excludes pauses, forced garbage collection and any guarantee of a paint per iteration.

In one macOS arm64 run with Node 22, Chromium 153 and WebKit 26.6, the 65-second loops completed 63,500 and 64,000 cycles respectively. Each batch observed 500 cleanups and zero remaining subscriptions on the probe signal. Median batch times were 19.8 ms and 23 ms. Chromium's first and last post-collection samples showed 29 nodes and 14 listeners each. Used heap changed from 2,050,456 to 2,121,760 bytes. These observations cover this workload only. They do not establish a memory ceiling or predict application latency.

The development path ran on Chromium. The static build ran in both engines. axe-core reported no violations on the sampled catalog views at 1280 × 900 in light and dark mode and 375 × 760 in dark mode. Keyboard tests include Enter, Escape and focus restoration. These checks cover selected states only. Screen-reader sessions, real mobile hardware, Firefox, Windows, Linux and full accessibility conformance remain unverified.

## Limits

- No SSR, hydration, automatic route chunk optimization, general HTML sanitization, built-in authorization, or persistent application storage. The editor switch only changes visible controls.
- Use one active router and configure HTML fallback at the hosting layer. The build assumes root-relative entry and asset paths. Nonliteral module specifiers need manual handling.
- Nested component reconstruction may reset local state. Keep durable state above route views. Avoid replacing an active overlay from unrelated render branches.
- The static list window assumes equal row heights. Variable heights and full keyboard navigation of virtual rows have no coverage. Legacy widgets outside the matrix, including autocomplete and color selection, have no application-level certification.
- The browser environment must support native dialog and popover APIs. Global CSS and inline styles can conflict with existing host styles and strict CSPs. Test those constraints in an isolated pilot before adoption.
