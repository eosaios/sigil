// Copyright (c) 2026 DreamSailing
// SPDX-License-Identifier: MIT

import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { mkdtempSync, readFileSync, readdirSync, rmSync, existsSync } from 'node:fs';
import { join, resolve, extname } from 'node:path';
import { tmpdir } from 'node:os';
import { once } from 'node:events';
import { chromium, webkit } from 'playwright';
import { checkControls } from './controls.mjs';

const bin = resolve(process.env.SIG || 'target/debug/sig');
const work = mkdtempSync(join(tmpdir(), 'sigil-'));
const root = resolve('examples/atlas');
const output = join(work, 'dist');
const project = join(work, 'starter');
const build = (dir, dest) => execFileSync(bin, ['build', '-d', dir, '-o', dest], { cwd: work });
const snapshot = dir => Object.fromEntries(readdirSync(dir, {recursive:true, withFileTypes:true})
    .filter(f => f.isFile()).map(f => [join(f.parentPath, f.name).slice(dir.length), readFileSync(join(f.parentPath, f.name))]));
let dev;
const server = createServer((req, res) => {
    const path = new URL(req.url, 'http://localhost').pathname;
    const file = join(output, extname(path) ? path : 'index.html');
    if (!existsSync(file)) return res.writeHead(404).end();
    res.setHeader('Content-Type', ({'.js':'text/javascript','.css':'text/css','.html':'text/html'})[extname(file)] || 'text/plain');
    res.end(readFileSync(file));
});
async function devServer() {
    // Ask the OS for a free loopback port.
    const probe = createServer().listen(0, '127.0.0.1');
    await once(probe, 'listening');
    const port = probe.address().port;
    probe.close();
    await once(probe, 'close');
    dev = spawn(bin, ['serve', '-d', root, '--port', String(port)], { cwd: work });
    dev.stderr.pipe(process.stderr);
    return new Promise((resolve, reject) => {
        dev.on('exit', () => reject(Error('Development server exited before startup')));
        let output = '';
        dev.stdout.on('data', bytes => {
            output = (output + bytes).slice(-512);
            const ready = output.match(/Ready! Open http:\/\/localhost:(\d+)/);
            if (ready) resolve('http://127.0.0.1:' + ready[1]);
        });
    });
}

async function audit(page, name) {
    if (!await page.evaluate(() => !!window.axe)) await page.addScriptTag({ path: 'node_modules/axe-core/axe.min.js' });
    const violations = await page.evaluate(async () => (await axe.run()).violations.map(v =>
        [v.impact, v.id, v.nodes.slice(0, 2).map(n => n.target)]));
    console.log(name, 'axe', JSON.stringify(violations));
    assert.deepEqual(violations.filter(([level]) => ['serious','critical'].includes(level)), []);
    if (process.env.SIG_SCREENSHOTS) await page.screenshot({ path: join(process.env.SIG_SCREENSHOTS, name + '.png'), fullPage:true });
}

