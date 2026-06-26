/**
 * Canvas Interactivo y Renderizado del Circuito con Animaciones de Corriente
 */

class CircuitCanvas {
    constructor(canvasId, circuit, onCircuitChanged) {
        this.canvas = document.getElementById(canvasId);
        this.ctx = this.canvas.getContext('2d');
        this.circuit = circuit;
        this.onCircuitChanged = onCircuitChanged;

        // Parámetros de la rejilla
        this.gridSpacing = 20;

        // Estado del ratón y modo
        this.mode = 'select'; // 'select', 'wire', 'delete', 'thevenin', 'add_resistor', 'add_voltage', 'add_current', 'add_ground'
        this.addComponentType = null;
        this.addDirection = 'H'; // 'H' u 'V'

        this.isMouseDown = false;
        this.dragStart = { x: 0, y: 0 };
        this.dragEnd = { x: 0, y: 0 };
        this.draggedComponent = null;

        // Hover y Selección
        this.hoveredGrid = { x: 0, y: 0 };
        this.hoveredComponent = null;
        this.selectedComponent = null;

        // Animación de partículas de corriente
        this.animationTime = 0;
        this.wireCurrents = {};
        this.solvedState = null;

        // KCL/KVL Highlights
        this.highlightedNodeRep = null; // Representante de DSU del nodo a resaltar
        this.highlightedLoop = null;    // Lazo a resaltar: { idList, edges }

        // Inicializar tamaño del lienzo y listeners
        this.resizeCanvas();
        window.addEventListener('resize', () => this.resizeCanvas());
        this.setupListeners();

        // Iniciar bucle de renderizado
        this.animate();
    }

    setMode(mode, addComponentType = null) {
        this.mode = mode;
        this.addComponentType = addComponentType;
        this.selectedComponent = null;
        this.highlightedNodeRep = null;
        this.highlightedLoop = null;
        this.canvas.style.cursor = mode === 'select' ? 'default' : 'crosshair';
    }

    setAddDirection(dir) {
        this.addDirection = dir;
    }

    resizeCanvas() {
        const rect = this.canvas.parentElement.getBoundingClientRect();
        this.canvas.width = rect.width;
        this.canvas.height = Math.max(rect.height, 500);
    }

    getGridCoords(e) {
        const rect = this.canvas.getBoundingClientRect();
        const rawX = e.clientX - rect.left;
        const rawY = e.clientY - rect.top;
        const gx = Math.round(rawX / this.gridSpacing);
        const gy = Math.round(rawY / this.gridSpacing);
        return { x: gx, y: gy, rawX, rawY };
    }

