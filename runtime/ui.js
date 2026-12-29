// Copyright (c) 2026 DreamSailing
// SPDX-License-Identifier: MIT

// Sigil UI Component Library — v0.1.1
// Headless + inline styles, zero external dependencies

import { h, signal, computed, defineComponent, range } from '/@runtime';

// --- Theme ---
const theme = {
    colors: {
        primary: '#2458bc',
        primaryHover: '#2563eb',
        danger: '#b42318',
        dangerHover: '#dc2626',
        success: '#22c55e',
        warning: '#f59e0b',
        gray: { 50: '#f9fafb', 100: '#f3f4f6', 200: '#e5e7eb', 300: '#d1d5db', 400: '#9ca3af', 500: '#6b7280', 600: '#4b5563', 700: '#374151', 800: '#1f2937', 900: '#111827' },
        white: '#ffffff',
        black: '#000000',
    },
    radii: { sm: '6px', md: '8px', lg: '12px', full: '9999px' },
    shadows: { sm: '0 1px 2px rgba(0,0,0,0.05)', md: '0 4px 6px -1px rgba(0,0,0,0.1)', lg: '0 10px 15px -3px rgba(0,0,0,0.1)' },
    fontSizes: { xs: '12px', sm: '14px', base: '16px', lg: '18px', xl: '20px', '2xl': '24px', '3xl': '30px', '4xl': '36px' },
    fontWeights: { normal: '400', medium: '500', semibold: '600', bold: '700', extrabold: '800' },
    spacing: { 0: '0', 1: '4px', 2: '8px', 3: '12px', 4: '16px', 5: '20px', 6: '24px', 8: '32px', 10: '40px', 12: '48px', 16: '64px' },
};

// Expose existing tokens as overridable CSS variables, retaining standalone fallbacks.
function tokens(group, prefix = '--sigil') {
    for (const [key, value] of Object.entries(group)) {
        const name = prefix + '-' + key.replace(/[A-Z]/g, m => '-' + m.toLowerCase());
        if (typeof value === 'object') tokens(value, name);
        else group[key] = 'var(' + name + ', ' + value + ')';
    }
}
tokens(theme);

function css(obj) {
    return Object.entries(obj).map(([k, v]) => {
        const prop = k.replace(/[A-Z]/g, m => '-' + m.toLowerCase());
        return prop + ': ' + v;
    }).join('; ');
}

// --- Global styles ---
(function injectGlobalStyles() {
    if (document.getElementById('sigil-global')) return;
    const style = document.createElement('style');
    style.id = 'sigil-global';
    const bg = theme.colors.gray[50];
    const fg = theme.colors.gray[900];
    // Embedded applications may own typography, native controls and keyboard focus.
    const host = document.documentElement?.getAttribute('data-sigil-base') === 'host';
    const base = host ? [] : [
        '*, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }',
        'body { font-family: -apple-system, BlinkMacSystemFont, Segoe UI, Roboto, sans-serif; color: ' + fg + '; background: ' + bg + '; line-height: 1.5; }',
        'input, button, textarea, select { font: inherit; }',
        'button { cursor: pointer; border: none; }',
        `:focus-visible { outline: 3px solid ${theme.colors.primary} !important; outline-offset: 2px }`,
    ];
    style.textContent = [
        ...base,
        `.sg-filter { --sg-accent:var(--sigil-filter-accent,${theme.colors.primary}); --sg-gap:var(--sigil-filter-gap,.625rem); color:${theme.colors.gray[900]}; min-width:0; max-width:100% }
        .sg-filter .sg-row:not([hidden]) { display:flex; align-items:flex-end; gap:var(--sg-gap); flex-wrap:wrap; min-width:0 }
        .sg-filter .sg-row:not(:empty) + .sg-row:not(:empty), .sg-filter form + .sg-row:not(:empty) { margin-top:var(--sg-gap) }
        .sg-filter .sg-field { flex:1 1 11rem; min-width:0; max-width:100%; display:grid; gap:.25rem; grid-template-columns:minmax(0,1fr) }
        .sg-filter .sg-range { display:grid; gap:var(--sg-gap); grid-template-columns:repeat(auto-fit,minmax(min(9rem,100%),1fr)) }
        .sg-filter :is(input,select,button) { box-sizing:border-box; font:inherit; min-width:0; max-width:100%; min-height:2.25rem; background:${theme.colors.white}!important; color:inherit!important; border:1px solid ${theme.colors.gray[300]}!important; border-radius:var(--sigil-filter-radius,${theme.radii.md})!important; padding:.4em .75em!important }
        .sg-filter input[type=search] { padding-inline-start:2.5em!important }
        .sg-filter button { overflow-wrap:anywhere; cursor:pointer }
        .sg-filter button:disabled { opacity:.6; cursor:not-allowed }
        .sg-filter button:hover,.sg-filter .sg-chip { border-color:var(--sg-accent)!important; color:var(--sg-accent)!important }
        .sg-filter button[type=submit] { background:var(--sg-accent)!important; color:var(--sigil-filter-on-accent,${theme.colors.white})!important }
        .sg-filter :is(button,input,select):focus-visible { outline:2px solid var(--sg-accent)!important; outline-offset:2px }
        .sg-filter.sg-drawer .sg-field { flex-basis:100% }
        .sg-filter.sg-compact .sg-field { flex-basis:7rem }
        .sg-filter.sg-compact input[type=search]::-webkit-search-cancel-button { display:none }`,
        '@media (max-width: 640px) { .sigil-responsive-grid { grid-template-columns: 1fr !important; } }',
        '@media (max-width: 768px) { .sigil-responsive-flex { flex-direction: column !important; gap: ' + theme.spacing[3] + ' !important; } }',
        `[data-sigil-theme=dark] {
            color-scheme: dark;
            --sigil-colors-white:#172333; --sigil-colors-gray-50:#0e1622;
            --sigil-colors-gray-100:#223044; --sigil-colors-gray-200:#354761; --sigil-colors-gray-300:#657c9b;
            --sigil-colors-gray-400:#95a7bf; --sigil-colors-gray-500:#afc1dd; --sigil-colors-gray-600:#bbcbe2;
            --sigil-colors-gray-700:#d7e5f9; --sigil-colors-gray-800:#e6efff; --sigil-colors-gray-900:#f5f9ff;
            --sigil-colors-primary:#9bc3ff; --sigil-colors-primary-hover:#bdd7ff;
        }
        .sigil-shell { display:grid; min-height:100dvh; grid-template-columns:var(--sigil-sidebar,15rem) minmax(0,1fr) }
        .sigil-shell > aside { padding:1.25rem; background:${theme.colors.white}; border-right:1px solid ${theme.colors.gray[200]} }
        .sigil-shell > main { padding:clamp(1rem,3vw,3rem); min-width:0 }
        .sigil-data { width:100%; border-collapse:collapse; text-align:left; background:${theme.colors.white} }
        .sigil-data :is(td,th) { padding:.75rem 1rem; border-bottom:1px solid ${theme.colors.gray[200]} }
        .sigil-data th { color:${theme.colors.gray[600]}; font-size:.875rem }
        .sigil-overlay { color:inherit; background:${theme.colors.white}; border:0; margin:auto; width:min(30rem,92vw);
            padding:1.5rem; max-height:90dvh; overflow:auto; border-radius:${theme.radii.lg}; box-shadow:${theme.shadows.lg} }
        .sigil-overlay::backdrop { background:rgb(10 20 35 / .48) }
        .sigil-drawer { margin:0 0 0 auto; height:100dvh; max-height:none; max-width:100vw; border-radius:0 }
        .sigil-overlay header { display:flex; align-items:center; justify-content:space-between; gap:1rem; margin-bottom:1rem }
        .sigil-popover { width:min(21rem,90vw); margin:0; position:fixed; inset:auto; border:1px solid ${theme.colors.gray[200]} }
        .sigil-popover::backdrop { background:transparent }
        .sigil-code { white-space:pre-wrap; overflow-wrap:anywhere; background:${theme.colors.gray[100]}; padding:1rem; border-radius:${theme.radii.md} }
        .sigil-tree button { text-align:left; padding:.4rem; background:transparent; color:inherit }
        .sigil-tree ul { list-style:none; padding-inline-start:1rem }
        @media(max-width:760px) { .sigil-shell { grid-template-columns:minmax(0,1fr) } .sigil-shell > aside { padding:1rem } }
        @media(prefers-reduced-motion:reduce) { .sigil-shell * { transition:none !important; animation:none !important } }`,
        host ? '' : '@keyframes slideIn { from { opacity: 0; transform: translateX(20px); } to { opacity: 1; transform: translateX(0); } }',
    ].join('\n');
    document.head.appendChild(style);
})();

