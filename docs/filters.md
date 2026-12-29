# Search and filters

Run `python3 -m http.server 8080 --bind 127.0.0.1` at the repository root.
Open [the interactive example](http://127.0.0.1:8080/examples/filters.html).
Use Forest / Iris for density and shape, Light / Dark for contrast.
Run `node tests/filters.mjs` after installing Playwright Chromium and WebKit.

| Layout | Use | Default |
| --- | --- | --- |
| FilterForm | Multi-field administration, expandable secondary fields | Manual |
| FilterToolbar | Lists with frequent controls, more filters and removable chips | Instant |
| FilterDrawer | Advanced filters, including small screens | Manual, Escape discards draft |
| CompactSearch | Sidebar, supply one search field | Instant, no chips |

Use Sigil's built-in names in TSX. In a plain DOM host, set
`<html data-sigil-base="host">` before importing the compiled runtime/ui.js
alongside runtime/runtime.js. Other frameworks can mount the returned element
in an empty container after client mount and remove it at unmount. Keep a single
owner for each control. No server rendering or framework-specific bindings are assumed.

```js
import { FilterToolbar } from './runtime/ui.js';
const filters = FilterToolbar({
  fields: [
    { name: 'q', label: 'Title' },
    { name: 'state', label: 'State', type: 'select', options: ['Open', 'Done'] },
    { name: 'dates', label: 'Created', type: 'range', more: true }
  ],
  initial: { state: 'Open' },
  onQuery(values) { console.log(values); }
});
document.querySelector('main').append(filters);
```

Use unique field names. Search and select return strings (empty means all),
multi returns string arrays and range returns two ISO date strings with open
ends represented by empty strings. Options accept strings or {label,value}.
An existing input or select can be passed as control. After restoring values
externally call filters.sync() to refresh chips without querying. Initial values
do not fire onQuery. Use labels for translated actions (see SigUI.FilterProps).
Set mode to instant or manual. Enter submits, removing a chip commits immediately.
Reset clears all fields and stays disabled while no condition is set.
Manual drawer reset edits the draft until Apply.
The caller owns persistence, debouncing, cancellation, paging and results.
Use filters.setStatus('Loading', true) then filters.setStatus('No results')
or filters.setStatus('') when done. Do not put filters inside another form.

Scope CSS variables to the host. Use --sigil-filter-accent, --sigil-filter-on-accent,
--sigil-filter-radius and --sigil-filter-gap with the existing --sigil-colors-white,
--sigil-colors-gray-300 and --sigil-colors-gray-900 surface, border and text tokens.
Keep focus visible, ensure sufficient contrast in both themes, and let controls wrap.
