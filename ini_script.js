// --- CONFIGURACIÓN GENERAL ---
const palabraClaveBase = "DEACTIVATE.MODULE/"; 
const tiempoTotalEspera = 10; 
const MAX_ERRORES_FASE_6 = 3; 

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

// Variables de estado de Twitch
let canalTwitchActual = "";
let modoPruebaTwitch = false;
let twitchMonitoreoActivo = false;
let intervaloCheckTwitch = null;
let twitchSocket = null;

// Variables de estado del juego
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
const twitchConfigWindow = document.getElementById('twitch-config-window');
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
}

// --- CONFIGURACIÓN Y ACTIVACIÓN DE TWITCH DESDE LA APP ---
function abrirConfigTwitch() {
    twitchConfigWindow.style.display = 'block';
    traerAlFrente(twitchConfigWindow);
    const input = document.getElementById('twitch-url-input');
    setTimeout(() => input.focus(), 50);
}

function cerrarConfigTwitch() {
    twitchConfigWindow.style.display = 'none';
}

function extraerCanalTwitch(entrada) {
    let texto = entrada.trim();
    if (!texto) return "";
    try {
        if (texto.includes("twitch.tv/")) {
            if (!texto.startsWith("http://") && !texto.startsWith("https://")) {
                texto = "https://" + texto;
            }
            const url = new URL(texto);
            const partes = url.pathname.split("/").filter(Boolean);
            if (partes.length > 0) {
                return partes[0].toLowerCase().replace(/[^a-z0-9_]/g, "");
            }
        }
    } catch (e) {
        // Si no es una URL válida, se limpia como nombre de canal
    }
    return texto.replace(/^@/, "").toLowerCase().replace(/[^a-z0-9_]/g, "");
}

function actualizarEstadoTwitch(texto) {
    const statusEl = document.getElementById('twitch-config-status');
    if (statusEl) statusEl.textContent = `Estado: ${texto}`;
}

async function activarTwitchDesdeApp() {
    const entrada = document.getElementById('twitch-url-input').value;
    const modoPrueba = document.getElementById('twitch-test-mode').checked;
    const canal = extraerCanalTwitch(entrada);

    if (!canal) {
        actualizarEstadoTwitch("Introduce un enlace o nombre de canal válido.");
        return;
    }

    canalTwitchActual = canal;
    modoPruebaTwitch = modoPrueba;
    twitchMonitoreoActivo = true;

    if (intervaloCheckTwitch) {
        clearInterval(intervaloCheckTwitch);
        intervaloCheckTwitch = null;
    }

    if (modoPruebaTwitch) {
        actualizarEstadoTwitch(`Modo prueba activado para "${canalTwitchActual}".`);
        abrirVentanaTwitch(canalTwitchActual, true);
        return;
    }

    actualizarEstadoTwitch(`Comprobando si "${canalTwitchActual}" está en directo...`);
    await comprobarDirectoTwitch();

    intervaloCheckTwitch = setInterval(() => {
        if (twitchMonitoreoActivo && twitchWindow.style.display !== 'flex') {
            comprobarDirectoTwitch();
        }
    }, 30000);
}

function desactivarTwitch() {
    twitchMonitoreoActivo = false;
    if (intervaloCheckTwitch) {
        clearInterval(intervaloCheckTwitch);
        intervaloCheckTwitch = null;
    }
    cerrarVentanaTwitch();
    actualizarEstadoTwitch("Inactivo.");
}

async function comprobarDirectoTwitch() {
    if (!canalTwitchActual || !twitchMonitoreoActivo) return;

    try {
        const respuesta = await fetch(`https://decapi.me/twitch/uptime/${encodeURIComponent(canalTwitchActual)}`);
        const texto = (await respuesta.text()).toLowerCase();

        if (respuesta.ok && !texto.includes("offline") && !texto.includes("error") && !texto.includes("no user")) {
            actualizarEstadoTwitch(`"${canalTwitchActual}" está EN DIRECTO. Chat abierto.`);
            abrirVentanaTwitch(canalTwitchActual, false);
        } else {
            actualizarEstadoTwitch(`"${canalTwitchActual}" está offline. Esperando directo (o activa Modo prueba).`);
        }
    } catch (error) {
        actualizarEstadoTwitch("No se pudo verificar si está en directo. Usa el Modo prueba para abrirlo.");
    }
}

