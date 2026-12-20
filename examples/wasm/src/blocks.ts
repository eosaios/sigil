// SPDX-License-Identifier: MIT
export type Engine = 'native' | 'js' | 'wasm';
export type Job = { bytes: Uint8Array; engine: Engine };
export const blockSize = 65536;

export function countSort(bytes: Uint8Array) {
    const counts = new Uint32Array(256);
    for (let i = 0; i < bytes.length; ++i) counts[bytes[i]]++;
    let offset = 0;
    for (let value = 0; value < counts.length; ++value) {
        bytes.fill(value, offset, offset + counts[value]);
        offset += counts[value];
    }
    return bytes;
}

export function sample(length: number) {
    const bytes = new Uint8Array(length);
    let seed = 42;
    for (let i = 0; i < length; ++i) {
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
        bytes[i] = seed >>> 24;
    }
    return bytes;
}
