// Copyright (c) 2026 DreamSailing
// SPDX-License-Identifier: MIT

// Sigil Framework Runtime — v0.1.0

let currentEffect = null;
let currentComponent = null;
let currentBoundary = null;
let batching = false;
let scheduled = false;
const pending = new Set();

function flush() {
    if (batching) return;
    scheduled = false;
    batching = true;
    try {
        const runs = new Map();
        for (const run of pending) {
            pending.delete(run);
            const count = (runs.get(run) || 0) + 1;
            if (count > 100) {
                devWarn('Reactive cycle stopped');
                continue;
            }
            runs.set(run, count);
            try { run(); } catch (error) { console.error('[Sigil] effect', error); }
        }
    } finally {
        batching = false;
    }
}

export function batch(fn) {
    if (batching) return fn();
    batching = true;
    try { return fn(); } finally {
        batching = false;
        flush();
    }
}

function scheduleEffect(run) {
    if (run.sync) return run();
    pending.add(run);
    if (!batching && !scheduled) {
        scheduled = true;
        queueMicrotask(flush);
    }
}

export function onMount(fn) {
    if (currentComponent) {
        currentComponent.onMountCallbacks.push(fn);
    } else if (DEV_MODE) {
        devWarn('onMount called outside of component');
    }
}

export function onUnmount(fn) {
    if (currentComponent) {
        currentComponent.onUnmountCallbacks.push(fn);
    } else if (DEV_MODE) {
        devWarn('onUnmount called outside of component');
    }
}

// --- Dev mode detection ---
const DEV_MODE = typeof window !== 'undefined' && (window.SIGIL_DEV === true || !window.SIGIL_PROD);

function devWarn(msg) {
    if (DEV_MODE) {
        console.warn('[Sigil]', msg);
    }
}

// --- 1. Signal ---
export function signal(initialValue) {
    let value = initialValue;
    const subscribers = new Set();

    const sig = {
        _subs: subscribers,
        get() {
            if (currentEffect) {
                currentEffect.dependencies.add(subscribers);
                subscribers.add(currentEffect);
            }
            return value;
        },
        set(newValue) {
            // Use Object.is for proper NaN and -0/+0 handling
            // NaN !== NaN is true, but Object.is(NaN, NaN) is true
            // Object.is(0, -0) is false
            if (!Object.is(value, newValue)) {
                value = newValue;
                // Snapshot subscribers to avoid infinite loop when re-subscribing during notification
                var subs = Array.from(subscribers);
                for (var i = 0; i < subs.length; i++) {
                    // Skip the currently running effect to prevent re-entrancy
                    if (subs[i] === currentEffect) continue;
                    scheduleEffect(subs[i]);
                }
            }
        }
    };
    return sig;
}

// --- 2. Computed (readonly, with value-change detection) ---
export function computed(getter) {
    const result = signal();
    // Store failures like values so other subscribers are notified and views can recover.
    const failed = Symbol('failed');
    const dispose = effect(() => {
        let value;
        try { value = getter(); } catch (error) { value = { [failed]: true, error }; }
        result.set(value);
    }, { sync: true, derived: true });
    return {
        get() {
            const value = result.get();
            if (value?.[failed]) throw value.error;
            return value;
        },
        dispose,
        _isComputed: true,
        set() {
            if (DEV_MODE) throw new Error('[Sigil] Computed signals are read-only');
        }
    };
}

function drain(callbacks) {
    for (const callback of callbacks.splice(0).reverse()) {
        try { callback(); } catch (error) { console.error('[Sigil] cleanup', error); }
    }
}

export function effect(fn, opts = {}) {
    const cleanups = [];
    let disposed = false;
    function clear() {
        for (const subscribers of run.dependencies) subscribers.delete(run);
        run.dependencies.clear();
        drain(cleanups);
    }
    function dispose() {
        if (disposed) return;
        disposed = true;
        pending.delete(run);
        clear();
    }
    function run() {
        if (disposed) return;
        const previous = currentEffect;
        currentEffect = null;
        try {
            clear();
            currentEffect = run;
            const result = fn(callback => cleanups.push(callback));
            if (typeof result === 'function') cleanups.push(result);
        } finally {
            currentEffect = previous;
            if (disposed) clear();
        }
    }
    run.dependencies = new Set();
    run.sync = opts.sync;
    run.view = opts.view;
    run.own = child => cleanups.push(child);
    try { run(); } catch (error) { dispose(); throw error; }
    if (currentEffect && !currentEffect.view && !opts.node) {
        // Nested effects belong to this invocation, even on later parent runs.
        currentEffect.own(dispose);
    } else if (currentComponent && !opts.node) {
        currentComponent.onUnmountCallbacks.push(dispose);
        if (!opts.derived) currentComponent.abandoned.push(dispose);
    }
    return dispose;
}

