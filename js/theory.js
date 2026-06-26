/**
 * Contenido Teórico y Configuración de Circuitos Prediseñados (Presets)
 */

const TheoryContent = {
    ohm: {
        title: "Ley de Ohm",
        formula: "V = I \\cdot R",
        description: `
            <p>La Ley de Ohm es la ley fundamental de la electrodinámica. Establece que la diferencia de potencial (\(V\)) aplicada a través de un conductor es directamente proporcional a la intensidad de la corriente (\(I\)) que fluye por él, e inversamente proporcional a su resistencia (\(R\)).</p>
            <div class="theory-equation">
                $$I = \\frac{V}{R} \\quad \\text{o} \\quad R = \\frac{V}{I}$$
            </div>
            <h4>Parámetros:</h4>
            <ul>
                <li><strong>Voltaje (\(V\)):</strong> Expresado en Voltios (V), representa la fuerza motriz o presión eléctrica que empuja a los electrones.</li>
                <li><strong>Corriente (\(I\)):</strong> Expresada en Amperios (A), es el flujo físico de carga eléctrica por unidad de tiempo.</li>
                <li><strong>Resistencia (\(R\)):</strong> Expresada en Ohmios (\(\\Omega\)), indica la oposición al paso de la corriente.</li>
            </ul>
            <p class="tip-box">💡 <strong>Ejemplo en el simulador:</strong> Carga el preset <em>"Divisor de Voltaje"</em>. Verás que una fuente de \(10\\text{ V}\) en serie con dos resistencias de \(100\\ \\Omega\) (resistencia total de \(200\\ \\Omega\)) produce una corriente exacta de \(10\\text{ V} / 200\\ \\Omega = 0.05\\text{ A}\) (\(50\\text{ mA}\)).</p>
        `
    },
    kcl: {
        title: "Ley de Corrientes de Kirchhoff (LKI / KCL)",
        formula: "\\sum I_{\\text{entran}} = \\sum I_{\\text{salen}}",
        description: `
            <p>La Primera Ley de Kirchhoff, o Ley de Corrientes (KCL), se basa en la ley de la conservación de la carga eléctrica. Establece que en cualquier nodo (punto de unión) de un circuito eléctrico, la suma algebraica de las corrientes que entran es igual a la suma de las corrientes que salen.</p>
            <div class="theory-equation">
                $$\\sum_{k=1}^{n} I_k = 0$$
            </div>
            <p>Dicho de otra forma, la carga eléctrica no puede acumularse en un nodo: toda la corriente que entra debe salir.</p>
            <h4>Cómo visualizarlo en el simulador:</h4>
            <ol>
                <li>Coloca un circuito con múltiples ramas (ej. el preset <em>"Circuito de Dos Mallas"</em>).</li>
                <li>Haz clic en la pestaña <strong>"Leyes de Kirchhoff"</strong> en la barra lateral.</li>
                <li>Haz clic en el nodo central (donde se unen las tres resistencias en la parte superior).</li>
                <li>El simulador iluminará el nodo de color amarillo y desplegará una tabla con las corrientes de cada cable. Verás que la suma de corrientes entrantes equivale exactamente a la suma de corrientes salientes.</li>
            </ol>
        `
    },
    kvl: {
        title: "Ley de Voltajes de Kirchhoff (LKV / KVL)",
        formula: "\\sum V_{\\text{subidas}} = \\sum V_{\\text{caídas}}",
        description: `
            <p>La Segunda Ley de Kirchhoff, o Ley de Tensiones (KVL), se basa en la conservación de la energía en un campo eléctrico. Establece que la suma algebraica de las diferencias de potencial eléctrico (voltajes) alrededor de cualquier lazo cerrado (malla) en un circuito es igual a cero.</p>
            <div class="theory-equation">
                $$\\sum_{k=1}^{n} V_k = 0$$
            </div>
            <p>A medida que recorres una malla en un sentido constante, acumularás elevaciones de tensión (cuando pasas de - a + en una fuente) y caídas de tensión (al pasar a través de una resistencia en la dirección de la corriente).</p>
            <h4>Cómo visualizarlo en el simulador:</h4>
            <ol>
                <li>Carga el preset <em>"Circuito de Dos Mallas"</em>.</li>
                <li>Haz clic en la pestaña <strong>"Leyes de Kirchhoff"</strong> en la barra lateral.</li>
                <li>Bajo la sección "Lazos Cerrados (KVL)", selecciona uno de los lazos detectados (ej. Lazo 1).</li>
                <li>El simulador sombreará la trayectoria en color morado y mostrará el desglose de tensiones: las sumas de subidas de voltaje menos caídas resultarán en exactamente \(0\\text{ V}\).</li>
            </ol>
        `
    },
    thevenin: {
        title: "Teorema de Thévenin",
        formula: "V_{\\text{eq}} = V_{th}, \\quad R_{\\text{eq}} = R_{th}",
        description: `
            <p>El Teorema de Thévenin establece que cualquier circuito lineal de corriente directa de dos terminales (independientemente de qué tan complejo sea) puede reemplazarse por un circuito equivalente simplificado que consta únicamente de una fuente de voltaje (\(V_{th}\)) en serie con una sola resistencia (\(R_{th}\)).</p>
            <h4>Cálculo del Equivalente:</h4>
            <ul>
                <li><strong>Voltaje de Thévenin (\(V_{th}\)):</strong> Es el voltaje de circuito abierto medido entre las terminales de salida A y B.</li>
                <li><strong>Resistencia de Thévenin (\(R_{th}\)):</strong> Es la resistencia vista desde las terminales A y B si se desactivan todas las fuentes independientes (fuentes de voltaje reemplazadas por cortocircuitos/cables, fuentes de corriente reemplazadas por circuitos abiertos).</li>
            </ul>
            <h4>Pasos para usarlo en el simulador:</h4>
            <ol>
                <li>Carga el preset <em>"Teorema de Thévenin"</em>.</li>
                <li>Haz clic en el modo <strong>"Thévenin (A/B)"</strong> en la barra de herramientas.</li>
                <li>Haz clic en dos puntos diferentes de la rejilla para establecer las terminales de interés A y B.</li>
                <li>En la barra lateral se calcularán automáticamente \(V_{th}\) y \(R_{th}\) en tiempo real, dibujando además el esquema equivalente resultante al lado.</li>
                <li>¡Modifica valores de resistencias o fuentes manualmente y verás cómo el circuito equivalente se recalcula de inmediato de forma dinámica!</li>
            </ol>
        `
    }
};

