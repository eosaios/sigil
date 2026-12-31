// Copyright (c) 2026 DreamSailing
// SPDX-License-Identifier: MIT

// Kept separate from the global reset so embedded controls can share a host theme.
export const alertStyles = `
.sigil-alert, .sigil-alert-details {
    --_ink: var(--sigil-alert-text, var(--sigil-colors-gray-900, #182230));
    --_muted: var(--sigil-alert-muted, var(--sigil-colors-gray-600, #49576b));
    --_surface: var(--sigil-alert-surface, var(--sigil-colors-white, #fff));
    --_edge: var(--sigil-alert-border, var(--sigil-colors-gray-200, #dce2eb));
    --_accent: var(--sigil-alert-info, var(--sigil-status-info-color, #1958b8));
    color: var(--_ink); font: inherit; font-size: var(--sigil-alert-size, .875rem);
    line-height: 1.45; min-width: 0; overflow-wrap: anywhere;
}
:is(.sigil-alert,.sigil-alert-details)[data-tone=success] {
    --_accent: var(--sigil-alert-success, var(--sigil-status-success-color, #117443));
}
:is(.sigil-alert,.sigil-alert-details)[data-tone=warning] {
    --_accent: var(--sigil-alert-warning, var(--sigil-status-warning-color, #92520d));
}
:is(.sigil-alert,.sigil-alert-details)[data-tone=danger] {
    --_accent: var(--sigil-alert-danger, var(--sigil-status-danger-color, #bd283d));
}
[data-sigil-theme=dark] :is(.sigil-alert,.sigil-alert-details) {
    --sigil-status-info-color: #98c4ff; --sigil-status-success-color: #7ae2aa;
    --sigil-status-warning-color: #ffca79; --sigil-status-danger-color: #ff9ca3;
}
.sigil-alert {
    display: flex; align-items: center; flex-wrap: wrap; gap: .65rem .875rem;
    padding: var(--sigil-alert-padding, .875rem 1rem);
    border-radius: var(--sigil-alert-radius, .625rem);
    border: 1px solid var(--sigil-alert-outline, color-mix(in srgb,var(--_accent) 22%,var(--_surface)));
    background: var(--sigil-alert-bg, color-mix(in srgb,var(--_accent) 6%,var(--_surface)));
}
.sigil-alert-copy { display: flex; gap: .875rem; align-items: center; flex: 1 1 17rem; min-width: 0 }
.sigil-alert-copy > div { min-width: 0 }
.sigil-alert-symbol {
    display: grid; place-items: center; flex: none; width: 1.5rem; height: 1.5rem;
    border-radius: 50%; font-weight: 750; font-family: system-ui, sans-serif;
    background: var(--sigil-alert-symbol, var(--_accent)); color: var(--sigil-alert-on-symbol,var(--_surface));
}
.sigil-alert-title { font-weight: 650; font-size: 1.075em }
.sigil-alert-summary { margin: .25rem 0 0; color: var(--_muted) }
.sigil-alert-summary strong, .sigil-alert-metrics [data-emphasis=true] { color: var(--_accent); font-weight: 700 }
.sigil-alert-actions, .sigil-alert-head, .sigil-alert-footer {
    display: flex; gap: .5rem; flex-wrap: wrap; align-items: center; min-width: 0;
}
.sigil-alert-actions { margin-inline-start: auto }
.sigil-alert-head, .sigil-alert-footer { justify-content: space-between }
.sigil-alert-head h2 { margin: 0; font-size: 1.2em; line-height: 1.35; color: inherit; font-weight: 650 }
.sigil-alert-button {
    appearance: none; color: inherit; background: var(--_surface); font: inherit; line-height: 1.4;
    border: 1px solid var(--_edge); border-radius: var(--sigil-alert-button-radius,.45rem);
    padding: .5rem .75rem; min-height: 2.25rem; min-width: 0; cursor: pointer; overflow-wrap: anywhere;
}
.sigil-alert-button[data-kind=icon] {
    border-color: transparent; background: transparent; font-size: 1.25rem;
    line-height: 1; padding: .25rem; min-width: 2.25rem;
}
.sigil-alert-button[data-kind=primary] {
    background: var(--sigil-action,var(--sigil-colors-primary,#2458bc));
    border-color: transparent; color: var(--sigil-on-action,var(--_surface));
}
.sigil-alert-button:enabled:hover { box-shadow: inset 0 0 0 1px var(--_accent) }
.sigil-alert-button:focus-visible { outline: 3px solid var(--sigil-focus,var(--_accent)) !important; outline-offset: 2px }
.sigil-alert-button:disabled { opacity: .6; cursor: default }
.sigil-alert-menu {
    position: fixed; inset: auto; box-sizing: border-box; margin: 0; padding: .5rem;
    width: min(14rem, calc(100vw - 1rem)); overflow: auto; color: var(--_ink);
    border: 1px solid var(--_edge); background: var(--_surface);
    border-radius: .625rem; box-shadow: 0 .5rem 1.5rem #10182820;
}
.sigil-alert-menu .sigil-alert-button { display: block; width: 100%; border: 0; text-align: start }
.sigil-alert-details {
    background: var(--_surface); padding: var(--sigil-alert-details-padding,1.375rem);
    border: var(--sigil-alert-details-border,1px solid var(--_edge)); border-radius: .75rem;
}
.sigil-alert-metrics {
    display: grid; grid-template-columns: repeat(2,minmax(0,1fr)); margin: 1.25rem 0; gap: .75rem;
}
.sigil-alert-metrics > div { padding: .875rem; border: 1px solid var(--_edge); border-radius: .5rem }
.sigil-alert-metrics dt { margin: 0; color: var(--_muted); font-weight: 400 }
.sigil-alert-metrics dd { font-size: 1.625rem; font-variant-numeric: tabular-nums; font-weight: 650; margin: .4rem 0 0 }
@media (max-width: 36rem) {
    .sigil-alert-copy { flex-basis: 100%; align-items: flex-start }
    .sigil-alert-metrics { gap: .5rem }
    .sigil-alert-metrics > div { padding: .625rem }
    .sigil-alert-details { padding: var(--sigil-alert-details-padding,1rem) }
}
@media (forced-colors: active) {
    .sigil-alert, .sigil-alert-symbol, .sigil-alert-button { border: 1px solid ButtonText }
}
`;

