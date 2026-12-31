// Copyright (c) 2026 DreamSailing
// SPDX-License-Identifier: MIT
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { chromium, webkit } from 'playwright';

const files = {
    '/': ['text/html', '<!doctype html><meta charset="utf-8"><link rel="stylesheet" href="/palette.css"><main></main>'],
    '/palette.css': ['text/css', readFileSync('runtime/palette.css')],
    '/@runtime': ['text/javascript', readFileSync('runtime/runtime.js')],
    '/@alerts': ['text/javascript', readFileSync('runtime/alerts.js')],
    '/@ui': ['text/javascript', readFileSync('runtime/ui.js')],
};

for (const engine of [chromium, webkit]) {
    const browser = await engine.launch();
    try {
        const page = await browser.newPage();
        page.setDefaultTimeout(4000);
        await page.route('**/*', route => {
            const file = files[new URL(route.request().url()).pathname];
            return file ? route.fulfill({contentType:file[0], body:file[1]}) : route.abort();
        });
        await page.goto('http://localhost/');
        await page.evaluate(async () => {
            const { Button, Badge, Alert, Card, showToast } = await import('/@ui');
            const { h } = await import('/@runtime');
            const primary = { 'data-sigil-action': 'primary' };
            const group = h('section', { 'data-sigil-palette': 'demo' },
                Card({}, Button(primary, 'Apply'), Button({...primary, disabled:true}, 'Unavailable')),
                h('a', {href:'#', 'data-sigil-link':'true'}, 'Details'),
                h('span', {'data-sigil-accent':'true'}, 'Mark'),
                h('button', {'data-sigil-option':'true', 'aria-pressed':'true'}, 'Today'),
                Badge({variant:'info'}, 'Running'), Alert({variant:'danger'}, 'Failed'));
            group.style.cssText = '--sigil-action:#eaeaea; --sigil-on-action:#123123; --sigil-action-hover:#ddd;' +
                '--sigil-focus:#854321; --sigil-selected:#f0f1f2; --sigil-on-selected:#444; --sigil-link:#123456;' +
                '--sigil-accent:#abc; --sigil-disabled:#eee; --sigil-on-disabled:#555;' +
                '--sigil-status-info-bg:#def; --sigil-status-info-color:#345; --sigil-status-danger-border:#633';
            document.body.style.setProperty('--sigil-status-success-color', '#234');
            showToast('Saved', {variant:'success', duration:30000});
            document.querySelector('main').append(group, Button({}, 'Legacy'), Badge({variant:'info'}, 'Before'));
        });
        const target = text => page.getByText(text, {exact:true});
        const check = async (element, key, expected) => {
            const value = await element.evaluate((el, k) => getComputedStyle(el)[k], key);
            assert.equal(value, expected, engine.name() + ' ' + key);
        };
        const apply = target('Apply');
        await check(target('Legacy'), 'backgroundColor', 'rgb(36, 88, 188)');
        await check(target('Before'), 'backgroundColor', 'rgb(219, 234, 254)');
        await check(apply.locator('..'), 'backgroundColor', 'rgb(255, 255, 255)');
        await check(apply, 'backgroundColor', 'rgb(234, 234, 234)');
        await check(apply, 'color', 'rgb(18, 49, 35)');
        await check(target('Unavailable'), 'opacity', '1');
        await check(target('Unavailable'), 'color', 'rgb(85, 85, 85)');
        await check(target('Saved'), 'color', 'rgb(34, 51, 68)');
        await check(target('Today'), 'backgroundColor', 'rgb(240, 241, 242)');
        await check(target('Details'), 'color', 'rgb(18, 52, 86)');
        await check(target('Mark'), 'color', 'rgb(170, 187, 204)');
        await check(target('Running'), 'backgroundColor', 'rgb(221, 238, 255)');
        await check(target('Running'), 'color', 'rgb(51, 68, 85)');
        await check(target('Failed').locator('..'), 'borderLeftColor', 'rgb(102, 51, 51)');
        await page.keyboard.press('Tab');
        await apply.evaluate(el => el.focus());
        await apply.hover();
        await page.waitForFunction(() => getComputedStyle(document.querySelector('button')).backgroundColor === 'rgb(221, 221, 221)');
        await check(apply, 'outlineColor', 'rgb(133, 67, 33)');
        await target('Today').hover();
        await page.locator('section').evaluate(el => el.style.setProperty('--sigil-action', '#222'));
        await page.waitForFunction(() => getComputedStyle(document.querySelector('button')).backgroundColor === 'rgb(34, 34, 34)');
        await check(target('Running'), 'color', 'rgb(51, 68, 85)');
        console.log(engine.name(), 'palette passed');
    } finally {
        await browser.close();
    }
}