const Presets = {
    voltage_divider: {
        name: "Divisor de Voltaje",
        description: "Circuito serie simple que reduce un voltaje de entrada utilizando dos resistencias.",
        components: [
            { id: "V1", type: "voltage_source", x: 4, y: 4, direction: "V", value: 10 },
            { id: "R1", type: "resistor", x: 12, y: 4, direction: "V", value: 100 },
            { id: "R2", type: "resistor", x: 12, y: 8, direction: "V", value: 100 },
            { id: "GND1", type: "ground", x: 4, y: 12 }
        ],
        wires: [
            { x1: 4, y1: 4, x2: 12, y2: 4 },   // Conexión superior
            { x1: 4, y1: 8, x2: 4, y2: 12 },   // Conexión GND fuente
            { x1: 12, y1: 12, x2: 4, y2: 12 }  // Conexión GND resistencias
        ],
        terminals: [
            { x: 12, y: 8 },
            { x: 12, y: 12 }
        ]
    },
    double_loop: {
        name: "Circuito de Dos Mallas",
        description: "Circuito con dos fuentes de voltaje independientes y tres resistencias para análisis de Kirchhoff complejo.",
        components: [
            { id: "V1", type: "voltage_source", x: 4, y: 4, direction: "V", value: 12 },
            { id: "R1", type: "resistor", x: 8, y: 4, direction: "H", value: 100 },
            { id: "R2", type: "resistor", x: 12, y: 4, direction: "V", value: 200 },
            { id: "R3", type: "resistor", x: 12, y: 4, direction: "H", value: 100 },
            { id: "V2", type: "voltage_source", x: 16, y: 4, direction: "V", value: 6 },
            { id: "GND1", type: "ground", x: 12, y: 8 }
        ],
        wires: [
            { x1: 4, y1: 4, x2: 8, y2: 4 },
            { x1: 4, y1: 8, x2: 12, y2: 8 },
            { x1: 16, y1: 8, x2: 12, y2: 8 }
        ],
        terminals: []
    },
    wheatstone_bridge: {
        name: "Puente de Wheatstone",
        description: "Un puente desequilibrado que demuestra corrientes cruzadas a través del resistor central.",
        components: [
            { id: "V1", type: "voltage_source", x: 4, y: 6, direction: "V", value: 10 },
            { id: "R1", type: "resistor", x: 8, y: 4, direction: "H", value: 100 },
            { id: "R2", type: "resistor", x: 12, y: 4, direction: "H", value: 100 },
            { id: "R3", type: "resistor", x: 8, y: 8, direction: "H", value: 100 },
            { id: "R4", type: "resistor", x: 12, y: 8, direction: "H", value: 150 }, // Desequilibrado
            { id: "R5", type: "resistor", x: 12, y: 4, direction: "V", value: 50 },  // Puente central
            { id: "GND1", type: "ground", x: 4, y: 10 }
        ],
        wires: [
            { x1: 4, y1: 6, x2: 8, y2: 6 },
            { x1: 8, y1: 6, x2: 8, y2: 4 },
            { x1: 8, y1: 6, x2: 8, y2: 8 },
            { x1: 16, y1: 4, x2: 16, y2: 6 },
            { x1: 16, y1: 8, x2: 16, y2: 6 },
            { x1: 16, y1: 6, x2: 18, y2: 6 },
            { x1: 18, y1: 6, x2: 18, y2: 10 },
            { x1: 18, y1: 10, x2: 4, y2: 10 }
        ],
        terminals: [
            { x: 12, y: 4 },
            { x: 12, y: 8 }
        ]
    },
    thevenin_demo: {
        name: "Teorema de Thévenin",
        description: "Circuito clásico de examen para encontrar su equivalente de Thévenin respecto a las terminales de salida A y B.",
        components: [
            { id: "V1", type: "voltage_source", x: 4, y: 4, direction: "V", value: 20 },
            { id: "R1", type: "resistor", x: 4, y: 4, direction: "H", value: 40 },
            { id: "R2", type: "resistor", x: 8, y: 4, direction: "V", value: 60 },
            { id: "R3", type: "resistor", x: 8, y: 4, direction: "H", value: 10 },
            { id: "GND1", type: "ground", x: 4, y: 8 }
        ],
        wires: [
            { x1: 4, y1: 8, x2: 8, y2: 8 }
        ],
        terminals: [
            { x: 12, y: 4 }, // Terminal A
            { x: 8, y: 8 }   // Terminal B (GND)
        ]
    }
};

if (typeof module !== 'undefined') {
    module.exports = { TheoryContent, Presets };
}
