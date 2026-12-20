# Rust, WebAssembly and workers

Keep TSX, signals, DOM updates, browser APIs and SigUI on the main thread. Start with the browser's built-ins. Use a worker to keep long computations off the UI thread. Consider WASM for a portable Rust algorithm when measured latency or sharing tested code justifies the download, memory and boundary copies. A desktop shell with a native Rust backend can call the same core directly through its native command layer. Keep bindings in small adapters.

## Run the example

From the repository root, with the Rust toolchain, Node and npm installed, run

```sh
rustup target add wasm32-unknown-unknown
cargo install wasm-bindgen-cli --version 0.2.129 --locked --bin wasm-bindgen
cargo build --locked
npm ci
./target/debug/sig build -d examples/wasm --wasm kernel -o examples/wasm/dist
npx tsc -p examples/wasm
./target/debug/sig serve -d examples/wasm --wasm kernel
```

Open the printed loopback URL. Try JS first with the network panel open. The Rust button downloads bindings and a binary on first use. All buttons sort the same 64 independent 64 KiB blocks and show the upper median of the first block. Cancel stops the active job. For a deployment, serve the contents of `dist` at the site root.

## Add a crate to a Sigil project

1. Add a Rust library in `kernel/`. Set `[lib]` to `crate-type = ["cdylib"]`, pin `wasm-bindgen` to the CLI version, export functions with `#[wasm_bindgen]` and commit the Cargo lockfile. See the [manifest](../examples/wasm/kernel/Cargo.toml) and [Rust function](../examples/wasm/kernel/src/lib.rs). Use a thin wrapper crate if a workspace has several libraries.
2. Pass `--wasm kernel` to **both** commands. The path is relative to `-d`. Only build trusted crates. Cargo can execute build scripts and procedural macros on the host. Sigil invokes Cargo with `--locked --release --target wasm32-unknown-unknown`, reads its reported cdylib and runs `wasm-bindgen --target web --typescript`. A failed generation leaves the previous staged output intact. Keep `public/sigil-wasm` free. Without the flag no Rust library is built and the app must supply any absolute imports itself.
3. The dev server generates `.sigil-wasm/` at startup. Restart it after Rust changes. TSX keeps its existing watch behavior. Production writes `sigil-wasm/` inside the selected output. Ignore both generated directories in Git. Map `/sigil-wasm/*` to the generated directory in TypeScript as in [tsconfig.json](../examples/wasm/tsconfig.json). Refresh the production build before typechecking if both directories exist. The example checks production types first.
4. Keep declarations and companion files together. Sigil strips types with SWC. Use `tsc` separately to check the generated Rust signatures. For short work in the current JS realm, use

```ts
import { loadWasm } from '/sigil-wasm/tasks.js';

const { sort_block } = await loadWasm();
const sorted = sort_block(new Uint8Array([8, 1, 3]));
```

Concurrent calls share one initialization per realm. A failed initialization clears the pending promise for retry. A browser can cache a failed ES module import. Recreate the worker or reload for that case. Calling a synchronous Rust export on the main thread still blocks rendering.

## Schedule work

For a dedicated worker, create `src/worker.ts` and install one handler. Use the same input, output and progress types at both ends. These TypeScript generics describe the application's message protocol. The Rust export signatures come from wasm-bindgen.

```ts
import { expose, loadWasm } from '/sigil-wasm/tasks.js';

expose<Uint8Array, Uint8Array>(async (bytes, report) => {
    const { sort_block } = await loadWasm();
    const value = sort_block(bytes);
    report(value.byteLength);
    return { value, transfer: [value.buffer as ArrayBuffer] };
});
```

In a component initializer, create a queue and register cleanup. Use a new controller for each operation.

```ts
import { createTaskWorker } from '/sigil-wasm/tasks.js';

const tasks = createTaskWorker<Uint8Array, Uint8Array>(
    new URL('./worker.js', import.meta.url)
);
onUnmount(() => tasks.dispose());
const completed = signal(0);

function sort(bytes: Uint8Array<ArrayBuffer>, signal: AbortSignal) {
    return tasks.run(bytes, {
        signal, transfer: [bytes.buffer], onProgress: n => completed.set(n)
    });
}
```

The first run starts one module worker. Jobs execute in order and reuse the instance. Send progress at useful intervals, as in the [block loop](../examples/wasm/src/worker.ts). A single opaque synchronous call has no intermediate progress. Avoid per-element messages.

