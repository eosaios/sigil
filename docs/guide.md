# Sigil quick reference for agents

Start with `sig new` and keep one mount per entry. Read [types](../runtime/types.d.ts) for signatures and [Field Atlas](../examples/atlas/src/main.tsx) for a complete app. Use native elements for ordinary markup. Keep business behavior, labels, roles and theme overrides in the application.

## State, work and lifetime

| API | Contract |
| --- | --- |
| `signal(value)` | Read with `.get()`, write with `.set(next)`. Equality uses `Object.is`. Replace collections after edits. |
| `computed(getter)` | Eager, synchronous, read-only derivation. Keep the getter pure. A failed computation throws on read and retries when its dependencies change. |
| `effect(fn)` | Runs immediately. Later writes coalesce in a microtask. Register cleanup with the argument or return a cleanup function. Nested effects are disposed on parent rerun or disposal. Returns a disposer. |
| `batch(fn)`, `await nextTick()` | Batch related writes and flush effects on exit. Wait a tick before inspecting ordinary async patches. Exceptions in a nextTick callback reject its promise. |
| `watch(source, callback, { immediate })` | Observe a signal or getter. By default skip the initial callback. Callback reads do not add dependencies. |
| `defineComponent(setup)` | Setup returns a synchronous function that renders one HTMLElement. `onMount` runs after the first render, potentially before document insertion. Register `onUnmount` in setup. |
| `unmount(root)` | Immediately disposes bindings and removes the node. Ordinary removal under document.body is observed asynchronously. Explicitly unmount detached roots. Disposed nodes must be recreated. |
| `errorBoundary(View, fallback?)` | Wrap a component factory to handle synchronous setup and render failures. The fallback maps an error to an element. Handle events and async failures separately. |
| `resource(source, load)` | Load receives a key and AbortSignal. `.get()` returns loading, ready with value, or error with error. `.reload()` retries. `.dispose()` aborts. Superseded results cannot overwrite newer results. A thrown source getter enters the error state and can recover on a later signal update. |

Create shared signals outside the route. Create effects, resources and computed values inside setup to release them automatically. Outside setup, keep the disposer returned by `effect` or call `.dispose()` on the derived value or resource. A render function may run many times. Keep timers and network requests out of it.

```tsx
const Search = defineComponent(() => {
    const query = signal('');
    const hits = resource(query.get, async (q, signal) => {
        const response = await fetch('/search?q=' + encodeURIComponent(q), { signal });
        if (!response.ok) throw Error('Search unavailable');
        return response.text();
    });
    return () => {
        const result = hits.get();
        return <section>
            <label>Search<Input value={query.get()}
                onInput={e => query.set((e.target as HTMLInputElement).value)} /></label>
            {result.status === 'ready' ? <p>{result.value}</p> :
             result.status === 'loading' ? <p role="status">Loading</p> :
             <Button onClick={hits.reload}>Retry</Button>}
        </section>;
    };
});
```

The sample assumes an application-provided text endpoint. Validate structured responses before using them. Render untrusted content as text or `<CodeBlock code={text} />`. Tag names, CSS, prop names and URL policy must come from trusted code. Do not spread arbitrary input onto elements. Sigil rejects string event handlers, srcdoc and selected active URL schemes. It does not sanitize arbitrary HTML, CSS, Markdown or navigation targets.

## Routing and UI

- `createRouter({ basePath: '/app' }).addRoute('/items/:id', params => …).addRoute('*', …)` matches in registration order. Mount with `const stop = router.mount(outlet)` and call `stop()` on teardown. One active router drives `Link`, `Navigate`, `useQuery()` and `useParams()`. Use `router.navigate('/items/2?q=a', { replace: true })` for replacement. Restrict destinations to internal paths. A router prefix does not relocate static assets.
- `AppShell` takes a sidebar element and main children. `Tree` uses nested disclosures and leaf buttons. Supply `nodes` with stable `id`, `label` and optional `children`, plus `onSelect`. It uses native Tab/Enter behavior rather than an ARIA treeview.
- `DataTable` takes `label`, `rows`, `rowKey` and `columns` with `title` and `cell(row)`. Keep selection in application state. `Pagination` takes a one-based `page` and a `total` measured in pages. `VirtualList` assumes uniform pixel `itemHeight` and `height`. Use pagination for variable-height or accessibility-sensitive results.
- `Input`, `Select` and `Checkbox` take controlled values and native events. Label each field. `Button` defaults to `type="button"`. Use `type="submit"` for form submission.
- Conditionally render `Dialog` or `Drawer` with `title` and `onClose`. Clear the controlling signal in `onClose`. Use `Popover` with a unique `id` and trigger `label`. These components require native dialog and popover support. Do not nest interactive controls inside the trigger.
- Set `document.documentElement.dataset.sigilTheme` to `dark` or `light`. Override CSS variables on the root or a subtree. Examples include `--sigil-colors-primary`, `--sigil-colors-gray-900`, `--sigil-radii-md`, `--sigil-spacing-4` and `--sigil-sidebar`. Check both contrast and focus after changing tokens. Legacy controls still include inline styles and a shared global reset.

## Color roles

[Palette CSS](../runtime/palette.css) is opt-in. Copy it to the app's `public/` directory, link it from the entry page and mark a control group with `data-sigil-palette`. Supply overrides on that element. An ordinary inline Button can use the action pair without changing the white surface on its parent card.

```tsx
<section data-sigil-palette="editor">
    <Button data-sigil-action="primary">Save</Button>
    <Button data-sigil-action="primary" disabled>Unavailable</Button>
    <a data-sigil-link="help" href="#help">Help</a>
    <Badge variant="success">Saved</Badge>
</section>
```

