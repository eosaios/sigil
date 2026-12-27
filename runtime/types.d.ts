// Copyright (c) 2026 DreamSailing
// SPDX-License-Identifier: MIT

// Sigil Framework — Type Declarations
// Include this file in your tsconfig.json "types" or reference it at the top of your entry file:
// /// <reference path="./types.d.ts" />

declare namespace Sigil {
    /**
     * Create a reactive signal.
     * @param initialValue - The initial value of the signal
     * @example
     * ```ts
     * const count = signal(0);
     * count.get(); // => 0
     * count.set(5);
     * ```
     */
    function signal<T>(initialValue: T): {
        get(): T;
        set(value: T): void;
    };

    /**
     * Create a computed (read-only derived) value.
     * Automatically tracks signal dependencies.
     * @param getter - Function that returns the computed value
     * @example
     * ```ts
     * const count = signal(0);
     * const doubled = computed(() => count.get() * 2);
     * doubled.get(); // => 0
     * ```
     */
    function computed<T>(getter: () => T): {
        dispose(): void;
        get(): T;
    };

    /**
     * Create a side effect that automatically re-runs when its signal dependencies change.
     * @param fn - Effect function. Return a cleanup function to dispose.
     * @returns Dispose function
     * @example
     * ```ts
     * effect(() => {
     *   console.log('Count:', count.get());
     * });
     *
     * effect(() => {
     *   const timer = setInterval(() => {}, 1000);
     *   return () => clearInterval(timer);
     * });
     * ```
     */
    function effect(fn: (onCleanup: (fn: () => void) => void) => void | (() => void)): () => void;

    /**
     * Define a reactive component.
     * @param componentFn - Function that returns a render function
     * @example
     * ```ts
     * const App = defineComponent(() => {
     *   const count = signal(0);
     *   return () => h('div', {}, 'Count: ' + count.get());
     * });
     * document.body.appendChild(App());
     * ```
     */
    function defineComponent<P = Record<string, any>>(
        componentFn: (props: P) => () => HTMLElement
    ): (...args: {} extends P ? [props?: P] : [props: P]) => HTMLElement;

    /**
     * HyperScript function — create DOM elements or call components.
     * @param tag - HTML tag name (string) or component function
     * @param props - Element attributes/properties (optional)
     * @param children - Child elements/text
     * @example
     * ```ts
     * h('div', { style: 'color: red;' }, 'Hello');
     * h(Button, { variant: 'primary' }, 'Click');
     * ```
     */
    function h(
        tag: string | ((props: any) => HTMLElement),
        props?: Record<string, any> | null,
        ...children: any[]
    ): HTMLElement;

    /**
     * Fragment component — uses a span with display: contents.
     */
    function Fragment(props: { children?: any[] }): HTMLElement;

    /**
     * Reactive template string — creates a reactive text node from a template literal.
     * @example
     * ```ts
     * reactiveTemplate`Count: ${count}`
     * ```
     */
    function reactiveTemplate(
        strings: TemplateStringsArray,
        ...values: any[]
    ): { _isTemplate: true; _resolve(): string };

    /**
     * Error boundary — wraps a component and catches runtime errors.
     */
    function errorBoundary<P = Record<string, any>>(
        fn: (props?: P) => HTMLElement, fallback?: (error: unknown) => HTMLElement
    ): (props?: P) => HTMLElement;

    /**
     * Create a router with route definitions.
     * @example
     * ```ts
     * const router = createRouter({ basePath: '/app' });
     * router
     *   .addRoute('/', Home)
     *   .addRoute('/users/:id', UserDetail)
     *   .addRoute('*', NotFound)
     *   .mount(document.getElementById('app'));
     * ```
     */
    function createRouter(options?: { basePath?: string }): {
        addRoute(path: string, component: (params: Record<string, string>) => HTMLElement | null): ReturnType<typeof createRouter>;
        navigate(path: string, options?: { replace?: boolean }): void;
        href(path: string): string;
        mount(container: HTMLElement): () => void;
    };