// Only the latest request may publish a result, even if the loader ignores abort.
export function resource(source, load) {
    const state = signal({ status: 'loading' });
    const revision = signal(0);
    let generation = 0;
    const dispose = effect(cleanup => {
        revision.get();
        let key;
        try { key = source(); }
        catch (error) {
            state.set({ status: 'error', error });
            return;
        }
        const controller = new AbortController();
        const id = ++generation;
        cleanup(() => controller.abort());
        state.set({ status: 'loading' });
        const publish = next => {
            if (id === generation && !controller.signal.aborted) state.set(next);
        };
        Promise.resolve().then(() => {
            if (!controller.signal.aborted) return load(key, controller.signal);
        }).then(value => publish({ status: 'ready', value }), error => publish({ status: 'error', error }));
    }, { sync: true });
    return { get: state.get, reload: () => revision.set(revision.get() + 1), dispose };
}

export function watch(source, callback, options = {}) {
    const read = s => typeof s === 'function' ? s() : s.get();
    let first = true, previous;
    return effect(() => {
        const value = Array.isArray(source) ? source.map(read) : read(source);
        const saved = currentEffect;
        currentEffect = null;
        try {
            if (options.immediate || !first) callback(value, previous);
            previous = value;
            first = false;
        } finally { currentEffect = saved; }
    });
}

// --- WatchEffect (like Vue's watchEffect) ---
export function watchEffect(fn, options) {
    return effect(fn);
}

// --- Ref (wrapper for signal compatibility) ---
export function ref(value) {
    var sig = signal(value);
    return {
        get value() { return sig.get(); },
        set value(v) { sig.set(v); },
        _isRef: true
    };
}

export function unref(ref) {
    return ref && ref._isRef ? ref.value : ref;
}

export function toRef(obj, key) {
    return {
        get value() { return obj[key]; },
        set value(v) { obj[key] = v; },
        _isRef: true
    };
}

export function toRefs(obj) {
    var result = {};
    Object.keys(obj).forEach(function(key) {
        result[key] = toRef(obj, key);
    });
    return result;
}

// --- Memo (cached computed) ---
export function memo(fn) {
    var cache = null;
    var hasCache = false;
    return function() {
        if (!hasCache) {
            cache = fn();
            hasCache = true;
        }
        return cache;
    };
}

// --- 4. defineComponent ---
// One observer per document body. Moving a live node is not an unmount.
const observed = new WeakSet();
function observeRemovals() {
    const body = document.body;
    if (!body || observed.has(body)) return;
    observed.add(body);
    new MutationObserver(records => {
        for (const record of records) {
            for (const node of record.removedNodes) {
                if (!node.isConnected) cleanupNodeEffects(node);
            }
        }
    }).observe(body, { childList: true, subtree: true });
}

export function unmount(node) {
    cleanupNodeEffects(node);
    if (node.parentNode) node.parentNode.removeChild(node);
}

export function defineComponent(componentFn) {
    return function render(props) {
        const container = document.createElement('span');
        container.style.display = 'contents';
        const scope = { onMountCallbacks: [], onUnmountCallbacks: [], abandoned: [] };
        container._scope = scope;
        const parent = currentComponent, outer = currentEffect;
        const boundary = currentBoundary;
        currentComponent = scope;
        currentEffect = null;
        try {
            const view = componentFn(props);
            effect(cleanup => {
                const saved = currentBoundary, owner = currentComponent;
                currentBoundary = boundary;
                // Setup lasts until unmount. View effects last only until the next patch.
                const frame = { onMountCallbacks: [], onUnmountCallbacks: [], abandoned: [] };
                currentComponent = frame;
                cleanup(() => drain(frame.onUnmountCallbacks));
                try {
                    let next;
                    try { next = view(); } catch (error) {
                        drain(frame.abandoned);
                        // Keep derived dependencies live so a corrected source can recover.
                        frame.onMountCallbacks.length = 0;
                        if (!boundary) throw error;
                        next = boundary(error);
                    }
                    const root = container.childNodes[0];
                    if (root) diff(root, next);
                    else container.appendChild(next);
                    for (const fn of frame.onMountCallbacks.splice(0)) fn();
                    frame.abandoned.length = 0;
                } finally {
                    drain(frame.abandoned);
                    currentComponent = owner;
                    currentBoundary = saved;
                }
            }, { view: true });
            observeRemovals();
            for (const fn of scope.onMountCallbacks.splice(0)) fn();
            scope.abandoned.length = 0;
            parent?.abandoned.push(() => cleanupNodeEffects(container));
            return container;
        } catch (error) {
            drain(scope.abandoned);
            cleanupNodeEffects(container);
            throw error;
        } finally {
            currentComponent = parent;
            currentEffect = outer;
        }
    };
}

