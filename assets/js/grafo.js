// AlmeriHub — el grafo de la portada.
//
// Dibuja el ecosistema y cuenta, en bucle, siete escenas: el problema (no se ve
// quién hay dentro de cada sitio), lo que aporta AlmeriHub (hacerlo visible) y
// lo que pasa después. El guion se edita en data/grafo.json; el build lo deja
// en el HTML y aquí solo se lee.
//
// LA IDEA QUE LO ORDENA TODO: AlmeriHub no es un nodo de este grafo. Nada apunta
// hacia él. Es el barrido que devuelve el color — el tablón donde se ve el
// resto. Pintarlo como un círculo central al que todo se conecta sería el
// esquema de una organización paraguas, que es justo lo que el proyecto dice no
// ser (ver SPEC.md §5.5).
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
// Lo que tarda el barrido en cruzar el lienzo, dentro de esa escena.
const BARRIDO_MS = 2600;

// Los tonos son las variables CSS del sitio: el grafo usa exactamente los mismos
// colores que las tarjetas de comunidad, y cambia con el tema.
const BASE_COMUNIDADES = [
  { x: 0.2, y: 0.32, r: 15, tono: "--t-tech-meetup" },
  { x: 0.55, y: 0.17, r: 12.5, tono: "--t-hacklab" },
  { x: 0.82, y: 0.52, r: 13.5, tono: "--t-conference" },
  { x: 0.26, y: 0.82, r: 0, rFinal: 13, tono: "--t-persona", emergente: true },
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
    this.barrido = -0.3; // posición del frente que devuelve el color

    const r = azar(20261120);

    this.comunidades = BASE_COMUNIDADES.map((c) => ({
      ...c,
      rActual: c.emergente ? 0 : c.r,
      velo: 0,
      objVelo: 0,
      objR: c.emergente ? 0 : c.r,
    }));

    this.proyecto = { x: 0.5, y: 0.5, r: 0, objR: 0, tono: "--t-collaborative-group", rFinal: 9 };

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
    this.gente.forEach((p, i) => { p.grupo = i % 9 < 5 ? i % 3 : null; });

    this.puentes = this.gente.filter((p) => p.grupo !== null).slice(0, 6);
    this.puentes.forEach((p, k) => { p.grupo2 = (p.grupo + 1 + (k % 2)) % 3; });

    const sueltas = this.gente.filter((p) => p.grupo === null);
    this.timida = sueltas[0];
    this.fundadora = sueltas[1];
    this.secuaces = sueltas.slice(2, 6);
    // Encuentros directos: gente que no pasa por ninguna comunidad.
    this.pareja = [sueltas[6], sueltas[7]];
    this.trio = [sueltas[8], sueltas[9], sueltas[10]].filter(Boolean);
    this.equipo = [this.gente[2], this.gente[5], this.gente[8]];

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

  // Los colores salen de las variables CSS: así el grafo cambia con el tema.
  leerTonos() {
    const cs = getComputedStyle(document.documentElement);
    const v = (n) => cs.getPropertyValue(n).trim();
    this.tonos = {
      linea: v("--borde-fuerte"),
      apagado: v("--borde-fuerte"),
      persona: v("--texto-tenue"),
      ocre: v("--ocre"),
      rosa: v("--t-persona"),
    };
    this.comunidades.forEach((c) => { c.color = v(c.tono); });
    this.proyecto.color = v(this.proyecto.tono);
  }

  /* ---------- guion ---------- */

  orbita(p, com) {
    const ang = (p.k / Math.max(p.total, 1)) * Math.PI * 2 + p.fase * 0.25;
    const rad = 0.085 + (p.k % 3) * 0.024;
    return { x: com.x + Math.cos(ang) * rad, y: com.y + Math.sin(ang) * rad * 1.1 };
  }

  aplicarEscena(n, instantaneo = false) {
    const id = ESCENAS[n].id;
    const cuenta = [0, 0, 0, 0];

    for (const p of this.gente) {
      p.com = null; p.com2 = null; p.liga = null;
      p.objFuerza = 0; p.objFuerza2 = 0; p.objFuerzaLiga = 0;
      p.objDestaca = 0; p.objVisible = 1;
      p.modo = "libre";
    }
    for (const c of this.comunidades) {
      c.objVelo = 0;
      c.objR = c.emergente ? 0 : c.r;
    }
    this.proyecto.objR = 0;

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
        if (c.emergente) continue;
        c.objVelo = 1;
        c.objR = c.r * 2.6;
      }
      for (const p of this.gente) {
        if (!p.com) continue;
        p.modo = "dentro";
        p.objVisible = 0;
        p.objFuerza = 0;
      }
      this.timida.modo = "asomada";
      this.timida.objDestaca = 1;
    }

    // A partir del barrido, la persona que se asomaba entra.
    if (n > REVELADO) {
      this.timida.com = this.comunidades[0];
      this.timida.k = 6;
      this.timida.modo = "orbita";
      this.timida.objFuerza = 1;
      this.timida.objDestaca = id === "abiertas" ? 1 : 0.3;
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
      this.proyecto.objR = this.proyecto.rFinal;
      this.equipo.forEach((p) => { p.objDestaca = Math.max(p.objDestaca, 0.8); });
    }

    // El barrido solo avanza en su escena; antes está a la izquierda del todo y
    // después, pasado el borde derecho.
    this.barrido = n < REVELADO ? -0.3 : n > REVELADO ? 1.4 : -0.3;

    if (instantaneo) {
      this.paso(0, true);
      for (const p of this.gente) {
        p.x = p.dx; p.y = p.dy;
        p.fuerza = p.objFuerza; p.fuerza2 = p.objFuerza2;
        p.fuerzaLiga = p.objFuerzaLiga;
        p.destaca = p.objDestaca; p.visible = p.objVisible;
      }
      for (const c of this.comunidades) { c.velo = c.objVelo; c.rActual = c.objR; }
      this.proyecto.r = this.proyecto.objR;
    }
  }

  irA(n) {
    this.escena = (n + ESCENAS.length) % ESCENAS.length;
    this.tiempo = 0;
    this.aplicarEscena(this.escena);
    this.onEscena?.(this.escena);
  }

  /* ---------- simulación ---------- */

  paso(dt, soloDestinos = false) {
    if (!soloDestinos && !this.pausado) {
      this.tiempo += dt;
      if (this.tiempo > ESCENAS[this.escena].dur) this.irA(this.escena + 1);
    }

    // El frente de color cruza el lienzo durante su escena y ahí se queda.
    if (this.escena === REVELADO) {
      this.barrido = -0.3 + Math.min(this.tiempo / BARRIDO_MS, 1) * 1.7;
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
    this.proyecto.r = suave(this.proyecto.r, this.proyecto.objR, 0.05);

    if (this.proyecto.r > 0.3) {
      const n = this.equipo.length;
      this.proyecto.x = this.equipo.reduce((s, p) => s + p.x, 0) / n;
      this.proyecto.y = this.equipo.reduce((s, p) => s + p.y, 0) / n;
    }
  }

  /* ---------- pintado ---------- */

  // Cuánto color le ha llegado ya a este punto del lienzo: 0 gris, 1 a todo color.
  revelado(x) {
    return Math.min(Math.max((this.barrido - x) * 3.5, 0), 1);
  }

  pintar() {
    const { ctx, w, h } = this;
    ctx.clearRect(0, 0, w, h);
    const X = (n) => n.x * w;
    const Y = (n) => n.y * h;

    // Vínculos con comunidades.
    ctx.lineWidth = 1;
    for (const p of this.gente) {
      const rev = this.revelado(p.x);
      for (const [com, f] of [[p.com, p.fuerza], [p.com2, p.fuerza2]]) {
        if (!com || f < 0.02 || com.rActual < 0.5) continue;
        ctx.globalAlpha = f * 0.4 * Math.max(p.visible, 0.15);
        ctx.strokeStyle = p.destaca > 0.45 && rev > 0.6 ? this.tonos.ocre : this.tonos.linea;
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
      ctx.globalAlpha = p.fuerzaLiga * 0.75 * this.revelado(p.x);
      ctx.strokeStyle = this.tonos.rosa;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(X(p), Y(p));
      ctx.lineTo(X(p.liga), Y(p.liga));
      ctx.stroke();
    }
    ctx.lineWidth = 1;

    // Vínculos de la iniciativa.
    if (this.proyecto.r > 0.3) {
      ctx.strokeStyle = this.proyecto.color;
      ctx.globalAlpha = 0.5;
      ctx.setLineDash([3, 3]);
      for (const p of this.equipo) {
        ctx.beginPath();
        ctx.moveTo(X(p), Y(p));
        ctx.lineTo(X(this.proyecto), Y(this.proyecto));
        ctx.stroke();
      }
      ctx.setLineDash([]);
    }
    ctx.globalAlpha = 1;

    // Comunidades. Cerradas se rellenan y no se distingue nada dentro; el color
    // solo llega donde ya ha pasado el barrido.
    for (const com of this.comunidades) {
      if (com.rActual < 0.5) continue;
      const rev = this.revelado(com.x);
      const relleno = (0.1 + com.velo * 0.55) * (0.55 + rev * 0.45);
      ctx.lineWidth = 2.5;
      // Dos pasadas: apagada debajo, en color encima con la opacidad que le
      // haya llegado. Así el color entra fundido y no da un salto.
      for (const [tono, alfa] of [[this.tonos.apagado, 1 - rev], [com.color, rev]]) {
        if (alfa < 0.01) continue;
        ctx.beginPath();
        ctx.arc(X(com), Y(com), com.rActual, 0, Math.PI * 2);
        ctx.globalAlpha = relleno * alfa;
        ctx.fillStyle = tono;
        ctx.fill();
        ctx.globalAlpha = (0.55 + rev * 0.4) * alfa;
        ctx.strokeStyle = tono;
        ctx.stroke();
      }
    }
    ctx.globalAlpha = 1;

    // La iniciativa, en rombo: no es una comunidad y no debe parecerlo.
    if (this.proyecto.r > 0.3) {
      const r = this.proyecto.r;
      ctx.save();
      ctx.translate(X(this.proyecto), Y(this.proyecto));
      ctx.rotate(Math.PI / 4);
      ctx.fillStyle = this.proyecto.color;
      ctx.globalAlpha = 0.18;
      ctx.fillRect(-r, -r, r * 2, r * 2);
      ctx.globalAlpha = 0.95;
      ctx.strokeStyle = this.proyecto.color;
      ctx.lineWidth = 2.5;
      ctx.strokeRect(-r, -r, r * 2, r * 2);
      ctx.restore();
    }
    ctx.globalAlpha = 1;

    // El frente del barrido: una línea de luz, no un nodo. Es AlmeriHub.
    if (this.barrido > -0.25 && this.barrido < 1.35) {
      const x = this.barrido * w;
      const grad = ctx.createLinearGradient(x - 60, 0, x + 10, 0);
      grad.addColorStop(0, "transparent");
      grad.addColorStop(1, this.tonos.ocre);
      ctx.globalAlpha = 0.5;
      ctx.fillStyle = grad;
      ctx.fillRect(x - 60, 0, 60, h);
      ctx.globalAlpha = 0.9;
      ctx.strokeStyle = this.tonos.ocre;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }

    // Personas.
    for (const p of this.gente) {
      if (p.visible < 0.04) continue;
      const rev = this.revelado(p.x);
      const destacada = p.destaca > 0.3;
      const r = 3.2 + p.destaca * 1.8 * rev;
      // El ocre de quien protagoniza solo tiene sentido una vez hay color.

      if (p.modo === "asomada") {
        const t = (this.tiempo % 1500) / 1500;
        ctx.globalAlpha = (1 - t) * 0.45;
        ctx.strokeStyle = this.tonos.apagado;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(X(p), Y(p), r + t * 22, 0, Math.PI * 2);
        ctx.stroke();
      }

      const base = p.visible * (0.6 + rev * 0.4);
      const encima = destacada ? this.tonos.ocre : this.tonos.persona;
      for (const [tono, alfa] of [[this.tonos.apagado, 1 - rev], [encima, rev]]) {
        if (alfa < 0.01) continue;
        ctx.globalAlpha = base * alfa;
        ctx.fillStyle = tono;
        ctx.beginPath();
        ctx.arc(X(p), Y(p), r, 0, Math.PI * 2);
        ctx.fill();
      }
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

    c.addEventListener("pointerdown", (e) => {
      const { x, y } = pos(e);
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

const g = new Grafo(lienzo, { gente: 38 });

ESCENAS.forEach((esc, i) => {
  const b = document.createElement("button");
  b.type = "button";
  b.setAttribute("aria-label", `Escena ${i + 1} de ${ESCENAS.length}`);
  b.addEventListener("click", () => g.irA(i));
  barra.append(b);
});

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
  pintarBoton();
});

if (SIN_MOVIMIENTO.matches) {
  // Sin movimiento se compone la escena bisagra, que es la que explica el papel
  // de AlmeriHub. La barra sigue funcionando para verlas una a una.
  g.pausado = true;
  g.irA(REVELADO);
  // El barrido se deriva del reloj de la escena, y en pausa ese reloj no corre:
  // asignar `barrido` aquí no serviría de nada porque el primer fotograma lo
  // recalcularía a -0.3 y el grafo se quedaría gris —justo en la escena que
  // explica que AlmeriHub devuelve el color—. Se adelanta el reloj al final del
  // barrido y la escena queda compuesta, quieta y a todo color.
  g.tiempo = BARRIDO_MS;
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
  const dt = Math.min(ahora - antes, 50);
  antes = ahora;
  if (visible) { g.paso(dt); g.pintar(); }
  requestAnimationFrame(bucle);
};
requestAnimationFrame(bucle);
}
