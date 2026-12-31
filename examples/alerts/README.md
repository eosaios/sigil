# Alert banner and details

Run `sig serve -d examples/alerts` and open the address printed by the CLI.
Use **View details** to inspect the import, or choose **Change theme** from
**More actions**. This example keeps all state in the current page.

## Show a summary

Sigil imports `AlertBanner` and `AlertDetails` when it compiles your TSX.
The banner needs a text title and a short summary. Use text, inline elements
or an array of both. Put the most useful action first and keep additional
commands in `more`. Each command takes a label, an onClick handler and an
optional disabled flag. Omit actions that are unavailable to this viewer.

```tsx
const banner = <AlertBanner
    tone="warning"
    title="Check your import"
    summary={[<strong>2 rows</strong>, " have missing titles."]}
    action={{ label: "View details", onClick: showDetails }}
    moreLabel="Import actions"
    more={[{ label: "Change theme", onClick: changeTheme }]}
    dismiss={{ label: "Dismiss notice", onClick: () => banner.remove() }}
/>;
```

Use `info` (the default), `success` or `warning` for a polite live region.
Reserve `danger` for urgent interruptions. A visible message should explain
the situation even when color is unavailable. Give the icon buttons accessible
names in the user's language. The menu supports Enter, Space, Up, Down, Home,
End, Escape and Tab. It uses the browser's Popover API.

## Open a detail view

Build `AlertDetails` when requested. Each metric has a label, a string or
number value, and an optional `highlight` flag. Set that flag in the caller so
a normal count can stay neutral. Use `leading` for a separate secondary command,
`actions` for other commands, `primary` for the next step, and `dismiss` for
closing the view. All four are optional. The [example](src/main.tsx) mounts it
in a labelled native dialog and removes the dialog on close. An inline panel
also works. Opening or dismissing the panel leaves the banner unchanged.
The host owns visibility, persistence, data loading and action results.

## Theme the controls

Scope custom properties to the container. Mount details under the same
container to inherit the theme. This example uses two palettes.

```css
.orchard {
    --sigil-alert-warning: #874100;
    --sigil-action: #206145;
    --sigil-on-action: white;
}
[data-sigil-theme="dark"] .orchard {
    --sigil-alert-warning: #ffcd84;
    --sigil-action: #a2f0c9;
    --sigil-on-action: #163021;
}
```

Override `--sigil-alert-info`, `--sigil-alert-success`, `--sigil-alert-warning`
and `--sigil-alert-danger` for individual tones. The background and outline
mix that accent into the surface by default. To choose exact colors, supply
`--sigil-alert-bg`, `--sigil-alert-outline`, `--sigil-alert-symbol` and
`--sigil-alert-on-symbol`. Check contrast against `--sigil-alert-surface`,
`--sigil-alert-text`, `--sigil-alert-muted` and `--sigil-alert-border`.
Use `--sigil-alert-radius`, `--sigil-alert-padding` and
`--sigil-alert-details-padding` to adjust spacing. Keep long text readable at
narrow widths and check focus indicators on each theme.

For an embedded host, `runtime/alerts.js` exports `createAlertComponents(h)`
and the scoped `alertStyles` string. Supply an element factory accepting
`(tag, props, ...children)` with DOM event handlers, and include the styles
once. The standalone module uses the same props as the Sigil components.
