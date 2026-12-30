// SPDX-License-Identifier: MIT
import assert from 'node:assert/strict';
import { chromium, webkit } from 'playwright';

for (const engine of [chromium, webkit]) {
    const browser = await engine.launch();
    try {
        const page = await browser.newPage({ viewport: {width: 310, height: 390}, reducedMotion: 'reduce' });
        const errors = [];
        page.on('pageerror', e => errors.push(e.message));
        await page.route('**/*', async route => {
            const path = new URL(route.request().url()).pathname;
            if (path === '/welcome.js') return route.fulfill({path: 'runtime/welcome.js', contentType:'text/javascript'});
            if (path === '/welcome.css') return route.fulfill({path: 'runtime/welcome.css', contentType:'text/css'});
            return route.fulfill({contentType:'text/html', body:'<!doctype html><html lang="en"><title>Test</title><link href="/welcome.css" rel="stylesheet"><main><button>Open</button></main></html>'});
        });
        await page.goto('http://localhost/');
        await page.addScriptTag({path:'node_modules/axe-core/axe.min.js'});
        await page.evaluate(async () => {
            const {Welcome} = await import('/welcome.js');
            document.querySelector('button').focus();
            function start(mode) {
                const view = Welcome({
                    mode, name:'Atlas', logo:'data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg"/>',
                    onDismiss: () => view.dispose(),
                    onChoose: id => { model.choices.selected = id; view.update(model); },
                    onAction: id => {
                        if (id === 'ready') view.dispose();
                        else view.update({
                            id:'preview', title:'Appearance', closeLabel:'Close',
                            choices:{items:['system','light','dark'].map(id => ({id,label:id,preview:id})),selected:'system'},
                            actions:[{id:'wait', kind:'primary', label:'Please wait', busy:true},
                                {id:'ready',label:'Back',kind:'quiet'}], error:'Please retry.',
                        });
                    },
                });
                const model = {
                    id:'language', title:'Language', description:'<em>not markup</em>',
                    choices:{items:[{id:'auto',label:'System'},{id:'en',label:'English'}],selected:'auto'},
                    actions:[{id:'continue',label:'Continue',kind:'primary'}],
                    ...(mode === 'screen' ? {progress:{index:0,total:2,label:'Steps'}} : {closeLabel:'Close'}),
                };
                view.show(model);
            }
            document.querySelector('button').onclick = () => start('card');
            start('screen');
        });
        const dialog = page.getByRole('dialog');
        const radio = name => dialog.getByRole('radio',{name});
        assert.equal(await dialog.locator('em').count(), 0);
        await page.keyboard.press('Escape');
        assert.ok(await dialog.isVisible());
        await radio('System').press('ArrowDown');
        assert.equal(await radio('English').getAttribute('aria-checked'), 'true');
        assert.ok(await radio('English').evaluate(e => e.matches(':focus')));
        await page.keyboard.press('Tab');
        await page.keyboard.press('Enter');
        await dialog.getByText('Appearance').waitFor({timeout: 2500});
        assert.equal(await dialog.getByRole('progressbar').count(), 0);
        assert.ok(await dialog.getByRole('button',{name:'Please wait'}).isDisabled());
        assert.equal(await dialog.getByRole('status').textContent(), 'Please retry.');
        assert.ok(await dialog.evaluate(el => el.scrollWidth <= el.clientWidth));
        assert.equal(await page.evaluate(()=>document.getAnimations().length), 0);
        const violations = await page.evaluate(async () => (await axe.run(document.querySelector('dialog'))).violations.map(v=>v.id));
        assert.deepEqual(violations, []);
        await page.keyboard.press('Escape');
        await dialog.waitFor({state:'detached',timeout:2500});
        assert.ok(await page.getByText('Open').evaluate(e => e === document.activeElement));
        await page.getByText('Open').click();
        await dialog.getByRole('button',{name:'Close'}).click();
        assert.equal(await dialog.count(), 0);
        assert.deepEqual(errors, []);
        console.log(engine.name(), 'welcome passed');
    } finally { await browser.close(); }
}