    /**
     * Get current route params (for use inside components).
     * @example
     * ```ts
     * const params = useParams(); // { id: '123' }
     * ```
     */
    function useParams(): Record<string, string>;

    /**
     * Get URL query parameters as an object.
     * @example
     * ```ts
     * const query = useQuery(); // { page: '1', search: 'foo' }
     * ```
     */
    function useQuery(): Record<string, string>;

    /**
     * Navigation link component that prevents full page reload.
     */
    function Link(props: {
        to: string;
        target?: string;
        onClick?: (event: MouseEvent) => void;
        style?: string | Record<string, string>;
        className?: string;
    }, ...children: any[]): HTMLElement;

    /**
     * Programmatically navigate to a route.
     */
    function Navigate(props: { to: string; replace?: boolean }): null;

    /**
     * Create an internationalization (i18n) instance.
     * @example
     * ```ts
     * const i18n = createI18n({
     *   locale: 'en',
     *   messages: {
     *     en: { greeting: 'Hello, {name}!' },
     *     zh: { greeting: '你好，{name}！' }
     *   }
     * });
     * i18n.t('greeting', { name: 'World' }); // 'Hello, World!'
     * i18n.setLocale('zh');
     * i18n.t('greeting', { name: '世界' }); // '你好，世界！'
     * ```
     */
    function createI18n(options?: {
        locale?: string;
        fallbackLocale?: string;
        messages?: Record<string, Record<string, any>>;
    }): {
        setLocale(locale: string): void;
        getLocale(): string;
        addMessages(locale: string, messages: Record<string, any>): void;
        t(key: string, params?: Record<string, string>): string;
        subscribe(fn: (locale: string) => void): () => void;
    };

    /**
     * Hook to access translation functions inside components.
     */
    function useTranslation(): {
        t(key: string, params?: Record<string, string>): string;
        locale: string;
        setLocale(locale: string): void;
    };

    /**
     * Translation component for declarative i18n in JSX.
     */
    function Translate(props: {
        i18nKey?: string;
        id?: string;
        params?: Record<string, string>;
        style?: string | Record<string, string>;
    }): HTMLElement;

    /**
     * Create a scoped style sheet that automatically isolates styles.
     * @example
     * ```ts
     * const sheet = createStyleSheet({
     *   '.button': { padding: '8px 16px', background: 'blue' },
     *   '.button:hover': { background: 'darkblue' }
     * });
     * // Use withScope(sheet.scopeId, element) to apply
     * ```
     */
    function createStyleSheet(styles: Record<string, Record<string, string>>): {
        scopeId: string;
        dispose(): void;
    };

    /**
     * Apply scope ID to an element.
     */
    function withScope(scopeId: string, element: HTMLElement): HTMLElement;

    /**
     * CSS helper to create scoped inline styles.
     * Returns an attribute object to spread into props.
     */
    function cssScoped(styles: Record<string, string>): Record<string, string>;

    /**
     * Keyframes helper for animations.
     * Returns the animation name to use in style.animation.
     * @example
     * ```ts
     * const fadeIn = keyframes({
     *   '0%': { opacity: '0' },
     *   '100%': { opacity: '1' }
     * });
     * h('div', { style: `animation: ${fadeIn} 0.3s ease` }, 'Hello');
     * ```
     */
    function keyframes(frames: Record<string, Record<string, string>>): string;

    /**
     * Register a callback to run after the component is mounted to the DOM.
     * Must be called inside a defineComponent or component function.
     * @example
     * ```ts
     * onMount(() => {
     *   console.log('Component mounted!');
     *   const timer = setInterval(fetchData, 5000);
     *   onUnmount(() => clearInterval(timer));
     * });
     * ```
     */
    function onMount(fn: () => void): void;

    /**
     * Register a callback to run when the component is removed from the DOM.
     * Must be called inside a defineComponent or component function.
     * @example
     * ```ts
     * onUnmount(() => {
     *   console.log('Component unmounted!');
     * });
     * ```
     */
    function onUnmount(fn: () => void): void;
}

