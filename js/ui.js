/**
 * Control del Flujo de la Aplicación, Manejo de Interfaz de Usuario y Presets
 */

let circuit;
let canvas;

document.addEventListener('DOMContentLoaded', () => {
    // 1. Inicializar modelos
    circuit = new Circuit();
    
    // 2. Inicializar Canvas
    canvas = new CircuitCanvas('circuit-canvas', circuit, onCircuitChanged);

    // 3. Configurar event listeners de UI
    setupToolbar();
    setupSidebarTabs();
    setupTheoryTabs();
    setupPresets();
    
    // 4. Cargar Preset inicial por defecto (Divisor de Voltaje)
    loadPreset('voltage_divider');
});

/**
 * Se ejecuta cada vez que el circuito es modificado (se agregan/mueven/editan componentes o cables).
 */
function onCircuitChanged() {
    // 1. Resolver el circuito
    const solvedState = solveCircuit(circuit.components, circuit.wires);
    
    // 2. Calcular corrientes en cables individuales para animación
    const wireCurrents = calculateWireCurrents(circuit, solvedState);
    
    // 3. Pasar resultados al canvas para pintar
    canvas.updateSolvedState(solvedState, wireCurrents);

    // 4. Actualizar paneles laterales de información
    updateResultsPanel(solvedState);
    updateKirchhoffPanel(solvedState);
    updateTheveninPanel(solvedState);
}

/**
 * Vincula los botones de la barra de herramientas.
 */
function setupToolbar() {
    const tools = [
        { id: 'btn-select', mode: 'select' },
        { id: 'btn-wire', mode: 'wire' },
        { id: 'btn-resistor', mode: 'add_resistor', comp: 'resistor' },
        { id: 'btn-voltage', mode: 'add_voltage', comp: 'voltage_source' },
        { id: 'btn-current', mode: 'add_current', comp: 'current_source' },
        { id: 'btn-ground', mode: 'add_ground', comp: 'ground' },
        { id: 'btn-delete', mode: 'delete' },
        { id: 'btn-thevenin', mode: 'thevenin' }
    ];

    tools.forEach(t => {
        const btn = document.getElementById(t.id);
        if (btn) {
            btn.addEventListener('click', () => {
                // Quitar clase active de todos
                tools.forEach(o => document.getElementById(o.id)?.classList.remove('active'));
                
                // Agregar active al actual
                btn.classList.add('active');

                // Cambiar modo del canvas
                canvas.setMode(t.mode, t.comp);
            });
        }
    });

    // Control de Dirección (H/V)
    const btnH = document.getElementById('dir-h');
    const btnV = document.getElementById('dir-v');

    if (btnH && btnV) {
        btnH.addEventListener('click', () => {
            btnH.classList.add('active');
            btnV.classList.remove('active');
            canvas.setAddDirection('R');
        });
        btnV.addEventListener('click', () => {
            btnV.classList.add('active');
            btnH.classList.remove('active');
            canvas.setAddDirection('D');
        });
    }

    // Botón Limpiar
    document.getElementById('btn-clear')?.addEventListener('click', () => {
        if (confirm('¿Estás seguro de que deseas limpiar todo el circuito?')) {
            circuit.clear();
            onCircuitChanged();
        }
    });

    const nextDirection = {
        'R': 'D',
        'D': 'L',
        'L': 'U',
        'U': 'R',
        'H': 'D', // retrocompatibilidad
        'V': 'L'  // retrocompatibilidad
    };

    // Botón Rotar
    document.getElementById('btn-rotate')?.addEventListener('click', () => {
        if (canvas && canvas.selectedComponent) {
            const comp = canvas.selectedComponent;
            if (comp.type !== 'ground') {
                comp.direction = nextDirection[comp.direction] || 'R';
                onCircuitChanged();
            }
        } else {
            alert('Por favor, selecciona primero un componente en el lienzo (haciendo clic en él en modo Seleccionar) para poder rotarlo.');
        }
    });

    // Atajo de teclado (tecla R) para rotar el componente seleccionado
    document.addEventListener('keydown', (e) => {
        // Ignorar si se está escribiendo en el modal
        if (document.getElementById('edit-comp-value')) return;

        if (e.key === 'r' || e.key === 'R') {
            if (canvas && canvas.selectedComponent) {
                const comp = canvas.selectedComponent;
                if (comp.type !== 'ground') {
                    comp.direction = nextDirection[comp.direction] || 'R';
                    onCircuitChanged();
                }
            }
        }
    });
}

