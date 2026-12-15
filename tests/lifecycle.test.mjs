// Copyright (c) 2026 DreamSailing
// SPDX-License-Identifier: MIT

import assert from 'node:assert/strict';
import test from 'node:test';
import { signal, computed, effect, batch, watch, resource, defineComponent, errorBoundary,
    h, onUnmount, unmount, nextTick } from '../runtime/runtime.js';

test('batch propagates derived values immediately and flushes cascaded changes', () => {
    const count = signal(1), mirror = signal(0);
    const doubled = computed(() => count.get() * 2);
    const seen = [];
    const stop = watch(mirror, n => seen.push(n));
    const sync = effect(() => { mirror.set(doubled.get()); });
    batch(() => {
        count.set(2);
        batch(() => count.set(3));
        assert.equal(doubled.get(), 6);
    });
    assert.equal(seen.at(-1), 6);
    sync();
    stop();
    doubled.dispose();
    assert.equal(count._subs.size, 0);
});

test('a failed computation reaches the boundary and leaves other subscribers live', async () => {
    const source = signal(1);
    const View = errorBoundary(defineComponent(() => {
        const result = computed(() => {
            if (source.get() === 2) throw Error('sample');
            return source.get();
        });
        return () => h('b', {}, result.get());
    }));
    const el = View();
    let last;
    const stop = effect(() => { last = source.get(); });
    source.set(2);
    await nextTick();
    assert.match(el.textContent, /sample/);
    assert.equal(last, 2);
    source.set(3);
    await nextTick();
    assert.equal(el.textContent, '3');
    stop();
    unmount(el);
    assert.equal(source._subs.size, 0);
});

test('failed and superseded views dispose intermediate bindings and nested instances', async () => {
    const a = signal(0), b = signal('label');
    let disposed = 0;
    const Child = defineComponent(() => {
        onUnmount(() => disposed++);
        return () => h('p', {}, b);
    });
    const App = errorBoundary(defineComponent(() => () => {
        const doubled = computed(() => a.get() * 2);
        if (doubled.get() === 4) {
            h('span', { title: b }, b, Child());
            throw Error('render');
        }
        return h(a.get() % 2 ? 'div' : 'article', {}, doubled.get());
    }));
    const root = App();
    for (let i = 1; i <= 10; i++) {
        a.set(i);
        await nextTick();
        assert.equal(b._subs.size, 0);
        assert.equal(root.textContent, i === 2 ? 'Error: render' : String(2 * i));
    }
    unmount(root);
    unmount(root);
    assert.equal(disposed, 1);
    assert.equal(a._subs.size, 0);
});

test('resource ignores late success and late failure, aborts on disposal', async () => {
    const key = signal('A');
    const requests = [];
    const result = resource(key.get, (name, abort) => new Promise((resolve, reject) => {
        requests.push({ name, abort, resolve, reject });
    }));
    const settle = () => new Promise(resolve => setImmediate(resolve));
    await settle();
    key.set('B');
    await settle();
    key.set('C');
    await settle();
    requests[2].resolve('current');
    await settle();
    requests[0].resolve('late');
    requests[1].reject(Error('stale'));
    await settle();
    assert(requests[0].abort.aborted);
    assert.deepEqual(result.get(), {status:'ready',value:'current'});
    result.reload();
    await settle();
    assert.equal(result.get().status,'loading');
    result.dispose();
    assert(requests[3].abort.aborted);
    assert.equal(key._subs.size,0);
});

test('a queued effect and all cleanup callbacks stop together', async () => {
    const value = signal(true);
    const history = [];
    const stop = effect(onCleanup => {
        history.push(value.get());
        onCleanup(() => history.push('first'));
        return () => history.push('last');
    });
    value.set(false);
    stop();
    await nextTick();
    assert.deepEqual(history, [true,'last','first']);
});

test('nested effects retire before their parent runs again', async () => {
    const change = signal(0), source = signal(0);
    let reads = 0;
    const View = defineComponent(() => {
        effect(() => {
            change.get();
            effect(() => { source.get(); reads++; });
        });
        return () => h('p');
    });
    const root = View();
    for (let i = 1; i <= 5; i++) {
        change.set(i);
        await nextTick();
        assert.equal(source._subs.size, 1);
    }
    unmount(root);
    source.set(1);
    await nextTick();
    assert.equal(reads, 6);
    assert.equal(source._subs.size, 0);
});

test('resource key failures abort previous work and preserve other subscriptions', async () => {
    const key = signal(0), changes = [];
    const state = resource(() => {
        const id = key.get();
        if (id === 1) throw Error('invalid key');
        return id;
    }, async id => id);
    const stop = effect(() => { changes.push(key.get()); });
    key.set(1);
    await new Promise(resolve => setImmediate(resolve));
    assert.equal(state.get().status, 'error');
    assert.match(state.get().error.message, /invalid key/);
    key.set(2);
    await new Promise(resolve => setImmediate(resolve));
    assert.deepEqual(changes, [0, 1, 2]);
    assert.deepEqual(state.get(), { status: 'ready', value: 2 });
    stop();
    state.dispose();
});

test('a failed live text binding recovers through its view boundary', async () => {
    const source = signal(0);
    const derived = computed(() => {
        if (source.get() === 1) throw Error('bad value');
        return source.get();
    });
    const View = errorBoundary(defineComponent(() => () => h('div', {}, derived)));
    const root = View();
    source.set(1);
    await nextTick();
    assert.match(root.textContent, /bad value/);
    source.set(2);
    await nextTick();
    assert.equal(root.textContent, '2');
    unmount(root);
    derived.dispose();
    assert.equal(source._subs.size, 0);
});

test('nextTick rejects when a callback throws', async () => {
    await assert.rejects(nextTick(() => { throw Error('tick'); }), /tick/);
});