const symbols = { info: 'i', success: '✓', warning: '!', danger: '!' };

function menuButtons(panel) {
    return Array.from(panel.querySelectorAll('button:enabled'));
}

function hideMenu(panel, restore = true) {
    if (panel.matches(':popover-open')) panel.hidePopover();
    const trigger = panel.previousElementSibling;
    trigger.setAttribute('aria-expanded', 'false');
    if (restore) trigger.focus();
}

function openMenu(trigger, last = false) {
    const panel = trigger.nextElementSibling;
    if (!panel.matches(':popover-open')) panel.showPopover();
    trigger.setAttribute('aria-expanded', 'true');
    const box = trigger.getBoundingClientRect();
    const gap = 8;
    const below = innerHeight - box.bottom - gap * 2;
    const above = box.top - gap * 2;
    const up = below < panel.scrollHeight && above > below;
    panel.style.maxHeight = Math.max(0, up ? above : below) + 'px';
    panel.style.left = Math.max(gap, Math.min(innerWidth - panel.offsetWidth - gap, box.right - panel.offsetWidth)) + 'px';
    panel.style.top = (up ? box.top - panel.offsetHeight - gap : box.bottom + gap) + 'px';
    menuButtons(panel).at(last ? -1 : 0)?.focus();
}

function menuKeys(event) {
    const panel = event.currentTarget;
    const buttons = menuButtons(panel);
    const index = buttons.indexOf(event.target);
    let next;
    switch (event.key) {
        case 'Escape':
            event.preventDefault();
            event.stopPropagation();
            hideMenu(panel);
            return;
        case 'Tab': {
            const trigger = panel.previousElementSibling;
            const actions = trigger.closest('.sigil-alert-actions');
            const buttons = Array.from(actions.querySelectorAll('button:enabled:not([role=menuitem])'));
            const next = buttons[buttons.indexOf(trigger) + (event.shiftKey ? -1 : 1)];
            hideMenu(panel);
            if (next) {
                event.preventDefault();
                next.focus();
            }
            return;
        }
        case 'Home': next = 0; break;
        case 'End': next = buttons.length - 1; break;
        case 'ArrowUp': next = (index - 1 + buttons.length) % buttons.length; break;
        case 'ArrowDown': next = (index + 1) % buttons.length; break;
        default: return;
    }
    event.preventDefault();
    buttons[next]?.focus();
}