function releaseBindings(node) {
    if (node._bindings) drain(node._bindings.disposers);
    for (const {event, handler} of node._eventListeners || []) {
        node.removeEventListener(event, handler);
    }
    if (node._eventListeners) node._eventListeners = undefined;
}

function cleanupNodeEffects(node) {
    if (node._scope) drain(node._scope.onUnmountCallbacks);
    releaseBindings(node);
    for (const child of Array.from(node.childNodes || [])) cleanupNodeEffects(child);
}

const NODE_KEY = Symbol('_key');

function getKey(node) {
    return node[NODE_KEY] ?? null;
}

function diff(oldNode, newNode) {
    if (!oldNode || !newNode) return;

    const oldKey = getKey(oldNode);
    const newKey = getKey(newNode);

    if (oldNode === newNode) return oldNode;
    // A component owns its own view and subscriptions. Never copy its DOM into another scope.
    if (oldKey !== newKey || oldNode.tagName !== newNode.tagName || oldNode._scope || newNode._scope) {
        cleanupNodeEffects(oldNode);
        oldNode.parentNode.replaceChild(newNode, oldNode);
        return newNode;
    }
    releaseBindings(oldNode);
    oldNode._bindings = newNode._bindings;
    if (oldNode._bindings) oldNode._bindings.target = oldNode;
    for (const {event, handler} of newNode._eventListeners || []) {
        oldNode.addEventListener(event, handler);
    }
    oldNode._eventListeners = newNode._eventListeners;
    if (oldNode.nodeType === 3) {
        if (oldNode.textContent !== newNode.textContent) oldNode.textContent = newNode.textContent;
        return oldNode;
    }
    // Sync attributes (skip event handlers — they are on the element prototype, not attributes)
    const oldAttrs = oldNode.getAttributeNames();
    const newAttrs = newNode.getAttributeNames();
    oldAttrs.forEach(a => {
        if (a === 'open' && !newNode._controlled?.has('open') &&
            ['DIALOG', 'DETAILS'].includes(oldNode.tagName)) return;
        if (!newNode.hasAttribute(a)) oldNode.removeAttribute(a);
    });
    newAttrs.forEach(a => {
        if (oldNode.getAttribute(a) !== newNode.getAttribute(a)) oldNode.setAttribute(a, newNode.getAttribute(a));
    });

    // Moving candidate <option> nodes can change the candidate's selection.
    const controlled = Array.from(newNode._controlled || [], key => [key, newNode[key]]);

    // Reconcile children
    const oldChildren = [...oldNode.childNodes];
    const newChildren = [...newNode.childNodes];

    const allKeyed = newChildren.length > 0 && newChildren.every(c => getKey(c) !== null);

    if (allKeyed && oldChildren.length > 0 &&
        new Set(newChildren.map(getKey)).size === newChildren.length &&
        new Set(oldChildren.map(getKey)).size === oldChildren.length) {
        keyedDiff(oldNode, oldChildren, newChildren);
    } else {
        // Index-based diff
        const maxLen = Math.max(oldChildren.length, newChildren.length);
        for (let i = 0; i < maxLen; i++) {
            if (i < oldChildren.length && i < newChildren.length) {
                const oc = oldChildren[i], nc = newChildren[i];
                if (oc.nodeType === nc.nodeType) {
                    diff(oc, nc);
                } else {
                    cleanupNodeEffects(oc);
                    oldNode.replaceChild(nc, oc);
                }
            } else if (i < newChildren.length) {
                oldNode.appendChild(newChildren[i]);
            } else {
                cleanupNodeEffects(oldChildren[i]);
                oldNode.removeChild(oldChildren[i]);
            }
        }
    }
    // Apply controlled state after the options and input type have been patched.
    for (const [prop, value] of controlled) {
        if (oldNode[prop] !== value) oldNode[prop] = value;
    }
    if (newNode._ref) newNode._ref(oldNode);
    return oldNode;
}

function keyedDiff(parent, oldChildren, newChildren) {
    const positions = new Map(oldChildren.map((node, index) => [getKey(node), index]));
    const keep = new Set(newChildren.map(getKey));
    for (const node of oldChildren) {
        if (!keep.has(getKey(node))) unmount(node);
    }
    const source = newChildren.map(node => positions.get(getKey(node)) ?? -1);
    const stable = new Set(computeLIS(source));
    let anchor = null;
    for (let i = newChildren.length - 1; i >= 0; i--) {
        const next = newChildren[i];
        const live = source[i] < 0 ? next : diff(oldChildren[source[i]], next);
        if (!stable.has(i)) {
            if (parent.moveBefore && live.parentNode === parent) {
                parent.moveBefore(live, anchor);
            } else {
                const focused = document.activeElement;
                const restore = focused && live.contains(focused);
                parent.insertBefore(live, anchor);
                if (restore && document.activeElement !== focused) focused.focus({ preventScroll: true });
            }
        }
        anchor = live;
    }
}