/**
 * Controla la navegación por pestañas de la barra lateral.
 */
function setupSidebarTabs() {
    const tabs = ['tab-results', 'tab-kirchhoff', 'tab-thevenin', 'tab-theory'];
    tabs.forEach(tabId => {
        document.getElementById(tabId)?.addEventListener('click', () => {
            tabs.forEach(id => {
                document.getElementById(id)?.classList.remove('active');
                document.getElementById(id.replace('tab-', 'panel-'))?.classList.add('hidden');
            });
            document.getElementById(tabId)?.classList.add('active');
            document.getElementById(tabId.replace('tab-', 'panel-'))?.classList.remove('hidden');
        });
    });
}

/**
 * Controla la navegación interna de la sección teórica.
 */
function setupTheoryTabs() {
    const theoryTabs = ['theory-ohm', 'theory-kcl', 'theory-kvl', 'theory-thevenin'];
    theoryTabs.forEach(tabId => {
        document.getElementById(tabId)?.addEventListener('click', () => {
            theoryTabs.forEach(id => {
                document.getElementById(id)?.classList.remove('active');
            });
            document.getElementById(tabId)?.classList.add('active');

            const key = tabId.replace('theory-', '');
            const content = TheoryContent[key];
            const display = document.getElementById('theory-content-display');
            if (display && content) {
                display.innerHTML = `
                    <h3>${content.title}</h3>
                    <div style="font-size: 1.25rem; font-weight: bold; background: rgba(255,255,255,0.05); padding: 12px; border-radius: 8px; text-align: center; margin: 15px 0; border: 1px solid rgba(255,255,255,0.1); color: var(--accent-color);">
                        \\[ ${content.formula} \\]
                    </div>
                    ${content.description}
                `;
                // Si existe MathJax, procesar el nuevo HTML
                if (window.MathJax) {
                    MathJax.typesetPromise([display]).catch(err => console.log(err));
                }
            }
        });
    });

    // Cargar teoría inicial (Ohm)
    document.getElementById('theory-ohm')?.click();
}

/**
 * Vincula los presets de circuitos.
 */
function setupPresets() {
    const list = document.getElementById('presets-list');
    if (!list) return;

    list.innerHTML = '';
    Object.keys(Presets).forEach(key => {
        const preset = Presets[key];
        const card = document.createElement('div');
        card.className = 'preset-card glass';
        card.innerHTML = `
            <h5>${preset.name}</h5>
            <p>${preset.description}</p>
        `;
        card.addEventListener('click', () => loadPreset(key));
        list.appendChild(card);
    });
}

/**
 * Carga un preset de circuito en el simulador.
 */
function loadPreset(key) {
    const preset = Presets[key];
    if (!preset) return;

    circuit.clear();
    
    // Cargar componentes
    preset.components.forEach(c => {
        const comp = circuit.addComponent(c.type, c.x, c.y, c.direction, c.value);
        // Reseteamos el ID asignado para coincidir con el del preset si es necesario
        comp.id = c.id;
    });

    // Restaurar los contadores basados en los IDs importados
    preset.components.forEach(c => {
        const type = c.type;
        const num = parseInt(c.id.replace(/[^\d]/g, ''));
        if (!isNaN(num) && num >= circuit.idCounters[type]) {
            circuit.idCounters[type] = num + 1;
        }
    });

    // Cargar cables
    preset.wires.forEach(w => {
        circuit.addWire(w.x1, w.y1, w.x2, w.y2);
    });

    // Actualizar resolución y refrescar
    onCircuitChanged();

    // Si el preset incluye terminales preseleccionadas para Thévenin
    if (preset.terminals && preset.terminals.length >= 2 && canvas.solvedState) {
        circuit.selectedTerminals = [...preset.terminals];
        onCircuitChanged();
    }
}

