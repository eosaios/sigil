// Copyright (c) 2026 DreamSailing
// SPDX-License-Identifier: MIT
import test from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { readFileSync, mkdtempSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { fileURLToPath } from 'node:url'

test('React export is reproducible, licensed and independent of the DOM runtime', t => {
  const dir = mkdtempSync(join(tmpdir(),'sigil-react-'))
  t.after(()=>rmSync(dir,{recursive:true,force:true}))
  const run = () => {
    execFileSync(process.execPath,[fileURLToPath(new URL('../adapters/react/export.mjs',import.meta.url)),dir])
    return readFileSync(join(dir,'ui.jsx'),'utf8')
  }
  const output = run()
  assert.equal(output,run())
  assert.doesNotMatch(output,/document\.|@runtime|injectGlobalStyles/)
  assert.match(readFileSync(join(dir,'LICENSE'),'utf8'),/MIT License/)
  assert.match(readFileSync(join(dir,'ui.css'),'utf8'),/\.sg-content/)
  const source=readFileSync(new URL('../runtime/ui.js', import.meta.url),'utf8')
  for (const name of ['Button','Card','Dialog','AppShell','Badge','Input','Textarea','EmptyState','Drawer']) {
    const begin=source.indexOf('function '+name+'(')
    assert.ok(output.includes(source.slice(begin,source.indexOf('\n}',begin)+2)))
  }
})
