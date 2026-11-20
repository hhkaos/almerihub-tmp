// AlmeriHub — selector de dolores de la portada.
//
// La portada no empieza explicando qué es esto, sino preguntando con qué te
// identificas. Sin JavaScript cada dolor es un enlace normal al directorio con
// sus filtros en la URL, que es un destino razonable. Aquí se convierten en
// botones de selección múltiple que enseñan la respuesta correspondiente sin
// salir de la página.
//
// Los textos de respuesta ya están en el HTML (bloque RESP:dolores, generado
// desde content/dolores/*.md): este módulo solo decide cuáles se ven.
//
// La selección se refleja en la URL (?d=…) para que se pueda compartir o
// recargar sin perderla. No se guarda nada en el navegador.

const lista = document.querySelector(".dolor-list");
const respuesta = document.getElementById("respuesta");

if (lista && respuesta) {
  const items = [...lista.querySelectorAll(".dolor")];
  const textos = [...respuesta.querySelectorAll(".dolor-texto")];
  const elegidos = new Set();

  // Los enlaces pasan a ser botones: con JS ya no navegan, actúan en la página.
  for (const item of items) {
    item.setAttribute("role", "button");
    item.setAttribute("aria-pressed", "false");
    item.removeAttribute("href");
    item.tabIndex = 0;
  }

  /** Enlaces del bloque de respuesta: llevan los filtros de lo elegido. */
  function hrefDirectorio() {
    const join = (attr) =>
      [
        ...new Set(
          items
            .filter((i) => elegidos.has(i.dataset.dolor))
            .flatMap((i) => (i.dataset[attr] ?? "").split(/\s+/).filter(Boolean))
        ),
      ].join(",");
    const q = new URLSearchParams();
    const i = join("interests");
    const m = join("motivations");
    if (i) q.set("i", i);
    if (m) q.set("m", m);
    return `directorio/${q.toString() ? `?${q}` : ""}#personas`;
  }

  function apply({ updateUrl = true } = {}) {
    for (const item of items) {
      item.setAttribute("aria-pressed", String(elegidos.has(item.dataset.dolor)));
    }
    for (const texto of textos) {
      texto.hidden = !elegidos.has(texto.dataset.dolor);
    }
    respuesta.hidden = elegidos.size === 0;

    const ver = respuesta.querySelector(".btn-primary");
    if (ver) ver.href = hrefDirectorio();

    if (!updateUrl) return;
    const url = new URL(location.href);
    if (elegidos.size) url.searchParams.set("d", [...elegidos].join(","));
    else url.searchParams.delete("d");
    history.replaceState(null, "", url);
  }

  function alternar(item) {
    const id = item.dataset.dolor;
    if (elegidos.has(id)) elegidos.delete(id);
    else elegidos.add(id);
    apply();
  }

  for (const item of items) {
    item.addEventListener("click", (e) => {
      e.preventDefault();
      alternar(item);
    });
    // Sin href ya no es un enlace: hay que reponer el teclado a mano.
    item.addEventListener("keydown", (e) => {
      if (e.key !== " " && e.key !== "Enter") return;
      e.preventDefault();
      alternar(item);
    });
  }

  // Selección que viene en la URL (?d=…): enlace compartido o recarga.
  for (const id of (new URLSearchParams(location.search).get("d") ?? "")
    .split(",")
    .filter(Boolean)) {
    if (items.some((i) => i.dataset.dolor === id)) elegidos.add(id);
  }
  apply({ updateUrl: false });
}

/* ---------- muro de comunidades ----------
   El HTML las trae en un orden estable (para que el diff del build sea
   legible), pero la web promete que aquí no hay ranking: se barajan en cada
   carga, igual que el grid del directorio. Sin JavaScript el orden es el del
   documento y el aviso sigue siendo cierto. */

const muro = document.querySelector(".muro");
if (muro) {
  const items = [...muro.children];
  for (let i = items.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [items[i], items[j]] = [items[j], items[i]];
  }
  muro.replaceChildren(...items);
}
