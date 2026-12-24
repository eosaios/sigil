# Sigil

Sigil is an MIT-licensed UI framework for people and AI agents writing TSX. The Rust CLI compiles modules with SWC. The browser runs native ES modules, explicit signals and SigUI components.

[AI and API guide](docs/guide.md) · [Validation and limitations](docs/validation.md) · [Field Atlas example](examples/atlas/src/main.tsx) · [中文快速开始](#中文快速开始)

## Try it

Use stable Rust and Cargo. For the repository checks use Node 20+ and npm.

```sh
git clone https://github.com/eosaios/sigil.git
cd sigil
cargo build --release --locked
./target/release/sig serve -d examples/atlas --port 3000
```

Open [Field Atlas](http://localhost:3000/catalog) on the port printed by the CLI. The catalog uses synthetic observations. Try filtering, selecting two pages and opening a specimen. Enable editor controls in Settings to save a selection for this session. The example needs no account or backend.

## Create an app

```sh
./target/release/sig new my-app
./target/release/sig serve -d my-app
# In another terminal, from the repository root
./target/release/sig build -d my-app -o my-app/dist
```

The CLI embeds the runtime, SigUI and starter declarations. Replace `my-app/src/main.tsx` with this complete entry.

```tsx
const Counter = defineComponent(() => {
    const count = signal(0);
    const doubled = computed(() => count.get() * 2);
    return () => <Button onClick={() => count.set(count.get() + 1)}>
        Double {doubled.get()}
    </Button>;
});
document.getElementById('app')!.appendChild(Counter());
```

Sigil inserts imports for referenced, unbound framework names. `h` creates real nodes. A reactive view creates a candidate DOM subtree and patches the mounted nodes. Stable, unique keys enable keyed reordering of ordinary elements. Nested component instances constructed during a parent render are recreated. Store state that must outlive a route above the route view.

SigUI buttons support `primary`, `secondary`, `ghost`, `text`, `danger` and icon-only forms, with `xs` 24px / `sm` 28px / `md` 32px / `lg` 40px sizes and built-in hover, focus-visible, disabled and loading states. The default is the compact desktop `sm` size; use `size="md"` for form actions. Icon-only and danger semantics compose:

```tsx
<Button variant="icon" label="Refresh" icon={<svg aria-hidden="true">…</svg>} />
<Button variant="secondary" danger>Remove</Button>
<Button loading loadingLabel="Saving">Save</Button>
```

Build output targets a site root. Serve `dist` over HTTP, with an HTML fallback for history routes and real 404s for missing assets. Keep sources and secrets outside `public/`. Only place generated files in the output directory.

## Verify a pinned checkout

```sh
git rev-parse HEAD
npm ci
npx playwright install chromium webkit
cargo test --locked
npm test
npm run test:strict
npm run test:runtime
npm run typecheck
cargo build --locked
npm run test:browser
```

Use a reviewed commit SHA and its lockfiles for repeatable consumption. `sig build` strips types. Run `tsc -p my-app` separately to check the generated project. The repository also includes a [documentation site](docs-site) and a [small demo](demo-project). Historical reports describe earlier snapshots.

## 中文快速开始

Sigil 面向人和 AI 协作编写 TSX。用 `cargo build --release --locked` 构建独立 CLI，运行 `./target/release/sig serve -d examples/atlas` 打开合成数据示例。`sig new` 会生成入口、类型声明和 tsconfig。用 `.get()` 读信号，`.set()` 更新值。在组件初始化中创建状态，在返回的渲染函数中读取状态。组件更新时对真实 DOM 做差异协调，列表请使用稳定唯一的键。

[接入与升级](docs/guide.md) · [验证范围](docs/validation.md) · [MIT License](LICENSE)

Copyright (c) 2026 DreamSailing