async function scenario(page, url, name) {
    const button = text => page.getByRole('button', { name:text, exact:true });
    const nav = text => page.locator('.sections a').filter({hasText:text}).click();
    const status = page.getByRole('status');
    await page.goto(url + '/catalog?q=Fern');
    await page.getByRole('table').waitFor();
    const search = page.getByRole('searchbox');
    assert.equal(await search.inputValue(), 'Fern');
    await search.fill('missing');
    await page.getByText(/No specimens/).waitFor();
    assert(await search.evaluate(el => el === document.activeElement));
    await search.fill('');
    await page.getByRole('combobox').selectOption('Meadow');
    await page.getByText(/400 records/).waitFor();
    await page.getByRole('combobox').selectOption('All');
    await page.getByRole('table').waitFor();
    await audit(page, name + '-light');
    await button('Next page').click();
    await page.getByLabel('Select page').check();
    await page.getByText(/8 selected/).waitFor();
    assert.equal(await button('Add to collection').count(), 0);
    await nav('Settings');
    await page.getByLabel('Editor controls').check();
    await page.goBack();
    await page.getByText(/8 selected/).waitFor();
    assert.equal(await page.locator('button[aria-current]').textContent(), '2');
    await page.goForward();
    await page.getByRole('heading', {name:'Settings'}).waitFor();
    await nav('Catalog');
    await button('Add to collection').click();
    await button('Save records').click();
    await nav('Collection');
    await page.getByText(/^8 records/).waitFor();
    await nav('Journal');
    await page.locator('code').waitFor();
    await nav('Habitats');
    await button('Wetland').click();
    await page.getByText(/^400 records/).waitFor();
    await page.locator('summary').press('Enter');
    await page.locator('aside').getByText('Forest').click();
    assert.equal(await page.getByRole('combobox').inputValue(), 'Forest');
    await button('Dark mode').click();
    await button('Sample data').press('Enter');
    await button('Simulate failure').click();
    await page.keyboard.press('Escape');
    await page.getByRole('alert').waitFor();
    await button('Retry').click();
    await status.filter({hasText:'Loading'}).waitFor();
    await page.getByRole('table').waitFor();
    await audit(page, name + '-dark');
    const opener = page.locator('.specimen').first();
    await opener.press('Enter');
    const modal = page.getByRole('dialog');
    await modal.waitFor();
    assert(await modal.evaluate(el => el.contains(document.activeElement) && el.scrollHeight > el.clientHeight));
    assert.equal(await modal.locator('img').count(), 0);
    assert.equal(await page.evaluate(() => window.injected), undefined);
    await page.keyboard.press('Escape');
    await modal.waitFor({state:'detached'});
    assert(await opener.evaluate(el => el === document.activeElement));
    await page.setViewportSize({width:375,height:760});
    await audit(page, name + '-narrow');
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    await opener.click();
    await modal.waitFor();
    await button('Close').click();
    await modal.waitFor({state:'detached'});
    await page.goto(url + '/catalog/0');
    await page.getByRole('heading', {name:'Fern 0001'}).waitFor();
    assert.equal(await page.evaluate(() => document.documentElement.dataset.sigilTheme), 'dark');
    await page.goto(url + '/missing');
    await page.getByText(/404/).waitFor();
    await page.setViewportSize({width:1280,height:900});
}

// The host owns the document styles, but still needs component styles and tokens.
async function checkBaseStyles(page, url) {
    for (const host of [true, false]) {
        const path = url + '/base-' + (host ? 'host' : 'standalone');
        await page.route(path, route => route.fulfill({
            contentType: 'text/html',
            body: `<!doctype html><html ${host ? 'data-sigil-base="host"' : ''}><style>
                body { margin: 17px; font-family: monospace; line-height: 23px }
                textarea:focus-visible { outline: solid 5px red }
                </style><body><textarea></textarea><table class="sigil-data"></table></body></html>`
        }));
        await page.goto(path);
        const styles = await page.evaluate(async () => {
            const input = document.querySelector('textarea');
            input.focus();
            const read = () => [getComputedStyle(document.body).lineHeight,
                getComputedStyle(document.body).fontFamily, getComputedStyle(input).outlineWidth];
            const before = read();
            await import('/runtime/ui.js');
            return { before, after: read(), count: document.querySelectorAll('#sigil-global').length,
                border: getComputedStyle(document.querySelector('table')).borderCollapse };
        });
        assert.equal(styles.count, 1);
        assert.equal(styles.border, 'collapse');
        assert.equal(styles.before[2], '5px');
        if (host) assert.deepEqual(styles.after, styles.before);
        else assert.equal(styles.after[2], '3px');
    }
}