- Transferring a buffer detaches **all** its views at dispatch. Pass an owned buffer or copy a subview first. An input waiting in the queue stays with its owner until dispatch. Leave it untouched while queued. wasm-bindgen may still copy into and out of linear memory.
- Aborting a queued job removes it. Aborting an active job terminates the worker, discards its module state and schedules the next job in a fresh worker. The default rejection is `AbortError`. Use a signal with a deadline for work that may hang. Termination cannot undo external effects.
- A thrown handler error returns its name and message. Worker load failures, cloning errors and throwing progress callbacks reject the job. Failed workers are discarded. `dispose()` rejects pending jobs, terminates the worker and prevents reuse. Release owned wasm-bindgen objects with their generated `free()` method when applicable. Directly loaded modules live with their realm.
- Handle errors at the application boundary. The [demo](../examples/wasm/src/main.tsx) can regenerate the exact input after transfer and fall back to native sort in yielding chunks. It displays the reason and respects cancellation. Only retry safe operations. A real application can offer a smaller input or an explicit unsupported state.

## Hosting and compatibility

Use HTTP(S), same-origin module workers and ES modules. Serve JS with a JavaScript MIME type and WASM as `application/wasm`. Return real errors for missing assets. Deploy the matching files together and revalidate stable URLs. No blob worker, shared memory, cross-origin isolation or JS string evaluation is required by this example.

Test the document and the worker response policies. The static tests allow same-origin scripts, workers and fetches, with `'wasm-unsafe-eval'` for WASM compilation on the script policy. Apply only the permissions needed by your app. If policy prohibits WASM, keep that policy and use the fallback. Existing UI styling has separate CSP considerations. Sigil does not change CSP headers.

The example source is MIT. Preserve the Sigil license and applicable third-party notices when redistributing. The example includes [dependency notices](../examples/wasm/public/THIRD-PARTY.txt). Review your own dependency tree and toolchain when building other modules.

## Reproduce the measurements

After setup, run `npx playwright install chromium webkit` and `npm run test:wasm`. Set `SIG` to use a different CLI executable. The test rebuilds the example twice, compares outputs, simulates a failed build, checks declarations, exercises dev and static HTTP servers and prints byte counts, raw timings and medians. Run the [ordinary regression suite](../README.md#verify-a-pinned-checkout) separately.

### One local run

macOS 27.3 arm64, Rust 1.99.1, wasm-bindgen 0.2.129, Node 22.23.4 and Playwright 1.63.0. Each cell shows the median in milliseconds for **first call / reused worker**.

| Browser | Uint8Array.sort | JS counting sort | Rust counting sort |
| --- | ---: | ---: | ---: |
| Chromium 153.0.8010.12 | 129.1 / 86.8 | 46.1 / 16.5 | 64.1 / 13.9 |
| WebKit 26.6 | 53 / 6 | 66 / 9 | 102 / 11 |

Each path transfers 4 MiB into a module worker, sorts each 64 KiB block independently, posts 64 progress updates and transfers the result back. Every output byte is checked against native sort outside the timed region. Cold samples (3 fresh contexts per engine) include worker creation, local HTTP requests with caching disabled and any WASM initialization. Warm samples (11 more calls in the third context) reuse the worker. Timing excludes page navigation, input generation and validation. This is a shared machine with substantial variance. For example, the Chromium WASM warm samples ranged from 9.3 to 21.2 ms. The native implementation can use a different algorithm. Rerun on target devices with realistic payloads and network conditions.

| Optional browser asset | Bytes | Gzip bytes |
| --- | ---: | ---: |
| Task helper | 4,196 | 1,360 |
| Demo worker entry | 475 | 290 |
| Binding JS | 5,881 | 1,775 |
| Rust binary | 21,071 | 8,667 |

The first two assets are shared by all worker paths in this demo. Only the Rust path requests the last two. Counts exclude shared app modules, type declarations and headers. Ordinary projects receive none of these four files.

After the last transfer and forced collection, Chromium reported worker JS heap usage of 285,884 / 293,340 / 339,596 bytes for native / JS / Rust respectively. Backing storage was 5,475 / 5,475 / 11,435 bytes. The initialized Rust module also reported 1,245,184 bytes of linear memory capacity. These counters describe different allocations and should be read separately. They do not measure peak memory, process RSS or WebKit heap usage.

In this run JS started faster than WASM on Chromium, while repeated WASM calls had a lower median. WebKit's native sort led both measurements. Prefer the simplest path that meets the actual latency and reuse goals.
