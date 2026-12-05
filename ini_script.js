// --- CONFIGURACIÓN GENERAL ---
const palabraClaveBase = "DEACTIVATE.MODULE/"; 
const tiempoTotalEspera = 300; 

// --- CONFIGURACIÓN DE TWITCH ---
const CANAL_TWITCH = "tu_usuario_de_twitch"; // Pon aquí el nombre del canal en minúsculas
const FORZAR_CHAT_TWITCH = false; // Ponlo en true para probar la ventana aunque no esté en directo

// --- CONFIGURACIÓN DE MINIJUEGOS (FASE 6) ---
const MAX_ERRORES_FASE_6 = 3; // Límite de minijuegos abiertos al mismo tiempo en la fase final

// --- CONFIGURACIÓN DE LOS DOCUMENTOS DE TEXTO ---
const documentosData = {
    0: {
        nombreArchivo: "Leeme_0.txt",
        imagen: "img/doc_img_0.png",
        textoArribaDerecha: "CLASIFICACIÓN: CONFIDENCIAL\nFECHA: 01/11/2026\nAUTOR: Admin",
        textoAbajo: "Aquí pones el texto inferior del archivo inicial que ya está en el escritorio antes de empezar."
    },
    1: {
        nombreArchivo: "Fase_1.txt",
        imagen: "img/doc_img_1.png",
        textoArribaDerecha: "REGISTRO #01\nESTADO: Iniciando brecha\nSECTOR: A-01",
        textoAbajo: "Aquí pones el texto inferior del documento que se genera en la Fase 1."
    },
    2: {
        nombreArchivo: "Fase_2.txt",
        imagen: "img/doc_img_2.png",
        textoArribaDerecha: "REGISTRO #02\nESTADO: En progreso\nSECTOR: B-04",
        textoAbajo: "Aquí pones el texto inferior del documento que se genera en la Fase 2."
    },
    3: {
        nombreArchivo: "Fase_3.txt",
        imagen: "img/doc_img_3.png",
        textoArribaDerecha: "REGISTRO #03\nESTADO: Alerta media\nSECTOR: C-09",
        textoAbajo: "Aquí pones el texto inferior del documento que se genera en la Fase 3."
    },
    4: {
        nombreArchivo: "Fase_4.txt",
        imagen: "img/doc_img_4.png",
        textoArribaDerecha: "REGISTRO #04\nESTADO: Peligro\nSECTOR: D-12",
        textoAbajo: "Aquí pones el texto inferior del documento que se genera en la Fase 4."
    },
    5: {
        nombreArchivo: "Fase_5.txt",
        imagen: "img/doc_img_5.png",
        textoArribaDerecha: "REGISTRO #05\nESTADO: Crítico\nSECTOR: E-99",
        textoAbajo: "Aquí pones el texto inferior del documento que se genera en la Fase 5."
    },
    6: {
        nombreArchivo: "Fase_6.txt",
        imagen: "img/doc_img_6.png",
        textoArribaDerecha: "REGISTRO FINAL\nESTADO: COLAPSO\nSECTOR: NÚCLEO",
        textoAbajo: "Aquí pones el texto inferior del documento que se genera en la Fase 6."
    }
};

let archivosGenerados = new Set([0]); 
let twitchYaAbierto = false;
let intervaloCheckTwitch = null;

let faseActual = 1;
const totalFases = 6;
let juegoActivo = false;
let esperando = false; 
let comandoActual = "";
let comandoRequerido = "";
let tiempoRestante = 0; 
let sistemaIniciado = false; 
let modoCritico = false; 

let erroresActivos = 0;
let temporizadorInterval;
let generadorErroresTimeout;

const gameWindow = document.getElementById('game-window');
const twitchWindow = document.getElementById('twitch-window');
const docsContainer = document.getElementById('docs-container');
const iconsContainer = document.getElementById('icons-container');
const terminalOutput = document.getElementById('terminal-output');
const errorContainer = document.getElementById('error-container');
const bootScreen = document.getElementById('boot-screen');
const desktop = document.getElementById('desktop');
const taskbar = document.getElementById('taskbar');
const flashEffect = document.getElementById('flash-effect');

