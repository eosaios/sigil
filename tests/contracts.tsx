// Copyright (c) 2026 DreamSailing
// SPDX-License-Identifier: MIT

import { Text as Label } from '/@ui';
import { signal as state } from '/@runtime';

const value = state(0);
const view = <Label>{value.get()}</Label>;
const input = <Input value="ok" />;
const model = resource(value.get, async (n, abort) => abort.aborted ? 0 : n);
const result = model.get();
if (result.status === 'ready') result.value.toFixed();
// @ts-expect-error signals retain the type of their initial value
value.set('one');
// @ts-expect-error unknown variant
const invalid = <Button variant="busy" />;
// @ts-expect-error a resource must be narrowed first
result.value.toFixed();
// @ts-expect-error invalid column access
DataTable({ rows: [{ id: 0 }], label: 'Test', rowKey: row => row.missing, columns: [] });

const inspect = {label: 'Inspect', onClick: (event: MouseEvent) => event.preventDefault()};
const banner = <AlertBanner title="Import" summary="Two skipped rows" action={inspect} tone="warning" />;
const panel = <AlertDetails title="Import results" metrics={[{label: 'Skipped', value: 2, highlight: true}]} />;
// @ts-expect-error actions must supply a callback
const incomplete = <AlertBanner title="Import" summary="Ready" action={{label: 'Inspect'}} />;