// --- Layout ---
export function Container(props, ...children) {
    const p = props || {};
    const maxWidth = p.maxWidth || '1200px';
    return h('div', { style: css({ maxWidth: maxWidth, margin: '0 auto', padding: p.padding || (theme.spacing[6] + ' ' + theme.spacing[4]) }) }, ...children);
}

export function Flex(props, ...children) {
    const p = props || {};
    return h('div', { style: css(mergeStyle({ display: 'flex', flexDirection: p.direction || 'row', alignItems: p.align || 'stretch', justifyContent: p.justify || 'flex-start', gap: p.gap || '0', flexWrap: p.wrap || 'nowrap' }, p.style)) }, ...children);
}

function mergeStyle(base, extra) {
    const result = Object.assign({}, base);
    if (extra && typeof extra === 'object') Object.assign(result, extra);
    return result;
}

export function Grid(props, ...children) {
    const p = props || {};
    const cols = Math.max(1, p.cols || 3);
    const responsive = p.responsive !== false;
    const templateCols = responsive
        ? 'repeat(auto-fill, minmax(min(calc(100% / ' + cols + '), 280px), 1fr))'
        : 'repeat(' + cols + ', 1fr)';
    return h('div', {
        className: responsive ? 'sigil-responsive-grid' : undefined,
        style: css(mergeStyle({ display: 'grid', gridTemplateColumns: templateCols, gap: p.gap || theme.spacing[6] }, p.style))
    }, ...children);
}

export function Stack(props, ...children) {
    const p = props || {};
    return h('div', { style: css(mergeStyle({ display: 'flex', flexDirection: 'column', gap: p.gap || theme.spacing[4] }, p.style)) }, ...children);
}

// --- Typography ---
export function Heading(props, ...children) {
    const p = props || {};
    const level = p.level || 'h1';
    const sizeMap = { h1: theme.fontSizes['4xl'], h2: theme.fontSizes['3xl'], h3: theme.fontSizes['2xl'], h4: theme.fontSizes.xl, h5: theme.fontSizes.lg, h6: theme.fontSizes.base };
    const weightMap = { h1: theme.fontWeights.extrabold, h2: theme.fontWeights.extrabold, h3: theme.fontWeights.bold, h4: theme.fontWeights.semibold, h5: theme.fontWeights.semibold, h6: theme.fontWeights.medium };
    return h(level, { style: css(mergeStyle({ fontSize: sizeMap[level] || theme.fontSizes.base, fontWeight: weightMap[level] || theme.fontWeights.normal, color: p.color || theme.colors.gray[900], letterSpacing: p.tight ? '-0.025em' : 'normal' }, p.style)) }, ...children);
}

export function Text(props, ...children) {
    const p = props || {};
    return h('span', { style: css(mergeStyle({ fontSize: p.size || theme.fontSizes.base, fontWeight: p.bold ? theme.fontWeights.bold : theme.fontWeights.normal, color: p.color || theme.colors.gray[600] }, p.style)) }, ...children);
}

// --- Card ---
export function Card(props, ...children) {
    const p = props || {};
    const borderStyle = p.border ? ('1px solid ' + theme.colors.gray[200]) : 'none';
    const shadowStyle = p.shadow !== false ? theme.shadows.md : 'none';
    return h('div', { style: css(mergeStyle({ background: p.bg || theme.colors.white, borderRadius: p.radius || theme.radii.lg, boxShadow: shadowStyle, border: borderStyle, padding: p.padding || theme.spacing[6] }, p.style)) }, ...children);
}

// --- Button ---
export function Button(props, ...children) {
    const p = props || {};
    const variant = p.variant || 'primary';
    const size = p.size || 'md';
    const sizes = {
        sm: { fontSize: theme.fontSizes.sm, padding: theme.spacing[1] + ' ' + theme.spacing[3] },
        md: { fontSize: theme.fontSizes.base, padding: theme.spacing[2] + ' ' + theme.spacing[4] },
        lg: { fontSize: theme.fontSizes.lg, padding: theme.spacing[3] + ' ' + theme.spacing[6] },
    };
    const variantStyles = {
        primary: { background: theme.colors.primary, color: theme.colors.white },
        secondary: { background: theme.colors.gray[100], color: theme.colors.gray[700] },
        danger: { background: theme.colors.danger, color: 'white' },
        ghost: { background: 'transparent', color: theme.colors.gray[700] },
        outline: { background: 'transparent', color: theme.colors.primary, border: '1px solid ' + theme.colors.primary },
    };
    const hoverStyles = {
        primary: { background: theme.colors.primaryHover },
        secondary: { background: theme.colors.gray[200] },
        danger: { background: theme.colors.dangerHover },
        ghost: { background: theme.colors.gray[100] },
        outline: { background: theme.colors.gray[100] },
    };
    const baseStyle = {
        display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
        fontWeight: theme.fontWeights.medium, borderRadius: theme.radii.md,
        transition: 'all 0.15s ease', border: 'none',
        cursor: p.disabled ? 'not-allowed' : 'pointer',
        opacity: p.disabled ? 0.6 : 1,
    };
    const currentVariant = variantStyles[variant] || variantStyles.primary;
    const currentHover = hoverStyles[variant] || hoverStyles.primary;
    const fullStyle = mergeStyle(mergeStyle(baseStyle, sizes[size] || sizes.md), currentVariant);

    const { variant: _, size: __, style, ...attrs } = p;
    return h('button', {
        type: 'button', ...attrs,
        style: css(mergeStyle(fullStyle, style)) + (typeof style === 'string' ? ';' + style : ''),
        onMouseEnter(e) { if (!p.disabled) Object.assign(e.currentTarget.style, currentHover); },
        onMouseLeave(e) { Object.assign(e.currentTarget.style, mergeStyle(fullStyle, style)); },
    }, ...children);
}

// --- Input ---
export function Input(props) {
    var p = props || {};
    var inputProps = {
        type: p.type || 'text',
        style: css(mergeStyle({
            width: '100%', padding: theme.spacing[3] + ' ' + theme.spacing[4],
            border: '1px solid ' + theme.colors.gray[300], borderRadius: theme.radii.md,
            fontSize: theme.fontSizes.base, color: theme.colors.gray[900],
            background: theme.colors.white,
        }, typeof p.style === 'object' ? p.style : {})),
    };
    var keys = Object.keys(p);
    for (var i = 0; i < keys.length; i++) {
        var k = keys[i];
        if (k !== 'style' && k !== 'type') {
            inputProps[k] = p[k];
        }
    }
    return h('input', inputProps);
}

