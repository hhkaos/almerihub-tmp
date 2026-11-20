// AlmeriHub — el grafo de la portada.
//
// Dibuja el ecosistema y cuenta, en bucle, siete escenas: el problema (no se ve
// quién hay dentro de cada sitio), lo que aporta AlmeriHub (hacerlo visible) y
// lo que pasa después. El guion se edita en data/grafo.json; el build lo deja
// en el HTML y aquí solo se lee.
//
// LA IDEA QUE LO ORDENA TODO: AlmeriHub no es un nodo de este grafo. Nada apunta
// hacia él. Lo que hace es que aparezca lo que ya estaba ahí: en su escena
// salen más comunidades y más gente, escalonadas. Pintarlo como un círculo
// central al que todo se conecta sería el esquema de una organización paraguas,
// que es justo lo que el proyecto dice no ser (ver SPEC.md §5.5).
//
// Es decorativo: el canvas va aria-hidden y lo que cuenta la historia es el
// texto, que vive en el DOM. Sin JavaScript no se pinta nada y la portada
// funciona igual: por eso los controles llegan `hidden` y los destapa este
// módulo.

const GUION = JSON.parse(document.getElementById("guion-grafo")?.textContent ?? "null");
const lienzo = document.getElementById("lienzo");
if (GUION && lienzo) arrancar(GUION.escenas);