declare namespace Sigil {
    interface Ref<T> { value: T; readonly _isRef: true }
    function ref<T>(value: T): Ref<T>;
    function unref<T>(value: Ref<T> | T): T;
    function toRef<T,K extends keyof T>(obj: T, key: K): Ref<T[K]>;
    function toRefs<T>(obj: T): { [K in keyof T]: Ref<T[K]> };
    function memo<T>(fn: () => T): () => T;
    function debounce<A extends unknown[],T>(fn: (...args: A) => T, delay?: number, immediate?: boolean): (...args: A) => T | undefined;
    function throttle<A extends unknown[],T>(fn: (...args: A) => T, delay?: number): (...args: A) => T | undefined;
    function deepClone<T>(value: T): T;
    function deepEqual(a: unknown, b: unknown): boolean;
    interface Emitter {
        on(event: string, listener: (...args: any[]) => void): this;
        off(event: string, listener?: (...args: any[]) => void): this;
        once(event: string, listener: (...args: any[]) => void): this;
        emit(event: string, ...args: unknown[]): this;
    }
    function createEventEmitter(): Emitter;
    interface Rule { validate(value: any, data?: Record<string, unknown>): string | null | undefined }
    interface Validator {
        validate(data: Record<string, unknown>): { isValid: boolean; errors: Record<string,string> };
        addRule(field: string, rule: Rule): this;
    }
    function createValidator(rules?: Record<string,Rule[]>): Validator;
    const validators: {
        required(message?: string): Rule;
        email(message?: string): Rule;
        pattern(regex: RegExp, message?: string): Rule;
        minLength(min: number, message?: string): Rule;
        maxLength(max: number, message?: string): Rule;
    };
    type Readable<T> = { get(): T };
    type ResourceState<T> = { status: 'loading' } | { status: 'ready'; value: T } | { status: 'error'; error: unknown };
    function resource<K,T>(source: () => K, load: (key: K, signal: AbortSignal) => Promise<T> | T):
        Readable<ResourceState<T>> & { reload(): void; dispose(): void };
    function unmount(node: Node): void;
    function batch<T>(fn: () => T): T;
    function nextTick(fn?: () => void): Promise<void>;
    function watch<T>(source: Readable<T> | (() => T), fn: (value: T, previous?: T) => void, options?: { immediate?: boolean }): () => void;
    const watchEffect: typeof effect;
    function range(start: number, end?: number, step?: number): number[];
    function clamp(value: number, min: number, max: number): number;
    function uniqueId(prefix?: string): string;
}

// SigUI Components
declare namespace SigUI {
    export interface ButtonProps {
        type?: 'submit' | 'button' | 'reset';
        id?: string;
        'aria-label'?: string;
        variant?: 'primary' | 'secondary' | 'danger' | 'ghost' | 'outline';
        size?: 'sm' | 'md' | 'lg';
        disabled?: boolean;
        onClick?: (event: MouseEvent) => void;
        style?: string | Record<string, string>;
    }
    export function Button(props: ButtonProps, ...children: any[]): HTMLElement;

    export interface InputProps {
        id?: string;
        name?: string;
        required?: boolean;
        disabled?: boolean;
        'aria-label'?: string;
        type?: string;
        value?: string;
        placeholder?: string;
        onChange?: (e: Event) => void;
        onInput?: (e: Event) => void;
        style?: string | Record<string, string>;
    }
    export function Input(props: InputProps): HTMLElement;

    export interface TextareaProps {
        id?: string;
        name?: string;
        required?: boolean;
        disabled?: boolean;
        'aria-label'?: string;
        value?: string;
        placeholder?: string;
        rows?: string | number;
        resize?: 'both' | 'vertical' | 'horizontal' | 'none';
        minHeight?: string;
        onChange?: (e: Event) => void;
        onInput?: (e: Event) => void;
        style?: string | Record<string, string>;
    }
    export function Textarea(props: TextareaProps): HTMLElement;

    export interface CardProps {
        border?: boolean;
        shadow?: boolean;
        bg?: string;
        radius?: string;
        padding?: string;
        style?: string | Record<string, string>;
    }
    export function Card(props: CardProps, ...children: any[]): HTMLElement;