```css
[data-sigil-palette="editor"] {
    --sigil-action: #204862;
    --sigil-on-action: #fff;
    --sigil-action-hover: #12394d;
    --sigil-focus: #106195;
    --sigil-link: #234d7b;
    --sigil-status-success-bg: #d6f1e5;
    --sigil-status-success-color: #15553b;
}
@media (prefers-color-scheme: dark) {
    [data-sigil-palette="editor"] {
        --sigil-action: #bedff7;
        --sigil-on-action: #101e2a;
        --sigil-action-hover: #e1f1fc;
        --sigil-focus: #9bccf2;
        --sigil-link: #bedff7;
    }
}
```

Match the surface and the effective theme of the host. Use a media query only in system mode. For an explicit theme or a user palette place the corresponding values on the group. The following roles can be set independently.

| Element | Custom properties and behavior |
| --- | --- |
| Primary Button | `--sigil-action`, `--sigil-on-action` and `--sigil-action-hover` feed the primary background, foreground and hover background. Put `data-sigil-action="primary"` on the inline Button. Class-based Buttons can read the same `--sigil-buttons-primary-*` values directly. |
| Accent and link | `data-sigil-accent` uses `--sigil-accent`. `data-sigil-link` uses `--sigil-link` and an underline. |
| Selectable item | `data-sigil-option` uses `--sigil-hover`. Selected, pressed or current-page items use `--sigil-selected`, `--sigil-on-selected` and stronger type. Use the appropriate native or ARIA state and preserve the control's keyboard behavior. |
| Keyboard and disabled | `--sigil-focus` controls the outline. Disabled actions use `--sigil-disabled`, `--sigil-on-disabled` and `--sigil-disabled-opacity` (1 by default). Test focus against both the control and its surroundings. |
| Status | Badge, Alert and showToast read `--sigil-status-{info,success,warning,danger}-{bg,color,border}` with their original fallback colors. Badge uses the first two slots. Toasts attach to the body, so define their variables there. These slots work independently of the optional stylesheet. |

Keep text or a meaningful symbol alongside color. Leave user content out of the control group. Exercise changes on actual controls with `npm run test:palette` in Chromium and WebKit.

## Upgrading a 0.1.0 checkout

1. Pin a commit, use its `Cargo.lock` with `--locked` and rebuild the binary whenever runtime sources change. The compatible tested pair is swc_core 0.87.28 and serde 1.0.204. Keep the serde pin while using this SWC line.
2. Refresh `sigil.d.ts` from `runtime/types.d.ts`. Use `jsx: "preserve"`, bundler module resolution and strict type checking. Sigil injects referenced globals in TS/TSX. Explicit imports from `/@runtime` and `/@ui` work too. Import `Text as Label` explicitly to avoid the DOM Text constructor in TypeScript. Native JSX props remain permissive.
3. Use relative files inside `src/`. Literal imports, re-exports and dynamic imports target sibling JS modules. The build checks literal local paths against emitted module names before replacing the output directory. It cannot check computed paths or verify named exports. Avoid duplicate basenames, directory aliases and bare npm imports. No automatic chunk optimization or dependency bundling is provided. Move static assets to `public/` and use root-relative URLs.
4. Reference entries as `<script type="module" src="/src/entry.tsx"></script>` or import them in a module script. The CLI uses [html5gum](licenses/html5gum.txt) to locate script elements. Mark a development-only script with `data-sigil-dev` to remove the entire element from static builds. Upgrade older reload scripts by adding the marker. Text mentioning `/@reload` no longer triggers removal.
5. Use an empty destination on the first build. Subsequent builds replace only directories marked `.sigil-build`. The debug server includes inline maps. Production keeps runtime license headers and omits embedded application sources. Configure the static host for route fallback.
6. JSX and `h(Component, props, ...children)` supply both `props.children` as an array and variadic children. A Fragment wraps content in a `span` with `display: contents`. Use native table structure. Do not cache a disposed component node for reuse.

## Welcome screens and sign-in cards

Use the standalone [Welcome view](../runtime/welcome.d.ts) in a browser host that supports modal dialogs. Import `runtime/welcome.js` and its scoped `runtime/welcome.css` together. This optional module works with both Sigil and ordinary DOM components. It has no account service, storage or network dependency.

```js
import { Welcome } from './runtime/welcome.js'
import './runtime/welcome.css'

const view = Welcome({
    name: 'Atlas', logo: '/atlas.svg', mode: 'screen',
    onChoose(id) {
        page.choices.selected = id
        view.update(page)
    },
    onAction(id) {
        if (id === 'done') view.dispose()
    }
})
const page = {
    id: 'scheme', title: 'Choose an appearance',
    choices: {
        selected: 'system',
        items: ['system', 'light', 'dark'].map(id => ({id, label: id, preview: id}))
    },
    actions: [{kind: 'primary', id: 'done', label: 'Continue'}],
    progress: {index: 0, total: 2, label: 'Setup'}
}
view.show(page)
```

Choose `card` for an on-demand prompt. Set `closeLabel` and `onDismiss` together to enable the close button and Escape. Omit `progress` for a single step. Buttons forward stable action IDs to the host. For pending operations, set `busy` on the initiating action and provide a cancel action. Use `status` or `error` for a localized, safe message. Hosts should abort their own pending work before calling `dispose()` on unmount.

Labels render as text. Radio groups support arrow keys, Home and End. A page update preserves focus on a matching control. Built-in motion follows the system preference. Scope colors to the view with `--sw-bg`, `--sw-ink`, `--sw-surface`, `--sw-muted`, `--sw-accent`, `--sw-end` and `--sw-ring`. Check foreground contrast across the gradient when overriding them.
