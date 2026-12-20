// SPDX-License-Identifier: MIT
import { createTaskWorker } from '/sigil-wasm/tasks.js';
import { blockSize, sample, type Engine, type Job } from './blocks';

const Demo = defineComponent(() => {
    const tasks = createTaskWorker<Job, Uint8Array>(new URL('./worker.js', import.meta.url));
    const status = signal('Ready');
    const busy = signal(false);
    const size = 64 * blockSize;
    let current: AbortController | undefined;
    onUnmount(() => {
        current?.abort();
        current = undefined;
        tasks.dispose();
    });

    async function run(engine: Engine) {
        if (busy.get()) return;
        const { signal } = current = new AbortController();
        busy.set(true);
        status.set('Starting…');
        const update = (done: number) => status.set(Math.round(done * 100 / size) + '%');
        try {
            const bytes = sample(size);
            const sorted = await tasks.run({ engine, bytes }, {
                signal, transfer: [bytes.buffer], onProgress: update
            });
            status.set(engine + ' · median of first block ' + sorted[blockSize / 2]);
        } catch (error) {
            if (signal.aborted) {
                if (current) status.set('Cancelled');
                return;
            }
            // This deterministic demo can regenerate detached input. Surface the failure.
            const reason = error instanceof Error ? error.message : String(error);
            const bytes = sample(size);
            for (let i = 0; i < size; i += blockSize) {
                if (signal.aborted) {
                    if (current) status.set('Cancelled');
                    return;
                }
                bytes.subarray(i, i + blockSize).sort();
                update(i + blockSize);
                await new Promise(resolve => setTimeout(resolve, 0));
            }
            if (current) status.set(signal.aborted ? 'Cancelled' :
                'Native fallback · median of first block ' + bytes[blockSize / 2] + ' · ' + reason);
        } finally {
            if (current) busy.set(false);
            current = undefined;
        }
    }
    return () => <main>
        <h1>Block sorting</h1>
        <p>Sort 64 independent blocks of 65,536 bytes each. All three paths use the same sample.</p>
        <Button disabled={busy.get()} onClick={() => run('native')}>Native sort</Button>
        <Button disabled={busy.get()} onClick={() => run('js')}>JS counting sort</Button>
        <Button disabled={busy.get()} onClick={() => run('wasm')}>Rust WASM</Button>
        <Button disabled={!busy.get()} onClick={() => current?.abort()}>Cancel</Button>
        <p role="status">{status.get()}</p>
    </main>;
});
document.getElementById('app')!.appendChild(Demo());
