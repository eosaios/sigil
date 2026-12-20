// SPDX-License-Identifier: MIT

let loading;
export function loadWasm() {
    return loading ??= import('./bindings.js').then(async bindings => {
        await bindings.default();
        return bindings;
    }).catch(error => {
        loading = undefined;
        throw error;
    });
}

// Install once in a dedicated module worker. The caller owns the message channel.
export function expose(handler) {
    self.onmessage = async ({ data: { id, input } }) => {
        try {
            const progress = value => self.postMessage({ id, type: 'progress', value });
            const { value, transfer = [] } = await handler(input, progress);
            self.postMessage({ id, type: 'result', value }, transfer);
        } catch (error) {
            self.postMessage({ id, type: 'error', name: String(error?.name || 'Error'),
                message: String(error?.message ?? error) });
        }
    };
    self.onmessageerror = () => self.postMessage({ type: 'messageerror' });
}

// One reusable worker per queue. Termination interrupts even a synchronous WASM call.
export function createTaskWorker(url) {
    const queue = new Set();
    let worker, active, disposed = false, sequence = 0;
    const abort = () => new DOMException('Task cancelled', 'AbortError');

    function stop() {
        worker?.terminate();
        worker = undefined;
    }

    function finish(job, ok, value) {
        job.signal?.removeEventListener('abort', job.cancel);
        if (job === active) {
            active = undefined;
            if (!ok) stop();
        } else {
            queue.delete(job);
        }
        if (ok) job.resolve(value);
        else job.reject(value);
        if (queue.size && !disposed) queueMicrotask(dispatch);
    }

    function start() {
        const instance = new Worker(url, { type: 'module' });
        function fail(error) {
            if (instance !== worker) return;
            if (active) finish(active, false, error);
            else stop();
        }
        instance.onerror = event => {
            event.preventDefault();
            fail(new Error(event.message || 'Worker failed to load'));
        };
        const decodeError = () => fail(new Error('Worker message could not be decoded'));
        instance.onmessageerror = decodeError;
        instance.onmessage = ({ data }) => {
            const job = active;
            if (instance !== worker || !job) return;
            if (data?.type === 'messageerror') return decodeError();
            if (data?.id !== job.id) return;
            if (data.type === 'progress') {
                try { job.onProgress?.(data.value); }
                catch (error) { if (job === active) fail(error); }
            } else if (data.type === 'result') {
                finish(job, true, data.value);
            } else {
                fail(Object.assign(new Error(data.message), { name: data.name || 'Error' }));
            }
        };
        return instance;
    }

    function dispatch() {
        if (disposed || active || !queue.size) return;
        const job = active = queue.values().next().value;
        queue.delete(job);
        try {
            worker ??= start();
            worker.postMessage({ id: job.id, input: job.input }, job.transfer);
        } catch (error) {
            finish(job, false, error);
        }
    }

    return {
        run(input, { signal, transfer = [], onProgress } = {}) {
            return new Promise((resolve, reject) => {
                if (disposed) throw new DOMException('Worker disposed', 'InvalidStateError');
                if (signal?.aborted) throw signal.reason ?? abort();
                const job = { id: ++sequence, input, transfer, signal, onProgress, resolve, reject };
                job.cancel = () => finish(job, false, signal.reason ?? abort());
                signal?.addEventListener('abort', job.cancel, { once: true });
                queue.add(job);
                dispatch();
            });
        },
        dispose() {
            disposed = true;
            stop();
            if (active) finish(active, false, abort());
            for (const job of queue) finish(job, false, abort());
        }
    };
}