    export interface BadgeProps {
        variant?: 'default' | 'success' | 'danger' | 'warning' | 'info';
        style?: string | Record<string, string>;
    }
    export function Badge(props: BadgeProps, ...children: any[]): HTMLElement;

    export interface AvatarProps {
        name?: string;
        size?: 'sm' | 'md' | 'lg' | string;
        color?: string;
        style?: string | Record<string, string>;
    }
    export function Avatar(props: AvatarProps): HTMLElement;

    export interface StatProps {
        label?: string;
        value?: string | number;
        accent?: string;
        style?: string | Record<string, string>;
    }
    export function Stat(props: StatProps): HTMLElement;

    export interface FlexProps {
        direction?: 'row' | 'column' | 'row-reverse' | 'column-reverse';
        align?: string;
        justify?: string;
        gap?: string;
        wrap?: string;
        style?: string | Record<string, string>;
    }
    export function Flex(props: FlexProps, ...children: any[]): HTMLElement;

    export interface GridProps {
        cols?: number;
        gap?: string;
        responsive?: boolean;
        style?: string | Record<string, string>;
    }
    export function Grid(props: GridProps, ...children: any[]): HTMLElement;

    export interface ContainerProps {
        maxWidth?: string;
        padding?: string;
        style?: string | Record<string, string>;
    }
    export function Container(props: ContainerProps, ...children: any[]): HTMLElement;

    export interface StackProps {
        gap?: string;
        style?: string | Record<string, string>;
    }
    export function Stack(props: StackProps, ...children: any[]): HTMLElement;

    export interface HeadingProps {
        level?: 'h1' | 'h2' | 'h3' | 'h4' | 'h5' | 'h6';
        color?: string;
        tight?: boolean;
        style?: string | Record<string, string>;
    }
    export function Heading(props: HeadingProps, ...children: any[]): HTMLElement;

    export interface TextProps {
        size?: string;
        bold?: boolean;
        color?: string;
        style?: string | Record<string, string>;
    }
    export function Text(props: TextProps, ...children: any[]): HTMLElement;

    export interface CheckboxProps {
        checked?: boolean;
        label?: string;
        onChange?: (e: Event) => void;
        style?: string | Record<string, string>;
    }
    export function Checkbox(props: CheckboxProps): HTMLElement;

    export interface DividerProps {
        margin?: string;
        style?: string | Record<string, string>;
    }
    export function Divider(props: DividerProps): HTMLElement;

    export interface EmptyStateProps {
        title?: string;
        description?: string;
        style?: string | Record<string, string>;
    }
    export function EmptyState(props: EmptyStateProps, ...children: any[]): HTMLElement;

    export interface SearchInputProps {
        placeholder?: string;
        value?: string;
        onInput?: (e: Event) => void;
        style?: string | Record<string, string>;
    }
    export function SearchInput(props: SearchInputProps): HTMLElement;

    export interface TableProps {
        style?: string | Record<string, string>;
    }
    export function Table(props: TableProps, ...children: any[]): HTMLElement;
    export function TableHeader(props: any, ...children: any[]): HTMLElement;
    export function TableBody(props: any, ...children: any[]): HTMLElement;
    export function TableRow(props: any, ...children: any[]): HTMLElement;

    export interface SeparatorProps {
        style?: string | Record<string, string>;
    }
    export function Separator(props: SeparatorProps, ...children: any[]): HTMLElement;

    export interface TabsProps {
        tabs?: Array<{ label: string; content?: any }>;
        active?: number | string;
        onChange?: (index: number) => void;
        style?: string | Record<string, string>;
    }
    export function Tabs(props: TabsProps): HTMLElement | null;

    export interface TooltipProps {
        text?: string;
        tooltipStyle?: string | Record<string, string>;
        style?: string | Record<string, string>;
    }
    export function Tooltip(props: TooltipProps, ...children: any[]): HTMLElement;

    export interface ModalProps {
        open?: boolean;
        onClose?: () => void;
        maxWidth?: string;
        padding?: string;
        style?: string | Record<string, string>;
    }
    export function Modal(props: ModalProps, ...children: any[]): HTMLElement | null;

