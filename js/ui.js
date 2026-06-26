/**
 * Control del Flujo de la Aplicaci√≥n, Manejo de Interfaz de Usuario y Presets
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
    
    // 2. Calcular corrientes en cables individuales para animaci√≥n
    const wireCurrents = calculateWireCurrents(circuit, solvedState);
    
    // 3. Pasar resultados al canvas para pintar
    canvas.updateSolvedState(solvedState, wireCurrents);

    // 4. Actualizar paneles laterales de informaci√≥n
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

    // Control de Direcci√≥n ‚Äî 4 botones (R, L, U, D)
    const dir4Map = [
        { id: 'dir-right', dir: 'R' },
        { id: 'dir-left',  dir: 'L' },
        { id: 'dir-up',    dir: 'U' },
        { id: 'dir-down',  dir: 'D' },
    ];
    dir4Map.forEach(({ id, dir }) => {
        const btn = document.getElementById(id);
        if (!btn) return;
        btn.addEventListener('click', () => {
            dir4Map.forEach(b => document.getElementById(b.id)?.classList.remove('active'));
            btn.classList.add('active');
            canvas.setAddDirection(dir);
        });
    });

    // Bot√≥n Limpiar
    document.getElementById('btn-clear')?.addEventListener('click', () => {
        if (confirm('¬øEst√°s seguro de que deseas limpiar todo el circuito?')) {
            circuit.clear();
            onCircuitChanged();
        }
    });

    const nextDirection = { 'R': 'D', 'D': 'L', 'L': 'U', 'U': 'R', 'H': 'D', 'V': 'L' };
    const dirBtnMap    = { R: 'dir-right', L: 'dir-left', U: 'dir-up', D: 'dir-down' };

    // Bot√≥n Rotar
    document.getElementById('btn-rotate')?.addEventListener('click', () => {
        if (canvas && canvas.selectedComponent) {
            const comp = canvas.selectedComponent;
            if (comp.type !== 'ground') {
                comp.direction = nextDirection[comp.direction] || 'R';
                dir4Map.forEach(b => document.getElementById(b.id)?.classList.remove('active'));
                document.getElementById(dirBtnMap[comp.direction])?.classList.add('active');
                onCircuitChanged();
            }
        } else {
            alert('Selecciona primero un componente en modo Seleccionar para rotarlo.');
        }
    });

    // Atajo de teclado R
    document.addEventListener('keydown', (e) => {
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

    // Botones de an√°lisis paso a paso
    document.getElementById('btn-solve')?.addEventListener('click', openStepByStepModal);
    document.getElementById('btn-generate-report')?.addEventListener('click', openStepByStepModal);
}


/**
 * Controla la navegaci√≥n por pesta√±as de la barra lateral.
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
 * Controla la navegaci√≥n interna de la secci√≥n te√≥rica.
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

    // Cargar teor√≠a inicial (Ohm)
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

    // Actualizar resoluci√≥n y refrescar
    onCircuitChanged();

    // Si el preset incluye terminales preseleccionadas para Th√©venin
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
        body.innerHTML = `<tr><td colspan="4" class="text-error" style="text-align:center; padding:20px;">‚ö†Ô∏è ${solvedState.error}</td></tr>`;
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
 * Actualiza el panel de visualizaci√≥n de Leyes de Kirchhoff (KCL/KVL).
 */