document.getElementById('nombre-doc-0').textContent = documentosData[0].nombreArchivo;

// --- INICIO DE SESIÓN ---
function iniciarSesion() {
    if (sistemaIniciado) return; 
    sistemaIniciado = true;
    bootScreen.style.opacity = '0';
    desktop.style.display = 'block';
    taskbar.style.display = 'flex'; 
    setTimeout(() => {
        bootScreen.style.display = 'none';
    }, 1000);

    // Comprueba si el canal de Twitch está en directo al entrar al escritorio
    comprobarDirectoTwitch();
    // Sigue comprobando cada 60 segundos por si inicia directo más tarde
    intervaloCheckTwitch = setInterval(() => {
        if (!twitchYaAbierto) comprobarDirectoTwitch();
    }, 60000);
}

// --- DETECCIÓN DE DIRECTO Y CHAT DE TWITCH ---
async function comprobarDirectoTwitch() {
    if (twitchYaAbierto || !CANAL_TWITCH || CANAL_TWITCH === "tu_usuario_de_twitch") return;

    try {
        let estaEnDirecto = FORZAR_CHAT_TWITCH;

        if (!estaEnDirecto) {
            const respuesta = await fetch(`https://decapi.me/twitch/uptime/${encodeURIComponent(CANAL_TWITCH)}`);
            const texto = (await respuesta.text()).toLowerCase();

            // Si está offline o el canal no existe, decapi devuelve "offline" o "error"
            if (respuesta.ok && !texto.includes("offline") && !texto.includes("error") && !texto.includes("no user")) {
                estaEnDirecto = true;
            }
        }

        if (estaEnDirecto) {
            twitchYaAbierto = true;
            abrirVentanaTwitch();
        }
    } catch (error) {
        console.warn("No se pudo comprobar el estado de Twitch:", error);
    }
}

function abrirVentanaTwitch() {
    const chatContainer = document.getElementById('twitch-chat-container');
    const dominioActual = window.location.hostname || "localhost";

    document.getElementById('twitch-window-title').textContent = `Twitch Chat - ${CANAL_TWITCH} (EN DIRECTO)`;

    if (!chatContainer.querySelector('iframe')) {
        const iframe = document.createElement('iframe');
        iframe.src = `https://www.twitch.tv/embed/${encodeURIComponent(CANAL_TWITCH)}/chat?parent=${dominioActual}&darkpopout`;
        iframe.className = 'twitch-iframe';
        chatContainer.appendChild(iframe);
    }

    twitchWindow.style.display = 'flex';
    traerAlFrente(twitchWindow);
}

function cerrarVentanaTwitch() {
    twitchWindow.style.display = 'none';
}

// --- SISTEMA DE DOCUMENTOS EN VENTANAS ÚNICAS ---
function crearIconoDocumento(idFase) {
    if (archivosGenerados.has(idFase) || !documentosData[idFase]) return;
    archivosGenerados.add(idFase);

    const nuevoIcono = document.createElement('div');
    nuevoIcono.className = 'desktop-icon';
    nuevoIcono.ondblclick = () => abrirDocumento(idFase);

    nuevoIcono.innerHTML = `
        <div class="icon-img-placeholder txt-icon"></div>
        <span>${documentosData[idFase].nombreArchivo}</span>
    `;

    iconsContainer.appendChild(nuevoIcono);
}