function computeLIS(arr) {
    // LIS (Longest Increasing Subsequence) - optimized O(n log n)
    // Returns indices of newChildren that are in correct relative order (don't need to move)
    const positiveIndices = [];
    for (let i = 0; i < arr.length; i++) {
        if (arr[i] >= 0) positiveIndices.push(i);
    }

    // tails[len] = { oldIdx, newIdx } of smallest tail for increasing subsequence of length len+1
    const tails = [];
    // predecessors[i] = index in positiveIndices of predecessor element in LIS
    const predecessors = new Array(positiveIndices.length);
    // tailIndices[len] = index in positiveIndices of the tail element for length len+1
    const tailIndices = [];

    for (let i = 0; i < positiveIndices.length; i++) {
        const newIdx = positiveIndices[i];
        const oldIdx = arr[newIdx];

        let lo = 0, hi = tails.length;
        while (lo < hi) {
            const mid = Math.floor((lo + hi) / 2);
            if (tails[mid].oldIdx < oldIdx) {
                lo = mid + 1;
            } else {
                hi = mid;
            }
        }

        predecessors[i] = lo > 0 ? tailIndices[lo - 1] : -1;
        const entry = { oldIdx: oldIdx, newIdx: newIdx };
        if (lo < tails.length) {
            tails[lo] = entry;
            tailIndices[lo] = i;
        } else {
            tails.push(entry);
            tailIndices.push(i);
        }
    }

    if (tails.length === 0) return [];

    // Backtrack to reconstruct the actual LIS
    const result = [];
    let idx = tailIndices[tails.length - 1];
    while (idx !== -1) {
        result.push(positiveIndices[idx]);
        idx = predecessors[idx];
    }
    return result;
}

// --- 6. h (HyperScript) ---
function bind(node, read, apply) {
    const owner = currentBoundary && currentEffect?.view ? currentEffect : null;
    observeRemovals();
    const binding = node._bindings ||= { target: node, disposers: [] };
    currentComponent?.abandoned.push(() => drain(binding.disposers));
    let initial = true;
    const dispose = effect(() => {
        try { apply(binding.target, read()); }
        catch (error) {
            if (!owner) throw error;
            if (!initial) {
                // Re-enter the view so its error boundary can replace the failed subtree.
                scheduleEffect(owner);
                return;
            }
            // The failed binding will be disposed. Let the owner observe recovery.
            for (const subs of currentEffect.dependencies) {
                owner.dependencies.add(subs);
                subs.add(owner);
            }
            throw error;
        }
    }, { node: true });
    initial = false;
    binding.disposers.push(dispose);
}

const booleanProps = new Set(['disabled','required','readonly','multiple','hidden','autofocus','selected','open','inert','novalidate','formnovalidate','controls','autoplay','loop','muted']);

function applyProp(el, key, value) {
    const lower = key.toLowerCase();
    if (key === 'class' || key === 'className') {
        el.className = value && typeof value === 'object'
            ? Object.keys(value).filter(k => value[k]).join(' ') : value ?? '';
    } else if (key === 'style' && value && typeof value === 'object') {
        el.style.cssText = Object.entries(value).map(([k,v]) =>
            k.replace(/[A-Z]/g, m => '-' + m.toLowerCase()) + ': ' + v).join('; ');
    } else if ((key === 'value' && ['INPUT','SELECT','TEXTAREA'].includes(el.tagName)) ||
        (key === 'open' && ['DIALOG', 'DETAILS'].includes(el.tagName)) ||
        (key === 'checked' && el.tagName === 'INPUT') || (key === 'selectedIndex' && el.tagName === 'SELECT')) {
        (el._controlled ||= new Set()).add(key);
        const next = key === 'checked' || key === 'open' ? Boolean(value) : value ?? '';
        if (el[key] !== next) el[key] = next;
    } else if (value == null || (value === false && booleanProps.has(lower))) {
        el.removeAttribute(key);
    } else if (['href','src','action','formaction','xlink:href'].includes(lower) &&
        /^(?:javascript|vbscript|data):/i.test(String(value).replace(/[\u0000-\u0020]/g, ''))) {
        el.removeAttribute(key);
    } else if (typeof value !== 'function') {
        el.setAttribute(key, value);
    }
}

