// SPDX-License-Identifier: MIT

// A controlled, DOM-only SigUI view. Hosts own navigation, persistence and
// asynchronous work. No user-provided string is interpreted as markup.
function node(tag, part, text) {
    const el = document.createElement(tag);
    el.className = 'sig-welcome-' + part;
    if (text !== undefined) el.textContent = text;
    return el;
}

function choiceGroup(model, title, button, select) {
    const group = node('div', 'choices');
    group.setAttribute('role', 'radiogroup');
    group.setAttribute('aria-label', title);
    const {items, selected} = model;
    if (items.some(item => item.preview)) group.classList.add('sig-welcome-previews');
    const active = Math.max(0, items.findIndex(item => item.id === selected));
    items.forEach(({id, label, preview}, index) => {
        const control = button('choice', 'choice:' + id, () => select?.(id));
        control.setAttribute('role', 'radio');
        control.setAttribute('aria-checked', String(id === selected));
        control.tabIndex = index === active ? 0 : -1;
        const mark = node('span', preview ? 'preview' : 'mark', preview ? '' : id === selected ? '✓' : '○');
        mark.setAttribute('aria-hidden', 'true');
        if (preview) {
            mark.dataset.scheme = preview;
            control.append(mark, label);
        } else control.append(label, mark);
        control.onkeydown = event => {
            const next = {
                ArrowLeft: index - 1, ArrowRight: index + 1,
                ArrowUp: index - 1, ArrowDown: index + 1, Home: 0, End: items.length - 1,
            };
            if (!Object.hasOwn(next, event.key)) return;
            event.preventDefault();
            const target = group.children[(next[event.key] + items.length) % items.length];
            target.focus();
            target.click();
        };
        group.append(control);
    });
    return group;
}

function progress({index, total, label}) {
    const dots = node('div', 'progress');
    dots.setAttribute('role', 'progressbar');
    dots.setAttribute('aria-label', label);
    dots.setAttribute('aria-valuemin', '1');
    dots.setAttribute('aria-valuemax', String(total));
    dots.setAttribute('aria-valuenow', String(index + 1));
    for (let i = 0; i < total; i++) dots.append(node('i', i === index ? 'current' : 'dot'));
    return dots;
}

export function Welcome(options) {
    const element = node('dialog', 'root');
    element.dataset.mode = options.mode;
    const scroll = node('div', 'scroll');
    const panel = node('article', 'panel');
    const logo = node('img', 'logo');
    logo.src = options.logo;
    logo.alt = '';
    logo.draggable = false;
    const name = node('div', 'name', options.name);
    const body = node('div', 'body');
    const notice = node('div', 'notice');
    notice.setAttribute('role', 'status');
    notice.setAttribute('aria-live', 'polite');
    if (options.backdrop) {
        options.backdrop.setAttribute('aria-hidden', 'true');
        element.append(options.backdrop);
    }
    panel.append(logo, name, body, notice);
    scroll.append(panel);
    element.append(scroll);
    let previous;
    let disposed = false;
    let pageId;
    let close;
    const dismiss = () => options.onDismiss?.();
    element.oncancel = event => {
        event.preventDefault();
        if (close) dismiss();
    };
    element.onkeydown = event => {
        // The background may own application-wide shortcuts.
        event.stopPropagation();
        if (event.key !== 'Tab') return;
        const targets = [...element.querySelectorAll('button:enabled')].filter(b => b.tabIndex >= 0);
        // Some WebKit hosts omit buttons from native Tab navigation.
        if (!targets.length) return;
        event.preventDefault();
        const index = targets.indexOf(document.activeElement);
        const next = index < 0 ? (event.shiftKey ? targets.length - 1 : 0)
            : (index + (event.shiftKey ? -1 : 1) + targets.length) % targets.length;
        targets[next].focus();
    };
    function button(kind, key, invoke) {
        const el = options.button?.() ?? document.createElement('button');
        el.type = 'button';
        el.dataset.welcomeKey = key;
        el.classList.add('sig-welcome-' + kind);
        el.onclick = () => {
            if (disposed || !el.isConnected || el.disabled) return;
            el.focus({preventScroll: true});
            invoke();
        };
        return el;
    }
    function update(page) {
        if (disposed) return;
        const changed = page.id !== pageId;
        const focused = element.contains(document.activeElement) && document.activeElement.dataset.welcomeKey;
        pageId = page.id;
        element.setAttribute('aria-label', options.name + ' · ' + page.title);
        close?.remove();
        close = null;
        if (page.closeLabel) {
            close = button('close', 'dismiss', dismiss);
            close.setAttribute('aria-label', page.closeLabel);
            close.textContent = '×';
            panel.prepend(close);
        }
        const heading = node('h2', 'title', page.title);
        heading.tabIndex = -1;
        const parts = [heading];
        if (page.description) parts.push(node('p', 'description', page.description));
        if (page.choices) parts.push(choiceGroup(page.choices, page.title, button, options.onChoose));
        const links = node('div', 'links');
        for (const action of page.actions) {
            const control = button(action.kind, 'action:' + action.id, () => options.onAction(action.id));
            control.append(action.label);
            control.disabled = Boolean(action.disabled || action.busy);
            if (action.busy) control.setAttribute('aria-busy', 'true');
            if (action.kind === 'primary' || action.busy) {
                const tail = node('span', action.busy ? 'spinner' : 'arrow', action.busy ? '' : '→');
                tail.setAttribute('aria-hidden', 'true');
                control.append(tail);
            }
            if (action.kind === 'link') {
                if (!links.childElementCount) parts.push(links);
                links.append(control);
            } else parts.push(control);
        }
        if (page.progress) parts.push(progress(page.progress));
        body.replaceChildren(...parts);
        if (changed) {
            scroll.scrollTop = 0;
            if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
                body.animate?.([{opacity: 0, transform: 'translateY(5px)'}, {opacity: 1, transform: 'none'}], {duration: 180});
            }
        }
        notice.dataset.error = String(Boolean(page.error));
        notice.textContent = page.error || page.status || '';
        if (element.open) {
            const controls = [...element.querySelectorAll('button:enabled')];
            const restore = !changed && controls.find(el => el.dataset.welcomeKey === focused);
            (restore || controls.find(el => el.tabIndex === 0 && el !== close) || heading).focus({preventScroll: !changed});
        }
    }
    function show(page, parent = document.body) {
        if (disposed || element.open) throw new Error('Welcome view is already mounted or disposed');
        previous = document.activeElement;
        parent.append(element);
        update(page);
        element.showModal();
        element.querySelector('button:enabled:not(.sig-welcome-close):not([tabindex="-1"])')?.focus({preventScroll: true});
    }
    function dispose() {
        if (disposed) return;
        disposed = true;
        if (element.open) element.close();
        element.remove();
        if (previous?.isConnected) previous.focus?.({preventScroll: true});
    }
    return {element, show, update, dispose};
}