    setupListeners() {
        this.canvas.addEventListener('mousedown', (e) => {
            const coords = this.getGridCoords(e);
            this.isMouseDown = true;
            this.dragStart = { x: coords.x, y: coords.y };
            this.dragEnd = { x: coords.x, y: coords.y };

            if (this.mode === 'select') {
                const comp = this.circuit.getComponentAt(coords.x, coords.y);
                if (comp) {
                    this.draggedComponent = comp;
                    this.selectedComponent = comp;
                    // Guardar desfase del arrastre
                    this.dragOffset = { x: coords.x - comp.x, y: coords.y - comp.y };
                } else {
                    this.selectedComponent = null;
                }
            } else if (this.mode === 'wire') {
                // Iniciar dibujo de cable
            }
        });

        this.canvas.addEventListener('mousemove', (e) => {
            const coords = this.getGridCoords(e);
            this.hoveredGrid = { x: coords.x, y: coords.y };

            // Encontrar componente hovered
            this.hoveredComponent = this.circuit.getComponentAt(coords.x, coords.y);

            if (this.isMouseDown) {
                this.dragEnd = { x: coords.x, y: coords.y };

                if (this.mode === 'select' && this.draggedComponent) {
                    // Arrastrar componente en la rejilla
                    const newX = coords.x - this.dragOffset.x;
                    const newY = coords.y - this.dragOffset.y;
                    
                    // Mantener dentro del lienzo
                    this.draggedComponent.x = Math.max(0, newX);
                    this.draggedComponent.y = Math.max(0, newY);
                    this.onCircuitChanged();
                }
            }
        });

        this.canvas.addEventListener('mouseup', (e) => {
            if (!this.isMouseDown) return;
            this.isMouseDown = false;
            const coords = this.getGridCoords(e);

            if (this.mode === 'wire') {
                // Dibujar cable horizontal y luego vertical (ángulo recto) o directo
                const x1 = this.dragStart.x;
                const y1 = this.dragStart.y;
                const x2 = coords.x;
                const y2 = coords.y;

                if (x1 !== x2 || y1 !== y2) {
                    // Forzar ángulos rectos para limpieza visual
                    if (Math.abs(x2 - x1) > Math.abs(y2 - y1)) {
                        // Dibujar horizontal primero
                        this.circuit.addWire(x1, y1, x2, y1);
                        if (y1 !== y2) this.circuit.addWire(x2, y1, x2, y2);
                    } else {
                        // Dibujar vertical primero
                        this.circuit.addWire(x1, y1, x1, y2);
                        if (x1 !== x2) this.circuit.addWire(x1, y2, x2, y2);
                    }
                    this.onCircuitChanged();
                }
            } else if (this.mode.startsWith('add_') && this.addComponentType) {
                // Colocar componente
                this.circuit.addComponent(this.addComponentType, coords.x, coords.y, this.addDirection);
                this.onCircuitChanged();
                // Volver a selección después de agregar
                this.setMode('select');
            } else if (this.mode === 'delete') {
                // Eliminar componente o cable
                const comp = this.circuit.getComponentAt(coords.x, coords.y);
                if (comp) {
                    this.circuit.removeComponent(comp.id);
                    this.onCircuitChanged();
                } else {
                    this.circuit.removeWireAt(coords.rawX, coords.rawY, 10, this.gridSpacing);
                    this.onCircuitChanged();
                }
            } else if (this.mode === 'thevenin') {
                // Seleccionar terminales para Thévenin
                if (this.solvedState && this.solvedState.success) {
                    this.circuit.toggleTerminalSelection(coords.x, coords.y, this.solvedState.dsu);
                    this.onCircuitChanged();
                }
            }

            this.draggedComponent = null;
        });

        // Doble clic para cambiar valor de componente
        this.canvas.addEventListener('dblclick', (e) => {
            const coords = this.getGridCoords(e);
            const comp = this.circuit.getComponentAt(coords.x, coords.y);
            if (comp && comp.type !== 'ground') {
                this.showComponentEditModal(comp);
            }
        });
    }

    showComponentEditModal(comp) {
        const overlay = document.createElement('div');
        overlay.className = 'modal-overlay';
        
        let labelName = 'Valor:';
        let unit = '';
        if (comp.type === 'resistor') { labelName = 'Resistencia:'; unit = 'Ω'; }
        else if (comp.type === 'voltage_source') { labelName = 'Voltaje:'; unit = 'V'; }
        else if (comp.type === 'current_source') { labelName = 'Corriente:'; unit = 'A'; }

        overlay.innerHTML = `
            <div class="modal-content glass">
                <h3>Editar Componente ${comp.id}</h3>
                <div class="form-group">
                    <label>${labelName}</label>
                    <div style="display:flex; align-items:center;">
                        <input type="number" id="edit-comp-value" value="${comp.value}" step="any" min="0.0001" style="flex:1;">
                        <span style="margin-left:8px; font-weight:bold; color:var(--text-color);">${unit}</span>
                    </div>
                </div>
                <div style="display:flex; justify-content:flex-end; gap:10px; margin-top:20px;">
                    <button class="btn btn-secondary" id="modal-cancel">Cancelar</button>
                    <button class="btn btn-primary" id="modal-save">Guardar</button>
                </div>
            </div>
        `;

        document.body.appendChild(overlay);

        const input = document.getElementById('edit-comp-value');
        input.focus();
        input.select();

        const closeModal = () => {
            document.body.removeChild(overlay);
        };

        const save = () => {
            let val = parseFloat(input.value);
            if (isNaN(val)) val = 0;
            if (comp.type === 'resistor' && val <= 0) val = 1e-4; // Resistencia mínima física
            comp.value = val;
            this.onCircuitChanged();
            closeModal();
        };

        document.getElementById('modal-cancel').onclick = closeModal;
        document.getElementById('modal-save').onclick = save;
        input.onkeydown = (e) => {
            if (e.key === 'Enter') save();
            if (e.key === 'Escape') closeModal();
        };
        overlay.onclick = (e) => {
            if (e.target === overlay) closeModal();
        };
    }