export function h(tag, props, ...children) {
    if (typeof tag === 'function') {
        const p = { ...props };
        if (children.length || !('children' in p)) p.children = children;
        const node = tag(p, ...children);
        const key = p.key ?? p['data-key'];
        if (node && key != null) node[NODE_KEY] = key;
        return node;
    }
    const el = document.createElement(tag);
    for (const child of children.flat(Infinity)) {
        if (child == null || typeof child === 'boolean') continue;
        if (child instanceof Node) el.appendChild(child);
        else if (child._isTemplate || typeof child.get === 'function') {
            const text = document.createTextNode('');
            el.appendChild(text);
            bind(text, () => child._isTemplate ? child._resolve() : child.get(),
                (target, value) => { target.textContent = String(value ?? ''); });
        } else if (typeof child === 'string' || typeof child === 'number') {
            el.appendChild(document.createTextNode(String(child)));
        }
    }
    const listeners = [];
    for (const [key, value] of Object.entries(props || {})) {
        if (key === 'children' || /^srcdoc$/i.test(key)) continue;
        if (/^on/i.test(key)) {
            if (typeof value === 'function') {
                const event = key.slice(2).toLowerCase();
                el.addEventListener(event, value);
                listeners.push({ event, handler: value });
            }
        } else if (key === 'key' || key === 'data-key') el[NODE_KEY] = value;
        else if ((key === 'ref' || key === 'data-ref') && typeof value === 'function') el._ref = value;
        else if (typeof value?.get === 'function') {
            bind(el, () => value.get(), (target, next) => applyProp(target, key, next));
        } else applyProp(el, key, value);
    }
    if (listeners.length) el._eventListeners = listeners;
    if (el._ref) el._ref(el);
    return el;
}

export function Fragment(props) {
    const wrapper = h('span', { style: 'display: contents' }, props?.children);
    wrapper._isFragment = true;
    return wrapper;
}

// --- 8. Reactive template string helper ---
export function reactiveTemplate(strings, ...values) {
    return {
        _isTemplate: true,
        _resolve() {
            let result = strings[0];
            for (let i = 0; i < values.length; i++) {
                result += (typeof values[i]?.get === 'function' && !values[i]._isTemplate) ? values[i].get() : values[i];
                result += strings[i + 1];
            }
            return result;
        }
    };
}

// --- 9. Error boundary ---
export function errorBoundary(fn, fallback = error => h('div', { role: 'alert' }, 'Error: ' + (error?.message ?? String(error)))) {
    return function(...args) {
        const previous = currentBoundary;
        currentBoundary = fallback;
        try { return fn(...args); }
        catch (error) { return fallback(error); }
        finally { currentBoundary = previous; }
    };
}

// --- 10. Router ---
let activeRouter = null;

function normalizePath(path) {
    return '/' + path.replace(/^\/+|\/+$/g, '');
}

function matchRoute(pattern, path) {
    const parts = path.split('/').filter(Boolean);
    const keys = pattern.split('/').filter(Boolean);
    const params = {};
    for (const [i, key] of keys.entries()) {
        if (key === '*' || key === '**') return { ...params, '*': parts.slice(i).join('/') };
        if (i >= parts.length) return null;
        if (key.startsWith(':')) {
            try { params[key.slice(1)] = decodeURIComponent(parts[i]); }
            catch { return null; }
        } else if (key !== parts[i]) return null;
    }
    return keys.length === parts.length ? params : null;
}

export function createRouter({ basePath = '' } = {}) {
    const base = normalizePath(basePath).replace(/\/$/, '');
    const routes = [];
    let outlet, detach;
    function render() {
        const pathname = window.location.pathname;
        const inside = pathname === base || pathname.startsWith(base + '/');
        const path = normalizePath(pathname.slice(base.length));
        router.params = {};
        let next;
        if (inside) {
            for (const [pattern, component] of routes) {
                const params = matchRoute(pattern, path);
                if (params) {
                    router.params = params;
                    next = component(params);
                    break;
                }
            }
        }
        for (const child of Array.from(outlet.childNodes)) unmount(child);
        if (next !== null) outlet.appendChild(next ?? h('h1', {}, '404 · Page not found'));
    }
    const router = {
        params: {},
        addRoute(path, component) {
            routes.push([path, component]);
            return router;
        },
        href(path) {
            if (/[\\\u0000-\u001f]/.test(path)) throw new TypeError('Invalid route');
            return base + '/' + path.replace(/^\/+/, '');
        },
        navigate(path, { replace = false } = {}) {
            window.history[replace ? 'replaceState' : 'pushState']({}, '', router.href(path));
            if (outlet) render();
        },
        mount(container) {
            detach?.();
            activeRouter = router;
            outlet = container;
            window.addEventListener('popstate', render);
            const stop = () => {
                if (detach !== stop) return;
                window.removeEventListener('popstate', render);
                if (activeRouter === router) activeRouter = null;
                for (const child of Array.from(container.childNodes)) unmount(child);
                outlet = detach = undefined;
            };
            detach = stop;
            try { render(); } catch (error) { stop(); throw error; }
            return stop;
        }
    };
    return router;
}