function updateKirchhoffPanel(solvedState) {
    const kclSection = document.getElementById('kirchhoff-kcl-details');
    const kvlSection = document.getElementById('kirchhoff-kvl-details');
    if (!kclSection || !kvlSection) return;

    // --- PARTE 1: KCL (Ley de Corrientes) ---
    if (!solvedState.success || circuit.components.length === 0) {
        kclSection.innerHTML = '<p class="text-muted">El circuito no est√° resuelto o est√° vac√≠o.</p>';
        kvlSection.innerHTML = '';
        return;
    }

    // Si hay un nodo resaltado, calcular y dibujar su tabla KCL
    if (canvas.highlightedNodeRep !== null) {
        const dsu = solvedState.dsu;
        const rep = canvas.highlightedNodeRep;

        // Buscar coordenadas del nodo representativo para mostrarlo en el t√≠tulo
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

            // Si el componente est√° conectado al nodo seleccionado
            if (rep1 === rep || rep2 === rep) {
                const res = solvedState.componentResults[comp.id];
                if (!res) return;

                let current = res.current;
                let directionText = '';
                let isEntering = false;

                // Convenci√≥n de direcci√≥n: res.current fluye de t1 a t2.
                // Si t1 est√° en el nodo, la corriente est√° Saliendo.
                // Si t2 est√° en el nodo, la corriente est√° Entrando.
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
                    <div>üì• Suma Entrantes: <strong>${sumIn.toFixed(3)} A</strong></div>
                    <div>üì§ Suma Salientes: <strong>${sumOut.toFixed(3)} A</strong></div>
                </div>
                <div style="text-align:center; font-weight:bold; margin-top:10px; color:#facc15;">
                    Diferencia total: ${totalDiff.toFixed(6)} A ‚âà 0
                </div>
            </div>
            <button class="btn btn-secondary btn-sm" onclick="canvas.highlightedNodeRep = null; onCircuitChanged();">
                Deseleccionar Nodo
            </button>
        `;
    } else {
        kclSection.innerHTML = `
            <div class="tip-box" style="border-left-color:#eab308; background:rgba(234,179,8,0.02);">
                <p style="margin:0; color:#cbd5e1;">üìå <strong>Instrucciones:</strong> Haz clic en cualquier conexi√≥n o nodo del circuito sobre el lienzo para ver el desglose detallado de la KCL en ese punto.</p>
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
            // flecha de direcci√≥n de voltaje
            const sign = s.vDrop >= 0 ? '-' : '+';
            stepRows += `
                <tr>
                    <td>${s.componentId}</td>
                    <td>${s.tFrom} ‚ûî ${s.tTo}</td>
                    <td style="color:${s.vDrop >= 0 ? '#f43f5e' : '#3b82f6'}; font-weight:bold;">
                        ${s.vDrop >= 0 ? 'Ca√≠da (-)' : 'Subida (+)'}
                    </td>
                    <td>${Math.abs(s.vDrop).toFixed(2)} V</td>
                </tr>
            `;
        });

        loopsHtml += `
            <div class="loop-card glass ${isHighlighted ? 'active' : ''}" style="margin-bottom:12px; cursor:pointer;" id="loop-card-${lIdx}">
                <div style="display:flex; justify-content:space-between; align-items:center;">
                    <strong style="color:var(--accent-color); font-size:14px;">${loop.name}</strong>
                    <span style="font-size:11px; color:#64748b; font-family:monospace;">${loop.steps.map(s => s.componentId).join(' ‚ûî ')}</span>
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
                            Suma Algebraica (KVL): \\sum V = ${loop.sum.toFixed(4)} V ‚âà 0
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
 * Actualiza el panel de Th√©venin y dibuja el esquema del equivalente.
 */
function updateTheveninPanel(solvedState) {
    const terminalsStatus = document.getElementById('thevenin-terminals-status');
    const resultsDiv = document.getElementById('thevenin-results-wrapper');
    if (!terminalsStatus || !resultsDiv) return;

    const terms = circuit.selectedTerminals;

    if (terms.length < 2) {
        terminalsStatus.innerHTML = `
            <div class="tip-box" style="border-left-color:#22d3ee; background:rgba(34,211,238,0.02); margin:0;">
                <p style="margin:0; color:#cbd5e1;">üìå Activa el modo <strong>"Th√©venin (A/B)"</strong> en la barra de herramientas y selecciona 2 terminales en el circuito para hallar su equivalente.</p>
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
    valueRth.innerText = thResult.rTh === Infinity ? '‚àû' : `${thResult.rTh.toFixed(2)} Œ©`;

    // Redibujar el esquema del equivalente de Th√©venin
    drawTheveninEquivalentCanvas(thResult.vTh, thResult.rTh);
}

