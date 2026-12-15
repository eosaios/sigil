// Copyright (c) 2026 DreamSailing
// SPDX-License-Identifier: MIT

import { habitats, records, type Specimen } from './data/records';

const sections = ['Catalog', 'Collection', 'Habitats', 'Journal', 'Settings'];
const search = signal(useQuery().q ?? '');
const habitat = signal('All');
const page = signal(1);
const selected = signal(new Set<number>());
const editor = signal(false);
const dark = signal(localStorage.getItem('atlas-mode') === 'dark');
const saved = signal<Set<number>>(new Set());
const router = createRouter();
const pageSize = 8;

effect(() => {
    const mode = dark.get() ? 'dark' : 'light';
    document.documentElement.dataset.sigilTheme = mode;
    localStorage.setItem('atlas-mode', mode);
});

function filterBy(name: string) {
    batch(() => { habitat.set(name); page.set(1); });
}
function choose(ids: number[], checked: boolean) {
    const next = new Set(selected.get());
    for (const id of ids) checked ? next.add(id) : next.delete(id);
    selected.set(next);
}
function sidebar(section: string) {
    return <div>
        <div class="brand"><span class="mark" />Field Atlas</div>
        <nav class="sections" aria-label="Sections">
            {sections.map((name, index) =>
                <Link key={name} to={'/' + name.toLowerCase()} aria-current={section === name ? 'page' : null}>
                    <span>0{index + 1}</span>{name}
                </Link>)}
        </nav>
        <Tree nodes={[{ id: 'sites', label: 'Browse habitats', children: habitats.map(label => ({ id: label, label })) }]}
            onSelect={node => { filterBy(node.label); if (section !== 'Catalog') router.navigate('/catalog'); }} />
    </div>;
}

function details(record: Specimen, close: () => void) {
    return <Drawer title={record.name} onClose={close}>
        <div class="flow">
            <p>{record.habitat} · {record.plot}</p>
            <CodeBlock code={'<img src=x onerror="window.injected=true">'} />
            <h3>Observation log</h3>
            {Array.from({ length: 80 }, (_, i) => <p key={i}>Visit {i + 1} · Recorded plant height and leaf density in {record.plot}.</p>)}
        </div>
    </Drawer>;
}

function listing(rows: Specimen[], open: (row: Specimen) => void, confirm: () => void) {
    const total = Math.max(1, Math.ceil(rows.length / pageSize));
    const current = Math.min(page.get(), total);
    const visible = rows.slice((current - 1) * pageSize, current * pageSize);
    const chosen = selected.get();
    return <section class="surface flow" aria-label="Results">
        <div class="bar">
            <p role="status">{rows.length} records · {chosen.size} selected</p>
            {editor.get() && <Button disabled={!chosen.size} onClick={confirm}>Add to collection</Button>}
        </div>
        {rows.length ? <DataTable rows={visible} label="Specimens" rowKey={row => row.id} columns={[
            { title: <input type="checkbox" aria-label="Select page" checked={visible.every(r => chosen.has(r.id))}
                onChange={(e: Event) => choose(visible.map(r => r.id), (e.target as HTMLInputElement).checked)} />,
              cell: row => <input type="checkbox" aria-label={'Select ' + row.name} checked={chosen.has(row.id)}
                  onChange={(e: Event) => choose([row.id], (e.target as HTMLInputElement).checked)} /> },
            { title: 'Specimen', cell: row => <button class="specimen" onClick={() => open(row)}>{row.name}</button> },
            { title: 'Habitat', cell: row => <span class="tag">{row.habitat}</span> },
            { title: 'Location', cell: row => row.plot },
        ]} /> : <p>No specimens found. Try another filter.</p>}
        {total > 1 && <Pagination page={current} total={total} onChange={page.set} maxVisible={3} />}
    </section>;
}

const Screen = defineComponent<{ section: string }>(({ section }) => {
    const detail = signal<Specimen | null>(null);
    const confirming = signal(false);
    const failure = signal(false);
    const data = resource(() => failure.get(), async (fail, abort) => {
        await new Promise<void>(resolve => {
            const timer = setTimeout(resolve, 180);
            abort.addEventListener('abort', () => { clearTimeout(timer); resolve(); }, { once: true });
        });
        if (fail) throw new Error('Sample unavailable');
        return records;
    });
    const filtered = computed(() => {
        const text = search.get().trim().toLowerCase();
        const site = habitat.get();
        const state = data.get();
        return state.status !== 'ready' ? [] : state.value.filter(r => r.name.toLowerCase().includes(text) && (site === 'All' || r.habitat === site));
    });

    function content() {
        if (section === 'Settings') return <div class="surface flow">
            <h2>Preview access</h2>
            <Checkbox label="Editor controls" checked={editor.get()} onChange={() => editor.set(!editor.get())} />
            <p>This changes the visible controls in this demo only.</p>
        </div>;
        if (section === 'Journal') return <CodeBlock code={JSON.stringify({ selected: [...selected.get()], saved: [...saved.get()] }, null, 2)} />;
        if (section === 'Habitats') return <div class="surface flow">{habitats.map(site =>
            <Button key={site} onClick={() => { filterBy(site); router.navigate('/catalog'); }}>{site}</Button>)}</div>;
        if (section === 'Collection') return listing(records.filter(r => saved.get().has(r.id)), detail.set, () => confirming.set(true));

        const state = data.get();
        return <div class="flow">
            <div class="filters">
                <label>Search specimens<Input type="search" placeholder="Name or number" value={search.get()}
                    onInput={e => batch(() => { search.set((e.target as HTMLInputElement).value); page.set(1); })} /></label>
                <label>Habitat<Select options={['All', ...habitats]} value={habitat.get()}
                    onChange={e => filterBy((e.target as HTMLSelectElement).value)} /></label>
            </div>
            {state.status === 'loading' ? <p role="status">Loading specimens…</p> :
                state.status === 'error' ? <div role="alert">Sample unavailable <Button onClick={() => failure.set(false)}>Retry</Button></div> :
                listing(filtered.get(), detail.set, () => confirming.set(true))}
        </div>;
    }

    return () => <AppShell sidebar={sidebar(section)}>
        <div class="flow">
            <div class="bar">
                <div><p class="eyebrow">Botanical archive</p><h1>{section}</h1></div>
                <div class="actions">
                    <Button variant="secondary" onClick={() => dark.set(!dark.get())}>{dark.get() ? 'Light mode' : 'Dark mode'}</Button>
                    {section === 'Catalog' && <Popover id="sample" label="Sample data">
                        <div class="flow"><p>1,200 simulated observations</p>
                            <Button onClick={() => failure.set(true)}>Simulate failure</Button></div>
                    </Popover>}
                </div>
            </div>
            {content()}
            {detail.get() && details(detail.get()!, () => detail.set(null))}
            {confirming.get() && <Dialog title="Save selection?" onClose={() => confirming.set(false)}>
                <Button onClick={(e) => {
                    saved.set(new Set([...saved.get(), ...selected.get()]));
                    selected.set(new Set());
                    (e.currentTarget as Element).closest('dialog')!.close();
                }}>Save records</Button>
            </Dialog>}
        </div>
    </AppShell>;
});

router.addRoute('/', () => Screen({ section: 'Catalog' }));
for (const section of sections) router.addRoute('/' + section.toLowerCase(), () => Screen({ section }));
router.addRoute('/catalog/:id', ({ id }) => <main><h1>{records[Number(id)]?.name ?? 'Unknown specimen'}</h1><Link to="/catalog">Catalog</Link></main>);
router.mount(document.getElementById('app')!);