// --- Textarea ---
export function Textarea(props) {
    var p = props || {};
    var textareaProps = {
        style: css(mergeStyle({
            width: '100%', padding: theme.spacing[3] + ' ' + theme.spacing[4],
            border: '1px solid ' + theme.colors.gray[300], borderRadius: theme.radii.md,
            fontSize: theme.fontSizes.base, color: theme.colors.gray[900],
            background: theme.colors.white,
            fontFamily: 'inherit', resize: p.resize || 'vertical',
            minHeight: p.minHeight || '80px',
        }, typeof p.style === 'object' ? p.style : {})),
    };
    var keys = Object.keys(p);
    for (var i = 0; i < keys.length; i++) {
        var k = keys[i];
        if (k !== 'style' && k !== 'resize' && k !== 'minHeight') {
            textareaProps[k] = p[k];
        }
    }
    return h('textarea', textareaProps);
}

// --- Badge ---
export function Badge(props, ...children) {
    const p = props || {};
    const variant = p.variant || 'default';
    const colorMap = {
        default: { bg: theme.colors.gray[100], color: theme.colors.gray[700] },
        success: { bg: '#dcfce7', color: '#166534' },
        danger: { bg: '#fee2e2', color: '#991b1b' },
        warning: { bg: '#fef3c7', color: '#92400e' },
        info: { bg: '#dbeafe', color: '#1e40af' },
    };
    const c = colorMap[variant] || colorMap.default;
    return h('span', { style: css(mergeStyle({ display: 'inline-flex', alignItems: 'center', padding: theme.spacing[1] + ' ' + theme.spacing[3], borderRadius: theme.radii.full, fontSize: theme.fontSizes.xs, fontWeight: theme.fontWeights.bold, background: c.bg, color: c.color, letterSpacing: '0.05em', textTransform: 'uppercase' }, p.style)) }, ...children);
}

// --- Avatar ---
export function Avatar(props) {
    const p = props || {};
    const name = (typeof p.name === 'string' && p.name) || '?';
    const size = p.size || 'md';
    const sizeMap = { sm: '32px', md: '40px', lg: '56px' };
    const fontSizeMap = { sm: theme.fontSizes.sm, md: theme.fontSizes.base, lg: theme.fontSizes.xl };
    const s = sizeMap[size] || sizeMap.md;
    return h('div', { style: css(mergeStyle({
        width: s, height: s, borderRadius: '50%',
        background: p.color || theme.colors.gray[200],
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        fontSize: fontSizeMap[size] || fontSizeMap.md, fontWeight: theme.fontWeights.bold,
        color: theme.colors.gray[600], flexShrink: '0',
    }, p.style)) }, name.charAt(0).toUpperCase());
}

// --- Table ---
export function Table(props, ...children) {
    const p = props || {};
    return h('div', { style: css(mergeStyle({ width: '100%', overflow: 'hidden' }, p.style)) }, ...children);
}

export function TableHeader(props, ...children) {
    const p = props || {};
    return h('div', { style: css(mergeStyle({ padding: theme.spacing[4], background: theme.colors.gray[50], borderBottom: '1px solid ' + theme.colors.gray[200], fontSize: theme.fontSizes.xs, fontWeight: theme.fontWeights.bold, color: theme.colors.gray[500], textTransform: 'uppercase', letterSpacing: '0.05em' }, p.style)) }, ...children);
}

export function TableRow(props, ...children) {
    const p = props || {};
    return h('div', { style: css(mergeStyle({ display: 'flex', alignItems: 'center', padding: theme.spacing[4], borderBottom: '1px solid ' + theme.colors.gray[100] }, p.style)) }, ...children);
}

export function TableBody(props, ...children) {
    const p = props || {};
    return h('div', { style: css(p.style || {}) }, ...children);
}

// --- Stat ---
export function Stat(props) {
    var p = props || {};
    var valueText = p.value;
    if (valueText && typeof valueText.get === 'function') {
        valueText = valueText.get();
    }
    return h('div', { style: css({
        background: theme.colors.white, borderRadius: theme.radii.lg,
        boxShadow: theme.shadows.sm, border: 'none', padding: theme.spacing[5],
        borderLeft: '4px solid ' + (p.accent || theme.colors.primary),
    }) },
        h('div', { style: css({ fontSize: theme.fontSizes.sm, color: theme.colors.gray[500], fontWeight: theme.fontWeights.bold, textTransform: 'uppercase', letterSpacing: '0.05em' }) }, p.label || ''),
        h('div', { style: css({ fontSize: theme.fontSizes['3xl'], fontWeight: theme.fontWeights.extrabold, color: theme.colors.gray[900], marginTop: theme.spacing[2] }) }, String(valueText !== undefined && valueText !== null ? valueText : ''))
    );
}

// --- Checkbox ---
export function Checkbox(props) {
    var p = props || {};
    var labelProps = mergeStyle({
        style: css({ display: 'inline-flex', alignItems: 'center', gap: theme.spacing[2], cursor: 'pointer', fontSize: theme.fontSizes.sm, fontWeight: theme.fontWeights.medium, color: theme.colors.gray[600], userSelect: 'none' })
    }, p.style || {});
    return h('label', labelProps,
        h('input', { type: 'checkbox', checked: p.checked || false, onChange: p.onChange, style: css({ width: '16px', height: '16px', accentColor: theme.colors.primary, cursor: 'pointer' }) }),
        p.label || ''
    );
}

// --- Divider ---
export function Divider(props) {
    const p = props || {};
    return h('hr', { style: css({ border: 'none', borderTop: '1px solid ' + theme.colors.gray[200], margin: p.margin || (theme.spacing[6] + ' 0') }) });
}

// --- Separator ---
export function Separator(props, ...children) {
    const p = props || {};
    return h('div', { style: css(mergeStyle({ display: 'flex', alignItems: 'center', gap: theme.spacing[3] }, p.style)) }, ...children);
}

// --- EmptyState ---
export function EmptyState(props, ...children) {
    const p = props || {};
    return h('div', { style: css(mergeStyle({ textAlign: 'center', padding: theme.spacing[12] + ' ' + theme.spacing[6], color: theme.colors.gray[400] }, p.style)) }, ...children);
}

// --- SearchInput ---
export function SearchInput(props) {
    var p = props || {};
    var inputProps = {
        type: 'text',
        placeholder: p.placeholder || 'Search...',
        style: css({
            width: '100%', padding: theme.spacing[3] + ' ' + theme.spacing[4] + ' ' + theme.spacing[3] + ' ' + theme.spacing[10],
            border: '1px solid ' + theme.colors.gray[300], borderRadius: theme.radii.md,
            fontSize: theme.fontSizes.base, color: theme.colors.gray[900],
            background: theme.colors.white,
        }),
    };
    // Merge additional props
    var keys = Object.keys(p);
    for (var i = 0; i < keys.length; i++) {
        var k = keys[i];
        if (k !== 'style' && k !== 'placeholder' && k !== 'type') {
            inputProps[k] = p[k];
        }
    }
    return h('div', { style: css({ position: 'relative' }, p.style || {}) },
        h('input', inputProps),
        h('span', { style: css({ position: 'absolute', left: theme.spacing[3], top: '50%', transform: 'translateY(-50%)', fontSize: '18px', color: theme.colors.gray[400], pointerEvents: 'none' }) }, '\u{1F50D}')
    );
}