/**
 * Dibuja un circuito equivalente de Th√©venin en un canvas peque√±o de la barra lateral.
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

    // 1. Dibujar el lazo b√°sico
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

    // 2. Dibujar fuente de voltaje de Th√©venin Vth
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

    // S√≠mbolos + y -
    ctx.fillStyle = '#3b82f6';
    ctx.font = 'bold 12px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('+', xLeft, cy - 6);
    ctx.fillText('-', xLeft, cy + 6);
    ctx.restore();

    // 3. Dibujar resistencia de Th√©venin Rth
    ctx.save();
    ctx.fillStyle = '#0f172a';
    ctx.strokeStyle = '#f59e0b'; // √Åmbar resistor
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
        const rText = rTh === Infinity ? 'Rth = ‚àû' : `Rth = ${rTh.toFixed(1)} Œ©`;
        ctx.fillText(rText, xMiddle, yTop - 14);
    } else {
        ctx.fillText('Vth = -- V', xLeft, cy + 28);
        ctx.fillText('Rth = -- Œ©', xMiddle, yTop - 14);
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

            // Convenci√≥n de corriente de comp: fluye de t1 a t2.
            // Significa que entra en t2 (inyecci√≥n + en p2) y sale de t1 (inyecci√≥n - en p1).
            if (points.has(p1)) {
                injections[p1] -= res.current;
            }
            if (points.has(p2)) {
                injections[p2] += res.current;
            }
        });

        // Crear grafo local de cables en este nodo para hacer √°rbol de expansi√≥n
        const adj = {};
        for (const p of points) adj[p] = [];
        
        wiresInNode.forEach(w => {
            const p1 = `${w.x1},${w.y1}`;
            const p2 = `${w.x2},${w.y2}`;
            adj[p1].push({ neighbor: p2, wire: w });
            adj[p2].push({ neighbor: p1, wire: w });
        });

        // Construir √°rbol de expansi√≥n usando BFS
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

        // DFS post-order para distribuir inyecciones a trav√©s del √°rbol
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

                    // Queremos el signo correspondiente a direcci√≥n x1,y1 -> x2,y2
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

// Vincular callback en el Canvas para hacer clic en nodos el√©ctricos
document.getElementById('circuit-canvas')?.addEventListener('click', (e) => {
    if (!canvas || canvas.mode !== 'select' || !canvas.solvedState || !canvas.solvedState.success) return;

    const coords = canvas.getGridCoords(e);
    // Verificar si se hizo clic en un nodo de conexi√≥n de cable (es decir, en el DSU de cables)
    const dsu = canvas.solvedState.dsu;
    const rep = dsu.find(`${coords.x},${coords.y}`);
    
    // Solo activar si este punto tiene conexiones el√©ctricas
    if (rep && Object.keys(dsu.parent).includes(`${coords.x},${coords.y}`)) {
        // Seleccionar/Deseleccionar el nodo para resaltar su KCL
        if (canvas.highlightedNodeRep === rep) {
            canvas.highlightedNodeRep = null;
        } else {
            canvas.highlightedNodeRep = rep;
            // Cambiar autom√°ticamente a la pesta√±a de Kirchhoff para guiar al usuario
            document.getElementById('tab-kirchhoff')?.click();
        }
        onCircuitChanged();
    }
});

/* ==========================================
   AN¡LISIS PASO A PASO ó MOTOR INTERACTIVO
   ========================================== */

/**
 * Genera los pasos del an·lisis MNA del circuito actual y abre el modal.
 */
function openStepByStepModal() {
    const solvedState = solveCircuit(circuit.components, circuit.wires);

    if (!solvedState.success) {
        alert('?? ' + (solvedState.error || 'El circuito no se pudo resolver. Verifica las conexiones.'));
        return;
    }
    if (circuit.components.filter(c => c.type !== 'ground').length === 0) {
        alert('Agrega al menos un componente al circuito para analizarlo.');
        return;
    }

    const steps = buildAnalysisSteps(circuit, solvedState);
    renderStepModal(steps);
}

/**
 * Construye el arreglo de pasos del an·lisis MNA para el circuito dado.
 */