function abrirDocumento(idDoc) {
    const data = documentosData[idDoc];
    if (!data) return;

    let ventanaExistente = document.getElementById(`doc-window-${idDoc}`);
    if (ventanaExistente) {
        ventanaExistente.style.display = 'block';
        traerAlFrente(ventanaExistente);
        return;
    }

    const nuevaVentana = document.createElement('div');
    nuevaVentana.id = `doc-window-${idDoc}`;
    nuevaVentana.className = 'window doc-window';

    const posX = Math.min(120 + (idDoc * 35), window.innerWidth - 540);
    const posY = Math.min(60 + (idDoc * 35), window.innerHeight - 460);
    nuevaVentana.style.left = `${Math.max(20, posX)}px`;
    nuevaVentana.style.top = `${Math.max(20, posY)}px`;

    nuevaVentana.innerHTML = `
        <div class="title-bar">
            <span class="title-text">Bloc de notas - ${data.nombreArchivo}</span>
            <button class="close-btn" onclick="cerrarDocumento(${idDoc})">X</button>
        </div>
        <div class="doc-content">
            <div class="doc-top-section">
                <img src="${data.imagen}" alt="Imagen del documento" class="doc-image">
                <div class="doc-text-top-right"></div>
            </div>
            <div class="doc-text-bottom-section"></div>
        </div>
    `;

    nuevaVentana.querySelector('.doc-text-top-right').textContent = data.textoArribaDerecha;
    nuevaVentana.querySelector('.doc-text-bottom-section').textContent = data.textoAbajo;

    docsContainer.appendChild(nuevaVentana);
    traerAlFrente(nuevaVentana);
}

window.cerrarDocumento = function(idDoc) {
    const ventana = document.getElementById(`doc-window-${idDoc}`);
    if (ventana) {
        ventana.remove();
    }
};

// --- SISTEMA DE CAPAS (Z-INDEX) Y ARRASTRE DE VENTANAS ---
let ventanaArrastrada = null;
let offsetX = 0;
let offsetY = 0;
let contadorZIndex = 100;

function traerAlFrente(elemento) {
    if (!elemento) return;
    
    document.querySelectorAll('.window, .error-window').forEach(v => {
        v.classList.remove('active-window');
    });

    contadorZIndex++;
    elemento.style.zIndex = contadorZIndex;
    elemento.classList.add('active-window');
}

document.addEventListener('mousedown', function(e) {
    const ventanaClicada = e.target.closest('.window, .error-window');
    if (ventanaClicada) {
        traerAlFrente(ventanaClicada);
    }

    const barraTitulo = e.target.closest('.title-bar, .error-title-bar');
    if (!barraTitulo || e.target.closest('button')) return;

    ventanaArrastrada = barraTitulo.parentElement;
    document.body.classList.add('dragging-window');

    const rect = ventanaArrastrada.getBoundingClientRect();

    ventanaArrastrada.style.transform = 'none';
    ventanaArrastrada.style.right = 'auto';
    ventanaArrastrada.style.left = rect.left + 'px';
    ventanaArrastrada.style.top = rect.top + 'px';

    offsetX = e.clientX - rect.left;
    offsetY = e.clientY - rect.top;
});

document.addEventListener('mousemove', function(e) {
    if (!ventanaArrastrada) return;

    let nuevaX = e.clientX - offsetX;
    let nuevaY = e.clientY - offsetY;

    const alturaTaskbar = taskbar.offsetHeight || 30;
    const barraTitulo = ventanaArrastrada.querySelector('.title-bar, .error-title-bar');
    const alturaBarra = barraTitulo ? barraTitulo.offsetHeight : 30;

    const maxX = window.innerWidth - 80;
    const maxY = window.innerHeight - alturaTaskbar - alturaBarra;

    nuevaX = Math.max(0, Math.min(nuevaX, maxX));
    nuevaY = Math.max(0, Math.min(nuevaY, maxY));

    ventanaArrastrada.style.left = `${nuevaX}px`;
    ventanaArrastrada.style.top = `${nuevaY}px`;
});

document.addEventListener('mouseup', function() {
    ventanaArrastrada = null;
    document.body.classList.remove('dragging-window');
});

// --- LÓGICA DEL JUEGO ---
function generarCodigoHex() {
    const chars = '0123456789ABCDEF';
    let code = '';
    for (let i = 0; i < 3; i++) {
        code += chars[Math.floor(Math.random() * chars.length)] + chars[Math.floor(Math.random() * chars.length)];
        if (i < 2) code += '-';
    }
    return palabraClaveBase + code;
}