// SigUI Button contract: six forms, four sizes, real focus/loading states, icon + danger composition.
async function checkButtons(page, url) {
    await page.route(url + '/button-contract', route => route.fulfill({
        contentType: 'text/html',
        body: `<!doctype html><html lang="en" data-sigil-base="host"><head><title>Button contract</title><style>
            body { margin: 20px; font: 13px/1.55 system-ui; }
            </style></head><body><main></main></body></html>`
    }));
    await page.goto(url + '/button-contract');
    await page.evaluate(async () => {
        const { Button } = await import('/runtime/ui.js');
        const main = document.querySelector('main');
        const refresh = document.createElement('span');
        refresh.textContent = '↻';
        const cases = [
            ['primary', Button({ variant: 'primary' }, 'Save')],
            ['secondary', Button({ variant: 'secondary' }, 'Cancel')],
            ['ghost', Button({ variant: 'ghost' }, 'More')],
            ['text', Button({ variant: 'text' }, 'Details')],
            ['danger', Button({ variant: 'danger' }, 'Delete')],
            ['icon', Button({ variant: 'icon', label: 'Refresh', icon: refresh })],
            ['icon-danger', Button({ variant: 'icon', label: 'Delete', icon: refresh, danger: true })],
            ['xs', Button({ variant: 'primary', size: 'xs' }, 'XS')],
            ['sm', Button({ variant: 'primary', size: 'sm' }, 'SM')],
            ['md', Button({ variant: 'primary', size: 'md' }, 'MD')],
            ['lg', Button({ variant: 'primary', size: 'lg' }, 'LG')],
            ['loading', Button({ variant: 'primary', loading: true, loadingLabel: 'Saving' }, 'Save')],
            ['focus', Button({ variant: 'secondary' }, 'Focus target')],
        ];
        for (const [name, node] of cases) {
            node.dataset.case = name;
            main.appendChild(node);
            main.appendChild(document.createElement('br'));
        }
    });
    const report = await page.evaluate(() => {
        const read = name => document.querySelector(`[data-case="${name}"]`);
        const height = name => Math.round(read(name).getBoundingClientRect().height);
        const icon = read('icon');
        const dangerIcon = read('icon-danger');
        const loading = read('loading');
        return {
            heights: { xs: height('xs'), sm: height('sm'), md: height('md'), lg: height('lg') },
            defaultSize: read('primary').className.includes('sigil-button--sm'),
            variants: ['primary', 'secondary', 'ghost', 'text', 'danger'].every(name =>
                read(name).className.includes('sigil-button--' + name)),
            iconOnly: icon.className.includes('sigil-button--icon') && icon.textContent === '' &&
                icon.getAttribute('aria-label') === 'Refresh',
            iconDanger: dangerIcon.className.includes('sigil-button--danger-tone') &&
                dangerIcon.className.includes('sigil-button--icon'),
            loading: loading.disabled && loading.getAttribute('aria-busy') === 'true' &&
                loading.getAttribute('aria-label') === 'Saving' && loading.textContent.includes('Save'),
            loadingSpinner: !!loading.querySelector('.sigil-button__spinner'),
        };
    });
    assert.deepEqual(report.heights, { xs: 24, sm: 28, md: 32, lg: 40 });
    assert.equal(report.defaultSize, true);
    assert.equal(report.variants, true);
    assert.equal(report.iconOnly, true);
    assert.equal(report.iconDanger, true);
    assert.equal(report.loading, true);
    assert.equal(report.loadingSpinner, true);

    // Keyboard focus ring: 2px outline at 2px offset (component rule wins over host base).
    // Programmatic focus matches focus-visible in both engines; clicking does not paint the ring.
    await page.locator('[data-case="focus"]').focus();
    const focus = await page.evaluate(() => {
        const node = document.activeElement;
        const style = getComputedStyle(node);
        return { case: node.dataset.case, width: style.outlineWidth, offset: style.outlineOffset, style: style.outlineStyle };
    });
    assert.equal(focus.case, 'focus', 'Tab order should reach the focus target');
    assert.deepEqual([focus.width, focus.offset, focus.style !== 'none'], ['2px', '2px', true]);

    // Hover is a real state change; disabled/loading buttons do not take hover.
    const readBackground = name => page.locator(`[data-case="${name}"]`).evaluate(node => getComputedStyle(node).backgroundColor);
    const before = await readBackground('secondary');
    await page.locator('[data-case="secondary"]').hover();
    await page.waitForTimeout(220);
    const hovered = await readBackground('secondary');
    assert.notEqual(hovered, before);
    const loadingBefore = await readBackground('loading');
    await page.locator('[data-case="loading"]').hover();
    await page.waitForTimeout(220);
    assert.equal(await readBackground('loading'), loadingBefore);

    if (!await page.evaluate(() => !!window.axe)) await page.addScriptTag({ path: 'node_modules/axe-core/axe.min.js' });
    const violations = await page.evaluate(async () => (await axe.run()).violations
        .filter(v => ['serious', 'critical'].includes(v.impact)).map(v => [v.id, v.nodes.slice(0, 2).map(n => n.target)]));
    assert.deepEqual(violations, []);
    await page.unroute(url + '/button-contract');
}

