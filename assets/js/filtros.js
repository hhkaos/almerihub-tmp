// AlmeriHub — filtros del prototipo de directorio de personas.
//
// Los perfiles ya vienen pintados en el HTML (bloque CARDS:personas, generado
// desde data/people-prototype.json). Sin JavaScript se ven todos, que es el
// comportamiento correcto: lo único que falta son los filtros, y por eso el
// panel llega con `hidden` en el HTML y se destapa aquí. Un control que no
// filtra nada es peor que no tener control.
//
// Los filtros también se pueden traer puestos en la URL: /directorio/?i=…&m=…
// Es lo que enlaza el selector de dolores de la portada (assets/js/dolores.js)
// cuando alguien llega sin JavaScript o pulsa un enlace.
//
// Esto NO es el directorio real: son perfiles inventados. Sin fetch, sin caché
// y sin nada que se guarde en el navegador.

const panel = document.getElementById("filtros-personas");
const grid = document.getElementById("grid-personas");
const counter = document.getElementById("cuenta-personas");
const clearBtn = document.getElementById("limpiar-filtros");

if (panel && grid) {
  const cards = [...grid.querySelectorAll(".card-person")];
  const chips = [...panel.querySelectorAll(".chip")];

  // Un conjunto de slugs seleccionados por faceta: "interests", "motivations".
  const selected = new Map(
    [...new Set(chips.map((c) => c.dataset.filter))].map((k) => [k, new Set()])
  );

  const slugs = (card, kind) =>
    (card.dataset[kind] ?? "").split(/\s+/).filter(Boolean);

  // Dentro de una faceta, OR (cualquiera de los intereses marcados vale).
  // Entre facetas, AND (interés Y motivación). Es lo que espera quien busca
  // "alguien de educación que quiera colaborar".
  const matches = (card) =>
    [...selected].every(
      ([kind, chosen]) =>
        chosen.size === 0 || slugs(card, kind).some((s) => chosen.has(s))
    );

  const empty = document.createElement("p");
  empty.className = "no-results";
  empty.textContent =
    "Ningún perfil de ejemplo encaja con esa combinación. En un directorio real habría más variedad: quita algún filtro.";
  empty.hidden = true;
  grid.after(empty);

  function apply() {
    let shown = 0;
    for (const card of cards) {
      const ok = matches(card);
      card.hidden = !ok;
      if (ok) shown++;
    }

    const anyFilter = [...selected.values()].some((s) => s.size > 0);
    empty.hidden = shown > 0;
    if (clearBtn) clearBtn.hidden = !anyFilter;
    if (counter) {
      counter.textContent = anyFilter
        ? `${shown} de ${cards.length} perfiles de ejemplo`
        : `${cards.length} perfiles de ejemplo`;
    }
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

  // Filtros que vienen en la URL (?i=intereses&m=motivaciones).
  const params = new URLSearchParams(location.search);
  const fromUrl = {
    interests: (params.get("i") ?? "").split(",").filter(Boolean),
    motivations: (params.get("m") ?? "").split(",").filter(Boolean),
  };
  for (const chip of chips) {
    if (fromUrl[chip.dataset.filter]?.includes(chip.dataset.value)) toggle(chip, true);
  }

  panel.hidden = false;
  apply();
}
