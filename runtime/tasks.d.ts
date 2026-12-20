// SPDX-License-Identifier: MIT
export function loadWasm(): Promise<typeof import('./bindings.js')>;

export function expose<Input, Output, Progress = number>(
    handler: (input: Input, progress: (value: Progress) => void) =>
        TaskResult<Output> | Promise<TaskResult<Output>>
): void;

interface TaskResult<T> {
    value: T;
    transfer?: Transferable[];
}

export function createTaskWorker<Input, Output, Progress = number>(url: string | URL): {
    run(input: Input, options?: {
        signal?: AbortSignal;
        transfer?: Transferable[];
        onProgress?: (value: Progress) => void;
    }): Promise<Output>;
    dispose(): void;
};