// --- Modal ---
export function Modal(props, ...children) {
    const p = props || {};
    if (p.open === false) return null;
    return h('div', { style: css({
        position: 'fixed', inset: '0', zIndex: '50',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        background: 'rgba(0,0,0,0.5)',
    }) },
        h('div', { style: css(mergeStyle({
            background: theme.colors.white, borderRadius: theme.radii.lg,
            boxShadow: theme.shadows.lg, maxWidth: p.maxWidth || '512px',
            width: '90%', maxHeight: '80vh', overflow: 'auto',
            padding: p.padding || theme.spacing[6],
            position: 'relative',
        }, p.style)) },
            h('button', {
                onClick: p.onClose,
                style: css({
                    position: 'absolute', top: theme.spacing[3], right: theme.spacing[3],
                    background: 'transparent', fontSize: '20px', color: theme.colors.gray[400],
                    lineHeight: '1', padding: theme.spacing[1], borderRadius: theme.radii.sm,
                }),
            }, String.fromCharCode(215)),
            ...children
        )
    );
}

// --- Toast ---
var toastContainer = null;
function getToastContainer() {
    if (!toastContainer) {
        toastContainer = h('div', { style: css({
            position: 'fixed', top: theme.spacing[6], right: theme.spacing[6],
            zIndex: '60', display: 'flex', flexDirection: 'column', gap: theme.spacing[3],
        }) });
        document.body.appendChild(toastContainer);
    }
    return toastContainer;
}

export function showToast(message, opts) {
    opts = opts || {};
    var variant = opts.variant || 'info';
    var duration = opts.duration || 3000;
    var colorMap = {
        success: { bg: '#dcfce7', border: '#22c55e', color: '#166534' },
        danger: { bg: '#fee2e2', border: '#ef4444', color: '#991b1b' },
        warning: { bg: '#fef3c7', border: '#f59e0b', color: '#92400e' },
        info: { bg: '#dbeafe', border: '#3b82f6', color: '#1e40af' },
    };
    var c = colorMap[variant] || colorMap.info;
    var toast = h('div', { style: css({
        background: c.bg, borderLeft: '4px solid ' + c.border,
        borderRadius: theme.radii.md, padding: theme.spacing[3] + ' ' + theme.spacing[4],
        color: c.color, fontSize: theme.fontSizes.sm, fontWeight: theme.fontWeights.medium,
        boxShadow: theme.shadows.md, minWidth: '280px', maxWidth: '400px',
    }) }, message);
    getToastContainer().appendChild(toast);
    setTimeout(function() {
        toast.style.opacity = '0';
        toast.style.transition = 'opacity 0.2s';
        setTimeout(function() { toast.remove(); }, 200);
    }, duration);
}

// --- Tooltip ---
export function Tooltip(props, ...children) {
    var p = props || {};
    var tip = h('span', { style: css(mergeStyle({
        position: 'absolute', bottom: 'calc(100% + 8px)', left: '50%', transform: 'translateX(-50%)',
        background: theme.colors.gray[900], color: theme.colors.white,
        padding: theme.spacing[1] + ' ' + theme.spacing[3], borderRadius: theme.radii.sm,
        fontSize: theme.fontSizes.xs, whiteSpace: 'nowrap', zIndex: '40',
        pointerEvents: 'none', opacity: '0', transition: 'opacity 0.15s',
    }, p.tooltipStyle)) }, p.text || '');
    return h('div', mergeStyle({
        style: css({ position: 'relative', display: 'inline-block', cursor: 'pointer' }),
        onMouseEnter: function() { tip.style.opacity = '1'; },
        onMouseLeave: function() { tip.style.opacity = '0'; },
    }, p.style || {}), ...children, tip);
}

// --- Tabs ---
export function Tabs(props) {
    var p = props || {};
    var tabs = p.tabs || [];
    if (tabs.length === 0) return null;
    var active = Math.max(0, Math.min(tabs.length - 1, p.active !== undefined ? p.active : 0));
    var onTabChange = p.onChange || function() {};
    return h('div', { style: css(p.style || {}) },
        h('div', { style: css({ display: 'flex', borderBottom: '2px solid ' + theme.colors.gray[200] }) },
            tabs.map(function(tab, i) {
                var label = typeof tab === 'string' ? tab : (tab.label || '');
                var isActive = i === active;
                return h('button', {
                    onClick: function() { onTabChange(i); },
                    style: css({
                        padding: theme.spacing[3] + ' ' + theme.spacing[5],
                        fontSize: theme.fontSizes.sm, fontWeight: isActive ? theme.fontWeights.bold : theme.fontWeights.medium,
                        color: isActive ? theme.colors.primary : theme.colors.gray[500],
                        borderBottom: isActive ? ('2px solid ' + theme.colors.primary) : '2px solid transparent',
                        marginBottom: '-2px', background: 'transparent', cursor: 'pointer',
                    }),
                }, label);
            })
        ),
        h('div', { style: css({ padding: theme.spacing[4] + ' 0' }) },
            (tabs[active] && tabs[active].content) || null
        )
    );
}

// --- Select ---
export function Select(props) {
    var p = props || {};
    var options = p.options || [];
    var selectProps = {
        style: css({
            width: p.width || '100%', padding: theme.spacing[3] + ' ' + theme.spacing[4],
            border: '1px solid ' + theme.colors.gray[300], borderRadius: theme.radii.md,
            fontSize: theme.fontSizes.base, color: theme.colors.gray[900],
            background: theme.colors.white,  cursor: 'pointer',
        }),
    };
    // Merge only valid HTML attributes, exclude component-specific props
    var keys = Object.keys(p);
    for (var i = 0; i < keys.length; i++) {
        var k = keys[i];
        if (k !== 'style' && k !== 'options' && k !== 'width' && !k.startsWith('on')) {
            selectProps[k] = p[k];
        } else if (k.startsWith('on') && typeof p[k] === 'function') {
            selectProps[k] = p[k];
        }
    }
    return h('select', selectProps,
        options.map(function(opt) {
            var val = typeof opt === 'string' ? opt : opt.value;
            var label = typeof opt === 'string' ? opt : opt.label;
            return h('option', { value: val }, label);
        })
    );
}

