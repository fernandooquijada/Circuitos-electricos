/**
 * Definición de Componentes y Gestión de Estado del Circuito
 */

class Component {
    constructor(id, type, x, y, direction, value) {
        this.id = id;          // E.g., 'R1', 'V1', 'I1', 'GND1'
        this.type = type;      // 'resistor', 'voltage_source', 'current_source', 'ground'
        this.x = x;            // Coordenada x de la rejilla (grid-snapped)
        this.y = y;            // Coordenada y de la rejilla (grid-snapped)
        this.direction = direction; // 'H' (horizontal) o 'V' (vertical)
        this.value = value;    // Resistencia (ohms), Voltaje (V), o Corriente (A)
    }

    getTerminals() {
        if (this.type === 'ground') {
            return [{ x: this.x, y: this.y, name: 'GND' }];
        }
        const dir = this.direction;
        if (dir === 'R' || dir === 'H') {
            return [
                { x: this.x, y: this.y, name: 't1' },      // Entrada / Polo positivo (+) para V
                { x: this.x + 4, y: this.y, name: 't2' }   // Salida / Polo negativo (-) para V
            ];
        } else if (dir === 'L') {
            return [
                { x: this.x + 4, y: this.y, name: 't1' },  // Entrada / Polo positivo (+) para V
                { x: this.x, y: this.y, name: 't2' }       // Salida / Polo negativo (-) para V
            ];
        } else if (dir === 'D' || dir === 'V') {
            return [
                { x: this.x, y: this.y, name: 't1' },
                { x: this.x, y: this.y + 4, name: 't2' }
            ];
        } else if (dir === 'U') {
            return [
                { x: this.x, y: this.y + 4, name: 't1' },
                { x: this.x, y: this.y, name: 't2' }
            ];
        }
        return [
            { x: this.x, y: this.y, name: 't1' },
            { x: this.x + 4, y: this.y, name: 't2' }
        ];
    }

    getLabel() {
        switch (this.type) {
            case 'resistor': return `${this.id} (${this.value} Ω)`;
            case 'voltage_source': return `${this.id} (${this.value} V)`;
            case 'current_source': return `${this.id} (${this.value} A)`;
            case 'ground': return `GND`;
            default: return '';
        }
    }
}

class Wire {
    constructor(x1, y1, x2, y2) {
        this.x1 = x1;
        this.y1 = y1;
        this.x2 = x2;
        this.y2 = y2;
    }

    key() {
        // Normalizar coordenadas para evitar duplicados en dirección opuesta
        const coords = [this.x1, this.y1, this.x2, this.y2];
        if (this.x1 > this.x2 || (this.x1 === this.x2 && this.y1 > this.y2)) {
            return `${this.x2},${this.y2}->${this.x1},${this.y1}`;
        }
        return `${this.x1},${this.y1}->${this.x2},${this.y2}`;
    }
}

class Circuit {
    constructor() {
        this.components = [];
        this.wires = [];
        this.idCounters = {
            resistor: 1,
            voltage_source: 1,
            current_source: 1,
            ground: 1
        };
        this.selectedTerminals = []; // Para Thévenin, guardar máx 2 nodos: {x, y}
    }

    clear() {
        this.components = [];
        this.wires = [];
        this.idCounters = {
            resistor: 1,
            voltage_source: 1,
            current_source: 1,
            ground: 1
        };
        this.selectedTerminals = [];
    }

    addComponent(type, x, y, direction, value) {
        // Para ground, el valor no importa. Para otros, inicializar con valor por defecto
        let val = value;
        if (val === undefined) {
            if (type === 'resistor') val = 100;
            else if (type === 'voltage_source') val = 10;
            else if (type === 'current_source') val = 1;
            else val = 0;
        }

        const idPrefix = {
            resistor: 'R',
            voltage_source: 'V',
            current_source: 'I',
            ground: 'GND'
        }[type];

        const id = `${idPrefix}${this.idCounters[type]++}`;
        const comp = new Component(id, type, x, y, direction, val);
        this.components.push(comp);
        return comp;
    }

    removeComponent(id) {
        this.components = this.components.filter(c => c.id !== id);
    }

