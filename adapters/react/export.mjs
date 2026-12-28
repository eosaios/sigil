// Copyright (c) 2026 DreamSailing
// SPDX-License-Identifier: MIT
// Build the stateless subset of Sigil UI for a React host without loading
// the DOM runtime, global reset or a second copy of the host renderer.
import { readFileSync, writeFileSync, mkdirSync, copyFileSync } from 'node:fs'
import { join } from 'node:path'
const read = relative => readFileSync(new URL(relative, import.meta.url), 'utf8')
const source = read('../../runtime/ui.js')
const directory = process.argv[2]
if (!directory) throw new Error('Expected an output directory')
const functions = ['css','mergeStyle','AppShell','Card','Button','Badge','Input','Textarea','EmptyState','Dialog','Drawer']
const bodies = functions.map(name => {
  const start = source.indexOf('function ' + name + '(')
  const end = source.indexOf('\n}', start)
  if (start < 0 || end < start) throw new Error('Missing UI declaration: ' + name)
  return source.slice(start, end + 2)
})
const theme = source.slice(source.indexOf('const theme ='), source.indexOf('tokens(theme);') + 14)
mkdirSync(directory, {recursive:true})
writeFileSync(join(directory,'ui.jsx'), [read('./host.jsx'), theme, ...bodies].join('\n\n')+'\n')
for (const file of ['../../LICENSE','./ui.css']) copyFileSync(new URL(file,import.meta.url),join(directory,file.split('/').pop()))
