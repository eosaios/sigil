// Copyright (c) 2026 DreamSailing
// SPDX-License-Identifier: MIT
import assert from 'node:assert/strict';
import { resolve } from 'node:path';

export async function checkAlerts(engine, url) {
    const browser = await engine.launch();
    try {
        const page = await browser.newPage({ viewport: { width: 1024, height: 700 } });
        page.setDefaultTimeout(4000);
        const errors = [];
        page.on('pageerror', error => errors.push(error.message));
        await page.goto(url);
        const button = name => page.getByRole('button', { name, exact: true });
        const menu = page.getByRole('menu');
        const more = button('More actions');
        const details = button('View details');
        const modal = page.getByRole('dialog');
        const press = key => page.keyboard.press(key);
        const focused = async text => assert.equal(await page.evaluate(() =>
            document.activeElement.getAttribute('aria-label') || document.activeElement.textContent), text);
        const fits = async () => assert.ok(await page.evaluate(() =>
            [document.documentElement, ...document.querySelectorAll('dialog, .sigil-alert, .sigil-alert-details')]
                .every(node => node.scrollWidth <= node.clientWidth)));
        await details.waitFor();
        assert.equal(await modal.count(), 0);
        assert.equal(await page.locator('.sigil-alert-metrics').count(), 0);
        const summary = page.locator('.sigil-alert-summary strong');
        assert.equal(await summary.textContent(), '2 rows');
        const ink = () => summary.evaluate(node => getComputedStyle(node).color);
        assert.equal(await ink(), 'rgb(135, 65, 0)');
        await page.addScriptTag({path: resolve('node_modules/axe-core/axe.min.js')});
        async function accessible() {
            const issues = await page.evaluate(async () =>
                (await window.axe.run(document, {runOnly: ['wcag2a','wcag2aa','wcag21aa']}))
                    .violations.map(v => [v.id, v.nodes.map(n => n.target)]));
            assert.deepEqual(issues, []);
        }
        await accessible();
        await more.focus();
        await press('ArrowDown');
        await focused('Change theme');
        await press('ArrowDown');
        await focused('Show filename');
        await press('Home');
        await focused('Change theme');
        await press('End');
        await focused('Show filename');
        await press('Escape');
        await focused('More actions');
        assert.equal(await more.getAttribute('aria-expanded'), 'false');
        await press('ArrowUp');
        await focused('Show filename');
        await press('Enter');
        await page.getByText('plants.csv').waitFor();
        await focused('More actions');
        await press('Enter');
        await press('Tab');
        await menu.waitFor({state:'hidden'});
        await focused('Dismiss notice');
        await more.click();
        await menu.waitFor();
        await more.click();
        await menu.waitFor({state:'hidden'});
        await more.click();
        await page.getByRole('heading').first().click();
        await page.waitForFunction(() => document.querySelector('[aria-haspopup]').ariaExpanded === 'false');
        await more.click();
        await page.getByRole('menuitem', {name:'Change theme'}).click();
        assert.equal(await ink(), 'rgb(255, 205, 132)');
        await accessible();
        for (const width of [1024, 320]) {
            await page.setViewportSize({width, height: 560});
            await fits();
            await details.focus();
            await press('Enter');
            await modal.waitFor();
            assert.deepEqual(await modal.locator('dd').allTextContents(), ['48','2','5','0']);
            assert.equal(await modal.locator('[data-emphasis=true]').count(), 1);
            await fits();
            await accessible();
            await press('Escape');
            await modal.waitFor({state:'detached'});
            await focused('View details');
        }
        await button('Dismiss notice').click();
        assert.equal(await page.locator('.sigil-alert').count(), 0);
        await page.evaluate(async () => {
            const { AlertBanner } = await import('/runtime/ui.js');
            for (const tone of ['info','success','warning','danger']) {
                document.querySelector('main').append(AlertBanner({
                    tone, title: tone, summary: 'LocalizedText'.repeat(12),
                    more: [{ label:'Wait', disabled:true, onClick() {} }],
                }));
            }
        });
        assert.equal(await page.getByRole('alert').count(), 1);
        assert.equal(await page.locator('.sigil-alert [role=status]').count(), 3);
        assert.equal(await page.locator('.sigil-alert [aria-haspopup]:disabled').count(), 4);
        await fits();
        await accessible();
        assert.deepEqual(errors, []);
        console.log(engine.name(), 'alerts passed');
    } finally {
        await browser.close();
    }
}