async function run(browserType, url, development) {
    const browser = await browserType.launch();
    const name = browserType.name() + (development ? '-dev' : '-dist');
    console.log(name, browser.version());
    try {
        const page = await browser.newPage({viewport:{width:1280,height:900}});
        page.setDefaultTimeout(5000);
        const errors = [];
        page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
        page.on('pageerror', e => { console.error(e); errors.push(e.message); });
        page.on('response', r => { if (r.status() >= 400) errors.push([r.status(),r.url()]); });
        if (!development) {
            await checkBaseStyles(page, url);
            await checkButtons(page, url);
        }
        await scenario(page, url, name);
        if (development) {
            const asset = await page.request.get(url + '/src/data/records.js');
            assert.match(await asset.text(), /sourceMappingURL/);
            assert.equal((await page.request.get(url + '/missing.css')).status(), 404);
        }
        if (!development) {
            await page.evaluate(checkControls);
            await stress(page, name);
        }
        assert.deepEqual(errors, []);
    } finally { await browser.close(); }
}

async function stress(page, name) {
    await page.evaluate(async () => {
        const {h, signal, defineComponent, nextTick, unmount, createRouter, useQuery, useParams} = await import('/runtime/runtime.js');
        const order = signal([0, 1, 2, 3]);
        const title = signal('first');
        const List = defineComponent(() => () => h('ul', {}, order.get().map(id =>
            h('li', {key:id, title}, id, title))));
        const list = List();
        document.body.appendChild(list);
        const zero = list.querySelector('li');
        order.set([3, 4, 1, 0]);
        await nextTick();
        title.set('last');
        await nextTick();
        const items = [...list.querySelectorAll('li')];
        if (items.at(-1) !== zero || zero.title !== 'last' ||
            items.map(n => n.textContent).join() !== '3last,4last,1last,0last') throw Error('keyed order or stale binding');
        unmount(list);
        if (title._subs.size) throw Error('detached list');
        const bad = h('a', {href:'JaVaScRiPt:alert(1)', onClick:'unsafe', srcdoc:'unsafe'}, '<script>unsafe</script>');
        if (bad.children.length || bad.getAttributeNames().length) throw Error('unsafe markup');
        const {VirtualList} = await import('/runtime/ui.js');
        const scroller = VirtualList({ items: Array.from({length:10000}, (_, i) => 'Row ' + i),
            height:200, itemHeight:20, overscan:2 });
        document.body.appendChild(scroller);
        scroller.scrollTop = 120000;
        scroller.dispatchEvent(new Event('scroll'));
        await nextTick();
        if (!scroller.textContent.includes('Row 6000') || scroller.querySelectorAll('[role=listitem]').length > 15)
            throw Error('virtual window');
        unmount(scroller);
        const outlet = document.createElement('div');
        const router = createRouter({basePath:'/base'});
        const stop = router.addRoute('/items/:id', () => h('p', {}, useParams().id, useQuery().q))
            .addRoute('/nested/*', p => h('p', {}, p['*'])).mount(outlet);
        router.navigate('/items/two%20words?q=ok#top');
        if (outlet.textContent !== 'two wordsok') throw Error('route parameters');
        router.navigate('/nested/a', {replace:true});
        if (outlet.textContent !== 'a') throw Error('wildcard');
        stop();
        stop();
        if (outlet.childNodes.length) throw Error('router cleanup');
    });
    const client = name.startsWith('chromium') ? await page.context().newCDPSession(page) : null;
    const sample = async () => {
        if (!client) return;
        await client.send('HeapProfiler.collectGarbage');
        const {usedSize} = await client.send('Runtime.getHeapUsage');
        console.log('post-GC', usedSize, await client.send('Memory.getDOMCounters'));
    };
    const until = Date.now() + Number(process.env.SIG_SOAK_SECONDS || 0) * 1000;
    for (let i = 0; i < 4 || Date.now() < until; i++) {
        if (i >= 4) await new Promise(resolve => setTimeout(resolve, 500));
        const result = await page.evaluate(async () => {
            const {h,signal,computed,effect,defineComponent,onUnmount,unmount,nextTick} = await import('/runtime/runtime.js');
            const source = signal(1);
            let cleaned = 0;
            const View = defineComponent(() => {
                const doubled = computed(() => source.get() * 2);
                effect(() => { source.get(); });
                onUnmount(() => cleaned++);
                return () => h('section', {}, h('input', {value:doubled}), source.get(), source);
            });
            const start = performance.now();
            for (let i=0; i<500; i++) {
                const node = View();
                document.body.appendChild(node);
                source.set(i);
                await nextTick();
                if (node.querySelector('input').value !== String(i * 2)) throw Error('Stale value');
                if (i % 2) node.remove();
                else unmount(node);
                await nextTick();
            }
            return { cleaned, subscriptions:source._subs.size, elapsed:performance.now()-start };
        });
        console.log(name, result);
        assert.equal(result.cleaned,500);
        assert.equal(result.subscriptions,0);
        await sample();
    }
}