    export interface SelectProps {
        id?: string;
        name?: string;
        required?: boolean;
        disabled?: boolean;
        'aria-label'?: string;
        options?: Array<string | { label: string; value: string }>;
        value?: string;
        onChange?: (e: Event) => void;
        width?: string;
        style?: string | Record<string, string>;
    }
    export function Select(props: SelectProps): HTMLElement;

    export interface PaginationProps {
        label?: string;
        previousLabel?: string;
        nextLabel?: string;
        page?: number;
        total?: number;
        maxVisible?: number;
        align?: string;
        onChange?: (page: number) => void;
        style?: string | Record<string, string>;
    }
    export function Pagination(props: PaginationProps): HTMLElement;

    export interface ToastOptions {
        variant?: 'success' | 'danger' | 'warning' | 'info';
        duration?: number;
    }
    export function showToast(message: string, opts?: ToastOptions): void;

    export interface AlertProps {
        variant?: 'success' | 'danger' | 'warning' | 'info';
        style?: string | Record<string, string>;
    }
    export function Alert(props: AlertProps, ...children: any[]): HTMLElement;

    export interface ProgressProps {
        value?: number;
        max?: number;
        variant?: 'primary' | 'success' | 'danger' | 'warning';
        height?: string;
        style?: string | Record<string, string>;
    }
    export function Progress(props: ProgressProps): HTMLElement;

    export interface SkeletonProps {
        width?: string;
        height?: string;
        circle?: boolean;
        radius?: string;
        style?: string | Record<string, string>;
    }
    export function Skeleton(props: SkeletonProps): HTMLElement;

    export interface DropdownItem {
        label: string;
        onClick?: () => void;
    }
    export interface DropdownProps {
        open?: boolean;
        align?: 'left' | 'right';
        items?: DropdownItem[];
        minWidth?: string;
        style?: string | Record<string, string>;
    }
    export function Dropdown(props: DropdownProps, ...children: any[]): HTMLElement;

    export interface AccordionItem {
        title: string;
        content?: any;
    }
    export interface AccordionProps {
        items?: AccordionItem[];
        active?: number;
        onChange?: (index: number) => void;
        style?: string | Record<string, string>;
    }
    export function Accordion(props: AccordionProps): HTMLElement;

    export interface BreadcrumbItem {
        label: string;
        href?: string;
        onClick?: () => void;
    }
    export interface BreadcrumbsProps {
        items?: BreadcrumbItem[];
        separator?: string;
        style?: string | Record<string, string>;
    }
    export function Breadcrumbs(props: BreadcrumbsProps): HTMLElement;

    export interface StepItem {
        title: string;
        description?: string;
    }
    export interface StepsProps {
        items?: StepItem[];
        current?: number;
        direction?: 'horizontal' | 'vertical';
        style?: string | Record<string, string>;
    }
    export function Steps(props: StepsProps): HTMLElement;

    export interface TimelineItem {
        title: string;
        description?: string;
        time?: string;
        color?: string;
    }
    export interface TimelineProps {
        items?: TimelineItem[];
        style?: string | Record<string, string>;
    }
    export function Timeline(props: TimelineProps): HTMLElement;

    export interface VirtualListProps<T = any> {
        items?: T[];
        itemHeight?: number;
        height?: number;
        overscan?: number;
        keyField?: string;
        renderItem?: (item: T, index: number) => any;
        style?: string | Record<string, string>;
    }
    export function VirtualList<T = any>(props: VirtualListProps<T>): HTMLElement;

    export interface AutoCompleteOption {
        label: string;
        value: string;
    }
    export interface AutoCompleteProps {
        options?: Array<string | AutoCompleteOption>;
        value?: string;
        placeholder?: string;
        onSelect?: (value: string) => void;
        style?: string | Record<string, string>;
    }
    export function AutoComplete(props: AutoCompleteProps): HTMLElement;

    export interface ColorPickerProps {
        value?: string;
        onChange?: (value: string) => void;
        style?: string | Record<string, string>;
    }
    export function ColorPicker(props: ColorPickerProps): HTMLElement;

