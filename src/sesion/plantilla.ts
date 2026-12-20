// Pantallas de la tele y del móvil. Es la misma en la página principal y en /1/ a /4/:
// cada una solo cambia en qué escena empieza.

import { iconoRol } from './iconos.ts';

export const plantilla = /* html */ `
<!-- En un ordenador que abre una batalla directamente se elige qué es -->
<div id="elegir" hidden>
  <div class="grande">🎲</div>
  <b id="elegirTitulo"></b>
  <button id="btnSoyTele">📺 Esta pantalla es la tele</button>
  <button id="btnSoyJugador" class="secundario">📱 Unirme como jugador</button>
</div>

<!-- ===== Tele ===== -->
<div id="tele" hidden>
  <canvas id="lienzo" hidden></canvas>
  <section id="inicio">
    <h1>🎲 El tablero de María</h1>
    <div class="cols">
      <div id="qrGrande" class="qr">Preparando…</div>
      <div class="texto">
        <p class="paso"><b>1.</b> Escanead este QR con el móvil para uniros y elegid quién es la protagonista.</p>
        <p class="paso tenue">📶 Mejor con todos los móviles en la misma wifi que la tele: con datos móviles puede ir con retraso.</p>
        <p class="paso"><b>2.</b> ⭐ Protagonista: cuando el cómic lo diga, escanea su QR y la tele irá sola a la batalla.</p>
        <p id="avisoHost" class="tenue" hidden>Esta pantalla hace de tele: déjala encendida y con esta página delante.</p>
        <div id="checks">
          <b>🎬 ¡Asegúrate de que todo está listo!</b>
          <ul>
            <li id="chkCamaras"><span>🎥</span> ¡Cámaras! <small>Pantalla completa</small></li>
            <li id="chkLuces"><span>💡</span> ¡Luces! <small>Tele conectada</small></li>
            <li id="chkSonido"><span>🔊</span> ¡Sonido! <small>Pulsa una tecla o haz clic aquí</small></li>
            <li id="chkAccion"><span>🎬</span> ¡Acción! <small>La protagonista está lista</small></li>
          </ul>
          <p id="todoListo" hidden>✅ ¡Todo listo! La protagonista ya puede empezar el cómic.</p>
        </div>
        <ul id="jugadores"></ul>
        <p id="metricas" class="tenue"></p>
        <p id="url" class="tenue"></p>
        <p id="estado" class="tenue">Conectando…</p>
        <p id="aviso"></p>
      </div>
    </div>
  </section>
  <section id="cartel" hidden></section>
  <section id="lectura" hidden>
    <div class="libro">📖</div>
    <h1 id="lecturaTitulo"></h1>
    <p id="lecturaTexto"></p>
  </section>
  <div id="victoria" hidden><b>🎉 ¡Batalla superada!</b><span>⭐ La protagonista pulsa «Continuar» en su móvil (o Intro en la tele)</span></div>
  <section id="reglas" hidden>
    <h1 id="reglasTitulo"></h1>
    <div class="cols">
      <div class="rol prota"><h2>⭐ La protagonista</h2><ul id="reglasProta"></ul></div>
      <div class="rol ayuda"><h2>🤝 Los ayudantes</h2><ul id="reglasAyuda"></ul></div>
    </div>
    <p id="reglasNotas"></p>
    <div id="reglasQuien"></div>
    <div id="reglasJugar"></div>
    <p class="pulsad">Pulsad «Jugar» en vuestro móvil cuando lo tengáis claro</p>
  </section>
  <video id="cineVideo" hidden playsinline preload="auto"></video>
  <aside id="esquina" hidden><div id="qrEsquina" class="qr"></div><b id="codigoEsquina"></b><span id="cuantos"></span><small class="version-qr">v ${__VERSION__}</small></aside>
  <button id="btnPantalla">⛶ Pulsa cualquier tecla para pantalla completa y sonido</button>
  <div id="ajustes" hidden></div>
  <button id="btnAjustesTele" class="btn-ajustes" title="Ajustes (sonido)">⚙️</button>
  <div id="ajustesTele" class="panel-ajustes" hidden></div>
  <div id="pistaTele" hidden></div>
  <div id="panelTele" hidden><h2 id="panelTeleTitulo"></h2><div id="panelTeleCuerpo" class="panel"></div></div>
</div>

<!-- ===== Móvil ===== -->
<div id="movil" hidden>
  <button id="btnAjustesMovil" class="btn-ajustes" title="Ajustes">⚙️</button>
  <div id="ajustesMovil" class="panel-ajustes" hidden></div>
  <div id="avisoRed" hidden><span>🌐 Vas por <b>datos móviles</b>: puede ir con retraso. Para jugar bien, conectaos todos a la <b>misma wifi que la tele</b>.</span><button id="avisoRedCerrar" aria-label="Cerrar aviso">✕</button></div>
  <div id="entrar" hidden>
    <div class="grande">🎲</div>
    <b>¡Únete al tablero de María!</b>
    <input id="nombre" placeholder="Tu nombre" maxlength="14" autocomplete="off" />
    <label class="codigoTitulo" for="codigo">Código de la tele</label>
    <div class="codigoCajas">
      <input id="codigo" maxlength="6" autocomplete="one-time-code" autocapitalize="characters" spellcheck="false" aria-label="Código de la tele" />
      <span></span><span></span><span></span><span></span><span></span><span></span>
    </div>
    <button id="btnEscanearTele" class="secundario">📷 Escanear el QR de la tele</button>
    <small id="codigoAyuda" class="tenue">El código sale en la tele, debajo del QR.</small>
    <small id="consejoWifi" class="tenue">📶 Mejor conectado a la misma wifi que la tele: con datos móviles puede ir con retraso.</small>
    <button id="btnUnirme">Unirme</button>
    <a id="soyTele" href="?tele">📺 ¿Esta pantalla es la tele? Ábrela aquí</a>
  </div>
  <div id="rolElegir" hidden>
    <b id="rolSaludo"></b>
    <button id="btnProta">${iconoRol('protagonista')} Protagonista<small id="protaNota"></small></button>
    <button id="btnAyudante">${iconoRol('ayudante')} Ayudante<small>Ayuda a la protagonista a resolver los acertijos</small></button>
    <button id="btnMaster">${iconoRol('master')} Máster<small id="masterNota">Quien organiza: ve las soluciones, da las pistas y lo controla todo</small></button>
  </div>
  <div id="espera" hidden>
    <div id="esperaRol"></div>
    <p id="esperaTexto"></p>
    <ul id="misReglas" hidden></ul>
    <button id="btnJugar" hidden>▶ Jugar</button>
    <button id="btnJugarYa" class="secundario" hidden>⏭ Empezar sin esperar a todos</button>
    <button id="btnContinuar" hidden>▶ Continuar</button>
    <div id="accionesProta" hidden>
      <button id="btnEmpezarComic">▶ Empezar el cómic</button>
      <button id="btnEscanear">📷 Escanear QR del cómic</button>
      <button id="btnSaltar">⏭ Saltar animación</button>
      <button id="btnTerminar">✔ Terminar batalla (prueba)</button>
    </div>
    <div id="elegirBatalla" hidden>
      <p class="tenue">O elige a mano a dónde va la tele:</p>
      <button data-b="0">🏠</button><button data-b="1">1</button><button data-b="2">2</button><button data-b="3">3</button><button data-b="4">4</button>
    </div>
    <button id="cambiarRol" class="enlace">Cambiar de rol</button>
    <button id="cambiarNombre" class="enlace">Cambiar de nombre o de tele</button>
  </div>
  <div id="escaner" hidden>
    <video id="escanerVideo" playsinline muted></video>
    <div class="marco"></div>
    <p id="escanerTexto">Apunta al QR del cómic</p>
    <button id="btnCerrarEscaner">✕ Cerrar</button>
  </div>
  <div id="mandoEscape" hidden>
    <header><div id="rotulo">…</div><div id="fichas"></div></header>
    <div id="avisoMovil"></div>
    <div id="mandoMaria" hidden>
      <div id="joystick"><div id="mandoBase"><div id="mandoBola"></div></div><span>Arrastra para mover a María<br>✋ Toca para mirar lo que tiene delante</span></div>
      <div id="cruceta" hidden>
        <p>🌊 En el agua: casilla a casilla</p>
        <button data-d="arriba" aria-label="Hacia el fondo">▲</button>
        <button data-d="izquierda" aria-label="Izquierda">◀</button>
        <button data-d="derecha" aria-label="Derecha">▶</button>
        <button data-d="abajo" aria-label="Hacia delante">▼</button>
      </div>
      <button id="btnResolver" hidden>✔ Resolver (prueba)</button>
      <details id="ocultosMaria" hidden open><summary>🔎 Lo que has encontrado</summary><div class="ocultos"></div></details>
      <details id="pistasMaria" hidden><summary>💡 Pistas</summary><ul class="pistas"></ul></details>
    </div>
    <div id="panelMovil" hidden>
      <header><b id="panelTitulo"></b><button id="btnCerrarPanel">✕ Cerrar</button></header>
      <div id="panelCuerpo" class="panel"></div>
      <button id="btnResolverPanel">✔ Resolver (prueba)</button>
    </div>
    <div id="mandoAyuda" hidden>
      <p class="tenue">Mira la tele y ayuda a María hablando. Cuando toque algo escondido, puede que te llegue aquí: solo lo tienes tú. ¡Cuéntaselo!</p>
      <div id="ocultosAyuda" class="ocultos"></div>
      <ul id="misPistas" class="pistas"></ul>
      <p id="pistaAyuda" hidden></p>
    </div>
    <div id="mandoMaster" hidden>
      <div id="masterEstado"></div>
      <label class="masterPara">Dar pistas a <select id="masterPara"></select></label>
      <div id="masterPistaTele" hidden></div>
      <div id="masterAcertijos"></div>
      <div class="masterLibre"><input id="masterTexto" placeholder="Mensaje o pista a tu manera" maxlength="200" /><button id="masterEnviar">Enviar</button></div>
      <div class="masterSalas"><b>Ir a la habitación</b>
        <button data-sala="roja">🟥</button><button data-sala="azul">🟦</button><button data-sala="verde">🟩</button><button data-sala="amarilla">🟨</button>
      </div>
      <button id="masterReiniciar">↺ Reiniciar la partida (números nuevos)</button>
      <button id="masterTerminar">✔ Terminar la batalla</button>
      <p id="masterAviso" hidden></p>
    </div>
  </div>
  <div id="mandoLluvia" hidden>
    <header><div id="lluviaRotulo">…</div><div id="lluviaPuntos"></div></header>
    <div id="lluviaMaria" hidden>
      <div id="mandoCarro">
        <div data-d="-1"><b>◀</b><span>Mantén para ir a la izquierda</span></div>
        <div data-d="1"><b>▶</b><span>Mantén para ir a la derecha</span></div>
      </div>
    </div>
    <div id="lluviaAyuda" hidden>
      <p id="ayudaColor"></p>
      <canvas id="campoAyuda"></canvas>
    </div>
  </div>
  <div id="mandoJuntos" hidden>
    <header><div id="juntosRotulo">…</div><div id="juntosQuien"></div></header>
    <span id="juntosEco"></span>
    <p id="juntosPista"></p>
    <div id="juntosMando">
      <div id="juntosPad"><div data-d="-1"><b>◀</b></div><div data-d="1"><b>▶</b></div></div>
      <button id="juntosSaltar"><b>⤒</b>Saltar</button>
    </div>
    <button id="juntosCambiar" hidden></button>
    <button id="juntosReiniciar" class="enlace" hidden>↺ Empezar el nivel otra vez</button>
  </div>
  <div id="mandoClicker" hidden>
    <header><div id="clickRotulo">…</div><span id="clickDinero"></span><span id="clickEco"></span></header>
    <div id="clickVida"><div id="clickVidaHueco"><div id="clickVidaRelleno"></div></div></div>
    <div id="clickMandoLucha">
      <div id="clickLucha">
        <button id="clickMaster" aria-label="Golpear al Máster"><img alt="" draggable="false"><div id="clickNumeros"></div></button>
        <p class="tenue">Pulsa el botón: golpea cada vez que vuelve a salir</p>
      </div>
      <div id="clickStats"></div>
      <button id="clickAbrirTienda" hidden></button>
      <div id="clickTienda" hidden></div>
    </div>
    <div id="clickOferta" hidden><h2 id="clickOfertaTitulo"></h2><div id="clickOfertaCartas"></div><button id="clickConfirmar" hidden></button></div>
    <div id="clickFin" hidden><div id="clickFinTexto"></div></div>
    <div id="clickCartasMias"></div>
  </div>
</div>
`;
