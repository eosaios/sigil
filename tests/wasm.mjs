// SPDX-License-Identifier: MIT
import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import { once } from 'node:events';
import { existsSync, readFileSync, readdirSync, mkdtempSync, rmSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { extname, join, resolve } from 'node:path';
import { gzipSync } from 'node:zlib';
import { chromium, webkit } from 'playwright';
import { benchmark } from './wasm-bench.mjs';

const bin = resolve(process.env.SIG || 'target/debug/sig');
const root = resolve('examples/wasm');
const out = join(root, 'dist');
const work = mkdtempSync(join(tmpdir(), 'sig-wasm-'));
const buildArgs = ['build', '-d', root, '--wasm', 'kernel', '-o', out];
const snapshot = () => Object.fromEntries(readdirSync(out, { recursive:true, withFileTypes:true })
    .filter(f => f.isFile()).map(f => [join(f.parentPath, f.name), readFileSync(join(f.parentPath, f.name))]));
let dev, denyWasm = false, loseNextFetch = false;
const requests = [];
const server = createServer((req, res) => {
    const path = new URL(req.url, 'http://localhost').pathname;
    requests.push(path);
    const file = join(out, path === '/' ? 'index.html' : path);
    if (loseNextFetch && path.endsWith('.wasm')) {
        loseNextFetch = false;
        return res.writeHead(503).end();
    }
    if (!existsSync(file) || !extname(file)) return res.writeHead(404).end();
    res.setHeader('Content-Type', ({'.js':'text/javascript','.wasm':'application/wasm','.html':'text/html'})[extname(file)] || 'text/plain');
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('Content-Security-Policy', "default-src 'self'; worker-src 'self'; script-src 'self'" +
        (denyWasm ? '' : " 'wasm-unsafe-eval'"));
    res.end(readFileSync(file));
});

async function startDev() {
    const probe = createServer().listen(0, '127.0.0.1');
    await once(probe, 'listening');
    const port = probe.address().port;
    await new Promise(resolve => probe.close(resolve));
    dev = spawn(bin, ['serve', '-d', root, '--wasm', 'kernel', '--port', String(port)]);
    dev.stderr.pipe(process.stderr);
    return new Promise((resolve, reject) => {
        let log = '';
        dev.on('exit', () => reject(Error('Dev server exited')));
        dev.stdout.on('data', bytes => {
            log += bytes;
            const ready = log.match(/Ready! Open http:\/\/localhost:(\d+)/);
            if (ready) resolve('http://127.0.0.1:' + ready[1]);
        });
    });
}

async function scenario(browser, url, production) {
    const page = await browser.newPage();
    page.setDefaultTimeout(10000);
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    requests.length = 0;
    await page.goto(url);
    await page.getByText('Ready').waitFor();
    assert.equal(page.workers().length, 0);
    const button = name => page.getByRole('button', { name, exact:true });
    await button('JS counting sort').click();
    await page.getByText(/^js · median/).waitFor();
    const median = (await page.getByRole('status').innerText()).split(' ').at(-1);
    if (production) assert(!requests.some(p => p.includes('bindings')));
    await button('Rust WASM').click();
    await page.getByText('wasm · median of first block ' + median, { exact:true }).waitFor();
    await button('Rust WASM').click();
    await page.getByText(/^wasm · median/).waitFor();
    if (production) assert.equal(requests.filter(p => p.endsWith('.wasm')).length, 1);
    assert.equal((await fetch(url + '/sigil-wasm/bindings_bg.wasm')).headers.get('content-type'), 'application/wasm');

    const result = await page.evaluate(async () => {
        const { createTaskWorker } = await import('/sigil-wasm/tasks.js');
        const { sample, blockSize } = await import('/src/blocks.js');
        const tasks = createTaskWorker('/src/worker.js');
        const run = (bytes, options) => tasks.run({ bytes, engine:'wasm' }, { transfer:[bytes.buffer], ...options });
        const outcome = promise => promise.then(() => 'unexpected success', e => e.name);
        const bytes = sample(2 * blockSize + 37);
        const reference = bytes.slice();
        for (let i = 0; i < reference.length; i += blockSize) reference.subarray(i, i + blockSize).sort();
        const progress = [];
        const sorted = await run(bytes, { onProgress:n => progress.push(n) });
        if (bytes.byteLength || sorted.length !== reference.length || !sorted.every((v,i) => v === reference[i]))
            throw Error('Transfer or sort mismatch');
        const active = new AbortController(), queued = new AbortController();
        const pending = sample(3);
        const a = outcome(run(sample(64 * blockSize), {
            signal:active.signal, onProgress:() => active.abort()
        }));
        const b = outcome(run(pending, { signal:queued.signal }));
        const c = run(new Uint8Array([8,3,7]));
        queued.abort();
        const cancelled = await Promise.all([a,b]);
        const next = Array.from(await c);
        const rustError = await run(new Uint8Array()).catch(e => e.message);
        const clone = await outcome(tasks.run({ invalid:() => {} }));
        const preAborted = await outcome(run(sample(2), {signal:queued.signal}));
        const progressError = await run(sample(8), {
            onProgress:() => { throw Error('Progress failed'); }
        }).catch(e => e.message);
        const d = outcome(run(sample(blockSize)));
        const e = outcome(run(sample(blockSize)));
        tasks.dispose();
        tasks.dispose();
        return { progress, cancelled, preAborted, progressError, queuedBytes:pending.byteLength, next, rustError, clone,
            disposed:await Promise.all([d,e,outcome(run(sample(3)))]) };
    });
    assert.deepEqual(result, {
        progress:[65536,131072,131109], cancelled:['AbortError','AbortError'], queuedBytes:3,
        preAborted:'AbortError', progressError:'Progress failed', next:[3,7,8], rustError:'Expected a nonempty block', clone:'DataCloneError',
        disposed:['AbortError','AbortError','InvalidStateError']
    });
    await page.evaluate(async prod => {
        const { unmount } = await import(prod ? '/runtime/runtime.js' : '/@runtime');
        unmount(document.querySelector('#app').firstChild);
    }, production);
    for (let i = 0; i < 50 && page.workers().length; ++i) await new Promise(r => setTimeout(r, 20));
    assert.equal(page.workers().length, 0);
    assert.deepEqual(errors, []);
    await page.close();
    console.log(browser.browserType().name(), browser.version(), production ? 'static' : 'dev', 'passed', JSON.stringify(result));
}

async function faults(browser, url) {
    const page = await browser.newPage();
    page.setDefaultTimeout(10000);
    denyWasm = true;
    await page.goto(url);
    await page.getByText('Rust WASM').click();
    await page.getByText(/^Native fallback/).waitFor();
    denyWasm = false;
    await page.reload();
    loseNextFetch = true;
    requests.length = 0;
    assert.deepEqual(await page.evaluate(async () => {
        const { loadWasm } = await import('/sigil-wasm/tasks.js');
        const failed = await loadWasm().then(() => false, () => true);
        const a = loadWasm(), b = loadWasm();
        return [failed, a === b, ...(await a).sort_block(new Uint8Array([2,1]))];
    }), [true,true,1,2]);
    assert.equal(requests.filter(p => p.endsWith('.wasm')).length, 2);
    assert.equal(await page.evaluate(async () => {
        const { createTaskWorker } = await import('/sigil-wasm/tasks.js');
        const tasks = createTaskWorker('/missing-worker.js');
        try { return await tasks.run(0).then(() => false, () => true); }
        finally { tasks.dispose(); }
    }), true);
    await page.addInitScript(() => { window.Worker = undefined; });
    await page.reload();
    await page.getByText('Rust WASM').click();
    await page.getByText(/^Native fallback/).waitFor();
    await page.close();
    console.log('CSP denial, missing Worker, HTTP retry and concurrent load passed');
}

try {
    const emptyPath = { env:{...process.env, PATH:work}, stdio:'pipe' };
    execFileSync(bin, ['build','-d','examples/atlas','-o',work], emptyPath);
    assert(!existsSync(join(work, 'sigil-wasm')));
    for (const name of ['runtime.js', 'ui.js']) {
        assert.equal(readFileSync(join(work,'runtime',name),'utf8'),
            readFileSync(join('runtime',name),'utf8').replaceAll("from '/@runtime';","from './runtime.js';"));
    }
    execFileSync(bin, buildArgs);
    const first = snapshot();
    execFileSync(bin, buildArgs);
    assert.deepEqual(snapshot(), first);
    assert.throws(() => execFileSync(bin, buildArgs, emptyPath), /running cargo/);
    assert.deepEqual(snapshot(), first);
    execFileSync(resolve('node_modules/.bin/tsc'), ['-p',root], {stdio:'inherit'});
    for (const name of ['bindings_bg.wasm','bindings.js','tasks.js','src/worker.js']) {
        const data = readFileSync(join(out, name.startsWith('src/') ? '' : 'sigil-wasm', name));
        console.log(name, {bytes:data.length, gzip:gzipSync(data).length});
    }
    server.listen(0,'127.0.0.1');
    await once(server,'listening');
    const url = 'http://127.0.0.1:' + server.address().port;
    const devURL = await startDev();
    for (const name of ['bindings.js','bindings_bg.wasm','bindings.d.ts','tasks.js','tasks.d.ts']) {
        assert.deepEqual(readFileSync(join(root,'.sigil-wasm',name)), readFileSync(join(out,'sigil-wasm',name)));
    }
    for (const engine of [chromium, webkit]) {
        const browser = await engine.launch();
        try {
            await scenario(browser, devURL, false);
            await scenario(browser, url, true);
            if (engine === chromium) await faults(browser, url);
            await benchmark(browser, url);
        } finally { await browser.close(); }
    }
} finally {
    dev?.kill();
    server.close();
    rmSync(work, {recursive:true, force:true});
}
