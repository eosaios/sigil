// Copyright (c) 2026 DreamSailing
// SPDX-License-Identifier: MIT

export const habitats = ['Forest', 'Wetland', 'Meadow'];
const names = ['Fern', 'Willow', 'Aster', 'Clover', 'Iris', 'Rush', 'Moss'];
export const records = Array.from({ length: 1200 }, (_, id) => ({
    id,
    name: names[id % names.length] + ' ' + String(id + 1).padStart(4, '0'),
    habitat: habitats[id % habitats.length],
    plot: 'Plot ' + (1 + id % 23),
}));
export type Specimen = typeof records[number];
