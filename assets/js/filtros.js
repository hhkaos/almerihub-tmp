// AlmeriHub — filtros del directorio (personas y comunidades).
//
// Las fichas ya vienen pintadas en el HTML. Sin JavaScript se ven todas, que es
// el comportamiento correcto: lo único que falta son los filtros, y por eso el
// panel llega con `hidden` en el HTML y se destapa aquí. Un control que no
// filtra nada es peor que no tener control.
//
// Los filtros se pueden traer puestos en la URL, que es lo que enlaza el
// selector de necesidades de la portada:
//   /directorio/?i=intereses&m=motivaciones   → personas
//   /directorio/?ot=speakers,volunteers       → comunidades ("abierta a…")
//   /directorio/?tipo=hacklab                 → comunidades (tipo)
//
// `ot` es la misma clave que usa el directorio nacional para compartir esa
// faceta, así que una URL se puede mover de una web a otra.

/** Mecánica común: OR dentro de una faceta, AND entre facetas. Es lo que
 *  espera quien busca "un hacklab que acepte voluntariado". */
function montarFiltros({ panel, grids, cardSel, counter, clearBtn, vacio, nombre }) {
  if (!panel || !grids.length) return;

  // Sin cachear: assets/js/communities.js reemplaza las tarjetas por nodos
  // nuevos al barajar y al revalidar, así que una lista guardada aquí apuntaría
  // a nodos ya descartados y el filtro no haría nada visible.
  const tarjetas = () => grids.flatMap((g) => [...g.querySelectorAll(cardSel)]);
  const chips = [...panel.querySelectorAll(".chip")];
  if (!tarjetas().length || !chips.length) return;

  const selected = new Map(
    [...new Set(chips.map((c) => c.dataset.filter))].map((k) => [k, new Set()])
  );

  const valores = (card, kind) =>
    (card.dataset[kind] ?? "").split(/\s+/).filter(Boolean);

  const matches = (card) =>
    [...selected].every(
      ([kind, chosen]) =>
        chosen.size === 0 || valores(card, kind).some((v) => chosen.has(v))
    );

  const aviso = document.createElement("p");
  aviso.className = "no-results";
  aviso.textContent = vacio;
  aviso.hidden = true;
  grids[grids.length - 1].after(aviso);

  function apply() {
    const cards = tarjetas();
    let shown = 0;
    for (const card of cards) {
      const ok = matches(card);
      card.hidden = !ok;
      if (ok) shown++;
    }

    const activo = [...selected.values()].some((s) => s.size > 0);
    aviso.hidden = shown > 0;
    if (clearBtn) clearBtn.hidden = !activo;
    if (counter) {
      counter.textContent = activo ? `${shown} de ${cards.length}` : `${cards.length} ${nombre}`;
    }
    // Con filtros puestos, el panel se abre solo: si no, se ve una lista
    // recortada sin pista de por qué.
    if (activo && panel.tagName === "DETAILS") panel.open = true;
  }

  function toggle(chip, on) {
    const chosen = selected.get(chip.dataset.filter);
    if (on) chosen.add(chip.dataset.value);
    else chosen.delete(chip.dataset.value);
    chip.setAttribute("aria-pressed", String(on));
  }

  for (const chip of chips) {
    chip.addEventListener("click", () => {
      toggle(chip, chip.getAttribute("aria-pressed") !== "true");
      apply();
    });
  }

  clearBtn?.addEventListener("click", () => {
    for (const chip of chips) toggle(chip, false);
    apply();
    // Devolver el foco a los filtros: si no, se queda en un botón que acaba
    // de desaparecer.
    panel.querySelector(".chip")?.focus();
  });

  // Tras un repintado hay tarjetas nuevas y sin filtrar: se vuelve a aplicar.
  document.addEventListener("almerihub:repintado", () => apply());

  return { chips, toggle, apply };
}

const params = new URLSearchParams(location.search);
const desdeUrl = (clave) => (params.get(clave) ?? "").split(",").filter(Boolean);

/* ---------- personas (prototipo) ----------
   Perfiles inventados: aquí no hay fetch, ni caché, ni nada que se guarde. */

const personas = montarFiltros({
  panel: document.getElementById("filtros-personas"),
  grids: [document.getElementById("grid-personas")].filter(Boolean),
  cardSel: ".card-person",
  counter: document.getElementById("cuenta-personas"),
  clearBtn: document.getElementById("limpiar-filtros"),
  vacio:
    "Ningún perfil de ejemplo encaja con esa combinación. En un directorio real habría más variedad: quita algún filtro.",
  nombre: "perfiles de ejemplo",
});

if (personas) {
  const url = { interests: desdeUrl("i"), motivations: desdeUrl("m") };
  for (const chip of personas.chips) {
    if (url[chip.dataset.filter]?.includes(chip.dataset.value)) personas.toggle(chip, true);
  }
  document.getElementById("filtros-personas").hidden = false;
  personas.apply();
}

/* ---------- comunidades ----------
   `openTo` es disponibilidad DECLARADA por la comunidad. Que una no aparezca al
   filtrar no significa que diga que no: significa que no lo ha indicado. Por eso
   el texto del estado vacío no dice "no hay ninguna". */

const comunidades = montarFiltros({
  panel: document.getElementById("filtros-comunidades"),
  grids: [document.getElementById("grid-activas"), document.getElementById("grid-standby")].filter(
    Boolean
  ),
  cardSel: ".card:not(.card-cta)",
  counter: document.getElementById("cuenta-comunidades"),
  clearBtn: document.getElementById("limpiar-comunidades"),
  vacio:
    "Ninguna comunidad coincide. Si filtrabas por «abierta a…», ten en cuenta que ese dato es nuevo y casi ninguna ficha lo tiene relleno: que no aparezca no significa que diga que no, sino que no lo ha indicado. Pregúntale por su canal.",
  nombre: "comunidades",
});

if (comunidades) {
  // La clave de la URL es `tipo` (legible); la faceta se llama `type`
  // porque es el `data-type` de la tarjeta.
  const url = { opento: desdeUrl("ot"), type: desdeUrl("tipo") };
  for (const chip of comunidades.chips) {
    if (url[chip.dataset.filter]?.includes(chip.dataset.value)) comunidades.toggle(chip, true);
  }
  document.getElementById("filtros-comunidades").hidden = false;
  comunidades.apply();

  // Se pidió filtrar por "abierta a…" pero ninguna ficha lo tiene relleno, así
  // que el filtro no existe y la lista sale entera. Sin decirlo, el enlace que
  // prometía "comunidades abiertas a ponentes" parece roto.
  const pedido = url.opento.filter(
    (v) => !comunidades.chips.some((c) => c.dataset.filter === "opento" && c.dataset.value === v)
  );
  if (pedido.length) {
    const aviso = document.createElement("p");
    aviso.className = "notice notice-dato";
    aviso.innerHTML =
      "<strong>Ninguna comunidad de Almería ha indicado todavía a qué está abierta.</strong> " +
      "Es un campo nuevo del directorio nacional y casi ninguna ficha lo tiene relleno: " +
      "que no aparezca <em>no</em> significa que digan que no, sino que no lo han dicho. " +
      "Mientras tanto, aquí están todas: escríbeles por su canal y pregunta.";
    document.getElementById("grid-activas")?.before(aviso);
  }
}