function openWindow() {
    gameWindow.style.display = 'block';
    traerAlFrente(gameWindow);
    if (!juegoActivo) {
        juegoActivo = true;
        iniciarFase(1);
    }
}

function closeWindow() {
    gameWindow.style.display = 'none';
    juegoActivo = false;
    terminalOutput.innerHTML = "";
    limpiarTodo();
    document.body.classList.remove('hacked-desktop');
    modoCritico = false;
}

function iniciarFase(fase) {
    faseActual = fase;
    esperando = false;
    comandoActual = "";
    comandoRequerido = generarCodigoHex();
    tiempoRestante = tiempoTotalEspera;
    erroresActivos = 0;
    errorContainer.innerHTML = ""; 
    
    modoCritico = false;
    document.body.classList.remove('hacked-desktop');

    crearIconoDocumento(faseActual);
    actualizarTerminal();
}

document.addEventListener('keydown', function(event) {
    if (!sistemaIniciado) return; 
    if (!juegoActivo) return;

    if (event.ctrlKey && event.key.toLowerCase() === 'z') {
        event.preventDefault(); 
        retrocederFase();
        return;
    }

    // No capturar teclas para la terminal si se está escribiendo dentro de un minijuego
    if (event.target.tagName === 'INPUT') return;

    if (esperando || erroresActivos > 0) return; 

    if (event.key === 'Enter') {
        event.preventDefault();
        procesarComando();
    } 
    else if (event.key === 'Backspace') {
        event.preventDefault();
        comandoActual = comandoActual.slice(0, -1);
        actualizarTerminal();
    } 
    else if (event.key.length === 1 && !event.ctrlKey && !event.altKey) {
        comandoActual += event.key.toUpperCase(); 
        actualizarTerminal();
    }
});

function actualizarTerminal(mensajeExtra = "") {
    let mensajeVulnerabilidad = modoCritico ? "¡PELIGRO: SISTEMA CRÍTICO!" : "SE HA DETECTADO UNA VULNERABILIDAD.";
    let estadoErrores = erroresActivos > 0 ? `\n[!] ALERTA: ${mensajeVulnerabilidad} SISTEMA BLOQUEADO.\n` : "";
    
    let cabecera = `=== SISTEMA CENTRAL ===\nFASE ${faseActual} DE ${totalFases}\nCódigo Requerido: '${comandoRequerido}'\n${mensajeExtra}${estadoErrores}\n`;
    
    let prompt = "";
    if (!esperando) {
        prompt = `C:\\User> ${comandoActual}<span class="blink">_</span>`;
    } else {
        prompt = `[ OK ] Código validado.\nEjecutando... Tiempo restante: ${tiempoRestante}s\n<span class="blink">_</span>`;
    }

    terminalOutput.innerHTML = cabecera + prompt;
}

function procesarComando() {
    const comandoIngresado = comandoActual.trim();
    comandoActual = ""; 

    if (comandoIngresado === comandoRequerido) {
        iniciarSecuencia();
    } else if (comandoIngresado !== "") {
        actualizarTerminal("\n[!] ERROR: Comando desconocido.\n");
    }
}

function iniciarSecuencia() {
    esperando = true;
    actualizarTerminal();
    
    if (faseActual === totalFases) {
        flashEffect.classList.add('flash-active');
        
        setTimeout(() => {
            document.body.classList.add('hacked-desktop');
            modoCritico = true;
            flashEffect.classList.remove('flash-active'); 
            
            temporizadorInterval = setInterval(ticTac, 1000);
            programarSiguienteError();
        }, 200);
    } else {
        temporizadorInterval = setInterval(ticTac, 1000);
        programarSiguienteError();
    }
}

function ticTac() {
    if (erroresActivos === 0) {
        tiempoRestante--;
        actualizarTerminal();

        if (tiempoRestante <= 0) {
            avanzarFase();
        }
    }
}