    export interface RatingProps {
        value?: number;
        max?: number;
        size?: string;
        readOnly?: boolean;
        onChange?: (value: number) => void;
        style?: string | Record<string, string>;
    }
    export function Rating(props: RatingProps): HTMLElement;

    export interface TreeNode {
        id: string;
        key?: string;
        label: string;
        children?: TreeNode[];
        expanded?: boolean;
    }
    export interface TreeProps {
        nodes?: TreeNode[];
        defaultExpandedKeys?: string[];
        onSelect?: (node: TreeNode) => void;
        style?: string | Record<string, string>;
    }
    export function Tree(props: TreeProps): HTMLElement;
}

declare namespace SigUI {
    interface DialogProps { title: string; closeLabel?: string; onClose: (event: Event) => void }
    function Dialog(props: DialogProps, ...children: unknown[]): HTMLDialogElement;
    function Drawer(props: DialogProps, ...children: unknown[]): HTMLDialogElement;
    function Popover(props: { id: string; label: string }, ...children: unknown[]): HTMLElement;
    function AppShell(props: { sidebar: HTMLElement }, ...children: unknown[]): HTMLElement;
    function CodeBlock(props: { code: string }): HTMLElement;
    function DataTable<T>(props: {
        rows: readonly T[];
        label: string;
        rowKey: (row: T) => string | number;
        columns: { title: string | HTMLElement; cell: (row: T) => string | number | HTMLElement }[];
    }): HTMLElement;
}

declare namespace JSX {
    type Element = HTMLElement;
    interface IntrinsicAttributes { key?: number | string }
    type IntrinsicElements = { [K in keyof HTMLElementTagNameMap]?: Record<string, unknown> };
}

declare module '*/@runtime' { export = Sigil }
declare module '*/@ui' { export = SigUI }

// Auto-import names. Use an explicit alias for Text to avoid the DOM constructor.