function arrancar(ESCENAS) {
const historia = document.getElementById("historia");
const barra = document.getElementById("barra");
const btnPlay = document.getElementById("play");
const icono = document.getElementById("icono-play");

const SIN_MOVIMIENTO = matchMedia("(prefers-reduced-motion: reduce)");

// La escena bisagra: la que explica qué hace AlmeriHub.
const REVELADO = ESCENAS.findIndex((e) => e.id === "revelado");
// La escena en la que la tímida entra acompañada. A partir de ahí ya está
// dentro, así que marca el antes y el después de su historia.
const ABIERTAS = ESCENAS.findIndex((e) => e.id === "abiertas");
// Lo que tarda cada nodo latente en salir detrás del anterior. Escalonar la
// aparición es lo que la hace legible: todo a la vez es un parpadeo.
const RETARDO_MS = 115;
// Cuánta gente se ve antes del tablón. El resto está dibujada desde el primer
// fotograma, esperando a que haya dónde verla.
const VISIBLES = 34;

// Los tonos son las variables CSS del sitio: el grafo usa exactamente los mismos
// colores que las tarjetas de comunidad, y cambia con el tema.
// `latente`: existe desde el principio, pero no se ve hasta la escena del
// tablón. No es que nazca entonces — es que hasta entonces no había dónde verla.
// `emergente`: esa sí se funda, y pasa en la última escena.
const BASE_COMUNIDADES = [
  { x: 0.2, y: 0.32, r: 15, tono: "--t-tech-meetup" },
  { x: 0.55, y: 0.17, r: 12.5, tono: "--t-hacklab" },
  { x: 0.82, y: 0.52, r: 13.5, tono: "--t-conference" },
  { x: 0.26, y: 0.82, r: 0, rFinal: 13, tono: "--t-persona", emergente: true },
  { x: 0.42, y: 0.63, r: 11, tono: "--t-hacklab", latente: true },
  { x: 0.71, y: 0.81, r: 11.5, tono: "--t-tech-meetup", latente: true },
];

// Generador con semilla: el grafo tiene que salir igual en cada carga; si no,
// una captura nunca coincide con la siguiente.
function azar(semilla) {
  let s = semilla;
  return () => ((s = (s * 1664525 + 1013904223) % 4294967296) / 4294967296);
}

class Grafo {
  constructor(canvas, { gente = 38 } = {}) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.escena = 0;
    this.tiempo = 0;
    this.pausado = false;
    this.arrastrando = null;

    const r = azar(20261120);

    this.comunidades = BASE_COMUNIDADES.map((c) => ({
      ...c,
      esComunidad: true,
      esForma: true,
      rActual: c.emergente || c.latente ? 0 : c.r,
      velo: 0,
      objVelo: 0,
      objR: c.emergente || c.latente ? 0 : c.r,
    }));

    // Dos iniciativas, y no son lo mismo: la primera ya existe y solo se ve
    // cuando hay tablón (la escena 03 dice "comunidades, personas e
    // iniciativas", así que las tres tienen que estar ahí). La segunda surge de
    // verdad, en la última escena, de gente de tres sitios distintos.
    this.proyectos = [
      { x: 0.11, y: 0.66, r: 0, objR: 0, rFinal: 8, tono: "--t-collaborative-group",
        latente: true, esForma: true },
      { x: 0.5, y: 0.5, r: 0, objR: 0, rFinal: 9, tono: "--t-collaborative-group",
        sigueEquipo: true, esForma: true },
    ];

    this.gente = Array.from({ length: gente }, (_, i) => {
      const x = 0.06 + r() * 0.88;
      const y = 0.08 + r() * 0.84;
      return {
        i, x, y, dx: x, dy: y,
        libreX: x, libreY: y,
        fase: r() * Math.PI * 2,
        com: null, com2: null, liga: null,
        fuerza: 0, fuerza2: 0, fuerzaLiga: 0,
        objFuerza: 0, objFuerza2: 0, objFuerzaLiga: 0,
        destaca: 0, objDestaca: 0,
        visible: 1, objVisible: 1,
        modo: "libre",
        k: 0, total: 7,
      };
    });

    // Reparto: ~55% pertenece a una comunidad; el resto, a ninguna. Que la gente
    // suelta se vea es parte del mensaje, no un hueco del dibujo.
    //
    // Y de toda la gente, la última tanda es `latente`: está desde el primer
    // fotograma y no se ve hasta la escena del tablón. Es lo que dice la escena
    // 01 —"hay más gente de la que parece"— y lo que la 03 cumple.
    this.gente.forEach((p, i) => {
      p.latente = i >= VISIBLES;
      if (p.latente) {
        // Las latentes reparten entre las dos comunidades que también salen
        // entonces y la gente suelta: si todas cayeran en comunidades, la
        // aparición contaría solo media historia.
        const n = i - VISIBLES;
        p.grupo = n % 3 === 2 ? null : 4 + (n % 2);
      } else {
        p.grupo = i % 9 < 5 ? i % 3 : null;
      }
    });

    this.puentes = this.gente.filter((p) => p.grupo !== null && !p.latente).slice(0, 6);
    this.puentes.forEach((p, k) => { p.grupo2 = (p.grupo + 1 + (k % 2)) % 3; });

    // Quien protagoniza una escena tiene que estar en pantalla antes del
    // tablón: la tímida se asoma en la 02, mucho antes de la aparición.
    const sueltas = this.gente.filter((p) => p.grupo === null && !p.latente);
    this.timida = sueltas[0];
    this.fundadora = sueltas[1];
    this.secuaces = sueltas.slice(2, 6);
    // Encuentros directos: gente que no pasa por ninguna comunidad.
    this.pareja = [sueltas[6], sueltas[7]];
    this.trio = [sueltas[8], sueltas[9], sueltas[10]].filter(Boolean);
    this.proyectos[1].equipo = [this.gente[2], this.gente[5], this.gente[8]];
    // Quien la monta no es "la gente que dinamiza comunidades": son personas
    // de sitios distintos, dos de ellas sin comunidad. Las comunidades llegan
    // después, apoyando, que es exactamente lo que cuenta la escena 07.
    this.proyectos[1].apoyos = [this.comunidades[0], this.comunidades[2]];
    // La iniciativa que ya existía se une a la gente suelta que tiene más
    // cerca. Suelta porque no se va a ninguna órbita: con gente de comunidad,
    // la línea de puntos acaba cruzando medio lienzo.
    const pr0 = this.proyectos[0];
    pr0.equipo = this.gente
      .filter((p) => p.grupo === null)
      .sort((a, b) => Math.hypot(a.libreX - pr0.x, a.libreY - pr0.y)
                    - Math.hypot(b.libreX - pr0.x, b.libreY - pr0.y))
      .slice(0, 3);

    // Quien recibe a la tímida en la escena 05: alguien que ya está dentro de
    // la primera comunidad. Y dos más de la misma, que son a quienes la
    // presenta una vez dentro.
    const dentro = this.gente.filter((p) => p.grupo === 0 && !p.latente);
    this.anfitriona = dentro[0];
    this.presentadas = dentro.slice(1, 3);

    // La cola de la aparición: comunidades primero —son el marco— y detrás la
    // gente. Cada una con su retardo, para que salgan escalonadas.
    this.latentes = [
      ...this.comunidades.filter((c) => c.latente),
      ...this.proyectos.filter((pr) => pr.latente),
      ...this.gente.filter((p) => p.latente),
    ];
    this.latentes.forEach((n, k) => {
      n.retardo = k * RETARDO_MS;
      if (n.esForma) n.rObjetivo = n.esComunidad ? n.r : n.rFinal;
    });
    // Cuándo se da por terminada: lo usa el arranque sin movimiento, que
    // compone la escena ya resuelta en vez de animarla.
    this.aparicionFin = this.latentes.length * RETARDO_MS + 700;

    this.aplicarEscena(0, true);
    this.escuchar();
  }

  medir() {
    const caja = this.canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.w = caja.width;
    this.h = caja.height;
    this.canvas.width = Math.round(this.w * dpr);
    this.canvas.height = Math.round(this.h * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  // Los colores salen de las variables CSS, leídas desde el propio canvas y no
  // desde la raíz: la banda nocturna del hero redefine esos mismos nombres con
  // otros valores, y así el grafo se adapta a dónde está sin saber nada de él.
  leerTonos() {
    const cs = getComputedStyle(this.canvas);
    const v = (n) => cs.getPropertyValue(n).trim();
    // Halo de los nodos. Solo lo enciende un fondo oscuro (--grafo-brillo: 1):
    // sobre fondo claro un glow no se ve y solo emborrona el trazo.
    this.brillo = parseFloat(v("--grafo-brillo")) || 0;
    this.tonos = {
      linea: v("--borde-fuerte"),
      apagado: v("--borde-fuerte"),
      persona: v("--texto-tenue"),
      almagra: v("--almagra"),
      rosa: v("--t-persona"),
    };
    this.comunidades.forEach((c) => { c.color = v(c.tono); });
    this.proyectos.forEach((pr) => { pr.color = v(pr.tono); });
  }

  /* ---------- guion ---------- */

  orbita(p, com) {
    const ang = (p.k / Math.max(p.total, 1)) * Math.PI * 2 + p.fase * 0.25;
    const rad = 0.085 + (p.k % 3) * 0.024;
    return { x: com.x + Math.cos(ang) * rad, y: com.y + Math.sin(ang) * rad * 1.1 };
  }

  aplicarEscena(n, instantaneo = false) {
    const id = ESCENAS[n].id;
    const cuenta = [0, 0, 0, 0, 0, 0];

    // Lo latente se ve a partir del tablón. EN su escena no: ahí sale
    // escalonado desde `paso()`, que es lo que se ve como aparición. Por eso
    // aquí es `>` y no `>=`.
    const yaSalio = n > REVELADO;

    for (const p of this.gente) {
      p.com = null; p.com2 = null; p.liga = null;
      p.objFuerza = 0; p.objFuerza2 = 0; p.objFuerzaLiga = 0;
      p.objDestaca = 0; p.objVisible = p.latente && !yaSalio ? 0 : 1;
      p.modo = "libre";
    }
    for (const c of this.comunidades) {
      c.objVelo = 0;
      c.objR = c.emergente || (c.latente && !yaSalio) ? 0 : c.r;
    }
    // La iniciativa que ya existía se ve a partir del tablón. La que surge,
    // solo en la última escena, y la pone esa escena.
    this.proyectos[0].objR = yaSalio ? this.proyectos[0].rFinal : 0;
    this.proyectos[1].objR = 0;

    // Todo el mundo con grupo, en su órbita. Es el estado de base.
    for (const p of this.gente) {
      if (p.grupo === null) continue;
      const com = this.comunidades[p.grupo];
      p.com = com;
      p.k = cuenta[p.grupo]++;
      p.modo = "orbita";
      p.objFuerza = 1;
    }

    // El nudo: la gente se mete dentro y deja de verse.
    if (id === "opacas") {
      for (const c of this.comunidades) {
        // Lo que todavía no se ve no puede cerrarse: esta escena es anterior
        // al tablón, así que las latentes siguen sin estar.
        if (c.emergente || (c.latente && !yaSalio)) continue;
        c.objVelo = 1;
        c.objR = c.r * 2.6;
      }
      for (const p of this.gente) {
        if (!p.com) continue;
        p.modo = "dentro";
        p.objVisible = 0;
        p.objFuerza = 0;
      }
      // La gente latente sigue sin verse, pero por otro motivo: no está dentro
      // de nada, es que todavía no hay dónde mirarla.
      this.timida.modo = "asomada";
      this.timida.objDestaca = 1;
    }

    // La historia de la tímida: se asoma (02), sigue fuera mientras se explica
    // el tablón y los puentes, y en la 05 entra —pero no sola: conoce a alguien
    // que ya está dentro y entran a la vez—. A partir de ahí se queda.
    if (n >= ABIERTAS) {
      const anf = this.anfitriona;
      this.timida.com = this.comunidades[0];
      this.timida.modo = "orbita";
      this.timida.objFuerza = 1;
      // Entra pegada a quien la acompaña, no en un hueco cualquiera: medio
      // puesto de separación en la misma órbita.
      this.timida.k = id === "abiertas" ? anf.k + 0.5 : 6;
      this.timida.objDestaca = id === "abiertas" ? 1 : 0.3;

      if (id === "abiertas") {
        // Quien ya está dentro sale al encuentro y vuelve; quien estaba fuera
        // hace el camino entero. Sin las dos mitades, la escena es "entra
        // alguien" en vez de "alguien la acompaña".
        anf.modo = "recibe";
        anf.invitada = this.timida;
        anf.objDestaca = 1;
        this.timida.modo = "acompanada";
        this.timida.guia = anf;
        // El vínculo entre las dos es de persona a persona, no de pertenencia:
        // por eso se dibuja con la línea de "entre personas".
        this.timida.liga = anf;
        this.timida.objFuerzaLiga = 1;
        // Y una vez dentro, la presenta. Los vínculos no se encienden aquí:
        // los enciende `paso()` cuando ya ha llegado, que es lo que hace que
        // se lea como una presentación y no como que ya se conocían.
        for (const p of this.presentadas) {
          p.liga = this.timida;
          p.objFuerzaLiga = 0;
          p.objDestaca = 0.55;
        }
      }
    }

    if (id === "puentes" || id === "directo" || id === "nuevas") {
      for (const p of this.puentes) {
        p.com = this.comunidades[p.grupo];
        p.com2 = this.comunidades[p.grupo2];
        p.modo = "entre";
        p.objFuerza = 1; p.objFuerza2 = 1;
        p.objDestaca = id === "puentes" ? 1 : 0.3;
      }
    }

    // Encuentros directos: sin comunidad de por medio y sin fundar ninguna.
    if (id === "directo" || id === "nuevas") {
      const [a, b] = this.pareja;
      if (a && b) {
        a.liga = b;
        a.objFuerzaLiga = 1;
        a.modo = "junto"; a.pareja = b;
        b.modo = "junto"; b.pareja = a;
        a.objDestaca = id === "directo" ? 1 : 0.35;
        b.objDestaca = a.objDestaca;
      }
      this.trio.forEach((p, k) => {
        p.modo = "corro";
        p.corro = this.trio;
        p.corroK = k;
        p.liga = this.trio[(k + 1) % this.trio.length];
        p.objFuerzaLiga = 1;
        p.objDestaca = id === "directo" ? 0.8 : 0.3;
      });
    }

    if (id === "nuevas") {
      const nueva = this.comunidades[3];
      nueva.objR = nueva.rFinal;
      this.fundadora.com = nueva;
      this.fundadora.k = 0; this.fundadora.total = 5;
      this.fundadora.modo = "orbita";
      this.fundadora.objFuerza = 1;
      this.fundadora.objDestaca = 1;
      this.secuaces.forEach((p, k) => {
        p.com = nueva; p.k = k + 1; p.total = 5;
        p.modo = "orbita"; p.objFuerza = 1; p.objDestaca = 0.5;
      });
      this.proyectos[1].objR = this.proyectos[1].rFinal;
      this.proyectos[1].equipo.forEach((p) => { p.objDestaca = Math.max(p.objDestaca, 0.8); });
    }

    if (instantaneo) {
      this.paso(0, true);
      for (const p of this.gente) {
        p.x = p.dx; p.y = p.dy;
        p.fuerza = p.objFuerza; p.fuerza2 = p.objFuerza2;
        p.fuerzaLiga = p.objFuerzaLiga;
        p.destaca = p.objDestaca; p.visible = p.objVisible;
      }
      for (const c of this.comunidades) { c.velo = c.objVelo; c.rActual = c.objR; }
      for (const pr of this.proyectos) pr.r = pr.objR;
    }
  }

  irA(n) {
    this.escena = (n + ESCENAS.length) % ESCENAS.length;
    this.tiempo = 0;
    this.soloUna = false;
    this.aplicarEscena(this.escena);
    this.onEscena?.(this.escena);
  }

  /* ---------- simulación ---------- */

  paso(dt, soloDestinos = false) {
    if (!soloDestinos && !this.pausado) {
      this.tiempo += dt;
      if (this.tiempo > ESCENAS[this.escena].dur) {
        if (this.soloUna) {
          // Se pidió ESTA escena, no el bucle entero: se ve entera y se para
          // al final, con todo compuesto. El reloj se queda donde acaba para
          // que lo que depende de él (la aparición de la 03) siga fuera.
          this.tiempo = ESCENAS[this.escena].dur;
          this.pausado = true;
          this.soloUna = false;
          this.onPausa?.();
        } else {
          this.irA(this.escena + 1);
        }
      }
    }

    // La aparición: en la escena del tablón, cada nodo latente sale cuando le
    // toca. Es AlmeriHub, y por eso no se dibuja como nodo: no es algo que se
    // añada al grafo, es que a partir de aquí se ve lo que ya había.
    if (this.escena === REVELADO) {
      for (const n of this.latentes) {
        const fuera = this.tiempo > n.retardo;
        if (n.esForma) n.objR = fuera ? n.rObjetivo : 0;
        else n.objVisible = fuera ? 1 : 0;
      }
    }

    // La presentación, en la escena 05: los vínculos salen cuando la pareja ya
    // ha llegado, no antes.
    if (ESCENAS[this.escena].id === "abiertas") {
      const dentro = this.tiempo > 2900 ? 1 : 0;
      for (const p of this.presentadas) p.objFuerzaLiga = dentro;
    }

    const pulso = this.tiempo / 1000;

    for (const p of this.gente) {
      if (p === this.arrastrando) continue;

      if (p.modo === "orbita" && p.com) {
        const t = this.orbita(p, p.com);
        p.dx = t.x; p.dy = t.y;
      } else if (p.modo === "entre" && p.com && p.com2) {
        const t = 0.5 + Math.sin(pulso * 0.7 + p.fase) * 0.16;
        p.dx = p.com.x + (p.com2.x - p.com.x) * t;
        p.dy = p.com.y + (p.com2.y - p.com.y) * t;
      } else if (p.modo === "recibe" && p.com && p.invitada) {
        // Sale de su órbita hacia quien espera fuera, y vuelve. Media escena
        // de ida y media de vuelta.
        const t = Math.min(this.tiempo / 2400, 1);
        const salida = Math.sin(t * Math.PI);
        const o = this.orbita(p, p.com);
        p.dx = o.x + (p.invitada.libreX - o.x) * 0.55 * salida;
        p.dy = o.y + (p.invitada.libreY - o.y) * 0.55 * salida;
      } else if (p.modo === "acompanada" && p.com) {
        // Hace el camino entero, y llega algo después de que la otra vuelva:
        // así se ve que entran a la vez y no que la empujan dentro.
        const t = Math.min(this.tiempo / 3200, 1);
        const o = this.orbita(p, p.com);
        p.dx = p.libreX + (o.x - p.libreX) * t;
        p.dy = p.libreY + (o.y - p.libreY) * t;
      } else if (p.modo === "dentro" && p.com) {
        p.dx = p.com.x + Math.cos(p.fase) * 0.012;
        p.dy = p.com.y + Math.sin(p.fase) * 0.012;
      } else if (p.modo === "asomada") {
        // Se acerca al borde y se vuelve. Dos veces por escena.
        const com = this.comunidades[0];
        const vaiven = (Math.sin(pulso * 1.5) + 1) / 2;
        const d = 0.3 - 0.13 * vaiven;
        p.dx = com.x + d * 0.75;
        p.dy = com.y + d * 1.15;
      } else if (p.modo === "junto" && p.pareja) {
        // Dos personas, a un palmo la una de la otra. Sin círculo alrededor.
        const medioX = (p.libreX + p.pareja.libreX) / 2;
        const medioY = (p.libreY + p.pareja.libreY) / 2;
        const lado = p.i < p.pareja.i ? -1 : 1;
        p.dx = medioX + lado * 0.045;
        p.dy = medioY + Math.sin(pulso * 0.6 + p.fase) * 0.012;
      } else if (p.modo === "corro" && p.corro) {
        const cx = p.corro.reduce((s, q) => s + q.libreX, 0) / p.corro.length;
        const cy = p.corro.reduce((s, q) => s + q.libreY, 0) / p.corro.length;
        const ang = (p.corroK / p.corro.length) * Math.PI * 2 + pulso * 0.25;
        p.dx = cx + Math.cos(ang) * 0.05;
        p.dy = cy + Math.sin(ang) * 0.05;
      } else {
        p.dx = p.libreX; p.dy = p.libreY;
      }
    }

    if (soloDestinos) return;

    const k = Math.min(dt / 16.7, 2.5);
    const suave = (a, b, v) => a + (b - a) * v * k;

    for (const p of this.gente) {
      if (p !== this.arrastrando) {
        p.x = suave(p.x, p.dx, 0.05);
        p.y = suave(p.y, p.dy, 0.05);
      }
      p.fuerza = suave(p.fuerza, p.objFuerza, 0.055);
      p.fuerza2 = suave(p.fuerza2, p.objFuerza2, 0.055);
      p.fuerzaLiga = suave(p.fuerzaLiga, p.objFuerzaLiga, 0.055);
      p.destaca = suave(p.destaca, p.objDestaca, 0.06);
      p.visible = suave(p.visible, p.objVisible, 0.06);
    }
    for (const c of this.comunidades) {
      c.velo = suave(c.velo, c.objVelo, 0.05);
      c.rActual = suave(c.rActual, c.objR, 0.05);
    }
    for (const pr of this.proyectos) {
      pr.r = suave(pr.r, pr.objR, 0.05);
      // La que surge se coloca en el centro de quienes la montan; la que ya
      // existía tiene su sitio y no se mueve.
      if (pr.sigueEquipo && pr.r > 0.3) {
        pr.x = pr.equipo.reduce((s, p) => s + p.x, 0) / pr.equipo.length;
        pr.y = pr.equipo.reduce((s, p) => s + p.y, 0) / pr.equipo.length;
      }
    }
  }

  /* ---------- pintado ---------- */

  pintar() {
    const { ctx, w, h } = this;
    ctx.clearRect(0, 0, w, h);
    const X = (n) => n.x * w;
    const Y = (n) => n.y * h;

    // Vínculos con comunidades.
    ctx.lineWidth = 1;
    for (const p of this.gente) {
      for (const [com, f] of [[p.com, p.fuerza], [p.com2, p.fuerza2]]) {
        if (!com || f < 0.02 || com.rActual < 0.5) continue;
        ctx.globalAlpha = f * 0.4 * Math.max(p.visible, 0.15);
        ctx.strokeStyle = p.destaca > 0.45 ? this.tonos.almagra : this.tonos.linea;
        ctx.beginPath();
        ctx.moveTo(X(p), Y(p));
        ctx.lineTo(X(com), Y(com));
        ctx.stroke();
      }
    }

    // Vínculos entre personas: sin comunidad de por medio. Línea continua y del
    // color de persona, para que se distinga de pertenecer a algo.
    for (const p of this.gente) {
      if (!p.liga || p.fuerzaLiga < 0.02) continue;
      ctx.globalAlpha = p.fuerzaLiga * 0.75 * Math.min(p.visible, p.liga.visible);
      ctx.strokeStyle = this.tonos.rosa;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(X(p), Y(p));
      ctx.lineTo(X(p.liga), Y(p.liga));
      ctx.stroke();
    }
    ctx.lineWidth = 1;

    // Vínculos de las iniciativas.
    ctx.setLineDash([3, 3]);
    for (const pr of this.proyectos) {
      if (pr.r < 0.3) continue;
      ctx.strokeStyle = pr.color;
      for (const p of pr.equipo) {
        ctx.globalAlpha = 0.5 * p.visible;
        ctx.beginPath();
        ctx.moveTo(X(p), Y(p));
        ctx.lineTo(X(pr), Y(pr));
        ctx.stroke();
      }
      // El apoyo de una comunidad: va en el color de la comunidad, no en el de
      // la iniciativa, porque es la comunidad la que se suma a algo ajeno.
      // Sale del borde del círculo, no de su centro: apoya, no la contiene.
      for (const com of pr.apoyos ?? []) {
        if (com.rActual < 0.5) continue;
        const dx = X(pr) - X(com), dy = Y(pr) - Y(com);
        const d = Math.hypot(dx, dy) || 1;
        ctx.strokeStyle = com.color;
        ctx.globalAlpha = 0.55;
        ctx.beginPath();
        ctx.moveTo(X(com) + (dx / d) * com.rActual, Y(com) + (dy / d) * com.rActual);
        ctx.lineTo(X(pr), Y(pr));
        ctx.stroke();
      }
    }
    ctx.setLineDash([]);
    ctx.globalAlpha = 1;

    // Comunidades. Siempre en su color: el dibujo tiene que leerse desde el
    // primer fotograma. Cerradas (escena 02) se rellenan y no se distingue nada
    // dentro, que es justo lo que cuenta esa escena.
    for (const com of this.comunidades) {
      if (com.rActual < 0.5) continue;
      // Lo que acaba de salir entra creciendo: el radio ya viene suavizado.
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(X(com), Y(com), com.rActual, 0, Math.PI * 2);
      ctx.globalAlpha = 0.1 + com.velo * 0.55;
      ctx.fillStyle = com.color;
      ctx.fill();
      ctx.globalAlpha = 0.9;
      ctx.strokeStyle = com.color;
      ctx.shadowColor = com.color;
      ctx.shadowBlur = 15 * this.brillo;
      ctx.stroke();
      ctx.shadowBlur = 0;
    }
    ctx.globalAlpha = 1;

    // Las iniciativas, en rombo: no son comunidades y no deben parecerlo.
    for (const pr of this.proyectos) {
      if (pr.r < 0.3) continue;
      const r = pr.r;
      ctx.save();
      ctx.translate(X(pr), Y(pr));
      ctx.rotate(Math.PI / 4);
      ctx.fillStyle = pr.color;
      ctx.globalAlpha = 0.18;
      ctx.fillRect(-r, -r, r * 2, r * 2);
      ctx.globalAlpha = 0.95;
      ctx.strokeStyle = pr.color;
      ctx.lineWidth = 2.5;
      ctx.shadowColor = pr.color;
      ctx.shadowBlur = 12 * this.brillo;
      ctx.strokeRect(-r, -r, r * 2, r * 2);
      ctx.shadowBlur = 0;
      ctx.restore();
    }
    ctx.globalAlpha = 1;

    // Personas.
    for (const p of this.gente) {
      if (p.visible < 0.04) continue;
      const destacada = p.destaca > 0.3;
      // Quien acaba de aparecer entra creciendo, no solo fundiéndose: con
      // puntos de 3 px un fundido solo no se nota.
      const r = (3.2 + p.destaca * 1.8) * (0.45 + p.visible * 0.55);

      if (p.modo === "asomada") {
        const t = (this.tiempo % 1500) / 1500;
        ctx.globalAlpha = (1 - t) * 0.45;
        ctx.strokeStyle = this.tonos.apagado;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(X(p), Y(p), r + t * 22, 0, Math.PI * 2);
        ctx.stroke();
      }

      ctx.globalAlpha = p.visible;
      ctx.fillStyle = destacada ? this.tonos.almagra : this.tonos.persona;
      // Solo brilla quien la escena está señalando: si brillan todas, no
      // destaca ninguna.
      ctx.shadowColor = this.tonos.almagra;
      ctx.shadowBlur = 10 * this.brillo * p.destaca;
      ctx.beginPath();
      ctx.arc(X(p), Y(p), r, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;
    }
    ctx.globalAlpha = 1;
  }

  /* ---------- arrastre ---------- */

  nodoEn(x, y) {
    let mejor = null;
    let dist = 18;
    const cand = [
      ...this.comunidades.filter((c) => c.rActual > 0.5),
      ...this.gente.filter((p) => p.visible > 0.3),
    ];
    for (const n of cand) {
      const d = Math.hypot(n.x * this.w - x, n.y * this.h - y);
      const radio = n.rActual ?? 10;
      if (d < Math.max(radio, dist)) { mejor = n; dist = d; }
    }
    return mejor;
  }

  escuchar() {
    const c = this.canvas;
    const pos = (e) => {
      const caja = c.getBoundingClientRect();
      return { x: e.clientX - caja.left, y: e.clientY - caja.top };
    };

    // Un click en el lienzo (no un arrastre) repite la aparición: es la escena
    // que explica el proyecto y la única que gana algo con poder repetirse.
    let pulsado = null;

    c.addEventListener("pointerdown", (e) => {
      const { x, y } = pos(e);
      pulsado = { x, y, t: performance.now() };
      const nodo = this.nodoEn(x, y);
      if (!nodo) return;
      this.arrastrando = nodo;
      c.setPointerCapture(e.pointerId);
      c.classList.add("agarrando");
      e.preventDefault();
    });

    c.addEventListener("pointermove", (e) => {
      if (!this.arrastrando) return;
      const { x, y } = pos(e);
      const n = this.arrastrando;
      n.x = Math.min(Math.max(x / this.w, 0.03), 0.97);
      n.y = Math.min(Math.max(y / this.h, 0.05), 0.95);
      // A quien no pertenece a ninguna comunidad se le mueve su sitio de verdad:
      // si no, al soltarla volvería sola y se sentiría rota.
      if (n.modo === "libre") { n.libreX = n.x; n.libreY = n.y; }
      n.dx = n.x; n.dy = n.y;
    });

    const soltar = (e) => {
      if (pulsado && !this.arrastrando) {
        const { x, y } = pos(e);
        const quieto = Math.hypot(x - pulsado.x, y - pulsado.y) < 8;
        if (quieto && performance.now() - pulsado.t < 500) this.alPulsar?.();
      }
      pulsado = null;
      if (!this.arrastrando) return;
      this.arrastrando = null;
      c.classList.remove("agarrando");
      if (e.pointerId !== undefined && c.hasPointerCapture?.(e.pointerId)) {
        c.releasePointerCapture(e.pointerId);
      }
    };
    c.addEventListener("pointerup", soltar);
    c.addEventListener("pointercancel", soltar);
  }
}

/* ---------- arranque ---------- */

const g = new Grafo(lienzo, { gente: 52 });

ESCENAS.forEach((esc, i) => {
  const b = document.createElement("button");
  b.type = "button";
  b.setAttribute("aria-label", `Escena ${i + 1} de ${ESCENAS.length}`);
  b.addEventListener("click", () => reproducir(i));
  barra.append(b);
});

// Ir a una escena es siempre reproducirla: `irA` pone su reloj a cero, así que
// la escena se monta de nuevo delante de quien mira. Si estaba en pausa se
// reanuda — llegar a una escena y verla congelada no explica nada, que es justo
// lo que la barra tiene que conseguir.
function reproducir(n) {
  g.irA(n);
  // Solo esa escena: se reproduce entera y se para al acabar. Quien pulsa un
  // tramo quiere ver ese tramo, no quedarse enganchado al bucle otra vez.
  g.soloUna = true;
  g.pausado = false;
  pintarBoton();
}

// Pulsar en el dibujo repite la escena que se está viendo.
g.alPulsar = () => reproducir(g.escena);
// Cuando una escena suelta termina, el motor se pausa solo: el botón tiene que
// enterarse o se queda diciendo "pausar" sobre algo ya parado.
g.onPausa = () => pintarBoton();

g.onEscena = (n) => {
  historia.innerHTML = ESCENAS[n].html;
  [...barra.children].forEach((b, i) => b.setAttribute("aria-current", String(i === n)));
};
g.onEscena(0);

// El grafo y sus controles llegan ocultos desde el HTML: sin JavaScript no se
// pinta nada, y un recuadro vacío con controles muertos es peor que no tener
// grafo. Ya hay motor, así que se destapan — y tiene que ser ANTES de medir:
// un elemento `hidden` mide 0x0, y el canvas se quedaría con un mapa de bits de
// 0x0 que nada vuelve a tocar salvo un `resize`. Resultado: recuadro en blanco.
document.querySelector(".grafo-caja")?.removeAttribute("hidden");
document.getElementById("leyenda-grafo")?.removeAttribute("hidden");
btnPlay.hidden = false;
barra.hidden = false;

const remedir = () => { g.medir(); g.leerTonos(); g.pintar(); };
addEventListener("resize", remedir);
matchMedia("(prefers-color-scheme: dark)").addEventListener("change", () => g.leerTonos());
remedir();

// Red de seguridad: si el lienzo cambia de tamaño sin que cambie la ventana
// (fuentes que cargan tarde, el pie que crece al cambiar de escena), se vuelve
// a medir. Sin esto, cualquier medida a destiempo deja el dibujo deformado.
if ("ResizeObserver" in window) {
  let primera = true;
  new ResizeObserver(() => {
    if (primera) { primera = false; return; }
    remedir();
  }).observe(lienzo);
}

const PAUSA = "M2 1.5h2.6v9H2zM7.4 1.5H10v9H7.4z";
const PLAY = "M3 1.5l7 4.5-7 4.5z";

function pintarBoton() {
  icono.setAttribute("d", g.pausado ? PLAY : PAUSA);
  btnPlay.setAttribute("aria-pressed", String(g.pausado));
  btnPlay.setAttribute("aria-label", g.pausado ? "Reanudar la animación" : "Pausar la animación");
}

btnPlay.addEventListener("click", () => {
  g.pausado = !g.pausado;
  // Darle a play tras una escena suelta devuelve el bucle completo. Y si la
  // escena había terminado, empieza por la siguiente en vez de quedarse
  // clavada en un reloj ya agotado.
  if (!g.pausado) {
    g.soloUna = false;
    if (g.tiempo >= ESCENAS[g.escena].dur) g.irA(g.escena + 1);
  }
  pintarBoton();
});

if (SIN_MOVIMIENTO.matches) {
  // Sin movimiento se compone la escena bisagra, que es la que explica el papel
  // de AlmeriHub. La barra sigue funcionando para verlas una a una.
  g.pausado = true;
  g.irA(REVELADO);
  // La aparición se deriva del reloj de la escena, y en pausa ese reloj no
  // corre: sin esto se quedaría a medias, con la mitad del grafo sin salir
  // —justo en la escena que explica qué hace AlmeriHub—. Se adelanta el reloj
  // al final y la escena queda compuesta, quieta y completa.
  g.tiempo = g.aparicionFin;
}
pintarBoton();

// Fuera de pantalla no se anima: es tirar batería.
let visible = true;
if ("IntersectionObserver" in window) {
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; }, { rootMargin: "150px" })
    .observe(lienzo);
}

let antes = performance.now();
const bucle = (ahora) => {
  // Acotado por los dos lados. El tope de arriba es para que una pestaña que
  // vuelve del fondo no dé un salto; el de abajo, porque un dt negativo
  // invierte la interpolación y manda los radios a números negativos, de los
  // que el dibujo ya no vuelve.
  const dt = Math.min(Math.max(ahora - antes, 0), 50);
  antes = ahora;
  if (visible) { g.paso(dt); g.pintar(); }
  requestAnimationFrame(bucle);
};
requestAnimationFrame(bucle);
}
