// SPDX-License-Identifier: MIT
import assert from 'node:assert/strict';

// Sample the dedicated worker isolate after the last transfer and a collection.
// The page heap alone would omit the compute engine and its backing store.
async function workerMemory(browser, url) {
    const session = await browser.newBrowserCDPSession();
    try {
        const { targetInfos } = await session.send('Target.getTargets');
        const targets = targetInfos.filter(t => t.type === 'worker' && t.url === url);
        assert.equal(targets.length, 1);
        const { sessionId } = await session.send('Target.attachToTarget', { targetId:targets[0].targetId });
        async function request(id, method) {
            const reply = new Promise((resolve, reject) => {
                const timer = setTimeout(() => reject(Error('Worker measurement timed out')), 5000);
                function receive(event) {
                    const msg = JSON.parse(event.message);
                    if (event.sessionId !== sessionId || msg.id !== id) return;
                    clearTimeout(timer);
                    session.off('Target.receivedMessageFromTarget', receive);
                    if (msg.error) reject(Error(msg.error.message));
                    else resolve(msg.result);
                }
                session.on('Target.receivedMessageFromTarget', receive);
            });
            await session.send('Target.sendMessageToTarget', {sessionId, message:JSON.stringify({id,method})});
            return reply;
        }
        await request(1, 'HeapProfiler.collectGarbage');
        const { usedSize, backingStorageSize } = await request(2, 'Runtime.getHeapUsage');
        return { usedSize, backingStorageSize };
    } finally { await session.detach(); }
}

export async function benchmark(browser, url) {
    for (const engine of ['native','js','wasm']) {
        const cold = [], warm = [];
        let retained, linear;
        for (let trial = 0; trial < 3; ++trial) {
            const page = await browser.newPage();
            await page.goto(url);
            const measure = trial === 2 && browser.browserType().name() === 'chromium';
            const times = await page.evaluate(async ({ engine, runs }) => {
                const { createTaskWorker } = await import('/sigil-wasm/tasks.js');
                const { sample, blockSize } = await import('/src/blocks.js');
                const tasks = window.benchTasks = createTaskWorker('/src/worker.js');
                const input = sample(64 * blockSize);
                const expected = input.slice();
                for (let i = 0; i < input.length; i += blockSize)
                    expected.subarray(i, i + blockSize).sort();
                const times = [];
                for (let run = 0; run < runs; ++run) {
                    const bytes = input.slice();
                    let done = 0;
                    const start = performance.now();
                    const output = await tasks.run({ bytes, engine }, {
                        transfer:[bytes.buffer], onProgress:n => { done = n; }
                    });
                    times.push(performance.now() - start);
                    if (done !== expected.length || output.length !== expected.length ||
                        !output.every((value,i) => value === expected[i])) throw Error('Benchmark mismatch');
                }
                return times;
            }, { engine, runs:trial === 2 ? 12 : 1 });
            cold.push(times[0]);
            warm.push(...times.slice(1));
            if (measure) retained = await workerMemory(browser, url + '/src/worker.js');
            if (engine === 'wasm' && measure) {
                linear = await page.workers()[0].evaluate(async () => {
                    const { loadWasm } = await import('/sigil-wasm/tasks.js');
                    return (await (await loadWasm()).default()).memory.buffer.byteLength;
                });
            }
            await page.evaluate(() => { window.benchTasks.dispose(); delete window.benchTasks; });
            await page.close();
        }
        assert.equal(warm.length, 11);
        const median = samples => Number([...samples].sort((a,b) => a-b)[samples.length >> 1].toFixed(2));
        console.log('benchmark', JSON.stringify({ browser:browser.browserType().name(), engine,
            coldMs:median(cold), warmMs:median(warm), retained, linear,
            cold:cold.map(v => +v.toFixed(2)), warm:warm.map(v => +v.toFixed(2)) }));
    }
}