    addWire(x1, y1, x2, y2) {
        if (x1 === x2 && y1 === y2) return null; // No crear cables de longitud cero
        const wire = new Wire(x1, y1, x2, y2);
        
        // Evitar duplicados
        const key = wire.key();
        if (this.wires.some(w => w.key() === key)) return null;

        this.wires.push(wire);
        return wire;
    }

    removeWireAt(x, y, tolerance = 10, gridSpacing = 20) {
        // Eliminar cables que pasen cerca del clic del ratón
        const px = x / gridSpacing;
        const py = y / gridSpacing;

        this.wires = this.wires.filter(w => {
            const minX = Math.min(w.x1, w.x2);
            const maxX = Math.max(w.x1, w.x2);
            const minY = Math.min(w.y1, w.y2);
            const maxY = Math.max(w.y1, w.y2);

            // Verificar si el punto está sobre el segmento (horizontal o vertical)
            if (w.x1 === w.x2) {
                // Cable vertical
                const distToLine = Math.abs(px - w.x1);
                const withinY = py >= minY - 0.2 && py <= maxY + 0.2;
                return !(distToLine < 0.25 && withinY);
            } else if (w.y1 === w.y2) {
                // Cable horizontal
                const distToLine = Math.abs(py - w.y1);
                const withinX = px >= minX - 0.2 && px <= maxX + 0.2;
                return !(distToLine < 0.25 && withinX);
            }
            return true;
        });
    }

    getComponentAt(gx, gy) {
        // Encontrar componente que cubra esta coordenada de la rejilla
        for (const comp of this.components) {
            if (comp.type === 'ground') {
                if (comp.x === gx && comp.y === gy) return comp;
            } else {
                const len = 4;
                if (comp.direction === 'H') {
                    if (gy === comp.y && gx >= comp.x && gx <= comp.x + len) {
                        return comp;
                    }
                } else {
                    if (gx === comp.x && gy >= comp.y && gy <= comp.y + len) {
                        return comp;
                    }
                }
            }
        }
        return null;
    }

    toggleTerminalSelection(gx, gy, dsu) {
        if (!dsu) return;
        const rep = dsu.find(`${gx},${gy}`);
        if (!rep) return;

        // Comprobar si ya está seleccionado
        const index = this.selectedTerminals.findIndex(t => dsu.find(`${t.x},${t.y}`) === rep);
        if (index !== -1) {
            // Deseleccionar
            this.selectedTerminals.splice(index, 1);
        } else {
            // Agregar (máximo 2)
            if (this.selectedTerminals.length >= 2) {
                this.selectedTerminals.shift(); // Eliminar el más antiguo
            }
            this.selectedTerminals.push({ x: gx, y: gy });
        }
    }

    /**
     * Calcula el Equivalente de Thévenin entre los dos terminales seleccionados.
     */
    calculateThevenin(solvedState) {
        if (this.selectedTerminals.length < 2 || !solvedState || !solvedState.success) {
            return null;
        }

        const termA = this.selectedTerminals[0];
        const termB = this.selectedTerminals[1];

        const dsu = solvedState.dsu;
        const repA = dsu.find(`${termA.x},${termA.y}`);
        const repB = dsu.find(`${termB.x},${termB.y}`);

        if (repA === repB) {
            return { vTh: 0, rTh: 0, success: true, warning: 'Terminales cortocircuitados' };
        }

        // 1. Voltaje de Thévenin (Voltaje a circuito abierto Voc)
        const vA = solvedState.nodeVoltages[repA] || 0;
        const vB = solvedState.nodeVoltages[repB] || 0;
        const vTh = vA - vB;

        // 2. Resistencia de Thévenin (Desactivando fuentes y aplicando fuente de prueba de 1A)
        // Clonar componentes con valores de fuentes independientes desactivados
        const inactiveComponents = this.components.map(comp => {
            let val = comp.value;
            if (comp.type === 'voltage_source' || comp.type === 'current_source') {
                val = 0; // Desactivar fuente (V = 0 es corto, I = 0 es abierto)
            }
            return new Component(comp.id, comp.type, comp.x, comp.y, comp.direction, val);
        });

        // Crear una fuente de corriente de prueba temporal de 1A de B a A
        // (Entra en A, sale de B, para que la caída de tensión V_A - V_B sea positiva si Rth > 0)
        const testSource = new Component('__test_source__', 'current_source', termA.x, termA.y, 'H', 1);
        // Para que se conecte correctamente, sobrescribimos getTerminals de esta fuente
        testSource.getTerminals = () => [
            { x: termA.x, y: termA.y, name: 't1' }, // Entrada (A)
            { x: termB.x, y: termB.y, name: 't2' }  // Salida (B)
        ];

        inactiveComponents.push(testSource);

        // Resolver circuito desactivado con fuente de prueba
        const testSolve = solveCircuit(inactiveComponents, this.wires);
        if (!testSolve.success) {
            return { vTh, rTh: Infinity, success: false, error: 'No se puede calcular Rth (circuito abierto infinito o nodos flotantes)' };
        }

        const testDsu = testSolve.dsu;
        const testRepA = testDsu.find(`${termA.x},${termA.y}`);
        const testRepB = testDsu.find(`${termB.x},${termB.y}`);
        const testVA = testSolve.nodeVoltages[testRepA] || 0;
        const testVB = testSolve.nodeVoltages[testRepB] || 0;
        const rTh = (testVA === undefined || testVB === undefined) ? Infinity : (testVA - testVB); // Rth = Vtest / Itest (donde Itest = 1A)

        // Limpiar resistencias negativas muy pequeñas o raras causadas por imprecisiones numéricas
        const rThNormalized = Math.abs(rTh) < 1e-10 ? 0 : rTh;

        return {
            vTh,
            rTh: rThNormalized,
            success: true
        };
    }