// A small renderer boundary lets embedded hosts use their own element factory.
// The host owns visibility, mutations and when to mount the detail view.
export function createAlertComponents(h) {
    function actionButton(action, kind, icon) {
        if (!action) return null;
        return h('button', {
            type: 'button', className: 'sigil-alert-button', 'data-kind': kind,
            'aria-label': icon ? action.label : undefined,
            disabled: !!action.disabled, onClick: action.onClick,
        }, icon ?? action.label);
    }

    function overflow(items, label) {
        return h('span', { className: 'sigil-alert-overflow' },
            h('button', {
                type: 'button', className: 'sigil-alert-button', 'data-kind': 'icon',
                'aria-label': label, 'aria-haspopup': 'menu', 'aria-expanded': 'false',
                disabled: items.every(item => item.disabled),
                onPointerDown(event) {
                    // Identify the invoker before the browser's light-dismiss step.
                    const trigger = event.currentTarget;
                    trigger.popoverTargetElement = trigger.nextElementSibling;
                },
                onClick(event) {
                    event.preventDefault();
                    const trigger = event.currentTarget;
                    const panel = trigger.nextElementSibling;
                    if (panel.matches(':popover-open')) hideMenu(panel);
                    else openMenu(trigger);
                },
                onKeyDown(event) {
                    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
                        event.preventDefault();
                        openMenu(event.currentTarget, event.key === 'ArrowUp');
                    }
                },
            }, '⋯'),
            h('div', {
                className: 'sigil-alert-menu', popover: 'auto', role: 'menu', 'aria-label': label,
                onKeyDown: menuKeys,
                onToggle(event) {
                    const panel = event.currentTarget;
                    panel.previousElementSibling?.setAttribute('aria-expanded', String(panel.matches(':popover-open')));
                },
            }, ...items.map((item, key) => h('button', {
                key, type: 'button', className: 'sigil-alert-button', role: 'menuitem',
                tabIndex: -1, disabled: !!item.disabled,
                onClick(event) {
                    hideMenu(event.currentTarget.parentElement);
                    item.onClick(event);
                },
            }, item.label))));
    }

    function AlertBanner({ title, summary, tone = 'info', action, more = [], moreLabel = 'More actions', dismiss }) {
        const variant = Object.hasOwn(symbols, tone) ? tone : 'info';
        return h('section', { className: 'sigil-alert', 'data-tone': variant, 'aria-label': title },
            h('div', { className: 'sigil-alert-copy', role: variant === 'danger' ? 'alert' : 'status' },
                h('span', { className: 'sigil-alert-symbol', 'aria-hidden': 'true' }, symbols[variant]),
                h('div', {}, h('strong', { className: 'sigil-alert-title' }, title),
                    h('p', { className: 'sigil-alert-summary' }, summary))),
            action || more.length || dismiss ? h('div', { className: 'sigil-alert-actions' },
                actionButton(action, 'action'),
                more.length ? overflow(more, moreLabel) : null,
                actionButton(dismiss, 'icon', '×')) : null);
    }

    function AlertDetails({ title, metrics, tone = 'info', leading, actions = [], primary, dismiss }) {
        return h('section', { className: 'sigil-alert-details', 'aria-label': title, 'data-tone': tone },
            h('div', { className: 'sigil-alert-head' },
                h('h2', {}, title), actionButton(dismiss, 'icon', '×')),
            h('dl', { className: 'sigil-alert-metrics' }, ...metrics.map(({ label, value, highlight }, key) =>
                h('div', { key }, h('dt', {}, label),
                    h('dd', { 'data-emphasis': highlight ? 'true' : undefined }, value)))),
            leading || actions.length || primary ? h('div', { className: 'sigil-alert-footer' },
                actionButton(leading, 'action'),
                h('div', { className: 'sigil-alert-actions' },
                    ...actions.map(item => actionButton(item, 'action')), actionButton(primary, 'primary'))) : null);
    }

    return { AlertBanner, AlertDetails };
}