function abrirVentanaTwitch(canal, esPrueba) {
    const chatContainer = document.getElementById('twitch-chat-container');

    // Cerrar cualquier conexión WebSocket anterior
    if (twitchSocket) {
        twitchSocket.close();
        twitchSocket = null;
    }
    chatContainer.innerHTML = "";

    const etiqueta = esPrueba ? "MODO PRUEBA" : "EN DIRECTO";
    document.getElementById('twitch-window-title').textContent = `Twitch Chat - ${canal} (${etiqueta})`;

    // Fija la ventana en el lado derecho de la pantalla siempre que se activa
    twitchWindow.style.transform = 'none';
    twitchWindow.style.left = 'auto';
    twitchWindow.style.right = '10px';
    twitchWindow.style.top = '10px';
    twitchWindow.style.display = 'flex';
    traerAlFrente(twitchWindow);

    // Si está en GitHub Pages o servidor local (http/https), usa el chat oficial de Twitch
    if (window.location.protocol === 'http:' || window.location.protocol === 'https:') {
        const dominioActual = window.location.hostname;
        const iframe = document.createElement('iframe');
        iframe.src = `https://www.twitch.tv/embed/${encodeURIComponent(canal)}/chat?parent=${encodeURIComponent(dominioActual)}&darkpopout`;
        iframe.className = 'twitch-iframe';
        chatContainer.appendChild(iframe);
    } else {
        // Si abres index.html directamente desde tu carpeta (file://), Twitch bloquea iframes.
        // Conectamos al chat real en vivo por WebSocket para que funcione igual.
        iniciarChatWebSocketLocal(canal, esPrueba, chatContainer);
    }
}