function programarSiguienteError() {
    if (!esperando) return;     
    let tiempoBase = 4000 - (faseActual * 550); 
    if (tiempoBase < 500) tiempoBase = 500; 
    
    // En la Fase 6 damos un pequeño margen extra porque los errores son minijuegos
    if (modoCritico) tiempoBase = 2500;

    let randomOffset = Math.random() * 2000;
    let tiempoParaError = tiempoBase + randomOffset;

    generadorErroresTimeout = setTimeout(() => {
        // Evita saturar la pantalla con demasiados minijuegos a la vez en Fase 6
        if (!modoCritico || erroresActivos < MAX_ERRORES_FASE_6) {
            generarError();
            new Audio('eff/eff_error_winXp.mp3').play().catch(() => {});
        }
        if (esperando) programarSiguienteError();
    }, tiempoParaError);
}

// --- GENERACIÓN DE ERRORES NORMALES Y MINIJUEGOS DE FASE 6 ---
function generarError() {
    erroresActivos++;
    actualizarTerminal(); 
    
    const errorDiv = document.createElement('div');
    errorDiv.className = 'error-window';

    if (modoCritico) {
        errorDiv.classList.add('critical', 'minigame-window');
        const maxX = Math.max(20, window.innerWidth - 320);
        const maxY = Math.max(20, window.innerHeight - 300);
        errorDiv.style.left = `${Math.floor(Math.random() * maxX)}px`;
        errorDiv.style.top = `${Math.floor(Math.random() * maxY)}px`;

        // Elige aleatoriamente uno de los 3 minijuegos
        const tipos = ['simon', 'codigo', 'barra'];
        const tipoElegido = tipos[Math.floor(Math.random() * tipos.length)];

        if (tipoElegido === 'simon') construirMinijuegoSimon(errorDiv);
        else if (tipoElegido === 'codigo') construirMinijuegoCodigo(errorDiv);
        else construirMinijuegoBarra(errorDiv);
    } else {
        const maxX = Math.max(20, window.innerWidth - 260);
        const maxY = Math.max(20, window.innerHeight - 180);
        errorDiv.style.left = `${Math.floor(Math.random() * maxX)}px`;
        errorDiv.style.top = `${Math.floor(Math.random() * maxY)}px`;

        const sector = Math.floor(Math.random() * 9999);
        errorDiv.innerHTML = `
            <div class="error-title-bar">
                <span class="error-title-text">Error Fatal</span>
                <button class="error-close-btn" onclick="cerrarError(this.parentElement.parentElement)">X</button>
            </div>
            <div class="error-content">
                <img src="img/img_error_Icon.png" style="width: 30px; height: 30px;">
                <span class="error-message">Violación de acceso en el sector 0x${sector}</span>
                <button class="error-ok-btn" onclick="cerrarError(this.parentElement.parentElement)">Aceptar</button>
            </div>
        `;
    }

    errorContainer.appendChild(errorDiv);
    traerAlFrente(errorDiv);
}

// Función auxiliar si el jugador intenta cerrar un minijuego con la X sin resolverlo
window.rechazarCierreMinijuego = function(errorDiv) {
    errorDiv.classList.remove('shake-error');
    void errorDiv.offsetWidth; // Reinicia la animación CSS
    errorDiv.classList.add('shake-error');
    const status = errorDiv.querySelector('.minigame-status');
    if (status) status.textContent = "¡Bloqueado! Resuelve el fallo para cerrar.";
};

