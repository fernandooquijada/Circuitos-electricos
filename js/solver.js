/**
 * Resolutor de Circuitos de Corriente Directa (MNA - Modified Nodal Analysis)
 * Proporciona el cálculo de voltajes de nodo y corrientes de rama.
 */

class DSU {
    constructor() {
        this.parent = {};
    }

    find(i) {
        if (this.parent[i] === undefined) {
            this.parent[i] = i;
            return i;
        }
        if (this.parent[i] === i) {
            return i;
        }
        this.parent[i] = this.find(this.parent[i]);
        return this.parent[i];
    }

    union(i, j) {
        const rootI = this.find(i);
        const rootJ = this.find(j);
        if (rootI !== rootJ) {
            this.parent[rootI] = rootJ;
        }
    }
}

/**
 * Resuelve un sistema de ecuaciones lineales A * X = B usando eliminación de Gauss con pivoteo parcial.
 */
function solveLinearSystem(A, B) {
    const n = A.length;
    const M = new Array(n);
    for (let i = 0; i < n; i++) {
        M[i] = new Array(n + 1);
        for (let j = 0; j < n; j++) {
            M[i][j] = A[i][j];
        }
        M[i][n] = B[i];
    }

    for (let i = 0; i < n; i++) {
        // Encontrar pivote máximo
        let maxRow = i;
        for (let r = i + 1; r < n; r++) {
            if (Math.abs(M[r][i]) > Math.abs(M[maxRow][i])) {
                maxRow = r;
            }
        }
        
        // Intercambiar filas
        const temp = M[i];
        M[i] = M[maxRow];
        M[maxRow] = temp;

        if (Math.abs(M[i][i]) < 1e-12) {
            return null; // Sistema singular
        }

        // Eliminación
        for (let r = i + 1; r < n; r++) {
            const factor = M[r][i] / M[i][i];
            for (let c = i; c <= n; c++) {
                M[r][c] -= factor * M[i][c];
            }
        }
    }

    // Sustitución hacia atrás
    const X = new Array(n).fill(0);
    for (let i = n - 1; i >= 0; i--) {
        let sum = M[i][n];
        for (let j = i + 1; j < n; j++) {
            sum -= M[i][j] * X[j];
        }
        X[i] = sum / M[i][i];
    }
    return X;
}

/**
 * Analiza y resuelve el circuito dado.
 * @param {Array} components Lista de componentes del circuito.
 * @param {Array} wires Lista de cables que conectan puntos de la rejilla.
 * @returns {Object} El estado resuelto del circuito (voltajes y corrientes).
 */