/**
 * Actualiza el panel de Resultados (Voltajes, Corrientes, Potencias).
 */
function updateResultsPanel(solvedState) {
    const body = document.getElementById('results-table-body');
    if (!body) return;

    if (!solvedState.success) {
        body.innerHTML = `<tr><td colspan="4" class="text-error" style="text-align:center; padding:20px;">⚠️ ${solvedState.error}</td></tr>`;
        return;
    }

    if (circuit.components.length === 0) {
        body.innerHTML = `<tr><td colspan="4" style="text-align:center; padding:20px; color:#64748b;">Agrega componentes al lienzo para ver los resultados.</td></tr>`;
        return;
    }

    body.innerHTML = '';
    circuit.components.forEach(comp => {
        if (comp.type === 'ground') return;

        const res = solvedState.componentResults[comp.id] || { voltage: 0, current: 0, power: 0 };
        const row = document.createElement('tr');

        // Color identificador del componente
        let labelColor = 'var(--text-color)';
        if (comp.type === 'resistor') labelColor = '#f59e0b';
        else if (comp.type === 'voltage_source') labelColor = '#3b82f6';
        else if (comp.type === 'current_source') labelColor = '#10b981';

        row.innerHTML = `
            <td style="color:${labelColor}; font-weight:bold;">${comp.id}</td>
            <td>${res.voltage.toFixed(3)} V</td>
            <td>${res.current.toFixed(3)} A</td>
            <td>${res.power.toFixed(3)} W</td>
        `;
        body.appendChild(row);
    });
}

/**
 * Actualiza el panel de visualización de Leyes de Kirchhoff (KCL/KVL).
 */
