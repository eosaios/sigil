// SPDX-License-Identifier: MIT

export interface WelcomeChoice {
    id: string;
    label: string;
    preview?: 'system' | 'light' | 'dark';
}
export interface WelcomeAction {
    id: string;
    label: string;
    kind: 'primary' | 'provider' | 'quiet' | 'link';
    busy?: boolean;
    disabled?: boolean;
}
export interface WelcomePage {
    id: string;
    title: string;
    description?: string;
    choices?: { items: WelcomeChoice[]; selected: string };
    progress?: { index: number; total: number; label: string };
    actions: WelcomeAction[];
    status?: string;
    error?: string;
    closeLabel?: string;
}
export interface WelcomeOptions {
    name: string;
    logo: string;
    mode: 'screen' | 'card';
    backdrop?: SVGElement;
    /** Optional factory for host controls, e.g. a SigUI Button. */
    button?: () => HTMLButtonElement;
    onChoose?: (id: string) => void;
    onAction: (id: string) => void;
    onDismiss?: () => void;
}
export interface WelcomeView {
    element: HTMLDialogElement;
    /** Mount once, then update only the contents. An index starts at zero. */
    show(page: WelcomePage, parent?: HTMLElement): void;
    update(page: WelcomePage): void;
    dispose(): void;
}
export function Welcome(options: WelcomeOptions): WelcomeView;