function iniciarChatWebSocketLocal(canal, esPrueba, contenedor) {
    const banner = document.createElement('div');
    banner.className = 'local-chat-banner';
    banner.innerHTML = `
        <span>Chat en vivo (modo local)</span>
        ${esPrueba ? '<button class="local-chat-test-btn" id="btn-simular-chat">Simular msg</button>' : ''}
    `;

    const listaMensajes = document.createElement('div');
    listaMensajes.className = 'local-chat-messages';

    contenedor.appendChild(banner);
    contenedor.appendChild(listaMensajes);

    function agregarSistema(texto) {
        const div = document.createElement('div');
        div.className = 'local-chat-system';
        div.textContent = texto;
        listaMensajes.appendChild(div);
        listaMensajes.scrollTop = listaMensajes.scrollHeight;
    }

    function agregarMensaje(usuario, color, mensaje) {
        const linea = document.createElement('div');
        linea.className = 'local-chat-line';

        const spanUser = document.createElement('span');
        spanUser.className = 'local-chat-user';
        spanUser.style.color = color || '#bf94ff';
        spanUser.textContent = `${usuario}:`;

        const spanMsg = document.createElement('span');
        spanMsg.textContent = mensaje;

        linea.appendChild(spanUser);
        linea.appendChild(spanMsg);
        listaMensajes.appendChild(linea);
        listaMensajes.scrollTop = listaMensajes.scrollHeight;
    }

    if (esPrueba) {
        const btnSim = banner.querySelector('#btn-simular-chat');
        const ejemplos = [
            ["ViewerXP", "#00ff7f", "¡Cuidado con los errores de la fase 6!"],
            ["Hacker99", "#ff6b6b", "Parece que el sistema se está cayendo..."],
            ["Mod_Bot", "#9146ff", "Conexión de prueba recibida correctamente."]
        ];
        btnSim.addEventListener('click', () => {
            const rnd = ejemplos[Math.floor(Math.random() * ejemplos.length)];
            agregarMensaje(rnd[0], rnd[1], rnd[2]);
        });
    }

    agregarSistema(`Conectando al chat de #${canal}...`);

    try {
        const ws = new WebSocket("wss://irc-ws.chat.twitch.tv:443");
        twitchSocket = ws;

        ws.onopen = () => {
            ws.send("CAP REQ :twitch.tv/tags");
            ws.send("PASS SCHMOOPIIE");
            ws.send(`NICK justinfan${Math.floor(10000 + Math.random() * 89999)}`);
            ws.send(`JOIN #${canal}`);
            agregarSistema(`Conectado a #${canal}. En GitHub Pages cargará el chat oficial completo.`);
        };

        ws.onmessage = (event) => {
            const lineas = event.data.split("\r\n");
            lineas.forEach(linea => {
                if (linea.startsWith("PING")) {
                    ws.send("PONG :tmi.twitch.tv");
                    return;
                }
                if (linea.includes("PRIVMSG")) {
                    const matchColor = linea.match(/color=(#[0-9A-Fa-f]{6})/);
                    const matchName = linea.match(/display-name=([^;]+)/);
                    const matchMsg = linea.match(/PRIVMSG #[^\s]+ :(.*)/);

                    if (matchMsg) {
                        const color = matchColor ? matchColor[1] : "#bf94ff";
                        const nombre = (matchName && matchName[1]) ? matchName[1] : "Usuario";
                        agregarMensaje(nombre, color, matchMsg[1]);
                    }
                }
            });
        };

        ws.onerror = () => {
            agregarSistema("Error de conexión al chat de Twitch.");
        };
    } catch (err) {
        agregarSistema("No se pudo iniciar la conexión WebSocket.");
    }
}

function cerrarVentanaTwitch() {
    twitchWindow.style.display = 'none';
    if (twitchSocket) {
        twitchSocket.close();
        twitchSocket = null;
    }
    document.getElementById('twitch-chat-container').innerHTML = "";
}

// Permite activar con Enter dentro del campo del enlace de Twitch
document.getElementById('twitch-url-input').addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
        e.preventDefault();
        activarTwitchDesdeApp();
    }
});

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

    // No interferir cuando el usuario escribe o pega en la configuración de Twitch
    if (event.target.id === 'twitch-url-input') return;

    if (!juegoActivo) return;

    // Retroceder de fase: Ctrl + Z
    if (event.ctrlKey && event.key.toLowerCase() === 'z') {
        event.preventDefault(); 
        retrocederFase();
        return;
    }

    // Avanzar de fase: Ctrl + Y
    if (event.ctrlKey && event.key.toLowerCase() === 'y') {
        event.preventDefault(); 
        avanzarFase();
        return;
    }

    // No capturar teclas para la terminal si se escribe dentro de un minijuego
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
    
    if (modoCritico) tiempoBase = 2500;

    let randomOffset = Math.random() * 2000;
    let tiempoParaError = tiempoBase + randomOffset;

    generadorErroresTimeout = setTimeout(() => {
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

window.rechazarCierreMinijuego = function(errorDiv) {
    errorDiv.classList.remove('shake-error');
    void errorDiv.offsetWidth;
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
            <button class="error-ok-btn simon-replay-btn">Iniciar patrón</button>
            <span class="minigame-status">Pulsa "Iniciar patrón" para comenzar.</span>
        </div>
    `;

    const botones = errorDiv.querySelectorAll('.simon-btn');
    const replayBtn = errorDiv.querySelector('.simon-replay-btn');
    const statusEl = errorDiv.querySelector('.minigame-status');
    const longitudSecuencia = 3;
    const secuencia = [];
    for (let i = 0; i < longitudSecuencia; i++) {
        secuencia.push(Math.floor(Math.random() * 4));
    }

    let iniciado = false;
    let reproduciendo = false;
    let completado = false;
    let indiceUsuario = 0;
    let timeoutsActivos = [];

    function limpiarTimeouts() {
        timeoutsActivos.forEach(id => clearTimeout(id));
        timeoutsActivos = [];
        botones.forEach(b => b.classList.remove('lit'));
    }

    function iluminarBoton(id, duracion = 300) {
        const btn = botones[id];
        if (!btn) return;
        btn.classList.add('lit');
        const t = setTimeout(() => btn.classList.remove('lit'), duracion);
        timeoutsActivos.push(t);
    }

    function reproducirSecuencia() {
        if (!errorDiv.isConnected || completado) return;
        limpiarTimeouts();

        iniciado = true;
        reproduciendo = true;
        indiceUsuario = 0;
        replayBtn.disabled = true;
        replayBtn.textContent = "Reproduciendo...";
        statusEl.style.color = "#990000";
        statusEl.textContent = "Observa la secuencia...";

        secuencia.forEach((colorId, i) => {
            const tPaso = setTimeout(() => {
                if (!errorDiv.isConnected) return;
                iluminarBoton(colorId, 320);

                if (i === secuencia.length - 1) {
                    const tFin = setTimeout(() => {
                        if (!errorDiv.isConnected) return;
                        reproduciendo = false;
                        replayBtn.disabled = false;
                        replayBtn.textContent = "Repetir patrón";
                        statusEl.textContent = "¡Tu turno! Repítela.";
                    }, 380);
                    timeoutsActivos.push(tFin);
                }
            }, 350 + (i * 550));
            timeoutsActivos.push(tPaso);
        });
    }

    replayBtn.addEventListener('click', () => {
        if (reproduciendo || completado) return;
        reproducirSecuencia();
    });

    botones.forEach(btn => {
        btn.addEventListener('click', () => {
            if (!iniciado || reproduciendo || completado) return;
            const id = Number(btn.dataset.id);
            iluminarBoton(id, 200);

            if (id === secuencia[indiceUsuario]) {
                indiceUsuario++;
                if (indiceUsuario === secuencia.length) {
                    completado = true;
                    reproduciendo = true;
                    replayBtn.disabled = true;
                    statusEl.style.color = "#007700";
                    statusEl.textContent = "¡Secuencia restaurada!";
                    setTimeout(() => cerrarError(errorDiv), 250);
                }
            } else {
                indiceUsuario = 0;
                statusEl.textContent = "¡Error! Repitiendo patrón...";
                reproduciendo = true;
                replayBtn.disabled = true;
                const tErr = setTimeout(reproducirSecuencia, 700);
                timeoutsActivos.push(tErr);
            }
        });
    });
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

// MINIJUEGO 3: CALIBRAR SEÑAL
function construirMinijuegoBarra(errorDiv) {
    let zonaInicio = 20 + Math.floor(Math.random() * 50);
    const zonaAncho = 22;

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
    const velocidad = 2.6;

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