try {
    build(root, output);
    const first = snapshot(output);
    build(root, output);
    assert.deepEqual(snapshot(output), first);
    server.listen(0,'127.0.0.1');
    await once(server, 'listening');
    const url = 'http://127.0.0.1:' + server.address().port;
    await Promise.all([run(chromium, url, false), run(webkit, url, false)]);
    await run(chromium, await devServer(), true);
    execFileSync(bin, ['new', project], { cwd: work });
    execFileSync(resolve('node_modules/.bin/tsc'), ['-p', project]);
    build(project, output);
    const browser = await chromium.launch();
    try {
        const page = await browser.newPage();
        page.setDefaultTimeout(5000);
        await page.goto(url);
        await page.getByRole('button', {name:'Increment'}).click();
        await page.getByText('Count: 1').waitFor();
    } finally { await browser.close(); }
    build(resolve('demo-project'), output);
    const demo = await chromium.launch();
    try {
        const page = await demo.newPage();
        page.setDefaultTimeout(5000);
        await page.goto(url);
        await page.getByText('Alice', {exact:true}).waitFor();
        await page.locator('input:not([type=checkbox])').first().fill('Bob');
        await page.getByText('Alice', {exact:true}).waitFor({state:'detached'});
        await page.getByText('Bob', {exact:true}).waitFor();
    } finally { await demo.close(); }
    build(resolve('docs-site'), output);
    const docs = await chromium.launch();
    try {
        const page = await docs.newPage();
        page.setDefaultTimeout(5000);
        const errors = [];
        page.on('pageerror', error => errors.push(error.message));
        for (let i = 0; i < 2; i++) {
            await page.goto(url + '/#examples');
            await page.getByRole('button', {name:'+', exact:true}).first().click();
            await page.locator('div').filter({hasText:/双倍值：2/}).first().waitFor();
            await page.goto(url + '/#guide');
            await page.getByRole('button', {name:'+', exact:true}).first().waitFor({state:'detached'});
        }
        assert.deepEqual(errors, []);
    } finally { await docs.close(); }
    console.log('Browser scenarios passed');
} finally {
    dev?.kill();
    server.close();
    rmSync(work, { recursive:true, force:true });
}