// --- Pagination ---
export function Pagination(props) {
    var p = props || {};
    var page = p.page || 1;
    var total = p.total || 1;
    var onChange = p.onChange || function() {};
    var pages = [];
    var maxVisible = p.maxVisible || 5;

    if (total <= maxVisible + 2) {
        for (var i = 1; i <= total; i++) pages.push(i);
    } else {
        pages.push(1);
        var start = Math.max(2, page - Math.floor(maxVisible / 2));
        var end = Math.min(total - 1, start + maxVisible - 1);
        if (start > 2) pages.push('...');
        for (var j = start; j <= end; j++) pages.push(j);
        if (end < total - 1) pages.push('...');
        pages.push(total);
    }

    var btnStyle = function(disabled, active) {
        return css({
            padding: theme.spacing[1] + ' ' + theme.spacing[3],
            borderRadius: theme.radii.sm, fontSize: theme.fontSizes.sm,
            background: disabled ? theme.colors.gray[100] : (active ? theme.colors.primary : theme.colors.white),
            color: disabled ? theme.colors.gray[400] : (active ? theme.colors.white : theme.colors.gray[700]),
            border: '1px solid ' + (active ? theme.colors.primary : theme.colors.gray[200]),
            cursor: disabled ? 'not-allowed' : 'pointer',
        });
    };
    var pageBtnStyle = function(active) {
        return css({
            width: '32px', height: '32px', display: 'flex', alignItems: 'center', justifyContent: 'center',
            borderRadius: theme.radii.sm, fontSize: theme.fontSizes.sm, fontWeight: active ? theme.fontWeights.bold : theme.fontWeights.normal,
            background: active ? theme.colors.primary : theme.colors.white,
            color: active ? theme.colors.white : theme.colors.gray[700],
            border: '1px solid ' + (active ? theme.colors.primary : theme.colors.gray[200]),
            cursor: 'pointer',
        });
    };

    var navBtns = [
        h('button', { type: 'button', 'aria-label': p.previousLabel || 'Previous page', disabled: page <= 1, onClick: function() { if (page > 1) onChange(page - 1); }, style: btnStyle(page <= 1, false) }, String.fromCharCode(8249)),
    ];
    var pageBtns = pages.map(function(pg) {
        if (typeof pg === 'number') {
            return h('button', { type: 'button', 'aria-current': pg === page ? 'page' : null, onClick: function() { onChange(pg); }, style: pageBtnStyle(pg === page) }, String(pg));
        }
        return h('span', { style: css({ color: theme.colors.gray[400], padding: '0 ' + theme.spacing[1] }) }, String.fromCharCode(8230));
    });
    var nextBtn = h('button', { type: 'button', 'aria-label': p.nextLabel || 'Next page', disabled: page >= total, onClick: function() { if (page < total) onChange(page + 1); }, style: btnStyle(page >= total, false) }, String.fromCharCode(8250));

    return h('nav', { 'aria-label': p.label || 'Pagination', style: css({ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: theme.spacing[2], justifyContent: p.align || 'center' }) },
        navBtns.concat(pageBtns).concat([nextBtn])
    );
}

// --- Alert ---
export function Alert(props, ...children) {
    var p = props || {};
    var variant = p.variant || 'info';
    var colorMap = {
        success: { bg: '#dcfce7', border: '#22c55e', color: '#166534', icon: '\u2713' },
        danger: { bg: '#fee2e2', border: '#ef4444', color: '#991b1b', icon: '\u26A0' },
        warning: { bg: '#fef3c7', border: '#f59e0b', color: '#92400e', icon: '\u26A0' },
        info: { bg: '#dbeafe', border: '#3b82f6', color: '#1e40af', icon: '\u2139' },
    };
    var c = colorMap[variant] || colorMap.info;
    return h('div', { style: css(mergeStyle({
        background: c.bg, borderLeft: '4px solid ' + c.border,
        borderRadius: theme.radii.md, padding: theme.spacing[4],
        color: c.color, fontSize: theme.fontSizes.sm,
        display: 'flex', gap: theme.spacing[3], alignItems: 'flex-start',
    }, p.style)) },
        h('span', { style: css({ fontSize: theme.fontSizes.lg, lineHeight: '1', flexShrink: '0' }) }, c.icon),
        h('div', { style: css({ flex: 1 }) }, ...children)
    );
}

// --- Progress ---
export function Progress(props) {
    var p = props || {};
    var value = p.value !== undefined ? p.value : 0;
    var max = p.max || 100;
    var percent = max > 0 ? Math.min(100, Math.max(0, (Number(value) / Number(max)) * 100)) : 0;
    if (isNaN(percent)) percent = 0;
    var variant = p.variant || 'primary';
    var colorMap = {
        primary: theme.colors.primary,
        success: theme.colors.success,
        danger: theme.colors.danger,
        warning: theme.colors.warning,
    };
    var barColor = colorMap[variant] || colorMap.primary;
    
    return h('div', { style: css(mergeStyle({
        width: '100%', height: p.height || '8px',
        background: theme.colors.gray[200], borderRadius: theme.radii.full,
        overflow: 'hidden',
    }, p.style)) },
        h('div', { style: css({
            width: percent + '%', height: '100%',
            background: barColor,
            transition: 'width 0.3s ease',
            borderRadius: theme.radii.full,
        }) })
    );
}

// --- Skeleton ---
export function Skeleton(props) {
    var p = props || {};
    var width = p.width || '100%';
    var height = p.height || '20px';
    var circle = p.circle === true;
    return h('div', { style: css(mergeStyle({
        width: width, height: height,
        background: 'linear-gradient(90deg, ' + theme.colors.gray[200] + ' 25%, ' + theme.colors.gray[100] + ' 50%, ' + theme.colors.gray[200] + ' 75%)',
        backgroundSize: '200% 100%',
        animation: 'skeleton-loading 1.5s ease-in-out infinite',
        borderRadius: circle ? '50%' : (p.radius || theme.radii.sm),
    }, p.style)) });
}

// Add skeleton animation to global styles
(function() {
    var style = document.getElementById('sigil-skeleton');
    if (style) return;
    style = document.createElement('style');
    style.id = 'sigil-skeleton';
    style.textContent = '@keyframes skeleton-loading { 0% { background-position: 200% 0; } 100% { background-position: -200% 0; } }';
    document.head.appendChild(style);
})();

// --- Dropdown ---
export function Dropdown(props, ...children) {
    var p = props || {};
    var isOpen = p.open || false;
    if (!isOpen) return h('div', { style: css(p.style || {}) }, ...children);
    
    var align = p.align || 'left';
    var positionStyle = {
        position: 'absolute', top: 'calc(100% + 4px)',
        zIndex: '50', background: theme.colors.white,
        borderRadius: theme.radii.md, boxShadow: theme.shadows.lg,
        border: '1px solid ' + theme.colors.gray[200],
        padding: theme.spacing[2],
        minWidth: p.minWidth || '160px',
    };
    if (align === 'right') {
        positionStyle.right = '0';
    } else {
        positionStyle.left = '0';
    }
    
    return h('div', { style: css(mergeStyle({ position: 'relative' }, p.style || {})) },
        ...children,
        h('div', { style: css(positionStyle) },
            p.items ? p.items.map(function(item) {
                return h('button', {
                    onClick: item.onClick,
                    style: css({
                        display: 'block', width: '100%', padding: theme.spacing[2] + ' ' + theme.spacing[3],
                        textAlign: 'left', fontSize: theme.fontSizes.sm, color: theme.colors.gray[700],
                        background: 'transparent', border: 'none', borderRadius: theme.radii.sm,
                        cursor: 'pointer',
                    }),
                    onMouseEnter: function(e) { e.currentTarget.style.background = theme.colors.gray[100]; },
                    onMouseLeave: function(e) { e.currentTarget.style.background = 'transparent'; },
                }, item.label || '');
            }) : null
        )
    );
}