function buildAnalysisSteps(circuit, solvedState) {
    const steps = [];
    const { dsu, nodeVoltages, componentResults, nodeMap } = solvedState;
    const comps = circuit.components.filter(c => c.type !== 'ground');
    const resistors = comps.filter(c => c.type === 'resistor');
    const vSources  = comps.filter(c => c.type === 'voltage_source');
    const iSources  = comps.filter(c => c.type === 'current_source');

    // Construir mapa de nodos (representante ? n˙mero de nodo)
    const nodeIdxToName = {};
    const nodeRepToName = {};
    let groundRep = null;
    for (const comp of circuit.components) {
        if (comp.type === 'ground') {
            groundRep = dsu.find(`${comp.x},${comp.y}`);
            break;
        }
    }
    // Si no hay tierra explÌcita, usar el primer nodo
    if (!groundRep && circuit.components.length > 0) {
        const terms = circuit.components[0].getTerminals();
        if (terms.length > 0) groundRep = dsu.find(`${terms[0].x},${terms[0].y}`);
    }

    // Mapa representante ? nombre legible
    const allReps = new Set(Object.keys(nodeVoltages));
    let nIdx = 0;
    allReps.forEach(rep => {
        if (rep === groundRep) {
            nodeRepToName[rep] = 'GND (0 V)';
        } else {
            nIdx++;
            nodeRepToName[rep] = `N${nIdx}`;
        }
    });

    // -- PASO 1: Identificar componentes --
    let compRows = '';
    comps.forEach(c => {
        const typeLabel = c.type === 'resistor' ? 'Resistencia' : c.type === 'voltage_source' ? 'Fuente de Voltaje' : 'Fuente de Corriente';
        const unit = c.type === 'resistor' ? 'O' : c.type === 'voltage_source' ? 'V' : 'A';
        compRows += `<tr><td><span class="tag-comp">${c.id}</span></td><td>${typeLabel}</td><td>${c.value} ${unit}</td></tr>`;
    });
    steps.push({
        title: '?? Identificar Componentes del Circuito',
        html: `
            <div class="step-card">
                <p>El primer paso del <strong>An·lisis Nodal Modificado (MNA)</strong> es identificar todos los elementos del circuito: resistencias, fuentes de voltaje y fuentes de corriente.</p>
                <div class="step-highlight-box">
                    ?? El <strong>MNA</strong> es un mÈtodo sistem·tico para resolver circuitos elÈctricos basado en la Ley de Kirchhoff de Corrientes (KCL) aplicada a cada nodo independiente.
                </div>
                <table class="step-table">
                    <thead><tr><th>ID</th><th>Tipo</th><th>Valor</th></tr></thead>
                    <tbody>${compRows || '<tr><td colspan="3">Sin componentes</td></tr>'}</tbody>
                </table>
                <p style="margin-top:12px;">Se encontraron: <strong>${resistors.length} resistencia(s)</strong>, <strong>${vSources.length} fuente(s) de voltaje</strong>, <strong>${iSources.length} fuente(s) de corriente</strong>.</p>
            </div>`
    });

    // -- PASO 2: Identificar nodos --
    let nodeRows = '';
    let nCount = 0;
    allReps.forEach(rep => {
        const v = nodeVoltages[rep];
        const name = nodeRepToName[rep];
        const isGnd = rep === groundRep;
        nodeRows += `<tr>
            <td><span class="tag-node">${name}</span></td>
            <td>${isGnd ? '?? Nodo de tierra (referencia)' : `Nodo independiente #${++nCount}`}</td>
            <td class="${isGnd ? '' : 'val-v'}">${v !== undefined ? v.toFixed(4) + ' V' : 'ó'}</td>
        </tr>`;
    });

    const N = Object.values(nodeMap || {}).filter(i => i > 0).length;
    const M = vSources.length;
    steps.push({
        title: '?? Identificar Nodos ElÈctricos',
        html: `
            <div class="step-card">
                <p>Los nodos son los puntos de conexiÛn donde dos o m·s elementos se unen. El <strong>nodo de tierra</strong> se define como referencia (0 V). Se aplica KCL a los nodos independientes (no tierra).</p>
                <div class="step-highlight-box">
                    ?? TamaÒo del sistema de ecuaciones: <strong>${N} incÛgnita(s) de voltaje</strong> + <strong>${M} incÛgnita(s) de corriente</strong> = <strong>${N+M} ecuaciones en total</strong>.
                </div>
                <table class="step-table">
                    <thead><tr><th>Nodo</th><th>DescripciÛn</th><th>Voltaje Calculado</th></tr></thead>
                    <tbody>${nodeRows}</tbody>
                </table>
            </div>`
    });

    // -- PASO 3: Construir la Matriz G (conductancias) --
    let gExplanation = '';
    if (resistors.length > 0) {
        gExplanation += `<p>Para cada resistencia, su <em>conductancia</em> g = 1/R se agrega a la diagonal de la matriz G:</p><ul style="color:#94a3b8; font-size:13px; padding-left:18px; line-height:1.8;">`;
        resistors.forEach(r => {
            const R = Math.max(parseFloat(r.value) || 0, 1e-4);
            const g = (1 / R);
            const terms = r.getTerminals();
            const n1 = nodeRepToName[dsu.find(`${terms[0].x},${terms[0].y}`)];
            const n2 = nodeRepToName[dsu.find(`${terms[1].x},${terms[1].y}`)];
            gExplanation += `<li><span class="tag-comp">${r.id}</span>: R = ${R} O ? g = <strong>${g.toFixed(6)} S</strong> entre <span class="tag-node">${n1}</span> y <span class="tag-node">${n2}</span></li>`;
        });
        gExplanation += '</ul>';
    } else {
        gExplanation = '<p style="color:#64748b;">No hay resistencias en el circuito.</p>';
    }
    steps.push({
        title: '?? Construir la Matriz de Conductancias [G]',
        html: `
            <div class="step-card">
                <p>La <strong>matriz G</strong> representa las conductancias (g = 1/R) de las resistencias del circuito. Es la submatriz principal de la matriz MNA.</p>
                <div class="step-formula">Regla: G[i][i] += g  (suma en diagonal)
G[i][j] -= g  (resta en cruzada, si ambos nodos ? GND)</div>
                ${gExplanation}
                <div class="step-highlight-box" style="background:rgba(245,158,11,0.06); border-color:rgba(245,158,11,0.2);">
                    ?? La diagonal de G siempre es positiva. Los elementos fuera de la diagonal son negativos (conductancias entre nodos distintos).
                </div>
            </div>`
    });

    // -- PASO 4: Fuentes de voltaje ? matrices B, C, D --
    let vsExplanation = '';
    if (vSources.length > 0) {
        vsExplanation = `<p>Cada fuente de voltaje agrega una ecuaciÛn adicional al sistema y su corriente desconocida J<sub>k</sub>:</p><ul style="color:#94a3b8; font-size:13px; padding-left:18px; line-height:1.8;">`;
        vSources.forEach((vs, k) => {
            const terms = vs.getTerminals();
            const nPlus  = nodeRepToName[dsu.find(`${terms[0].x},${terms[0].y}`)];
            const nMinus = nodeRepToName[dsu.find(`${terms[1].x},${terms[1].y}`)];
            vsExplanation += `<li><span class="tag-comp">${vs.id}</span> (${vs.value} V): terminal <strong>+</strong> en <span class="tag-node">${nPlus}</span>, terminal <strong>-</strong> en <span class="tag-node">${nMinus}</span>. AÒade incÛgnita de corriente <strong>J${k+1}</strong>.</li>`;
        });
        vsExplanation += '</ul>';
    } else {
        vsExplanation = '<p style="color:#64748b;">No hay fuentes de voltaje en el circuito.</p>';
    }
    steps.push({
        title: '?? Incorporar Fuentes de Voltaje [B, C, D]',
        html: `
            <div class="step-card">
                <p>Las fuentes de voltaje no tienen conductancia directa, pero imponen la diferencia de voltaje entre dos nodos. Se aÒaden las submatrices <strong>B</strong> y <strong>C</strong> (transpuesta de B) y el vector de voltajes Z.</p>
                <div class="step-formula">EcuaciÛn constitutiva:  V(+) - V(-) = V_fuente
Aporte al KCL:         J entra en el nodo (+)
                        J sale del nodo  (-)</div>
                ${vsExplanation}
            </div>`
    });

    // -- PASO 5: Fuentes de corriente ? vector Z --
    let isExplanation = '';
    if (iSources.length > 0) {
        isExplanation = `<p>Las fuentes de corriente inyectan corriente directamente en los nodos:</p><ul style="color:#94a3b8; font-size:13px; padding-left:18px; line-height:1.8;">`;
        iSources.forEach(is => {
            const terms = is.getTerminals();
            const n1 = nodeRepToName[dsu.find(`${terms[0].x},${terms[0].y}`)];
            const n2 = nodeRepToName[dsu.find(`${terms[1].x},${terms[1].y}`)];
            const I = parseFloat(is.value) || 0;
            isExplanation += `<li><span class="tag-comp">${is.id}</span> (${I} A): Inyecta <strong>+${I} A</strong> en <span class="tag-node">${n1}</span> y extrae <strong>-${I} A</strong> de <span class="tag-node">${n2}</span>.</li>`;
        });
        isExplanation += '</ul>';
    } else {
        isExplanation = '<p style="color:#64748b;">No hay fuentes de corriente en el circuito.</p>';
    }
    steps.push({
        title: '? Incorporar Fuentes de Corriente ? Vector [Z]',
        html: `
            <div class="step-card">
                <p>Las fuentes de corriente se incorporan directamente en el vector de tÈrminos independientes <strong>Z</strong>. Una fuente que apunta hacia un nodo inyecta corriente positiva; si apunta hacia afuera, corriente negativa.</p>
                <div class="step-formula">KCL en nodo N_i:
S(corrientes entrantes) = S(corrientes salientes)
? Z[i] += I_fuente (si la corriente entra en N_i)
? Z[i] -= I_fuente (si la corriente sale de N_i)</div>
                ${isExplanation}
            </div>`
    });

    // -- PASO 6: Sistema de ecuaciones A∑x = Z --
    steps.push({
        title: '?? Sistema de Ecuaciones: A ∑ x = Z',
        html: `
            <div class="step-card">
                <p>La matriz completa <strong>A</strong> del MNA combina todas las submatrices:</p>
                <div class="step-formula">     A        ∑    x     =    Z
[ G   B ] ∑ [ V_nodos ]   =  [ I_fuentes_corriente ]
[ C   D ]   [ J_fuentes ]      [ V_fuentes_voltaje  ]</div>
                <div class="step-highlight-box">
                    Donde:<br>
                    ï <strong>G</strong> = matriz de conductancias (N◊N)<br>
                    ï <strong>B</strong> = incidencia de fuentes de voltaje (N◊M)<br>
                    ï <strong>C</strong> = transpuesta de B (M◊N)<br>
                    ï <strong>D</strong> = ceros para fuentes independientes<br>
                    ï <strong>N</strong> = ${N} nodo(s) incÛgnito(s), <strong>M</strong> = ${M} fuente(s) de voltaje<br>
                    ï TamaÒo total: ${N+M}◊${N+M}
                </div>
                <p>El sistema se resuelve usando <strong>EliminaciÛn Gaussiana con pivoteo parcial</strong> para mayor estabilidad numÈrica.</p>
            </div>`
    });

    // -- PASO 7: Voltajes de nodo --
    let nodeVRows = '';
    allReps.forEach(rep => {
        const name = nodeRepToName[rep];
        const v = nodeVoltages[rep];
        nodeVRows += `<div class="result-row">
            <span class="label">Voltaje en <span class="tag-node">${name}</span></span>
            <span class="val val-v">${v !== undefined ? v.toFixed(4) + ' V' : 'ó'}</span>
        </div>`;
    });
    steps.push({
        title: '?? Resultados: Voltajes de Nodo',
        html: `
            <div class="step-card">
                <p>Una vez resuelto el sistema A∑x=Z, el vector soluciÛn <strong>x</strong> contiene los voltajes de cada nodo (respecto a tierra) y las corrientes de las fuentes de voltaje.</p>
                ${nodeVRows}
                <div class="step-highlight-box" style="margin-top:14px;">
                    ? Los voltajes de nodo son la base para calcular voltajes entre ramas, corrientes y potencias en todo el circuito.
                </div>
            </div>`
    });

    // -- PASO 8: Corrientes y voltajes por componente --
    let compResultHtml = '';
    comps.forEach(comp => {
        const res = componentResults[comp.id];
        if (!res) return;
        const unit = comp.type === 'resistor' ? 'O' : comp.type === 'voltage_source' ? 'V' : 'A';
        const terms = comp.getTerminals();
        const n1 = nodeRepToName[dsu.find(`${terms[0].x},${terms[0].y}`)];
        const n2 = nodeRepToName[dsu.find(`${terms[1].x},${terms[1].y}`)];

        let explanation = '';
        if (comp.type === 'resistor') {
            const R = Math.max(parseFloat(comp.value) || 1e-4, 1e-4);
            explanation = `<div class="step-formula">V = V(${n1}) - V(${n2}) = ${(nodeVoltages[Object.keys(nodeVoltages).find(k => nodeRepToName[k] === n1)] || 0).toFixed(4)} - ${(nodeVoltages[Object.keys(nodeVoltages).find(k => nodeRepToName[k] === n2)] || 0).toFixed(4)} = ${res.voltage.toFixed(4)} V
I = V / R = ${res.voltage.toFixed(4)} / ${R} = ${res.current.toFixed(4)} A
P = V ◊ I = ${res.voltage.toFixed(4)} ◊ ${res.current.toFixed(4)} = ${res.power.toFixed(4)} W</div>`;
        } else if (comp.type === 'voltage_source') {
            explanation = `<div class="step-formula">V_fuente = ${comp.value} V  (impuesta)
I = J (corriente de la fuente, calculada por MNA) = ${res.current.toFixed(4)} A
P = -V ◊ I = ${(-res.voltage * res.current).toFixed(4)} W  (potencia entregada)</div>`;
        } else {
            explanation = `<div class="step-formula">I_fuente = ${comp.value} A  (impuesta)
V = V(${n1}) - V(${n2}) = ${res.voltage.toFixed(4)} V
P = V ◊ I = ${res.power.toFixed(4)} W  (potencia entregada)</div>`;
        }

        compResultHtml += `
            <div style="margin-bottom:16px; padding:12px; border-radius:10px; border:1px solid rgba(255,255,255,0.06); background:rgba(255,255,255,0.02);">
                <div style="display:flex; align-items:center; gap:8px; margin-bottom:8px;">
                    <span class="tag-comp">${comp.id}</span>
                    <span style="color:#64748b; font-size:12px;">${comp.value} ${unit} | Entre <span class="tag-node">${n1}</span> y <span class="tag-node">${n2}</span></span>
                </div>
                ${explanation}
                <div style="display:grid; grid-template-columns:1fr 1fr 1fr; gap:6px; margin-top:8px;">
                    <div class="result-row" style="flex-direction:column; text-align:center; padding:6px;">
                        <span class="label" style="font-size:11px;">Voltaje</span>
                        <span class="val val-v">${res.voltage.toFixed(4)} V</span>
                    </div>
                    <div class="result-row" style="flex-direction:column; text-align:center; padding:6px;">
                        <span class="label" style="font-size:11px;">Corriente</span>
                        <span class="val val-i">${res.current.toFixed(4)} A</span>
                    </div>
                    <div class="result-row" style="flex-direction:column; text-align:center; padding:6px;">
                        <span class="label" style="font-size:11px;">Potencia</span>
                        <span class="val val-p">${res.power.toFixed(4)} W</span>
                    </div>
                </div>
            </div>`;
    });
    steps.push({
        title: '?? Corrientes, Voltajes y Potencias por Componente',
        html: `
            <div class="step-card">
                <p>Con los voltajes de nodo conocidos, calculamos los valores para cada elemento aplicando la Ley de Ohm y las definiciones de potencia:</p>
                ${compResultHtml}
            </div>`
    });

    // -- PASO 9: VerificaciÛn KCL --
    let kclVerif = '';
    const nodeChecked = new Set();
    allReps.forEach(rep => {
        if (rep === groundRep) return;
        let sumIn = 0, sumOut = 0;
        comps.forEach(comp => {
            const terms = comp.getTerminals();
            const r1 = dsu.find(`${terms[0].x},${terms[0].y}`);
            const r2 = dsu.find(`${terms[1].x},${terms[1].y}`);
            const res = componentResults[comp.id];
            if (!res) return;
            if (r1 === rep) sumOut += res.current;
            if (r2 === rep) sumIn  += res.current;
        });
        const name = nodeRepToName[rep];
        const diff = Math.abs(sumIn - sumOut);
        const ok = diff < 0.001;
        kclVerif += `<div class="result-row">
            <span class="label">Nodo <span class="tag-node">${name}</span>: SI_entrada - SI_salida</span>
            <span class="val" style="color:${ok ? '#34d399' : '#f43f5e'}">${ok ? '? ' : '? '}${diff.toFixed(6)} A</span>
        </div>`;
    });
    steps.push({
        title: '? VerificaciÛn: Leyes de Kirchhoff (KCL + KVL)',
        html: `
            <div class="step-card">
                <p><strong>KCL (Ley de Corrientes de Kirchhoff):</strong> La suma algebraica de corrientes en cada nodo debe ser cero. Verificamos que el error numÈrico sea despreciable (&lt; 0.001 A):</p>
                ${kclVerif || '<p style="color:#64748b;">Sin nodos independientes para verificar.</p>'}
                <div class="step-highlight-box" style="margin-top:12px; background:rgba(16,185,129,0.05); border-color:rgba(16,185,129,0.2);">
                    <strong>KVL (Ley de Voltajes de Kirchhoff):</strong> La suma de caÌdas de voltaje en cualquier malla cerrada del circuito debe ser igual a cero. Esta condiciÛn se satisface autom·ticamente al resolver el sistema MNA, ya que los voltajes de nodo son consistentes.
                </div>
                <p style="margin-top:12px;">El an·lisis MNA garantiza que ambas leyes de Kirchhoff se cumplen simult·neamente en la soluciÛn.</p>
            </div>`
    });

    return steps;
}

/**
 * Renderiza el modal de an·lisis paso a paso con los pasos generados.
 */
function renderStepModal(steps) {
    let currentStep = 0;
    const overlay   = document.getElementById('step-modal-overlay');
    const content   = document.getElementById('step-content');
    const counter   = document.getElementById('step-counter');
    const fill      = document.getElementById('step-progress-fill');
    const crumbBar  = document.getElementById('step-breadcrumb');
    const btnPrev   = document.getElementById('step-prev');
    const btnNext   = document.getElementById('step-next');

    const render = (idx) => {
        currentStep = Math.max(0, Math.min(idx, steps.length - 1));
        const step = steps[currentStep];

        content.innerHTML = step.html;
        counter.textContent = `Paso ${currentStep + 1} de ${steps.length}`;
        fill.style.width = `${((currentStep + 1) / steps.length) * 100}%`;

        btnPrev.disabled = currentStep === 0;
        btnNext.textContent = currentStep === steps.length - 1 ? '? Finalizar' : 'Siguiente ?';

        // Breadcrumb
        crumbBar.innerHTML = steps.map((s, i) =>
            `<span class="step-crumb ${i === currentStep ? 'active' : ''}" onclick="renderStepGoTo(${i})">${i + 1}. ${s.title.replace(/^[^\s]+\s/, '')}</span>`
        ).join('');

        // MathJax render si existe
        if (window.MathJax) MathJax.typesetPromise([content]).catch(() => {});
        content.scrollTop = 0;
    };

    // Exponer funciÛn global para breadcrumb clicks
    window.renderStepGoTo = (idx) => render(idx);

    btnPrev.onclick = () => render(currentStep - 1);
    btnNext.onclick = () => {
        if (currentStep === steps.length - 1) {
            overlay.classList.add('hidden');
        } else {
            render(currentStep + 1);
        }
    };

    document.getElementById('step-modal-close').onclick = () => overlay.classList.add('hidden');
    overlay.onclick = (e) => { if (e.target === overlay) overlay.classList.add('hidden'); };

    overlay.classList.remove('hidden');
    render(0);
}