// MINIJUEGO 1: SIMÓN DICE
function construirMinijuegoSimon(errorDiv) {
    errorDiv.innerHTML = `
        <div class="error-title-bar">
            <span class="error-title-text">¡SISTEMA COMPROMETIDO! - Secuencia</span>
            <button class="error-close-btn" onclick="rechazarCierreMinijuego(this.parentElement.parentElement)">X</button>
        </div>
        <div class="error-content">
            <div class="error-header-row">
                <img src="img/img_error_Icon_critical.png" style="width: 26px; height: 26px;">
                <span class="error-message">Repite la secuencia (Simón Dice)</span>
            </div>
            <div class="simon-grid">
                <button class="simon-btn simon-0" data-id="0"></button>
                <button class="simon-btn simon-1" data-id="1"></button>
                <button class="simon-btn simon-2" data-id="2"></button>
                <button class="simon-btn simon-3" data-id="3"></button>
            </div>
            <span class="minigame-status">Observa la secuencia...</span>
        </div>
    `;

    const botones = errorDiv.querySelectorAll('.simon-btn');
    const statusEl = errorDiv.querySelector('.minigame-status');
    const longitudSecuencia = 3; // Cambia a 4 si quieres más dificultad
    const secuencia = [];
    for (let i = 0; i < longitudSecuencia; i++) {
        secuencia.push(Math.floor(Math.random() * 4));
    }

    let reproduciendo = true;
    let indiceUsuario = 0;

    function iluminarBoton(id, duracion = 300) {
        const btn = botones[id];
        if (!btn) return;
        btn.classList.add('lit');
        setTimeout(() => btn.classList.remove('lit'), duracion);
    }

    function reproducirSecuencia() {
        if (!errorDiv.isConnected) return;
        reproduciendo = true;
        indiceUsuario = 0;
        statusEl.textContent = "Observa la secuencia...";

        secuencia.forEach((colorId, i) => {
            setTimeout(() => {
                if (!errorDiv.isConnected) return;
                iluminarBoton(colorId, 320);
                if (i === secuencia.length - 1) {
                    setTimeout(() => {
                        if (!errorDiv.isConnected) return;
                        reproduciendo = false;
                        statusEl.textContent = "¡Tu turno! Repítela.";
                    }, 380);
                }
            }, 500 + (i * 550));
        });
    }

    botones.forEach(btn => {
        btn.addEventListener('click', () => {
            if (reproduciendo) return;
            const id = Number(btn.dataset.id);
            iluminarBoton(id, 200);

            if (id === secuencia[indiceUsuario]) {
                indiceUsuario++;
                if (indiceUsuario === secuencia.length) {
                    reproduciendo = true;
                    statusEl.style.color = "#007700";
                    statusEl.textContent = "¡Secuencia restaurada!";
                    setTimeout(() => cerrarError(errorDiv), 250);
                }
            } else {
                statusEl.textContent = "¡Error! Repitiendo secuencia...";
                reproduciendo = true;
                setTimeout(reproducirSecuencia, 750);
            }
        });
    });

    reproducirSecuencia();
}

// MINIJUEGO 2: PONER UN CÓDIGO
function construirMinijuegoCodigo(errorDiv) {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let codigoObjetivo = '';
    for (let i = 0; i < 5; i++) {
        codigoObjetivo += chars[Math.floor(Math.random() * chars.length)];
    }

    errorDiv.innerHTML = `
        <div class="error-title-bar">
            <span class="error-title-text">¡SISTEMA COMPROMETIDO! - Anulación</span>
            <button class="error-close-btn" onclick="rechazarCierreMinijuego(this.parentElement.parentElement)">X</button>
        </div>
        <div class="error-content">
            <div class="error-header-row">
                <img src="img/img_error_Icon_critical.png" style="width: 26px; height: 26px;">
                <span class="error-message">Introduce el código de parche:</span>
            </div>
            <div class="code-display">${codigoObjetivo}</div>
            <input type="text" class="minigame-input" maxlength="5" placeholder="CÓDIGO" autocomplete="off">
            <button class="error-ok-btn">Desbloquear</button>
            <span class="minigame-status"></span>
        </div>
    `;

    const inputEl = errorDiv.querySelector('.minigame-input');
    const btnEl = errorDiv.querySelector('.error-ok-btn');
    const statusEl = errorDiv.querySelector('.minigame-status');

    function validarCodigo() {
        if (inputEl.value.trim().toUpperCase() === codigoObjetivo) {
            cerrarError(errorDiv);
        } else {
            statusEl.textContent = "Código incorrecto. Intenta de nuevo.";
            inputEl.value = "";
            inputEl.focus();
            errorDiv.classList.remove('shake-error');
            void errorDiv.offsetWidth;
            errorDiv.classList.add('shake-error');
        }
    }

    btnEl.addEventListener('click', validarCodigo);
    inputEl.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
            e.preventDefault();
            validarCodigo();
        }
    });
}