    updateSolvedState(solvedState, wireCurrents) {
        this.solvedState = solvedState;
        this.wireCurrents = wireCurrents;
    }

    animate() {
        this.animationTime += 0.05;
        this.draw();
        requestAnimationFrame(() => this.animate());
    }

    draw() {
        this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);

        // 1. Dibujar rejilla
        this.drawGrid();

        // 2. Resaltar nodo seleccionado para KCL
        if (this.highlightedNodeRep !== null && this.solvedState && this.solvedState.success) {
            this.drawNodeHighlight(this.highlightedNodeRep);
        }

        // 3. Resaltar lazo seleccionado para KVL
        if (this.highlightedLoop !== null) {
            this.drawLoopHighlight(this.highlightedLoop);
        }

        // 4. Dibujar cables y corriente fluyendo
        this.drawWires();

        // 5. Dibujar componentes
        for (const comp of this.circuit.components) {
            this.drawComponent(comp);
        }

        // 6. Dibujar guía de arrastre / dibujo de cable
        this.drawOverlayGuides();

        // 7. Dibujar terminales de Thévenin seleccionadas
        this.drawTheveninSelection();
    }

    drawGrid() {
        this.ctx.fillStyle = '#1e293b';
        const w = this.canvas.width;
        const h = this.canvas.height;
        for (let x = 0; x < w; x += this.gridSpacing) {
            for (let y = 0; y < h; y += this.gridSpacing) {
                // Solo dibujar puntos
                this.ctx.fillRect(x - 0.75, y - 0.75, 1.5, 1.5);
            }
        }
    }

    drawWires() {
        // Dibujar cables básicos (base gris/azul profundo)
        this.ctx.lineWidth = 3;
        this.ctx.lineCap = 'round';
        this.ctx.shadowBlur = 0;

        for (const wire of this.circuit.wires) {
            const x1 = wire.x1 * this.gridSpacing;
            const y1 = wire.y1 * this.gridSpacing;
            const x2 = wire.x2 * this.gridSpacing;
            const y2 = wire.y2 * this.gridSpacing;

            this.ctx.strokeStyle = '#475569';
            this.ctx.beginPath();
            this.ctx.moveTo(x1, y1);
            this.ctx.lineTo(x2, y2);
            this.ctx.stroke();

            // Dibujar flujo de corriente animado
            const current = this.wireCurrents[wire.key()] || 0;
            if (Math.abs(current) > 1e-4) {
                this.drawCurrentParticles(x1, y1, x2, y2, current);
            }
        }
    }

    drawCurrentParticles(x1, y1, x2, y2, current) {
        // Velocidad proporcional a la corriente, con un máximo para no ser excesivo
        const speed = Math.max(0.5, Math.min(Math.abs(current) * 2, 5));
        const absCurrent = Math.abs(current);
        const direction = Math.sign(current); // 1 significa de (x1,y1) a (x2,y2), -1 opuesto

        const dx = x2 - x1;
        const dy = y2 - y1;
        const len = Math.sqrt(dx * dx + dy * dy);

        // Dirección de flujo de corriente
        const startX = direction > 0 ? x1 : x2;
        const startY = direction > 0 ? y1 : y2;
        const endX = direction > 0 ? x2 : x1;
        const endY = direction > 0 ? y2 : y1;

        const ux = (endX - startX) / len;
        const uy = (endY - startY) / len;

        // Dibujar partículas brillantes
        this.ctx.save();
        this.ctx.shadowColor = '#10b981'; // Verde neón para corriente
        this.ctx.shadowBlur = 8;
        this.ctx.fillStyle = '#34d399';

        // Distancia entre partículas
        const step = 40; 
        const offset = (this.animationTime * speed * 25) % step;

        for (let d = offset; d < len; d += step) {
            const px = startX + ux * d;
            const py = startY + uy * d;
            
            // Dibujar círculo brillante
            this.ctx.beginPath();
            // El radio es ligeramente proporcional al logaritmo de la corriente
            const r = Math.max(2, Math.min(3.5, 1.5 + Math.log10(absCurrent * 1000 + 1)));
            this.ctx.arc(px, py, r, 0, Math.PI * 2);
            this.ctx.fill();
        }
        this.ctx.restore();
    }

    drawComponent(comp) {
        const x = comp.x * this.gridSpacing;
        const y = comp.y * this.gridSpacing;
        const dir = comp.direction;
        const isH = dir === 'R' || dir === 'L' || dir === 'H';
        const isV = dir === 'D' || dir === 'U' || dir === 'V';
        const isHovered = this.hoveredComponent === comp;
        const isSelected = this.selectedComponent === comp;

        this.ctx.save();
        this.ctx.lineWidth = 3.5;
        this.ctx.lineCap = 'round';
        this.ctx.lineJoin = 'round';

        // Resaltar si está seleccionado o en hover
        if (isSelected) {
            this.ctx.shadowColor = '#3b82f6'; // Azul de selección
            this.ctx.shadowBlur = 12;
        } else if (isHovered) {
            this.ctx.shadowColor = '#64748b';
            this.ctx.shadowBlur = 8;
        } else {
            this.ctx.shadowBlur = 0;
        }

        // Definir color de dibujo según tipo
        let compColor = '#94a3b8'; // Neutro por defecto
        if (comp.type === 'resistor') compColor = '#f59e0b';       // Ámbar
        else if (comp.type === 'voltage_source') compColor = '#3b82f6'; // Azul eléctrico
        else if (comp.type === 'current_source') compColor = '#10b981'; // Verde
        else if (comp.type === 'ground') compColor = '#06b6d4';         // Cyan

        this.ctx.strokeStyle = compColor;
        this.ctx.fillStyle = '#0f172a'; // Fondo de componentes rellenos

        const size = 4 * this.gridSpacing; // Longitud del componente (80px)

        // Dibujar líneas de terminales a los lados
        this.ctx.beginPath();
        if (comp.type !== 'ground') {
            if (isH) {
                // Izquierda y derecha
                this.ctx.moveTo(x, y);
                this.ctx.lineTo(x + this.gridSpacing, y);
                this.ctx.moveTo(x + size - this.gridSpacing, y);
                this.ctx.lineTo(x + size, y);
            } else {
                // Arriba y abajo
                this.ctx.moveTo(x, y);
                this.ctx.lineTo(x, y + this.gridSpacing);
                this.ctx.moveTo(x, y + size - this.gridSpacing);
                this.ctx.lineTo(x, y + size);
            }
            this.ctx.stroke();
        }

        // Dibujar el cuerpo del componente en el centro
        const cx = isH ? x + size / 2 : x;
        const cy = isH ? y : y + size / 2;

        this.ctx.shadowBlur = (isSelected || isHovered) ? this.ctx.shadowBlur : 4;
        this.ctx.shadowColor = compColor;

        if (comp.type === 'resistor') {
            // Símbolo de resistencia: Rectángulo moderno (IEC) o Zigzag (ANSI)
            // Usamos un rectángulo redondeado con estilo de cristal neón
            const rw = isH ? 40 : 16;
            const rh = isH ? 16 : 40;
            this.ctx.beginPath();
            this.ctx.rect(cx - rw / 2, cy - rh / 2, rw, rh);
            this.ctx.fill();
            this.ctx.stroke();

            // Dibujar lineas internas para que parezca una resistencia
            this.ctx.beginPath();
            if (isH) {
                this.ctx.moveTo(cx - 10, cy - 8);
                this.ctx.lineTo(cx - 10, cy + 8);
                this.ctx.moveTo(cx, cy - 8);
                this.ctx.lineTo(cx, cy + 8);
                this.ctx.moveTo(cx + 10, cy - 8);
                this.ctx.lineTo(cx + 10, cy + 8);
            } else {
                this.ctx.moveTo(cx - 8, cy - 10);
                this.ctx.lineTo(cx + 8, cy - 10);
                this.ctx.moveTo(cx - 8, cy);
                this.ctx.lineTo(cx + 8, cy);
                this.ctx.moveTo(cx - 8, cy + 10);
                this.ctx.lineTo(cx + 8, cy + 10);
            }
            this.ctx.strokeStyle = '#475569';
            this.ctx.lineWidth = 2;
            this.ctx.stroke();

        } else if (comp.type === 'voltage_source') {
            // Círculo para fuente de voltaje
            const r = 18;
            this.ctx.beginPath();
            this.ctx.arc(cx, cy, r, 0, Math.PI * 2);
            this.ctx.fill();
            this.ctx.stroke();

            // Dibujar '+' y '-' indicando polaridad según dirección
            this.ctx.font = 'bold 16px monospace';
            this.ctx.fillStyle = compColor;
            this.ctx.textAlign = 'center';
            this.ctx.textBaseline = 'middle';

            if (dir === 'R' || dir === 'H') {
                // Izquierda es (+), derecha (-)
                this.ctx.fillText('+', cx - 9, cy);
                this.ctx.fillText('-', cx + 9, cy - 1);
            } else if (dir === 'L') {
                // Derecha es (+), izquierda (-) (inverso)
                this.ctx.fillText('+', cx + 9, cy);
                this.ctx.fillText('-', cx - 9, cy - 1);
            } else if (dir === 'D' || dir === 'V') {
                // Arriba es (+), abajo (-)
                this.ctx.fillText('+', cx, cy - 9);
                this.ctx.fillText('-', cx, cy + 7);
            } else if (dir === 'U') {
                // Abajo es (+), arriba (-) (inverso)
                this.ctx.fillText('+', cx, cy + 7);
                this.ctx.fillText('-', cx, cy - 9);
            }

        } else if (comp.type === 'current_source') {
            // Círculo para fuente de corriente
            const r = 18;
            this.ctx.beginPath();
            this.ctx.arc(cx, cy, r, 0, Math.PI * 2);
            this.ctx.fill();
            this.ctx.stroke();

            // Dibujar flecha indicando sentido
            this.ctx.strokeStyle = compColor;
            this.ctx.lineWidth = 2.5;
            this.ctx.beginPath();
            if (dir === 'R' || dir === 'H') {
                // Flecha apunta a la izquierda (t2 -> t1, t1 izquierda)
                this.ctx.moveTo(cx + 8, cy);
                this.ctx.lineTo(cx - 8, cy);
                this.ctx.lineTo(cx - 4, cy - 4);
                this.ctx.moveTo(cx - 8, cy);
                this.ctx.lineTo(cx - 4, cy + 4);
            } else if (dir === 'L') {
                // Flecha apunta a la derecha (t2 -> t1, t1 derecha)
                this.ctx.moveTo(cx - 8, cy);
                this.ctx.lineTo(cx + 8, cy);
                this.ctx.lineTo(cx + 4, cy - 4);
                this.ctx.moveTo(cx + 8, cy);
                this.ctx.lineTo(cx + 4, cy + 4);
            } else if (dir === 'D' || dir === 'V') {
                // Flecha apunta hacia arriba (t2 -> t1, t1 arriba)
                this.ctx.moveTo(cx, cy + 8);
                this.ctx.lineTo(cx, cy - 8);
                this.ctx.lineTo(cx - 4, cy - 4);
                this.ctx.moveTo(cx, cy - 8);
                this.ctx.lineTo(cx + 4, cy - 4);
            } else if (dir === 'U') {
                // Flecha apunta hacia abajo (t2 -> t1, t1 abajo)
                this.ctx.moveTo(cx, cy - 8);
                this.ctx.lineTo(cx, cy + 8);
                this.ctx.lineTo(cx - 4, cy + 4);
                this.ctx.moveTo(cx, cy + 8);
                this.ctx.lineTo(cx + 4, cy + 4);
            }
            this.ctx.stroke();

        } else if (comp.type === 'ground') {
            // Símbolo de Tierra física
            this.ctx.shadowBlur = isHovered || isSelected ? this.ctx.shadowBlur : 2;
            this.ctx.strokeStyle = compColor;
            this.ctx.beginPath();
            // Línea vertical que baja de (x,y)
            this.ctx.moveTo(x, y);
            this.ctx.lineTo(x, y + 10);
            // Barra horizontal superior
            this.ctx.moveTo(x - 12, y + 10);
            this.ctx.lineTo(x + 12, y + 10);
            // Barra horizontal media
            this.ctx.moveTo(x - 8, y + 15);
            this.ctx.lineTo(x + 8, y + 15);
            // Barra horizontal inferior
            this.ctx.moveTo(x - 4, y + 20);
            this.ctx.lineTo(x + 4, y + 20);
            this.ctx.stroke();
        }

        // Dibujar etiqueta informativa (ID y Valor)
        this.ctx.shadowBlur = 0; // Quitar glow para texto
        this.ctx.fillStyle = '#cbd5e1';
        this.ctx.font = '12px "Outfit", sans-serif';
        this.ctx.textAlign = 'center';
        
        let textOffset = 22;
        if (comp.type === 'ground') {
            this.ctx.fillText(comp.id, x, y + 32);
        } else {
            if (isH) {
                this.ctx.fillText(comp.getLabel(), cx, cy - textOffset);
            } else {
                this.ctx.textAlign = 'left';
                this.ctx.fillText(comp.getLabel(), cx + textOffset, cy);
            }
        }

        // Mostrar corriente y voltaje calculados en tiempo real si el circuito está resuelto
        if (this.solvedState && this.solvedState.success && comp.type !== 'ground') {
            const res = this.solvedState.componentResults[comp.id];
            if (res) {
                this.ctx.font = 'bold 11px monospace';
                this.ctx.fillStyle = '#34d399'; // Verde para corrientes
                const txtI = `${res.current.toFixed(3)} A`;
                const txtV = `${res.voltage.toFixed(2)} V`;
                
                if (isH) {
                    this.ctx.textAlign = 'center';
                    this.ctx.fillText(`${txtV} | ${txtI}`, cx, cy + textOffset + 4);
                } else {
                    this.ctx.textAlign = 'left';
                    this.ctx.fillText(txtV, cx + textOffset, cy + 12);
                    this.ctx.fillText(txtI, cx + textOffset, cy + 24);
                }
            }
        }

        this.ctx.restore();
    }

    drawOverlayGuides() {
        if (!this.isMouseDown) return;

        this.ctx.save();
        if (this.mode === 'wire') {
            // Dibujar cable guía (linea segmentada)
            const x1 = this.dragStart.x * this.gridSpacing;
            const y1 = this.dragStart.y * this.gridSpacing;
            const x2 = this.dragEnd.x * this.gridSpacing;
            const y2 = this.dragEnd.y * this.gridSpacing;

            this.ctx.strokeStyle = '#3b82f6';
            this.ctx.lineWidth = 2.5;
            this.ctx.setLineDash([5, 5]);

            // Dibujar guías en ángulo recto
            this.ctx.beginPath();
            if (Math.abs(x2 - x1) > Math.abs(y2 - y1)) {
                this.ctx.moveTo(x1, y1);
                this.ctx.lineTo(x2, y1);
                this.ctx.lineTo(x2, y2);
            } else {
                this.ctx.moveTo(x1, y1);
                this.ctx.lineTo(x1, y2);
                this.ctx.lineTo(x2, y2);
            }
            this.ctx.stroke();
        }
        this.ctx.restore();
    }

    drawTheveninSelection() {
        if (this.circuit.selectedTerminals.length === 0) return;

        this.ctx.save();
        this.ctx.lineWidth = 2.5;
        this.ctx.strokeStyle = '#22d3ee'; // Cyan brillante

        this.circuit.selectedTerminals.forEach((term, index) => {
            const tx = term.x * this.gridSpacing;
            const ty = term.y * this.gridSpacing;

            // Círculo exterior pulsante
            const pulse = 10 + Math.sin(this.animationTime * 3) * 4;
            this.ctx.beginPath();
            this.ctx.arc(tx, ty, pulse, 0, Math.PI * 2);
            this.ctx.stroke();

            // Círculo central
            this.ctx.fillStyle = '#22d3ee';
            this.ctx.beginPath();
            this.ctx.arc(tx, ty, 4, 0, Math.PI * 2);
            this.ctx.fill();

            // Etiqueta A o B
            this.ctx.fillStyle = '#0f172a';
            this.ctx.font = 'bold 11px sans-serif';
            this.ctx.textAlign = 'center';
            this.ctx.textBaseline = 'middle';
            
            this.ctx.fillStyle = '#22d3ee';
            this.ctx.font = 'bold 14px "Outfit", sans-serif';
            this.ctx.fillText(index === 0 ? 'A' : 'B', tx + 14, ty - 14);
        });
        this.ctx.restore();
    }

    drawNodeHighlight(nodeRep) {
        // Resaltar todos los cables y terminales que correspondan a este nodo eléctrico
        const dsu = this.solvedState.dsu;
        
        this.ctx.save();
        this.ctx.strokeStyle = 'rgba(234, 179, 8, 0.4)'; // Amarillo translúcido
        this.ctx.lineWidth = 10;
        this.ctx.lineCap = 'round';
        this.ctx.lineJoin = 'round';
        this.ctx.shadowBlur = 15;
        this.ctx.shadowColor = '#eab308';

        this.ctx.beginPath();
        // 1. Recorrer cables del nodo
        for (const wire of this.circuit.wires) {
            const p1 = `${wire.x1},${wire.y1}`;
            if (dsu.find(p1) === nodeRep) {
                this.ctx.moveTo(wire.x1 * this.gridSpacing, wire.y1 * this.gridSpacing);
                this.ctx.lineTo(wire.x2 * this.gridSpacing, wire.y2 * this.gridSpacing);
            }
        }
        this.ctx.stroke();

        // 2. Dibujar puntos brillantes en los extremos/terminales del nodo
        this.ctx.fillStyle = '#facc15'; // Amarillo neón
        this.ctx.shadowBlur = 10;
        
        // Reunir puntos únicos de este nodo
        const nodePoints = new Set();
        for (const key of Object.keys(dsu.parent)) {
            if (dsu.find(key) === nodeRep) {
                nodePoints.add(key);
            }
        }

        for (const pStr of nodePoints) {
            const coords = pStr.split(',').map(Number);
            this.ctx.beginPath();
            this.ctx.arc(coords[0] * this.gridSpacing, coords[1] * this.gridSpacing, 5, 0, Math.PI * 2);
            this.ctx.fill();
        }

        this.ctx.restore();
    }

    drawLoopHighlight(loop) {
        // Resaltar los componentes del lazo cerrado
        this.ctx.save();
        this.ctx.strokeStyle = 'rgba(168, 85, 247, 0.4)'; // Morado translúcido
        this.ctx.lineWidth = 12;
        this.ctx.lineCap = 'round';
        this.ctx.lineJoin = 'round';
        this.ctx.shadowBlur = 15;
        this.ctx.shadowColor = '#a855f7';

        this.ctx.beginPath();
        for (const step of loop.steps) {
            const comp = this.circuit.components.find(c => c.id === step.componentId);
            if (!comp) continue;

            const x = comp.x * this.gridSpacing;
            const y = comp.y * this.gridSpacing;
            const len = 4 * this.gridSpacing;

            if (comp.direction === 'H') {
                this.ctx.moveTo(x, y);
                this.ctx.lineTo(x + len, y);
            } else {
                this.ctx.moveTo(x, y);
                this.ctx.lineTo(x, y + len);
            }
        }
        this.ctx.stroke();
        this.ctx.restore();
    }
}

if (typeof module !== 'undefined') {
    module.exports = { CircuitCanvas };
}
