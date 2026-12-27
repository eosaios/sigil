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
        await form.locator('select').first().selectOption('Open');
        assert.equal(await form.locator('.sg-chip').count(), 0);
        await form.getByText('More filters').click();
        await form.locator('select').last().selectOption(['Studio','Lab']);
        await form.locator('input[type=date]').first().fill('2026-04-01');
        await form.getByText('Apply').click();
        await page.waitForSelector('output:text-is("Review")');
        await form.getByText('Reset').click();
        assert.equal(await form.locator('.sg-chip').count(), 0);
        const bar = page.locator('.sg-toolbar');
        await bar.locator('select').first().selectOption('Done');
        await bar.locator('.sg-chip').press('Enter');
        assert.equal(await bar.locator('select').first().inputValue(), '');
        const compact = page.locator('.sg-compact');
        await compact.locator('input').fill('zzz');
        await compact.getByText('No results').waitFor();
        await compact.getByText('Clear').click();
        assert.equal(await compact.locator('input').inputValue(), '');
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
            await drawer.locator('.sg-chip').click();
        }
        assert.deepEqual(errors, []);
        console.log(engine.name(), 'passed');
    } finally { await browser.close(); }
}