function updateKirchhoffPanel(solvedState) {
    const kclSection = document.getElementById('kirchhoff-kcl-details');
    const kvlSection = document.getElementById('kirchhoff-kvl-details');
    if (!kclSection || !kvlSection) return;

    // --- PARTE 1: KCL (Ley de Corrientes) ---
    if (!solvedState.success || circuit.components.length === 0) {
        kclSection.innerHTML = '<p class="text-muted">El circuito no está resuelto o está vacío.</p>';
        kvlSection.innerHTML = '';
        return;
    }

    // Si hay un nodo resaltado, calcular y dibujar su tabla KCL
    if (canvas.highlightedNodeRep !== null) {
        const dsu = solvedState.dsu;
        const rep = canvas.highlightedNodeRep;

        // Buscar coordenadas del nodo representativo para mostrarlo en el título
        const [rx, ry] = rep.split(',').map(Number);
        
        // Encontrar todas las corrientes conectadas a este nodo
        let tableRows = '';
        let sumIn = 0;
        let sumOut = 0;

        circuit.components.forEach(comp => {
            if (comp.type === 'ground') return;
            const terms = comp.getTerminals();
            const rep1 = dsu.find(`${terms[0].x},${terms[0].y}`);
            const rep2 = dsu.find(`${terms[1].x},${terms[1].y}`);

            // Si el componente está conectado al nodo seleccionado
            if (rep1 === rep || rep2 === rep) {
                const res = solvedState.componentResults[comp.id];
                if (!res) return;

                let current = res.current;
                let directionText = '';
                let isEntering = false;

                // Convención de dirección: res.current fluye de t1 a t2.
                // Si t1 está en el nodo, la corriente está Saliendo.
                // Si t2 está en el nodo, la corriente está Entrando.
                if (rep1 === rep && rep2 === rep) {
                    // Cortocircuito
                    directionText = 'Cortocircuito (Entra y sale)';
                    current = 0;
                } else if (rep1 === rep) {
                    // Sale de t1 (nuestro nodo) hacia t2
                    isEntering = false;
                    directionText = `Saliendo (${comp.id} terminal t1)`;
                    sumOut += Math.abs(current);
                } else {
                    // Entra de t1 a t2 (nuestro nodo)
                    isEntering = true;
                    directionText = `Entrando (${comp.id} terminal t2)`;
                    sumIn += Math.abs(current);
                }

                tableRows += `
                    <tr>
                        <td><strong>${comp.id}</strong></td>
                        <td style="color:${isEntering ? '#10b981' : '#f43f5e'}">${directionText}</td>
                        <td>${Math.abs(current).toFixed(3)} A</td>
                    </tr>
                `;
            }
        });

        const totalDiff = Math.abs(sumIn - sumOut);
        
        kclSection.innerHTML = `
            <div style="background:rgba(234,179,8,0.05); border:1px solid rgba(234,179,8,0.2); border-radius:8px; padding:15px; margin-bottom:15px;">
                <h5 style="color:#eab308; margin-top:0;">Nodo analizado en coord (${rx}, ${ry})</h5>
                <p>Las corrientes de las ramas conectadas a este nodo son:</p>
                <table class="theory-table" style="width:100%; margin-top:10px;">
                    <thead>
                        <tr>
                            <th>Rama</th>
                            <th>Flujo</th>
                            <th>Corriente</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${tableRows || '<tr><td colspan="3" style="text-align:center;">No hay corrientes registradas.</td></tr>'}
                    </tbody>
                </table>
                <div style="display:flex; justify-content:space-between; margin-top:12px; padding-top:8px; border-top:1px dashed rgba(255,255,255,0.1); font-size:12.5px;">
                    <div>📥 Suma Entrantes: <strong>${sumIn.toFixed(3)} A</strong></div>
                    <div>📤 Suma Salientes: <strong>${sumOut.toFixed(3)} A</strong></div>
                </div>
                <div style="text-align:center; font-weight:bold; margin-top:10px; color:#facc15;">
                    Diferencia total: ${totalDiff.toFixed(6)} A ≈ 0
                </div>
            </div>
            <button class="btn btn-secondary btn-sm" onclick="canvas.highlightedNodeRep = null; onCircuitChanged();">
                Deseleccionar Nodo
            </button>
        `;
    } else {
        kclSection.innerHTML = `
            <div class="tip-box" style="border-left-color:#eab308; background:rgba(234,179,8,0.02);">
                <p style="margin:0; color:#cbd5e1;">📌 <strong>Instrucciones:</strong> Haz clic en cualquier conexión o nodo del circuito sobre el lienzo para ver el desglose detallado de la KCL en ese punto.</p>
            </div>
        `;
    }

    // --- PARTE 2: KVL (Ley de Voltajes) ---
    // Buscar lazos en el circuito
    const loops = circuit.findLoops(solvedState);

    if (loops.length === 0) {
        kvlSection.innerHTML = '<p class="text-muted">No se detectaron mallas o lazos cerrados en este circuito.</p>';
        return;
    }

    let loopsHtml = '<p>Mallas cerradas encontradas en el circuito. Selecciona una para visualizar su KVL:</p>';
    
    loops.forEach((loop, lIdx) => {
        const isHighlighted = canvas.highlightedLoop && canvas.highlightedLoop.idList === loop.idList;
        
        let stepRows = '';
        loop.steps.forEach(s => {
            // flecha de dirección de voltaje
            const sign = s.vDrop >= 0 ? '-' : '+';
            stepRows += `
                <tr>
                    <td>${s.componentId}</td>
                    <td>${s.tFrom} ➔ ${s.tTo}</td>
                    <td style="color:${s.vDrop >= 0 ? '#f43f5e' : '#3b82f6'}; font-weight:bold;">
                        ${s.vDrop >= 0 ? 'Caída (-)' : 'Subida (+)'}
                    </td>
                    <td>${Math.abs(s.vDrop).toFixed(2)} V</td>
                </tr>
            `;
        });

        loopsHtml += `
            <div class="loop-card glass ${isHighlighted ? 'active' : ''}" style="margin-bottom:12px; cursor:pointer;" id="loop-card-${lIdx}">
                <div style="display:flex; justify-content:space-between; align-items:center;">
                    <strong style="color:var(--accent-color); font-size:14px;">${loop.name}</strong>
                    <span style="font-size:11px; color:#64748b; font-family:monospace;">${loop.steps.map(s => s.componentId).join(' ➔ ')}</span>
                </div>
                
                ${isHighlighted ? `
                    <div style="margin-top:10px; border-top:1px solid rgba(255,255,255,0.05); padding-top:10px;">
                        <table class="theory-table" style="width:100%; font-size:11.5px;">
                            <thead>
                                <tr>
                                    <th>Comp.</th>
                                    <th>Sentido</th>
                                    <th>Tipo</th>
                                    <th>Voltaje</th>
                                </tr>
                            </thead>
                            <tbody>
                                ${stepRows}
                            </tbody>
                        </table>
                        <div style="text-align:center; font-weight:bold; margin-top:10px; color:#c084fc; font-size:13px;">
                            Suma Algebraica (KVL): \\sum V = ${loop.sum.toFixed(4)} V ≈ 0
                        </div>
                    </div>
                ` : ''}
            </div>
        `;
    });

    kvlSection.innerHTML = loopsHtml;

    // Vincular clics en las tarjetas de lazo
    loops.forEach((loop, lIdx) => {
        const card = document.getElementById(`loop-card-${lIdx}`);
        if (card) {
            card.onclick = () => {
                if (canvas.highlightedLoop && canvas.highlightedLoop.idList === loop.idList) {
                    canvas.highlightedLoop = null; // Toggle off
                } else {
                    canvas.highlightedLoop = loop; // Highlight
                }
                onCircuitChanged();
            };
        }
    });
}