declare const signal: typeof Sigil.signal;
declare const computed: typeof Sigil.computed;
declare const effect: typeof Sigil.effect;
declare const defineComponent: typeof Sigil.defineComponent;
declare const h: typeof Sigil.h;
declare const Fragment: typeof Sigil.Fragment;
declare const reactiveTemplate: typeof Sigil.reactiveTemplate;
declare const errorBoundary: typeof Sigil.errorBoundary;
declare const createRouter: typeof Sigil.createRouter;
declare const useParams: typeof Sigil.useParams;
declare const useQuery: typeof Sigil.useQuery;
declare const Link: typeof Sigil.Link;
declare const Navigate: typeof Sigil.Navigate;
declare const createI18n: typeof Sigil.createI18n;
declare const useTranslation: typeof Sigil.useTranslation;
declare const Translate: typeof Sigil.Translate;
declare const createStyleSheet: typeof Sigil.createStyleSheet;
declare const withScope: typeof Sigil.withScope;
declare const cssScoped: typeof Sigil.cssScoped;
declare const keyframes: typeof Sigil.keyframes;
declare const onMount: typeof Sigil.onMount;
declare const onUnmount: typeof Sigil.onUnmount;
declare const resource: typeof Sigil.resource;
declare const unmount: typeof Sigil.unmount;
declare const batch: typeof Sigil.batch;
declare const nextTick: typeof Sigil.nextTick;
declare const watch: typeof Sigil.watch;
declare const watchEffect: typeof Sigil.watchEffect;
declare const range: typeof Sigil.range;
declare const clamp: typeof Sigil.clamp;
declare const uniqueId: typeof Sigil.uniqueId;
declare const Button: typeof SigUI.Button;
declare const Input: typeof SigUI.Input;
declare const Textarea: typeof SigUI.Textarea;
declare const Card: typeof SigUI.Card;
declare const Badge: typeof SigUI.Badge;
declare const Avatar: typeof SigUI.Avatar;
declare const Stat: typeof SigUI.Stat;
declare const Flex: typeof SigUI.Flex;
declare const Grid: typeof SigUI.Grid;
declare const Container: typeof SigUI.Container;
declare const Stack: typeof SigUI.Stack;
declare const Heading: typeof SigUI.Heading;
declare const Checkbox: typeof SigUI.Checkbox;
declare const Divider: typeof SigUI.Divider;
declare const EmptyState: typeof SigUI.EmptyState;
declare const SearchInput: typeof SigUI.SearchInput;
declare const Table: typeof SigUI.Table;
declare const TableHeader: typeof SigUI.TableHeader;
declare const TableBody: typeof SigUI.TableBody;
declare const TableRow: typeof SigUI.TableRow;
declare const Separator: typeof SigUI.Separator;
declare const Tabs: typeof SigUI.Tabs;
declare const Tooltip: typeof SigUI.Tooltip;
declare const Modal: typeof SigUI.Modal;
declare const Select: typeof SigUI.Select;
declare const Pagination: typeof SigUI.Pagination;
declare const showToast: typeof SigUI.showToast;
declare const Alert: typeof SigUI.Alert;
declare const Progress: typeof SigUI.Progress;
declare const Skeleton: typeof SigUI.Skeleton;
declare const Dropdown: typeof SigUI.Dropdown;
declare const Accordion: typeof SigUI.Accordion;
declare const Breadcrumbs: typeof SigUI.Breadcrumbs;
declare const Steps: typeof SigUI.Steps;
declare const Timeline: typeof SigUI.Timeline;
declare const VirtualList: typeof SigUI.VirtualList;
declare const AutoComplete: typeof SigUI.AutoComplete;
declare const ColorPicker: typeof SigUI.ColorPicker;
declare const Rating: typeof SigUI.Rating;
declare const Tree: typeof SigUI.Tree;
declare const Dialog: typeof SigUI.Dialog;
declare const Drawer: typeof SigUI.Drawer;
declare const Popover: typeof SigUI.Popover;
declare const AppShell: typeof SigUI.AppShell;
declare const CodeBlock: typeof SigUI.CodeBlock;
declare const DataTable: typeof SigUI.DataTable;
declare const ref: typeof Sigil.ref;
declare const unref: typeof Sigil.unref;
declare const toRef: typeof Sigil.toRef;
declare const toRefs: typeof Sigil.toRefs;
declare const memo: typeof Sigil.memo;
declare const debounce: typeof Sigil.debounce;
declare const throttle: typeof Sigil.throttle;
declare const deepClone: typeof Sigil.deepClone;
declare const deepEqual: typeof Sigil.deepEqual;
declare const createEventEmitter: typeof Sigil.createEventEmitter;
declare const createValidator: typeof Sigil.createValidator;
declare const validators: typeof Sigil.validators;

declare namespace SigUI {
    type FilterValues = Record<string, string | string[]>;
    interface FilterProps {
        fields: {
            name: string; label: string; type?: 'search' | 'select' | 'multi' | 'range';
            options?: (string | { label: string; value: string })[];
            placeholder?: string; more?: boolean; control?: HTMLInputElement | HTMLSelectElement;
        }[];
        mode?: 'instant' | 'manual';
        initial?: FilterValues;
        labels?: Partial<Record<'apply' | 'reset' | 'clear' | 'more' | 'less' | 'from' | 'to' | 'close', string>>;
        onQuery(values: FilterValues): void;
    }
    interface FilterPanel extends HTMLDivElement {
        sync(): void;
        setStatus(message: string, busy?: boolean): void;
    }
    function FilterForm(props: FilterProps): FilterPanel;
    function FilterToolbar(props: FilterProps): FilterPanel;
    function FilterDrawer(props: FilterProps): FilterPanel;
    function CompactSearch(props: FilterProps): FilterPanel;
    function FilterChip(props: { label: string; onRemove(): void }): HTMLButtonElement;
}
declare const FilterForm: typeof SigUI.FilterForm;
declare const FilterToolbar: typeof SigUI.FilterToolbar;
declare const FilterDrawer: typeof SigUI.FilterDrawer;
declare const CompactSearch: typeof SigUI.CompactSearch;
declare const FilterChip: typeof SigUI.FilterChip;
