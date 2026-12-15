// Copyright (c) 2026 DreamSailing
// SPDX-License-Identifier: MIT

// Runs in the built application on both browser engines.
export async function checkControls() {
    const { h, signal, defineComponent, nextTick, unmount } = await import('/runtime/runtime.js');
    const options = signal(['A']);
    const keys = signal(['A', 'B', 'C']);
    const open = signal(true);
    const View = defineComponent(() => () => h('section', {},
        h('select', { value: options.get().at(-1) },
            options.get().map(value => h('option', { key: value, value }, value))),
        h('details', { open: open.get() }, h('summary', {}, 'More')),
        h('div', {}, keys.get().map(key => h('input', { key, value: key })))));
    const root = View();
    document.body.appendChild(root);
    try {
        for (const values of [['A','B'], ['C','D']]) {
            options.set(values);
            await nextTick();
            if (root.querySelector('select').value !== values.at(-1)) throw Error('selection lost');
        }
        const field = root.querySelectorAll('input')[2];
        field.focus();
        field.setSelectionRange(0, 1);
        keys.set(['C', 'A', 'B']);
        open.set(false);
        await nextTick();
        if (root.querySelector('details').open) throw Error('details still open');
        if (root.querySelector('input') !== field || document.activeElement !== field ||
            field.selectionStart !== 0 || field.selectionEnd !== 1) throw Error('keyed focus or selection lost');
    } finally { unmount(root); }
}