/**
 * Actualiza el panel de Thévenin y dibuja el esquema del equivalente.
 */
function updateTheveninPanel(solvedState) {
    const terminalsStatus = document.getElementById('thevenin-terminals-status');
    const resultsDiv = document.getElementById('thevenin-results-wrapper');
    if (!terminalsStatus || !resultsDiv) return;

    const terms = circuit.selectedTerminals;

    if (terms.length < 2) {
        terminalsStatus.innerHTML = `
            <div class="tip-box" style="border-left-color:#22d3ee; background:rgba(34,211,238,0.02); margin:0;">
                <p style="margin:0; color:#cbd5e1;">📌 Activa el modo <strong>"Thévenin (A/B)"</strong> en la barra de herramientas y selecciona 2 terminales en el circuito para hallar su equivalente.</p>
            </div>
        `;
        resultsDiv.classList.add('hidden');
        return;
    }

    terminalsStatus.innerHTML = `
        <div style="display:flex; justify-content:space-between; align-items:center; background:rgba(34,211,238,0.05); padding:10px; border-radius:8px; border:1px solid rgba(34,211,238,0.2);">
            <div style="font-size:13px; color:#e2e8f0;">
                Terminal A: <strong>(${terms[0].x}, ${terms[0].y})</strong> <br>
                Terminal B: <strong>(${terms[1].x}, ${terms[1].y})</strong>
            </div>
            <button class="btn btn-secondary btn-sm" onclick="circuit.selectedTerminals = []; onCircuitChanged();" style="padding:4px 8px; font-size:11px;">
                Deseleccionar
            </button>
        </div>
    `;

    resultsDiv.classList.remove('hidden');

    const thResult = circuit.calculateThevenin(solvedState);
    const valueVth = document.getElementById('val-vth');
    const valueRth = document.getElementById('val-rth');

    if (!thResult) {
        valueVth.innerText = 'Error';
        valueRth.innerText = 'Error';
        drawTheveninEquivalentCanvas(0, 0, false);
        return;
    }

    valueVth.innerText = `${thResult.vTh.toFixed(3)} V`;
    valueRth.innerText = thResult.rTh === Infinity ? '∞' : `${thResult.rTh.toFixed(2)} Ω`;

    // Redibujar el esquema del equivalente de Thévenin
    drawTheveninEquivalentCanvas(thResult.vTh, thResult.rTh);
}

/**
 * Dibuja un circuito equivalente de Thévenin en un canvas pequeño de la barra lateral.
 */
