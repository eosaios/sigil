// SPDX-License-Identifier: MIT
import { expose, loadWasm } from '/sigil-wasm/tasks.js';
import { blockSize, countSort, type Job } from './blocks';

expose<Job, Uint8Array>(async ({ bytes, engine }, progress) => {
    const wasm = engine === 'wasm' ? await loadWasm() : undefined;
    let offset = 0;
    do {
        const block = bytes.subarray(offset, offset + blockSize);
        if (wasm) bytes.set(wasm.sort_block(block), offset);
        else if (engine === 'js') countSort(block);
        else block.sort();
        offset += block.length;
        progress(offset);
    } while (offset < bytes.length);
    return { value: bytes, transfer: [bytes.buffer as ArrayBuffer] };
});