// MINIJUEGO 3: JUEGO RÁPIDO (CALIBRAR SEÑAL / BARRA EN MOVIMIENTO)
function construirMinijuegoBarra(errorDiv) {
    let zonaInicio = 20 + Math.floor(Math.random() * 50); // Entre 20% y 70%
    const zonaAncho = 22; // Ancho de la zona verde (%)

    errorDiv.innerHTML = `
        <div class="error-title-bar">
            <span class="error-title-text">¡SISTEMA COMPROMETIDO! - Señal</span>
            <button class="error-close-btn" onclick="rechazarCierreMinijuego(this.parentElement.parentElement)">X</button>
        </div>
        <div class="error-content">
            <div class="error-header-row">
                <img src="img/img_error_Icon_critical.png" style="width: 26px; height: 26px;">
                <span class="error-message">Detén la barra en la zona verde:</span>
            </div>
            <div class="timing-track">
                <div class="timing-zone" style="left: ${zonaInicio}%; width: ${zonaAncho}%;"></div>
                <div class="timing-cursor" style="left: 0%;"></div>
            </div>
            <button class="error-ok-btn">DETENER</button>
            <span class="minigame-status"></span>
        </div>
    `;

    const zoneEl = errorDiv.querySelector('.timing-zone');
    const cursorEl = errorDiv.querySelector('.timing-cursor');
    const btnEl = errorDiv.querySelector('.error-ok-btn');
    const statusEl = errorDiv.querySelector('.minigame-status');

    let posicion = 0;
    let direccion = 1;
    const velocidad = 2.6; // Velocidad de la barra

    const animInterval = setInterval(() => {
        if (!errorDiv.isConnected) {
            clearInterval(animInterval);
            return;
        }
        posicion += velocidad * direccion;
        if (posicion >= 96) {
            posicion = 96;
            direccion = -1;
        } else if (posicion <= 0) {
            posicion = 0;
            direccion = 1;
        }
        cursorEl.style.left = `${posicion}%`;
    }, 20);

    btnEl.addEventListener('click', () => {
        const centroCursor = posicion + 2;
        if (centroCursor >= zonaInicio && centroCursor <= (zonaInicio + zonaAncho)) {
            clearInterval(animInterval);
            statusEl.style.color = "#007700";
            statusEl.textContent = "¡Señal estabilizada!";
            setTimeout(() => cerrarError(errorDiv), 200);
        } else {
            statusEl.textContent = "¡Fallaste! Nueva frecuencia...";
            zonaInicio = 15 + Math.floor(Math.random() * 55);
            zoneEl.style.left = `${zonaInicio}%`;
        }
    });
}

window.cerrarError = function(elementoVentana) {
    if (!elementoVentana || !elementoVentana.isConnected) return;
    elementoVentana.remove();
    erroresActivos--;
    if (erroresActivos < 0) erroresActivos = 0;
    actualizarTerminal(); 
};

function avanzarFase() {
    limpiarTodo();
    
    if (faseActual >= totalFases) {
        terminalOutput.innerHTML = `=== SISTEMA CENTRAL ===\n\n***********************************\n* SISTEMA ESTABILIZADO            *\n* Amenaza eliminada.              *\n***********************************\n\nYa puedes cerrar la ventana.`;
        juegoActivo = false;
        
        document.body.classList.remove('hacked-desktop'); 
        modoCritico = false;
    } else {
        iniciarFase(faseActual + 1);
        actualizarTerminal("\n[ OK ] Sector estabilizado. Siguiente fase.\n");
    }
}

function retrocederFase() {
    if (faseActual > 1) {
        limpiarTodo(); 
        iniciarFase(faseActual - 1);
    }
}

function limpiarTodo() {
    clearInterval(temporizadorInterval);
    clearTimeout(generadorErroresTimeout);
    errorContainer.innerHTML = "";
    erroresActivos = 0;
    esperando = false; 
}