    /**
     * Encuentra mallas (ciclos fundamentales) en el circuito para mostrar la KVL.
     */
    findLoops(solvedState) {
        if (!solvedState || !solvedState.success) return [];

        const dsu = solvedState.dsu;
        const nodeMap = solvedState.nodeMap; // nodeToIdx (0 para GND, 1..N para otros)
        
        // Construir grafo eléctrico
        // Nodos son los representantes de DSU.
        // Aristas son los componentes pasivos y activos de 2 terminales.
        const adj = {};
        const repsList = new Set();
        
        for (const comp of this.components) {
            if (comp.type === 'ground') continue;
            const terms = comp.getTerminals();
            const r1 = dsu.find(`${terms[0].x},${terms[0].y}`);
            const r2 = dsu.find(`${terms[1].x},${terms[1].y}`);
            if (r1 === r2) continue; // Componente cortocircuitado sobre sí mismo
            
            repsList.add(r1);
            repsList.add(r2);

            if (!adj[r1]) adj[r1] = [];
            if (!adj[r2]) adj[r2] = [];

            adj[r1].push({ node: r2, component: comp, tFrom: 't1', tTo: 't2' });
            adj[r2].push({ node: r1, component: comp, tFrom: 't2', tTo: 't1' });
        }

        // Búsqueda de ciclos fundamentales mediante árbol de expansión
        const visited = new Set();
        const parentEdge = {}; // guarda la arista (componente) que nos llevó al nodo
        const parentNode = {}; // guarda el nodo padre en el árbol
        const treeEdges = new Set();
        const cycles = [];

        const dfs = (curr) => {
            visited.add(curr);
            const neighbors = adj[curr] || [];
            for (const edge of neighbors) {
                const neighbor = edge.node;
                const edgeKey = `${edge.component.id}`;
                
                if (!visited.has(neighbor)) {
                    parentNode[neighbor] = curr;
                    parentEdge[neighbor] = edge;
                    treeEdges.add(edgeKey);
                    dfs(neighbor);
                } else if (neighbor !== parentNode[curr] && !treeEdges.has(edgeKey)) {
                    // Hemos encontrado una arista de retroceso que cierra un ciclo!
                    // Trazar el ciclo en el árbol de expansión de curr a neighbor
                    const cyclePath = [];
                    // Agregar la arista de cierre
                    cyclePath.push({
                        component: edge.component,
                        from: curr,
                        to: neighbor,
                        // Dirección de la arista de cierre:
                        tFrom: edge.tFrom,
                        tTo: edge.tTo
                    });

                    // Trazar hacia atrás desde curr hasta el ancestro común más bajo
                    // Para simplificar, si el árbol es pequeño, subimos hasta la raíz y luego bajamos
                    let path1 = [];
                    let temp = curr;
                    while (temp !== undefined) {
                        path1.push(temp);
                        temp = parentNode[temp];
                    }

                    let path2 = [];
                    temp = neighbor;
                    while (temp !== undefined) {
                        path2.push(temp);
                        temp = parentNode[temp];
                    }

                    // Encontrar el ancestro común más bajo (LCA)
                    let lca = null;
                    for (const n1 of path1) {
                        if (path2.includes(n1)) {
                            lca = n1;
                            break;
                        }
                    }

                    if (lca !== null) {
                        // Reconstruir el ciclo: desde curr subiendo hasta lca, luego bajando desde lca a neighbor
                        let u = curr;
                        const firstPart = [];
                        while (u !== lca) {
                            const pEdge = parentEdge[u];
                            firstPart.push({
                                component: pEdge.component,
                                from: u,
                                to: parentNode[u],
                                tFrom: pEdge.tTo, // Dirección inversa
                                tTo: pEdge.tFrom
                            });
                            u = parentNode[u];
                        }

                        let v = neighbor;
                        const secondPart = [];
                        while (v !== lca) {
                            const pEdge = parentEdge[v];
                            secondPart.push({
                                component: pEdge.component,
                                from: parentNode[v],
                                to: v,
                                tFrom: pEdge.tFrom, // Dirección directa
                                tTo: pEdge.tTo
                            });
                            v = parentNode[v];
                        }

                        // El ciclo completo es: arista de cierre (curr -> neighbor) + path(neighbor -> lca) + path(lca -> curr)
                        // Para cerrarlo en orden: curr -> neighbor -> ... (secondPart en orden directo) -> lca -> (firstPart en orden inverso) -> curr
                        const fullCycle = [
                            ...cyclePath,
                            ...secondPart.reverse(),
                            ...firstPart
                        ];

                        // Evitar ciclos duplicados (mismas aristas en diferente orden/dirección)
                        const idList = fullCycle.map(e => e.component.id).sort().join(',');
                        if (!cycles.some(c => c.idList === idList)) {
                            cycles.push({
                                idList,
                                edges: fullCycle
                            });
                        }
                    }
                }
            }
        };

        // Ejecutar DFS para cada componente conectada
        for (const rep of repsList) {
            if (!visited.has(rep)) {
                dfs(rep);
            }
        }

        return cycles.map((c, index) => {
            // Calcular la suma de voltajes para verificar KVL
            let sumVoltages = 0;
            const steps = c.edges.map(edge => {
                const comp = edge.component;
                const res = solvedState.componentResults[comp.id] || { voltage: 0 };
                
                // Determinar el signo del voltaje del componente en el recorrido.
                // res.voltage es V(t1) - V(t2).
                // Si en el recorrido vamos de t1 a t2 (edge.tFrom === 't1'), sumamos -voltage (caída).
                // Si vamos de t2 a t1 (edge.tFrom === 't2'), sumamos +voltage (elevación).
                // Convención de KVL: Suma de elevaciones = Suma de caídas, o suma algebraica = 0.
                // Calculemos la diferencia de potencial real V(from) - V(to) en el sentido del recorrido.
                // V(from) - V(to) = V_drop.
                // Suma de caídas de tensión (V_drop) a lo largo del lazo es igual a 0.
                const termA = comp.getTerminals()[0]; // t1
                const termB = comp.getTerminals()[1]; // t2
                const repA = dsu.find(`${termA.x},${termA.y}`);
                const repB = dsu.find(`${termB.x},${termB.y}`);
                const vA = solvedState.nodeVoltages[repA] || 0;
                const vB = solvedState.nodeVoltages[repB] || 0;

                let vDrop = 0;
                if (edge.tFrom === 't1') {
                    // Sentido t1 -> t2
                    vDrop = vA - vB;
                } else {
                    // Sentido t2 -> t1
                    vDrop = vB - vA;
                }
                
                sumVoltages += vDrop;

                return {
                    componentId: comp.id,
                    componentType: comp.type,
                    componentValue: comp.value,
                    tFrom: edge.tFrom,
                    tTo: edge.tTo,
                    vDrop: vDrop,
                    voltageLabel: `${vDrop.toFixed(2)} V`
                };
            });

            return {
                name: `Lazo ${index + 1}`,
                steps,
                sum: sumVoltages,
                idList: c.idList
            };
        });
    }
}

if (typeof module !== 'undefined') {
    module.exports = { Component, Wire, Circuit };
}
