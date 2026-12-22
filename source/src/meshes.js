import { CLIP_N, CLIP_RINGS, OCEAN_R, OCEAN_A } from '../quality.js';
import { INV_SQRT2 } from '../world.js';

function buildClipmapMesh(N = CLIP_N, rings = CLIP_RINGS) {
    const h0 = 24;
    const vertices = [];
    const indices = [];
    let baseCellKm;

    for (let r = 0; r < rings; r++) {
        const half = h0 * Math.pow(2, r);
        const cell = 2 * half / N;
        const x0 = -half;
        const z0 = -half;

        if (r === 0) {
            baseCellKm = cell;
        }

        const ringVerts = [];
        for (let i = 0; i <= N; i++) {
            for (let j = 0; j <= N; j++) {
                const x = x0 + i * cell;
                const z = z0 + j * cell;
                const isEdge = (i === 0 || i === N || j === 0 || j === N) ? 1 : 0;
                ringVerts.push([x, z, r, isEdge]);
            }
        }

        let firstTriY = 0;
        for (let i = 0; i < N; i++) {
            for (let j = 0; j < N; j++) {
                const p0 = ringVerts[i * (N + 1) + j];
                const p1 = ringVerts[(i + 1) * (N + 1) + j];
                const p2 = ringVerts[(i + 1) * (N + 1) + (j + 1)];

                const dx1 = p1[0] - p0[0];
                const dz1 = p1[2] - p0[2];
                const dx2 = p2[0] - p0[0];
                const dz2 = p2[2] - p0[2];

                const crossY = dx1 * dz2 - dz1 * dx2;

                if (crossY < 0) {
                    firstTriY = -1;
                    break;
                }
            }
            if (firstTriY !== 0) break;
        }

        for (let i = 0; i < N; i++) {
            for (let j = 0; j < N; j++) {
                const p0 = ringVerts[i * (N + 1) + j];
                const p1 = ringVerts[(i + 1) * (N + 1) + j];
                const p2 = ringVerts[(i + 1) * (N + 1) + (j + 1)];
                const p3 = ringVerts[i * (N + 1) + (j + 1)];

                let idx0 = indices.length;
                indices.push(i * (N + 1) + j);
                indices.push((i + 1) * (N + 1) + j);
                indices.push((i + 1) * (N + 1) + (j + 1));

                if (firstTriY < 0) {
                    indices[idx0 + 1] = (i + 1) * (N + 1) + (j + 1);
                    indices[idx0 + 2] = (i + 1) * (N + 1) + j;
                }

                indices.push(i * (N + 1) + j);
                indices.push(i * (N + 1) + (j + 1));
                indices.push((i + 1) * (N + 1) + (j + 1));

                if (firstTriY < 0) {
                    indices[idx0 + 3] = i * (N + 1) + (j + 1);
                    indices[idx0 + 4] = (i + 1) * (N + 1) + (j + 1);
                }
            }
        }

        for (let v of ringVerts) {
            vertices.push(...v);
        }
    }

    return { vertices: new Float32Array(vertices), indices: new Uint32Array(indices), baseCellKm };
}

function buildRadialOceanMesh(nr = OCEAN_R, na = OCEAN_A, maxRadiusKm = 1400) {
    const vertices = [];
    const indices = [];

    for (let i = 0; i <= nr; i++) {
        const r = maxRadiusKm * Math.pow(i / nr, 2);
        for (let j = 0; j < na; j++) {
            const ang = 2 * Math.PI * j / na;
            const x = r * Math.cos(ang);
            const z = r * Math.sin(ang);
            vertices.push(x, z, i * na + j);
        }
    }

    for (let i = 0; i < nr; i++) {
        for (let j = 0; j < na; j++) {
            const jNext = (j + 1) % na;
            const p0 = i * na + j;
            const p1 = i * na + jNext;
            const p2 = (i + 1) * na + j;
            const p3 = (i + 1) * na + jNext;

            const crossY = (vertices[p2 * 2] - vertices[p0 * 2]) * (vertices[p1 * 2 + 1] - vertices[p0 * 2 + 1]) -
                          (vertices[p2 * 2 + 1] - vertices[p0 * 2 + 1]) * (vertices[p1 * 2] - vertices[p0 * 2]);

            if (crossY < 0) {
                indices.push(p1, p0, p2);
                indices.push(p3, p2, p1);
            } else {
                indices.push(p0, p1, p2);
                indices.push(p2, p3, p1);
            }
        }
    }

    return { vertices: new Float32Array(vertices), indices: new Uint32Array(indices) };
}

const REF_SITES = [
    { id: 'kura', name: 'Monte Kura', role: 'vulcão e geleiras', u: -275, v: 20, viewAltKm: 9, wx: (-275 + 20) * INV_SQRT2, wz: (20 - (-275)) * INV_SQRT2 },
    { id: 'fenda', name: 'Fenda de Mavakura', role: 'abismo subaquático', u: 100, v: -5, viewAltKm: 6, wx: (100 + (-5)) * INV_SQRT2, wz: (-5 - 100) * INV_SQRT2 },
    { id: 'centralis', name: 'Planalto Centralis', role: 'região de planalto', u: 70, v: -105, viewAltKm: 5, wx: (70 + (-105)) * INV_SQRT2, wz: (-105 - 70) * INV_SQRT2 },
    { id: 'mandlav', name: 'Baías de Mandlav', role: 'arquipélago costeiro', u: -390, v: 20, viewAltKm: 4, wx: (-390 + 20) * INV_SQRT2, wz: (20 - (-390)) * INV_SQRT2 },
    { id: 'kuralis', name: 'Várzea de Kuralis', role: 'zona úmida costeira', u: 100, v: 215, viewAltKm: 5, wx: (100 + 215) * INV_SQRT2, wz: (215 - 100) * INV_SQRT2 },
    { id: 'suralis', name: 'Savana de Suralis', role: 'ecossistema aberto', u: 270, v: 170, viewAltKm: 5, wx: (270 + 170) * INV_SQRT2, wz: (170 - 270) * INV_SQRT2 },
    { id: 'poente', name: 'Enseada do Poente', role: 'baía protegida', u: 125, v: -215, viewAltKm: 4, wx: (125 + (-215)) * INV_SQRT2, wz: (-215 - 125) * INV_SQRT2 },
    { id: 'talavai', name: 'Barra do Talavai', role: 'delta fluvial', u: 480, v: -5, viewAltKm: 4, wx: (480 + (-5)) * INV_SQRT2, wz: (-5 - 480) * INV_SQRT2 }
];