function solveCircuit(components, wires) {
    if (components.length === 0) {
        return { success: true, nodeVoltages: {}, componentResults: {} };
    }

    const dsu = new DSU();

    // 1. Agrupar coordenadas en nodos eléctricos usando cables
    for (const wire of wires) {
        const p1 = `${wire.x1},${wire.y1}`;
        const p2 = `${wire.x2},${wire.y2}`;
        dsu.union(p1, p2);
    }

    // Asegurar que todas las terminales de componentes estén en el DSU
    for (const comp of components) {
        const terminals = comp.getTerminals();
        for (const term of terminals) {
            const p = `${term.x},${term.y}`;
            dsu.find(p); // Registra en el DSU si no estaba
        }
    }

    // 2. Identificar el nodo de tierra
    let groundRepresentative = null;
    for (const comp of components) {
        if (comp.type === 'ground') {
            const p = `${comp.x},${comp.y}`;
            groundRepresentative = dsu.find(p);
            break;
        }
    }

    // Si no hay tierra colocada, seleccionamos un nodo por defecto para evitar indeterminado
    if (groundRepresentative === null) {
        // Buscar primer nodo con componente
        for (const comp of components) {
            const terminals = comp.getTerminals();
            if (terminals.length > 0) {
                const p = `${terminals[0].x},${terminals[0].y}`;
                groundRepresentative = dsu.find(p);
                break;
            }
        }
    }

    // Si aún no hay nodos, retornar
    if (groundRepresentative === null) {
        return { success: true, nodeVoltages: {}, componentResults: {} };
    }

    // 3. Enumerar los nodos únicos
    const allReps = new Set();
    // Reunir todos los representantes
    for (const key of Object.keys(dsu.parent)) {
        allReps.add(dsu.find(key));
    }

    const nodeToIdx = {}; // Mapea representante de DSU a índice en la matriz (1-based, 0 para tierra)
    let nonGroundCount = 0;

    // Asignar 0 al nodo de tierra
    nodeToIdx[groundRepresentative] = 0;

    for (const rep of allReps) {
        if (rep !== groundRepresentative) {
            nonGroundCount++;
            nodeToIdx[rep] = nonGroundCount;
        }
    }

    const N = nonGroundCount; // Cantidad de nodos de voltaje incógnita

    // 4. Enumerar las fuentes de voltaje independientes
    const voltSources = components.filter(c => c.type === 'voltage_source');
    const M = voltSources.length; // Cantidad de corrientes de fuentes de voltaje incógnita
    const voltSourceToIdx = {};
    for (let i = 0; i < M; i++) {
        voltSourceToIdx[voltSources[i].id] = i;
    }

    // Tamaño total de la matriz MNA
    const size = N + M;
    if (size === 0) {
        // Solo tierra, o sin nodos incógnitas
        const nodeVoltages = {};
        for (const rep of allReps) {
            nodeVoltages[rep] = 0;
        }
        return { success: true, nodeVoltages, componentResults: {} };
    }

    // 5. Inicializar matriz A y vector Z
    const A = Array.from({ length: size }, () => new Array(size).fill(0));
    const Z = new Array(size).fill(0);

    // 6. Rellenar con resistencias
    for (const comp of components) {
        if (comp.type === 'resistor') {
            const terminals = comp.getTerminals();
            const rep1 = dsu.find(`${terminals[0].x},${terminals[0].y}`);
            const rep2 = dsu.find(`${terminals[1].x},${terminals[1].y}`);
            const idx1 = nodeToIdx[rep1];
            const idx2 = nodeToIdx[rep2];
            
            // Si el valor es extremadamente bajo, considerarlo un cable o lanzar advertencia.
            // Usamos un mínimo de 1e-4 ohms para evitar divisiones por cero.
            const R = Math.max(parseFloat(comp.value) || 0, 1e-4);
            const g = 1 / R;

            if (idx1 > 0) A[idx1 - 1][idx1 - 1] += g;
            if (idx2 > 0) A[idx2 - 1][idx2 - 1] += g;
            if (idx1 > 0 && idx2 > 0) {
                A[idx1 - 1][idx2 - 1] -= g;
                A[idx2 - 1][idx1 - 1] -= g;
            }
        }
    }

    // 7. Rellenar con fuentes de corriente
    for (const comp of components) {
        if (comp.type === 'current_source') {
            const terminals = comp.getTerminals();
            // Por convención, t1 es el polo de entrada (hacia donde apunta la flecha) y t2 de salida.
            // Corriente fluye de t2 a t1. Entra en t1, sale de t2.
            const rep1 = dsu.find(`${terminals[0].x},${terminals[0].y}`); // t1 (entrada)
            const rep2 = dsu.find(`${terminals[1].x},${terminals[1].y}`); // t2 (salida)
            const idx1 = nodeToIdx[rep1];
            const idx2 = nodeToIdx[rep2];
            const I = parseFloat(comp.value) || 0;

            if (idx1 > 0) Z[idx1 - 1] += I; // Entra corriente
            if (idx2 > 0) Z[idx2 - 1] -= I; // Sale corriente
        }
    }

    // 8. Rellenar con fuentes de voltaje
    for (let k = 0; k < M; k++) {
        const comp = voltSources[k];
        const terminals = comp.getTerminals();
        // t1 (+) y t2 (-)
        const repPlus = dsu.find(`${terminals[0].x},${terminals[0].y}`); // t1
        const repMinus = dsu.find(`${terminals[1].x},${terminals[1].y}`); // t2
        const idxPlus = nodeToIdx[repPlus];
        const idxMinus = nodeToIdx[repMinus];
        const V = parseFloat(comp.value) || 0;

        const row = N + k;

        // Ecuación constitutiva: V(+) - V(-) = Vsource
        if (idxPlus > 0) A[row][idxPlus - 1] = 1;
        if (idxMinus > 0) A[row][idxMinus - 1] = -1;
        Z[row] = V;

        // Aporte a KCL de los nodos correspondientes
        if (idxPlus > 0) A[idxPlus - 1][row] = 1;
        if (idxMinus > 0) A[idxMinus - 1][row] = -1;
    }

    // 9. Resolver sistema de ecuaciones
    const X = solveLinearSystem(A, Z);
    if (X === null) {
        return { success: false, error: 'Circuito inválido (matriz singular, posible cortocircuito o fuente en paralelo)' };
    }

    // 10. Mapear resultados a voltajes de nodos
    const nodeVoltages = {};
    for (const rep of allReps) {
        const idx = nodeToIdx[rep];
        nodeVoltages[rep] = idx === 0 ? 0 : X[idx - 1];
    }

    // 11. Calcular resultados específicos por componente
    const componentResults = {};
    for (const comp of components) {
        if (comp.type === 'ground') {
            componentResults[comp.id] = { voltage: 0, current: 0, power: 0 };
            continue;
        }

        const terminals = comp.getTerminals();
        const rep1 = dsu.find(`${terminals[0].x},${terminals[0].y}`);
        const rep2 = dsu.find(`${terminals[1].x},${terminals[1].y}`);
        const v1 = nodeVoltages[rep1];
        const v2 = nodeVoltages[rep2];
        const vDiff = v1 - v2; // Caída de tensión de t1 a t2

        if (comp.type === 'resistor') {
            const R = Math.max(parseFloat(comp.value) || 0, 1e-4);
            const I = vDiff / R; // Corriente que fluye de t1 a t2
            const P = vDiff * I;  // Potencia disipada (W)
            componentResults[comp.id] = {
                voltage: vDiff,
                current: I,
                power: P
            };
        } else if (comp.type === 'current_source') {
            const I = parseFloat(comp.value) || 0; // Corriente constante de t2 a t1
            const P = vDiff * I;
            componentResults[comp.id] = {
                voltage: vDiff,
                current: I,
                power: P
            };
        } else if (comp.type === 'voltage_source') {
            const k = voltSourceToIdx[comp.id];
            const I_source = X[N + k]; // Corriente que sale del polo positivo (+) t1
            const P = - vDiff * I_source;
            componentResults[comp.id] = {
                voltage: vDiff,
                current: I_source, // Corriente saliendo de t1 (+)
                power: P
            };
        }
    }

    return {
        success: true,
        nodeVoltages,
        componentResults,
        nodeMap: nodeToIdx,
        dsu
    };
}

if (typeof module !== 'undefined') {
    module.exports = { solveCircuit, solveLinearSystem, DSU };
}