export function useParams() { return activeRouter?.params ?? {}; }
export function useQuery() { return Object.fromEntries(new URLSearchParams(window.location.search)); }

export function Link({ to, onClick, children: ignored, ...props }, ...children) {
    const router = activeRouter;
    return h('a', {
        ...props, href: router ? router.href(to) : normalizePath(to),
        onClick(event) {
            onClick?.(event);
            if (!router || event.defaultPrevented || event.button || event.altKey ||
                event.metaKey || event.ctrlKey || event.shiftKey || props.target || props.download != null) return;
            event.preventDefault();
            router.navigate(to);
        }
    }, ...children);
}

export function Navigate({ to = '/', replace = false }) {
    const router = activeRouter;
    if (router) {
        const here = window.location.href;
        queueMicrotask(() => {
            if (activeRouter === router && window.location.href === here &&
                new URL(router.href(to), here).href !== here) router.navigate(to, { replace });
        });
    } else window.history[replace ? 'replaceState' : 'pushState']({}, '', normalizePath(to));
    return null;
}

// --- 11. Internationalization (i18n) ---
let activeI18nInstance = null;

function deepMerge(target, source) {
    const result = Object.assign({}, target);
    for (const key of Object.keys(source)) {
        if (source[key] && typeof source[key] === 'object' && !Array.isArray(source[key])) {
            result[key] = deepMerge(target[key] || {}, source[key]);
        } else {
            result[key] = source[key];
        }
    }
    return result;
}

function getNestedValue(obj, path) {
    if (!path) return obj;
    if (obj === null || obj === undefined) return undefined;
    return path.split('.').reduce(function(current, key) { return current && current[key]; }, obj);
}

