// Copyright (c) 2026 DreamSailing
// SPDX-License-Identifier: MIT
import { chromium, webkit } from 'playwright';
import assert from 'node:assert/strict';
const files = ['/examples/filters.html','/runtime/ui.js','/runtime/runtime.js'];
for (const engine of [chromium, webkit]) {
    const browser = await engine.launch();
    try {
        const page = await browser.newPage();
        page.setDefaultTimeout(5000);
        const errors = [];
        page.on('pageerror', e => errors.push(e.message));
        await page.route('**/*', route => {
            const path = new URL(route.request().url()).pathname;
            return files.includes(path) ? route.fulfill({path: '.' + path}) : route.abort();
        });
        await page.goto('https://filters.test/examples/filters.html');
        assert.deepEqual(errors, []);
        const form = page.locator('.sg-form');
        assert.ok(await form.getByText('Reset').isDisabled());
        await form.locator('select').first().selectOption('Open');
        assert.equal(await form.locator('.sg-chip').count(), 0);
        assert.ok(await form.getByText('Reset').isDisabled());
        await form.getByText('More filters').click();
        await form.locator('select').last().selectOption(['Studio','Lab']);
        await form.locator('input[type=date]').first().fill('2026-04-01');
        await form.getByText('Apply').click();
        await page.waitForSelector('output:text-is("Review")');
        assert.ok(await form.getByText('Reset').isEnabled());
        await form.getByText('Reset').click();
        assert.equal(await form.locator('.sg-chip').count(), 0);
        assert.ok(await form.getByText('Reset').isDisabled());
        const bar = page.locator('.sg-toolbar');
        assert.ok(await bar.getByText('Reset').isDisabled());
        await bar.locator('select').first().selectOption('Done');
        assert.ok(await bar.getByText('Reset').isEnabled());
        await bar.locator('.sg-chip').press('Enter');
        assert.equal(await bar.locator('select').first().inputValue(), '');
        assert.ok(await bar.getByText('Reset').isDisabled());
        const compact = page.locator('.sg-compact');
        assert.ok(await compact.getByText('Clear').isDisabled());
        await compact.locator('input').fill('zzz');
        await compact.getByText('No results').waitFor();
        assert.ok(await compact.getByText('Clear').isEnabled());
        await compact.getByText('Clear').click();
        assert.equal(await compact.locator('input').inputValue(), '');
        assert.ok(await compact.getByText('Clear').isDisabled());
        const drawer = page.locator('.sg-drawer');
        const open = drawer.locator(':scope > button').first();
        for (const width of [1280, 320]) {
            await page.setViewportSize({width,height:800});
            if (width === 320) {
                await page.click('#brand');
                await page.click('#scheme');
            }
            assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
            if (process.env.EV) await page.screenshot({path:process.env.EV+'/'+engine.name()+width+'.png',fullPage:true});
            await open.press('Enter');
            await drawer.locator('input').first().fill('Sketch');
            assert.ok(await drawer.locator('dialog').evaluate(d => d.scrollWidth <= d.clientWidth));
            await page.keyboard.press('Escape');
            await page.waitForFunction(() => document.activeElement.closest('.sg-drawer') && !document.querySelector('dialog[open]'));
            await open.click();
            assert.equal(await drawer.locator('input').first().inputValue(), '');
            await drawer.locator('input').first().fill('Review');
            await drawer.getByText('Apply').click();
            assert.ok(await drawer.getByText('Reset').isEnabled());
            await drawer.locator('.sg-chip').click();
            assert.ok(await drawer.getByText('Reset').isDisabled());
        }
        assert.deepEqual(errors, []);
        console.log(engine.name(), 'passed');
    } finally { await browser.close(); }
}