// --- Accordion ---
export function Accordion(props) {
    var p = props || {};
    var items = p.items || [];
    var activeIndex = p.active !== undefined ? p.active : -1;
    var onChange = p.onChange || function() {};
    
    return h('div', { style: css(mergeStyle({
        border: '1px solid ' + theme.colors.gray[200],
        borderRadius: theme.radii.md,
        overflow: 'hidden',
    }, p.style)) },
        items.map(function(item, i) {
            var isActive = i === activeIndex;
            return h('div', {
                style: css({
                    borderBottom: i < items.length - 1 ? ('1px solid ' + theme.colors.gray[200]) : 'none',
                })
            },
                h('button', {
                    onClick: function() { onChange(isActive ? -1 : i); },
                    style: css({
                        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                        width: '100%', padding: theme.spacing[4],
                        background: isActive ? theme.colors.gray[50] : theme.colors.white,
                        border: 'none', cursor: 'pointer',
                        fontSize: theme.fontSizes.base, fontWeight: theme.fontWeights.medium,
                        color: theme.colors.gray[900],
                    }),
                    onMouseEnter: function(e) { if (!isActive) e.currentTarget.style.background = theme.colors.gray[50]; },
                    onMouseLeave: function(e) { if (!isActive) e.currentTarget.style.background = theme.colors.white; },
                },
                    item.title || '',
                    h('span', {
                        style: css({
                            transform: isActive ? 'rotate(180deg)' : 'rotate(0deg)',
                            transition: 'transform 0.2s',
                            fontSize: theme.fontSizes.sm,
                            color: theme.colors.gray[500],
                        })
                    }, '\u25BC')
                ),
                isActive && item.content ? h('div', {
                    style: css({ padding: theme.spacing[4], background: theme.colors.white })
                }, item.content) : null
            );
        })
    );
}

// --- Breadcrumbs ---
export function Breadcrumbs(props) {
    var p = props || {};
    var items = p.items || [];
    var separator = p.separator || '/';
    
    return h('nav', { style: css(mergeStyle({ display: 'flex', alignItems: 'center', gap: theme.spacing[2] }, p.style)) },
        items.map(function(item, i) {
            var isLast = i === items.length - 1;
            return h('div', { style: css({ display: 'flex', alignItems: 'center', gap: theme.spacing[2] }) },
                i > 0 ? h('span', { style: css({ color: theme.colors.gray[400], fontSize: theme.fontSizes.sm }) }, separator) : null,
                isLast
                    ? h('span', { style: css({ color: theme.colors.gray[900], fontSize: theme.fontSizes.sm, fontWeight: theme.fontWeights.medium }) }, item.label)
                    : h('a', {
                        href: item.href || '#',
                        onClick: item.onClick,
                        style: css({ color: theme.colors.primary, fontSize: theme.fontSizes.sm, textDecoration: 'none' }),
                    }, item.label)
            );
        })
    );
}

// --- Steps ---
export function Steps(props) {
    var p = props || {};
    var items = p.items || [];
    var current = p.current || 0;
    var direction = p.direction || 'horizontal';
    
    if (direction === 'horizontal') {
        return h('div', { style: css(mergeStyle({ display: 'flex', alignItems: 'center', gap: theme.spacing[4] }, p.style)) },
            items.map(function(item, i) {
                var isCompleted = i < current;
                var isCurrent = i === current;
                var circleStyle = {
                    width: '32px', height: '32px', borderRadius: '50%',
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    fontSize: theme.fontSizes.sm, fontWeight: theme.fontWeights.bold,
                    background: isCompleted ? theme.colors.primary : (isCurrent ? theme.colors.primary : theme.colors.gray[200]),
                    color: (isCompleted || isCurrent) ? theme.colors.white : theme.colors.gray[500],
                    flexShrink: '0',
                };
                return h('div', { style: css({ display: 'flex', alignItems: 'center', gap: theme.spacing[2], flex: 1 }) },
                    h('div', { style: css(circleStyle) }, String(i + 1)),
                    h('div', { style: css({ flex: 1 }) },
                        h('div', { style: css({ fontSize: theme.fontSizes.sm, fontWeight: theme.fontWeights.medium, color: theme.colors.gray[900] }) }, item.title || ''),
                        item.description ? h('div', { style: css({ fontSize: theme.fontSizes.xs, color: theme.colors.gray[500] }) }, item.description) : null
                    ),
                    i < items.length - 1 ? h('div', { style: css({ flex: 1, height: '2px', background: isCompleted ? theme.colors.primary : theme.colors.gray[200] }) }) : null
                );
            })
        );
    }
    
    // Vertical direction
    return h('div', { style: css(mergeStyle({ display: 'flex', flexDirection: 'column', gap: theme.spacing[4] }, p.style)) },
        items.map(function(item, i) {
            var isCompleted = i < current;
            var isCurrent = i === current;
            var circleStyle = {
                width: '32px', height: '32px', borderRadius: '50%',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                fontSize: theme.fontSizes.sm, fontWeight: theme.fontWeights.bold,
                background: isCompleted ? theme.colors.primary : (isCurrent ? theme.colors.primary : theme.colors.gray[200]),
                color: (isCompleted || isCurrent) ? theme.colors.white : theme.colors.gray[500],
                flexShrink: '0',
            };
            return h('div', { style: css({ display: 'flex', gap: theme.spacing[3] }) },
                h('div', { style: css({ display: 'flex', flexDirection: 'column', alignItems: 'center' }) },
                    h('div', { style: css(circleStyle) }, String(i + 1)),
                    i < items.length - 1 ? h('div', { style: css({ width: '2px', flex: 1, background: isCompleted ? theme.colors.primary : theme.colors.gray[200], marginTop: theme.spacing[2] }) }) : null
                ),
                h('div', { style: css({ flex: 1, paddingBottom: theme.spacing[4] }) },
                    h('div', { style: css({ fontSize: theme.fontSizes.base, fontWeight: theme.fontWeights.medium, color: theme.colors.gray[900] }) }, item.title || ''),
                    item.description ? h('div', { style: css({ fontSize: theme.fontSizes.sm, color: theme.colors.gray[500], marginTop: theme.spacing[1] }) }, item.description) : null
                )
            );
        })
    );
}

// --- Timeline ---
export function Timeline(props) {
    var p = props || {};
    var items = p.items || [];
    
    return h('div', { style: css(mergeStyle({ position: 'relative', paddingLeft: '24px' }, p.style)) },
        h('div', { style: css({ position: 'absolute', left: '8px', top: '8px', bottom: '8px', width: '2px', background: theme.colors.gray[200] }) }),
        items.map(function(item, i) {
            return h('div', { style: css({ position: 'relative', paddingBottom: theme.spacing[6] }) },
                h('div', { style: css({
                    position: 'absolute', left: '-20px', top: '4px',
                    width: '12px', height: '12px', borderRadius: '50%',
                    background: item.color || theme.colors.primary,
                    border: '2px solid ' + theme.colors.white,
                }) }),
                h('div', { style: css({ fontSize: theme.fontSizes.sm, fontWeight: theme.fontWeights.medium, color: theme.colors.gray[900] }) }, item.title || ''),
                item.description ? h('div', { style: css({ fontSize: theme.fontSizes.sm, color: theme.colors.gray[500], marginTop: theme.spacing[1] }) }, item.description) : null,
                item.time ? h('div', { style: css({ fontSize: theme.fontSizes.xs, color: theme.colors.gray[400], marginTop: theme.spacing[1] }) }, item.time) : null
            );
        })
    );
}