function escapeRegExp(str) {
    return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function createI18n(options) {
    options = options || {};
    const state = {
        locale: options.locale || 'en',
        fallbackLocale: options.fallbackLocale || 'en',
        messages: options.messages ? deepMerge({}, options.messages) : {},
        listeners: new Set(),
    };

    function t(key, params) {
        let message = getNestedValue(state.messages[state.locale], key);

        // Fallback to fallback locale
        if (!message && state.locale !== state.fallbackLocale) {
            message = getNestedValue(state.messages[state.fallbackLocale], key);
        }

        // If still not found, return the key
        if (!message) {
            return key;
        }

        // Interpolate parameters
        if (params) {
            Object.keys(params).forEach(function(paramKey) {
                message = message.replace(new RegExp('\\{' + escapeRegExp(paramKey) + '\\}', 'g'), String(params[paramKey]));
            });
        }

        return message;
    }

    const instance = {
        setLocale(locale) {
            state.locale = locale;
            state.listeners.forEach(fn => fn(locale));
        },
        getLocale() {
            return state.locale;
        },
        addMessages(locale, messages) {
            if (!state.messages[locale]) {
                state.messages[locale] = {};
            }
            state.messages[locale] = deepMerge(state.messages[locale], messages);
        },
        t: t,
        subscribe(fn) {
            state.listeners.add(fn);
            return () => state.listeners.delete(fn);
        }
    };

    activeI18nInstance = instance;
    return instance;
}

export function useTranslation() {
    return {
        t: activeI18nInstance ? activeI18nInstance.t : function(key) { return key; },
        locale: activeI18nInstance ? activeI18nInstance.getLocale() : 'en',
        setLocale: function(locale) {
            if (activeI18nInstance) activeI18nInstance.setLocale(locale);
        }
    };
}

export function Translate(props) {
    const p = props || {};
    const i18n = useTranslation();
    const text = i18n.t(p.i18nKey || p.id, p.params);
    return h('span', { style: p.style || '' }, text);
}

// --- 12. CSS-in-JS / Scoped Styles ---
const styleRegistry = new Map();
let styleCounter = 0;

function generateScopeId() {
    styleCounter++;
    return 'sigil-' + styleCounter.toString(36);
}

export function createStyleSheet(styles) {
    const scopeId = generateScopeId();
    const styleEl = document.createElement('style');
    styleEl.setAttribute('data-sigil-scope', scopeId);

    // Process styles to add scope - only wrap the entire selector, don't mangle individual characters
    const processedStyles = Object.keys(styles).map(selector => {
        const scopedSelector = '[' + scopeId + '] ' + selector;
        const rules = styles[selector];
        const cssText = Object.keys(rules).map(prop => {
            const cssProp = prop.replace(/[A-Z]/g, m => '-' + m.toLowerCase());
            return cssProp + ': ' + rules[prop];
        }).join('; ');
        return scopedSelector + ' { ' + cssText + ' }';
    }).join('\n');
    
    styleEl.textContent = processedStyles;
    document.head.appendChild(styleEl);
    
    styleRegistry.set(scopeId, styleEl);
    
    return {
        scopeId,
        dispose() {
            if (styleEl.parentNode) {
                styleEl.parentNode.removeChild(styleEl);
            }
            styleRegistry.delete(scopeId);
        }
    };
}

export function withScope(scopeId, element) {
    if (element && element.setAttribute) {
        element.setAttribute(scopeId, '');
    }
    return element;
}

// Helper to create scoped styles inline
export function cssScoped(styles) {
    const scopeId = generateScopeId();
    const styleEl = document.createElement('style');
    styleEl.setAttribute('data-sigil-scope', scopeId);
    
    const cssText = Object.keys(styles).map(prop => {
        const cssProp = prop.replace(/[A-Z]/g, m => '-' + m.toLowerCase());
        return cssProp + ': ' + styles[prop];
    }).join('; ');
    
    styleEl.textContent = '[data-' + scopeId + '] { ' + cssText + ' }';
    document.head.appendChild(styleEl);
    
    var attrs = {};
    attrs['data-' + scopeId] = '';
    return attrs;
}

// Keyframes helper
export function keyframes(frames) {
    const name = 'kf-' + generateScopeId();
    const styleEl = document.createElement('style');
    
    let cssText = '@keyframes ' + name + ' {\n';
    Object.keys(frames).forEach(percent => {
        cssText += '  ' + percent + ' {\n';
        Object.keys(frames[percent]).forEach(prop => {
            const cssProp = prop.replace(/[A-Z]/g, m => '-' + m.toLowerCase());
            cssText += '    ' + cssProp + ': ' + frames[percent][prop] + ';\n';
        });
        cssText += '  }\n';
    });
    cssText += '}';
    
    styleEl.textContent = cssText;
    document.head.appendChild(styleEl);
    
    return name;
}

// --- 13. Utility Functions ---

// Debounce
export function debounce(fn, delay, immediate) {
    delay = delay || 300;
    var timer = null;
    var result;
    
    return function() {
        var args = arguments;
        var context = this;
        
        if (timer) clearTimeout(timer);
        
        if (immediate && !timer) {
            result = fn.apply(context, args);
        }
        
        timer = setTimeout(function() {
            timer = null;
            if (!immediate) {
                result = fn.apply(context, args);
            }
        }, delay);
        
        return result;
    };
}

// Throttle
export function throttle(fn, delay) {
    delay = delay || 300;
    var lastTime = 0;
    var timer = null;
    
    return function() {
        var args = arguments;
        var context = this;
        var now = Date.now();
        
        if (now - lastTime >= delay) {
            lastTime = now;
            return fn.apply(context, args);
        }
        
        if (!timer) {
            timer = setTimeout(function() {
                timer = null;
                lastTime = Date.now();
                fn.apply(context, args);
            }, delay - (now - lastTime));
        }
    };
}

// Deep clone
export function deepClone(obj, seen) {
    if (obj === null || typeof obj !== 'object') return obj;
    if (obj instanceof Date) return new Date(obj.getTime());
    if (obj instanceof RegExp) return new RegExp(obj.source, obj.flags);
    if (obj instanceof ArrayBuffer) return obj.slice(0);
    if (ArrayBuffer.isView(obj)) return new obj.constructor(obj);

    seen = seen || new WeakMap();
    if (seen.has(obj)) return seen.get(obj); // Return cloned reference for circular refs
    
    if (obj instanceof Map) {
        var clone = new Map();
        seen.set(obj, clone);
        obj.forEach(function(value, key) {
            clone.set(deepClone(key, seen), deepClone(value, seen));
        });
        return clone;
    }
    
    if (obj instanceof Set) {
        var clone2 = new Set();
        seen.set(obj, clone2);
        obj.forEach(function(value) {
            clone2.add(deepClone(value, seen));
        });
        return clone2;
    }
    
    var clone3 = Array.isArray(obj) ? [] : {};
    seen.set(obj, clone3);
    Object.keys(obj).forEach(function(key) {
        clone3[key] = deepClone(obj[key], seen);
    });
    return clone3;
}

// Deep equal
export function deepEqual(a, b, seen) {
    if (a === b) return true;
    if (a === null || b === null) return false;
    if (typeof a !== typeof b) return false;
    
    // Handle Map
    if (a instanceof Map) {
        if (!(b instanceof Map) || a.size !== b.size) return false;
        seen = seen || new WeakSet();
        if (seen.has(a)) return false;
        seen.add(a);
        for (var _iterator = a.entries(), _step; !(_step = _iterator()).done; ) {
            var _step$value = _step.value,
                key = _step$value[0],
                valA = _step$value[1];
            if (!b.has(key) || !deepEqual(valA, b.get(key), seen)) return false;
        }
        return true;
    }
    
    // Handle Set
    if (a instanceof Set) {
        if (!(b instanceof Set) || a.size !== b.size) return false;
        seen = seen || new WeakSet();
        if (seen.has(a)) return false;
        seen.add(a);
        for (var _iterator2 = a.values(), _step2; !(_step2 = _iterator2()).done; ) {
            var val = _step2.value;
            var found = false;
            for (var _iterator3 = b.values(), _step3; !(_step3 = _iterator3()).done; ) {
                if (deepEqual(val, _step3.value, seen)) { found = true; break; }
            }
            if (!found) return false;
        }
        return true;
    }
    
    if (Array.isArray(a)) {
        if (!Array.isArray(b) || a.length !== b.length) return false;
        seen = seen || new WeakSet();
        if (seen.has(a)) return false;
        seen.add(a);
        for (var i = 0; i < a.length; i++) {
            if (!deepEqual(a[i], b[i], seen)) return false;
        }
        return true;
    }
    
    if (typeof a === 'object') {
        seen = seen || new WeakSet();
        if (seen.has(a)) return false;
        seen.add(a);
        
        var keysA = Object.keys(a);
        var keysB = Object.keys(b);
        if (keysA.length !== keysB.length) return false;
        
        for (var j = 0; j < keysA.length; j++) {
            var key = keysA[j];
            if (!(key in b) || !deepEqual(a[key], b[key], seen)) return false;
        }
        return true;
    }
    
    return false;
}

// Next tick
export function nextTick(fn) {
    return Promise.resolve().then(fn);
}

// Clamp
export function clamp(value, min, max) {
    return Math.min(Math.max(value, min), max);
}

// Range
export function range(start, end, step) {
    if (end === undefined) {
        end = start;
        start = 0;
    }
    step = step || 1;
    
    var result = [];
    for (var i = start; i < end; i += step) {
        result.push(i);
    }
    return result;
}

// Unique ID generator
var idCounter = 0;
export function uniqueId(prefix) {
    idCounter++;
    return (prefix || 'id') + '-' + idCounter;
}

// Event emitter
export function createEventEmitter() {
    var listeners = {};
    
    return {
        on(event, fn) {
            if (!listeners[event]) listeners[event] = [];
            listeners[event].push(fn);
            return this;
        },
        off(event, fn) {
            if (!listeners[event]) return this;
            if (fn) {
                listeners[event] = listeners[event].filter(function(f) { return f !== fn; });
            } else {
                delete listeners[event];
            }
            return this;
        },
        emit(event) {
            var args = Array.prototype.slice.call(arguments, 1);
            if (!listeners[event]) return this;
            listeners[event].forEach(function(fn) {
                try { fn.apply(null, args); } catch(e) { devWarn('Error in event listener: ' + e.message); }
            });
            return this;
        },
        once(event, fn) {
            var self = this;
            function wrapper() {
                fn.apply(null, arguments);
                self.off(event, wrapper);
            }
            return this.on(event, wrapper);
        }
    };
}

// Form validation helper
export function createValidator(rules) {
    rules = rules || {};
    
    return {
        validate(data) {
            var errors = {};
            var isValid = true;
            
            Object.keys(rules).forEach(function(field) {
                var fieldRules = rules[field];
                var value = data[field];
                
                for (var i = 0; i < fieldRules.length; i++) {
                    var rule = fieldRules[i];
                    var error = rule.validate(value, data);
                    if (error) {
                        errors[field] = error;
                        isValid = false;
                        break;
                    }
                }
            });
            
            return { isValid: isValid, errors: errors };
        },
        addRule(field, rule) {
            if (!rules[field]) rules[field] = [];
            rules[field].push(rule);
            return this;
        }
    };
}

// Common validation rules
export var validators = {
    required: function(message) {
        return {
            validate: function(value) {
                if (value === undefined || value === null || value === '') {
                    return message || 'This field is required';
                }
                return null;
            }
        };
    },
    minLength: function(min, message) {
        return {
            validate: function(value) {
                if (value && value.length < min) {
                    return message || 'Minimum length is ' + min;
                }
                return null;
            }
        };
    },
    maxLength: function(max, message) {
        return {
            validate: function(value) {
                if (value && value.length > max) {
                    return message || 'Maximum length is ' + max;
                }
                return null;
            }
        };
    },
    pattern: function(regex, message) {
        return {
            validate: function(value) {
                if (value && !regex.test(value)) {
                    return message || 'Invalid format';
                }
                return null;
            }
        };
    },
    email: function(message) {
        return {
            validate: function(value) {
                if (value && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) {
                    return message || 'Invalid email address';
                }
                return null;
            }
        };
    }
};