function drawTheveninEquivalentCanvas(vTh, rTh, solved = true) {
    const canvasTh = document.getElementById('thevenin-canvas');
    if (!canvasTh) return;

    const ctx = canvasTh.getContext('2d');
    ctx.clearRect(0, 0, canvasTh.width, canvasTh.height);

    ctx.save();
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 2.5;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    // Puntos clave
    const xLeft = 30;
    const xMiddle = 100;
    const xRight = 180;
    const yTop = 30;
    const yBottom = 90;

    // 1. Dibujar el lazo básico
    ctx.beginPath();
    ctx.moveTo(xLeft, yTop);
    ctx.lineTo(xLeft, yBottom);
    ctx.lineTo(xRight, yBottom); // Cable inferior
    ctx.stroke();

    // Dibujar cable superior segmentado para la resistencia
    ctx.beginPath();
    ctx.moveTo(xLeft, yTop);
    ctx.lineTo(xMiddle - 20, yTop);
    ctx.moveTo(xMiddle + 20, yTop);
    ctx.lineTo(xRight, yTop);
    ctx.stroke();

    // 2. Dibujar fuente de voltaje de Thévenin Vth
    ctx.save();
    ctx.fillStyle = '#0f172a';
    ctx.strokeStyle = '#3b82f6'; // Azul fuente
    ctx.lineWidth = 3;
    ctx.shadowBlur = 4;
    ctx.shadowColor = '#3b82f6';
    
    const cy = (yTop + yBottom) / 2;
    ctx.beginPath();
    ctx.arc(xLeft, cy, 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Símbolos + y -
    ctx.fillStyle = '#3b82f6';
    ctx.font = 'bold 12px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('+', xLeft, cy - 6);
    ctx.fillText('-', xLeft, cy + 6);
    ctx.restore();

    // 3. Dibujar resistencia de Thévenin Rth
    ctx.save();
    ctx.fillStyle = '#0f172a';
    ctx.strokeStyle = '#f59e0b'; // Ámbar resistor
    ctx.lineWidth = 3;
    ctx.shadowBlur = 4;
    ctx.shadowColor = '#f59e0b';
    ctx.beginPath();
    ctx.rect(xMiddle - 20, yTop - 8, 40, 16);
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    // 4. Dibujar Terminales de Salida A y B
    ctx.save();
    ctx.strokeStyle = '#22d3ee'; // Cyan
    ctx.fillStyle = '#22d3ee';
    ctx.lineWidth = 2.5;

    // Terminal A
    ctx.beginPath();
    ctx.arc(xRight, yTop, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Terminal B
    ctx.beginPath();
    ctx.arc(xRight, yBottom, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Etiquetas A y B
    ctx.font = 'bold 12px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('A', xRight + 8, yTop + 4);
    ctx.fillText('B', xRight + 8, yBottom + 4);
    ctx.restore();

    // 5. Agregar texto de valores
    ctx.fillStyle = '#cbd5e1';
    ctx.font = '11.5px "Outfit", sans-serif';
    ctx.textAlign = 'center';

    if (solved) {
        ctx.fillText(`Vth = ${vTh.toFixed(2)} V`, xLeft, cy + 28);
        const rText = rTh === Infinity ? 'Rth = ∞' : `Rth = ${rTh.toFixed(1)} Ω`;
        ctx.fillText(rText, xMiddle, yTop - 14);
    } else {
        ctx.fillText('Vth = -- V', xLeft, cy + 28);
        ctx.fillText('Rth = -- Ω', xMiddle, yTop - 14);
    }

    ctx.restore();
}

/**
 * Algoritmo para calcular corrientes de rama (wires) a partir de los voltajes de los nodos.
 * Utiliza recorrido DFS sobre la red de cables conectados para distribuir las corrientes inyectadas.
 */
function calculateWireCurrents(circuit, solvedState) {
    const wireCurrents = {};
    if (!solvedState || !solvedState.success || circuit.wires.length === 0) {
        return wireCurrents;
    }

    const dsu = solvedState.dsu;

    // Agrupar cables por su representante de nodo
    const nodeWires = {};
    for (const wire of circuit.wires) {
        const rep = dsu.find(`${wire.x1},${wire.y1}`);
        if (!nodeWires[rep]) nodeWires[rep] = [];
        nodeWires[rep].push(wire);
    }

    for (const rep of Object.keys(nodeWires)) {
        const wiresInNode = nodeWires[rep];
        if (wiresInNode.length === 0) continue;

        const points = new Set();
        for (const w of wiresInNode) {
            points.add(`${w.x1},${w.y1}`);
            points.add(`${w.x2},${w.y2}`);
        }

        const injections = {};
        for (const p of points) {
            injections[p] = 0;
        }

        // Reunir corrientes entrantes/salientes de componentes
        circuit.components.forEach(comp => {
            if (comp.type === 'ground') return;
            const terms = comp.getTerminals();
            const res = solvedState.componentResults[comp.id];
            if (!res) return;

            const p1 = `${terms[0].x},${terms[0].y}`;
            const p2 = `${terms[1].x},${terms[1].y}`;

            // Convención de corriente de comp: fluye de t1 a t2.
            // Significa que entra en t2 (inyección + en p2) y sale de t1 (inyección - en p1).
            if (points.has(p1)) {
                injections[p1] -= res.current;
            }
            if (points.has(p2)) {
                injections[p2] += res.current;
            }
        });

        // Crear grafo local de cables en este nodo para hacer árbol de expansión
        const adj = {};
        for (const p of points) adj[p] = [];
        
        wiresInNode.forEach(w => {
            const p1 = `${w.x1},${w.y1}`;
            const p2 = `${w.x2},${w.y2}`;
            adj[p1].push({ neighbor: p2, wire: w });
            adj[p2].push({ neighbor: p1, wire: w });
        });

        // Construir árbol de expansión usando BFS
        const visited = new Set();
        const treeNeighbors = {};
        for (const p of points) treeNeighbors[p] = [];

        const root = Array.from(points)[0];
        const queue = [root];
        visited.add(root);

        while (queue.length > 0) {
            const curr = queue.shift();
            adj[curr].forEach(edge => {
                if (!visited.has(edge.neighbor)) {
                    visited.add(edge.neighbor);
                    treeNeighbors[curr].push({ node: edge.neighbor, wire: edge.wire });
                    treeNeighbors[edge.neighbor].push({ node: curr, wire: edge.wire });
                    queue.push(edge.neighbor);
                }
            });
        }

        // DFS post-order para distribuir inyecciones a través del árbol
        const dfsVisited = new Set();
        const calculateFlow = (curr) => {
            dfsVisited.add(curr);
            let sumSubtreeInjections = injections[curr] || 0;

            treeNeighbors[curr].forEach(edge => {
                if (!dfsVisited.has(edge.node)) {
                    const childFlow = calculateFlow(edge.node);
                    sumSubtreeInjections += childFlow;

                    // childFlow es la corriente que sube de hijo -> curr.
                    const w = edge.wire;
                    const wKey = w.key();
                    
                    const pChild = edge.node;
                    const pChildCoords = pChild.split(',').map(Number);
                    const isChildStart = (w.x1 === pChildCoords[0] && w.y1 === pChildCoords[1]);

                    // Queremos el signo correspondiente a dirección x1,y1 -> x2,y2
                    let currentVal = childFlow;
                    if (isChildStart) {
                        currentVal = childFlow;
                    } else {
                        currentVal = -childFlow;
                    }

                    wireCurrents[wKey] = currentVal;
                }
            });

            return sumSubtreeInjections;
        };

        calculateFlow(root);
    }

    return wireCurrents;
}

// Vincular callback en el Canvas para hacer clic en nodos eléctricos
document.getElementById('circuit-canvas')?.addEventListener('click', (e) => {
    if (!canvas || canvas.mode !== 'select' || !canvas.solvedState || !canvas.solvedState.success) return;

    const coords = canvas.getGridCoords(e);
    // Verificar si se hizo clic en un nodo de conexión de cable (es decir, en el DSU de cables)
    const dsu = canvas.solvedState.dsu;
    const rep = dsu.find(`${coords.x},${coords.y}`);
    
    // Solo activar si este punto tiene conexiones eléctricas
    if (rep && Object.keys(dsu.parent).includes(`${coords.x},${coords.y}`)) {
        // Seleccionar/Deseleccionar el nodo para resaltar su KCL
        if (canvas.highlightedNodeRep === rep) {
            canvas.highlightedNodeRep = null;
        } else {
            canvas.highlightedNodeRep = rep;
            // Cambiar automáticamente a la pestaña de Kirchhoff para guiar al usuario
            document.getElementById('tab-kirchhoff')?.click();
        }
        onCircuitChanged();
    }
});