// --- VirtualList (Virtual Scrolling) ---
export function VirtualList(props = {}) {
    const { items = [], renderItem = String, keyField, style } = props;
    const itemHeight = Math.max(1, props.itemHeight ?? 50);
    const height = Math.max(1, props.height ?? 400);
    const overscan = Math.max(0, Math.floor(props.overscan ?? 5));
    const first = signal(0);
    const update = el => first.set(Math.floor(el.scrollTop / itemHeight));
    const Rows = defineComponent(() => () => {
        const start = Math.max(0, first.get() - overscan);
        const end = Math.min(items.length, first.get() + Math.ceil(height / itemHeight) + overscan + 1);
        return h('div', { style: { paddingTop: start * itemHeight + 'px' } },
            items.slice(start, end).map((item, i) => {
                const index = start + i;
                return h('div', {
                    role: 'listitem', key: keyField ? item[keyField] : index,
                    'aria-posinset': index + 1, 'aria-setsize': items.length,
                    style: { height: itemHeight + 'px', overflow: 'hidden' }
                }, renderItem(item, index));
            }));
    });
    return h('div', {
        role: 'list', tabindex: 0, ref: update, onScroll: e => update(e.currentTarget),
        style: mergeStyle({ height: height + 'px', overflow: 'auto', overflowAnchor: 'none' }, style)
    }, h('div', { style: { height: items.length * itemHeight + 'px' } }, Rows()));
}

// --- AutoComplete ---
var autoCompleteInstances = new WeakMap();

export function AutoComplete(props) {
    var p = props || {};
    var options = p.options || [];
    
    // Persist state across re-renders
    var instance = autoCompleteInstances.get(props);
    if (!instance) {
        instance = {
            value: signal(p.value || ''),
            isOpen: signal(false),
            blurTimer: null
        };
        autoCompleteInstances.set(props, instance);
    }
    
    var value = instance.value;
    var isOpen = instance.isOpen;
    var blurTimer = instance.blurTimer;
    
    var filteredOptions = computed(function() {
        var query = value.get().toLowerCase();
        if (!query) return [];
        return options.filter(function(opt) {
            var label = typeof opt === 'string' ? opt : opt.label;
            return label.toLowerCase().includes(query);
        });
    });
    
    return h('div', { style: css(mergeStyle({ position: 'relative' }, p.style)) },
        h(Input, {
            value: value.get(),
            placeholder: p.placeholder || 'Search...',
            onInput: function(e) {
                value.set(e.target.value);
                isOpen.set(true);
                if (blurTimer) { clearTimeout(blurTimer); instance.blurTimer = null; }
            },
            onFocus: function() { isOpen.set(true); },
            onBlur: function() {
                blurTimer = setTimeout(function() { isOpen.set(false); }, 200);
                instance.blurTimer = blurTimer;
            }
        }),
        isOpen.get() && filteredOptions.get().length > 0 ? h('div', {
            style: css({
                position: 'absolute', top: '100%', left: '0', right: '0',
                zIndex: '50', background: theme.colors.white,
                border: '1px solid ' + theme.colors.gray[200],
                borderRadius: theme.radii.md,
                boxShadow: theme.shadows.lg,
                maxHeight: '200px', overflow: 'auto',
                marginTop: theme.spacing[1],
            })
        },
            filteredOptions.get().map(function(opt) {
                var label = typeof opt === 'string' ? opt : opt.label;
                var val = typeof opt === 'string' ? opt : opt.value;
                return h('div', {
                    onClick: function() {
                        value.set(label);
                        isOpen.set(false);
                        if (blurTimer) { clearTimeout(blurTimer); instance.blurTimer = null; }
                        if (p.onSelect) p.onSelect(val);
                    },
                    style: css({
                        padding: theme.spacing[2] + ' ' + theme.spacing[3],
                        cursor: 'pointer',
                        fontSize: theme.fontSizes.sm,
                    }),
                    onMouseEnter: function(e) { e.currentTarget.style.background = theme.colors.gray[100]; },
                    onMouseLeave: function(e) { e.currentTarget.style.background = 'transparent'; },
                }, label);
            })
        ) : null
    );
}

// --- ColorPicker ---
var colorPickerInstances = new WeakMap();

export function ColorPicker(props) {
    var p = props || {};
    
    var instance = colorPickerInstances.get(props);
    if (!instance) {
        instance = { value: signal(p.value || '#3b82f6') };
        colorPickerInstances.set(props, instance);
    }
    
    var value = instance.value;
    
    return h('div', { style: css(mergeStyle({ display: 'flex', alignItems: 'center', gap: theme.spacing[2] }, p.style)) },
        h('input', {
            type: 'color',
            value: value.get(),
            onInput: function(e) {
                value.set(e.target.value);
                if (p.onChange) p.onChange(e.target.value);
            },
            style: css({
                width: '40px', height: '40px',
                border: 'none', cursor: 'pointer',
                borderRadius: theme.radii.sm,
            })
        }),
        h('span', { style: css({ fontSize: theme.fontSizes.sm, color: theme.colors.gray[600], fontFamily: 'monospace' }) },
            value.get()
        )
    );
}

// --- Rating ---
var ratingInstances = new WeakMap();

export function Rating(props) {
    var p = props || {};
    var max = p.max || 5;
    var size = p.size || '24px';
    var readOnly = p.readOnly || false;
    
    var instance = ratingInstances.get(props);
    if (!instance) {
        instance = { value: signal(p.value || 0) };
        ratingInstances.set(props, instance);
    }
    
    var value = instance.value;
    
    return h('div', { style: css(mergeStyle({ display: 'flex', gap: '2px' }, p.style)) },
        range(1, max + 1).map(function(i) {
            var filled = i <= value.get();
            return h('span', {
                onClick: function() {
                    if (!readOnly) {
                        value.set(i);
                        if (p.onChange) p.onChange(i);
                    }
                },
                style: css({
                    fontSize: size,
                    color: filled ? '#fbbf24' : theme.colors.gray[300],
                    cursor: readOnly ? 'default' : 'pointer',
                    transition: 'color 0.15s',
                }),
                onMouseEnter: function(e) { if (!readOnly) e.currentTarget.style.color = '#fbbf24'; },
                onMouseLeave: function(e) { if (!readOnly) e.currentTarget.style.color = i <= value.get() ? '#fbbf24' : theme.colors.gray[300]; },
            }, '\u2605');
        })
    );
}

// --- Tree ---
export function Tree({ nodes = [], defaultExpandedKeys = [], onSelect, style }) {
    function item(node) {
        const key = node.key ?? node.id;
        const label = node.children?.length
            ? h('details', { ref: el => { if (!el.isConnected) el.open = node.expanded ?? defaultExpandedKeys.includes(key); } },
                h('summary', {}, node.label), h('ul', {}, node.children.map(item)))
            : h('button', { type: 'button', onClick: () => onSelect?.(node) }, node.label);
        return h('li', { key }, label);
    }
    return h('ul', { class: 'sigil-tree', style: { listStyle: 'none', ...style } }, nodes.map(item));
}

export function AppShell({ sidebar }, ...children) {
    return h('div', { class: 'sigil-shell' }, h('aside', {}, sidebar), h('main', {}, ...children));
}

export function DataTable({ label, rows, columns, rowKey }) {
    return h('div', { role: 'region', 'aria-label': label, tabindex: 0, style: 'overflow:auto' },
        h('table', { class: 'sigil-data', 'aria-label': label },
            h('thead', {}, h('tr', {}, columns.map(c => h('th', { scope: 'col' }, c.title)))),
            h('tbody', {}, rows.map(row => h('tr', { key: rowKey(row) },
                columns.map(c => h('td', {}, c.cell(row))))))));
}

export function CodeBlock({ code }) {
    return h('pre', { class: 'sigil-code' }, h('code', {}, String(code)));
}

// Native top-layer primitives manage focus, Escape and background inertness.
export function Dialog({ title, closeLabel = 'Close', onClose, drawer }, ...children) {
    return h('dialog', {
        class: 'sigil-overlay' + (drawer ? ' sigil-drawer' : ''),
        'aria-label': title, onClose,
        ref(node) {
            queueMicrotask(() => {
                if (node.isConnected && !node.open) node.showModal();
            });
        }
    }, h('header', {}, h('h2', {}, title),
        Button({ variant: 'secondary', 'aria-label': closeLabel,
            onClick: e => e.currentTarget.closest('dialog').close() }, '×')), ...children);
}

export function Drawer(props, ...children) {
    return Dialog({ ...props, drawer: true }, ...children);
}

export function Popover({ label, id }, ...children) {
    return h('span', {},
        Button({ variant: 'secondary', popovertarget: id, onClick(e) {
            const box = e.currentTarget.getBoundingClientRect();
            const panel = e.currentTarget.nextElementSibling;
            panel.style.left = Math.max(8, Math.min(box.left, window.innerWidth - 352)) + 'px';
            panel.style.top = Math.min(box.bottom + 6, window.innerHeight / 2) + 'px';
            panel.style.maxHeight = '48dvh';
        } }, label),
        h('div', { id, popover: 'auto', class: 'sigil-overlay sigil-popover', role: 'group', 'aria-label': label }, ...children));
}

// Filter layouts share native controls and a single draft/commit boundary.
export function FilterForm(props) { return filterPanel('form', props); }
export function FilterToolbar(props) { return filterPanel('toolbar', props); }
export function FilterDrawer(props) { return filterPanel('drawer', props); }
export function CompactSearch(props) { return filterPanel('compact', props); }

export function FilterChip({ label, onRemove }) {
    return h('button', { type: 'button', class: 'sg-chip', onClick: onRemove },
        label, h('span', { 'aria-hidden': 'true' }, ' ×'));
}

function filterPanel(layout, { fields, onQuery, initial = {}, labels = {}, mode }) {
    const text = { apply: 'Apply', reset: 'Reset', more: 'More filters', less: 'Less',
        close: 'Close', clear: 'Clear', from: 'From', to: 'To', ...labels };
    const instant = (mode ?? (['toolbar', 'compact'].includes(layout) ? 'instant' : 'manual')) === 'instant';
    const action = (title, onClick) => h('button', { type: 'button', onClick }, title);
    const row = h('div', { class: 'sg-row' });
    const extra = h('div', { class: 'sg-row', hidden: true });
    const chips = h('div', { class: 'sg-row' });
    const status = h('div', { role: 'status' });
    const root = h('div', { class: 'sg-filter sg-' + layout });
    const form = h('form', { role: 'search' }, row);
    const entries = fields.map(field => {
        const { name, label, type = 'search', options = [], control, placeholder } = field;
        const attrs = { 'aria-label': label, autocomplete: 'off' };
        const wrap = h('div', { class: 'sg-field' });
        if (layout === 'form' || layout === 'drawer') wrap.append(label);
        if (control) wrap.append(control);
        else if (type === 'range') {
            wrap.append(h('div', { class: 'sg-range' }, [text.from, text.to].map(side =>
                h('input', { type: 'date', 'aria-label': label + ' ' + side }))));
        } else if (type === 'select' || type === 'multi') {
            wrap.append(Select({ ...attrs, multiple: type === 'multi',
                options: type === 'multi' ? options : [{ value: '', label: placeholder || label }, ...options] }));
        } else {
            const search = SearchInput({ ...attrs, placeholder: placeholder || label });
            search.querySelector('input').type = 'search';
            wrap.append(search);
        }
        (field.more && layout !== 'drawer' ? extra : row).append(wrap);
        const [first, last] = wrap.querySelectorAll('input,select');
        const write = value => {
            if (first.multiple) {
                for (const opt of first.options) opt.selected = (value || []).includes(opt.value);
            } else if (last) {
                first.value = value?.[0] || '';
                last.value = value?.[1] || '';
                last.removeAttribute('min');
            } else first.value = value ?? '';
        };
        if (!control || name in initial) write(initial[name]);
        const read = () => first.multiple ? Array.from(first.selectedOptions, o => o.value)
            : last ? [first.value, last.value] : first.value;
        return { name, label, first, last, read, write };
    });
    let committed;
    const hasCondition = () => Object.values(committed)
        .some(value => Array.isArray(value) ? value.some(Boolean) : value);
    function sync() {
        committed = Object.fromEntries(entries.map(e => [e.name, e.read()]));
        chips.replaceChildren();
        reset.disabled = !hasCondition();
        if (layout === 'compact') return;
        for (const entry of entries) {
            const { first, label, last } = entry;
            const value = entry.read();
            if (Array.isArray(value) ? !value.some(Boolean) : !value) continue;
            const display = first.options ? Array.from(first.selectedOptions, o => o.text).join(', ')
                : last ? value.map(v => v || '…').join(' – ') : value;
            const chip = FilterChip({ label: label + ' · ' + display, onRemove() {
                entry.write();
                submit();
                (drawer ? trigger : first.closest('[hidden]') ? toggle : first).focus();
            } });
            chip.setAttribute('aria-label', text.clear + ' ' + chip.textContent);
            chips.append(chip);
        }
    }
    function submit() {
        for (const { first, last } of entries) {
            if (last) {
                last.min = first.value;
                if (!last.validity.valid && extra.contains(last) && extra.hidden) toggle.click();
            }
        }
        if (!form.reportValidity()) return false;
        commit();
        return true;
    }
    function commit() {
        sync();
        onQuery(structuredClone(committed));
    }
    const toggle = action(text.more, () => {
        extra.hidden = !extra.hidden;
        toggle.textContent = extra.hidden ? text.more : text.less;
        toggle.setAttribute('aria-expanded', String(!extra.hidden));
    });
    if (extra.childElementCount) {
        toggle.setAttribute('aria-expanded', 'false');
        row.append(toggle);
        form.append(extra);
    }
    const reset = action(layout === 'compact' ? text.clear : text.reset, () => {
        entries.forEach(e => e.write());
        if (instant || !drawer) commit();
        entries[0]?.first.focus();
    });
    const actions = h('div', { class: 'sg-row' }, reset);
    if (!instant) actions.append(h('button', { type: 'submit' }, text.apply));
    (layout === 'form' || layout === 'drawer' ? form : row).append(actions);
    const drawer = layout === 'drawer' && Drawer({ title: text.more, closeLabel: text.close,
        onClose() {
            entries.forEach(e => e.write(committed[e.name]));
            trigger.focus();
        } }, form);
    const trigger = action(text.more, () => {
        root.append(drawer);
        drawer.showModal();
        entries[0]?.first.focus();
    });
    if (drawer) {
        drawer.onkeydown = event => {
            if (event.key === 'Escape' && !event.isComposing) {
                event.preventDefault();
                drawer.close();
            }
        };
        root.append(trigger);
    }
    else root.append(form);
    root.append(chips, status);
    form.noValidate = true;
    form.onsubmit = event => {
        event.preventDefault();
        if (submit() && drawer) drawer.close();
    };
    form.oninput = event => {
        if (instant && !event.isComposing) submit();
    };
    form.oncompositionend = () => {
        // Some engines emit the final input after compositionend.
        if (instant) setTimeout(() => {
            if (root.isConnected && entries.some(e =>
                JSON.stringify(e.read()) !== JSON.stringify(committed[e.name]))) submit();
        }, 0);
    };
    root.sync = sync;
    root.setStatus = (message, busy = false) => {
        form.setAttribute('aria-busy', String(busy));
        status.textContent = message;
    };
    sync();
    return root;
}
