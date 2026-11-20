// AlmeriHub — render del directorio.
//
// La página ya llega con las tarjetas en el HTML (ver index.html): sin JS
// funciona igual, solo que en el orden fijo del documento. Este script hace
// dos cosas encima de eso:
//   1. Baraja el grid en cada carga (aquí no hay ranking).
//   2. Revalida los datos contra el directorio de ComBuilders en segundo
//      plano y refresca el grid si han cambiado.
//
// Nada de esto bloquea el primer render. Si algo falla, se queda lo que ya
// se está viendo. Ver SPEC.md §4.2.

// El artefacto publicado del directorio. La ruta vieja de raw.githubusercontent
// (public/data/communities.json) ya no existe: devolvía 404 en silencio y la
// revalidación dejó de funcionar sin que se notara.
const UPSTREAM = "https://directory.communitybuilders.dev/data/communities.json";
// Resueltas contra la URL del propio script: así funciona igual en un dominio
// propio (/) que en un GitHub Pages de proyecto (/almerihub/).
const SEED = new URL("../../data/communities.seed.json", import.meta.url);
const FILTER = new URL("../../data/community-filter.json", import.meta.url);
const DESCRIPTIONS = new URL("../../data/descriptions.json", import.meta.url);
const PENDING = new URL("../../data/pending-upstream.json", import.meta.url);
const LOGOS = new URL("../img/logos/", import.meta.url);

// OJO: subir la versión SIEMPRE que cambie la forma de los objetos cacheados.
// Si no, quien ya visitó la web sigue viendo el esquema viejo hasta que caduque
// y los campos nuevos no aparecen. Pasó con `logo` y `audience` (v1 → v2), y
// otra vez al normalizar `urls` y añadir `openTo` (v2 → v3).
const CACHE_VERSION = "v3";
const CACHE_KEY = `almerihub:communities:${CACHE_VERSION}`;

const TYPE_LABEL = {
  "tech-meetup": "Meetup",
  conference: "Conferencia",
  hacklab: "Hacklab",
  "collaborative-group": "Grupo colaborativo",
  "umbrella-org": "Organización paraguas",
};

const LINK_LABEL = {
  eventsUrl: "Eventos",
  github: "GitHub",
  telegram: "Telegram",
  whatsapp: "WhatsApp",
  mastodon: "Mastodon",
  linkedin: "LinkedIn",
  youtube: "YouTube",
  instagram: "Instagram",
  twitter: "X",
  twitch: "Twitch",
  tiktok: "TikTok",
};

// Solo se pintan estos y en este orden: una tarjeta con ocho enlaces no la
// lee nadie. El resto sigue en la ficha de ComBuilders.
const LINK_ORDER = ["eventsUrl", "github", "telegram", "mastodon", "linkedin"];

// Disponibilidad declarada por la comunidad. Etiquetas del directorio nacional:
// vacío o ausente significa SIN INFORMACIÓN, nunca rechazo.
const OPEN_TO_LABEL = {
  volunteers: "Voluntariado",
  collaborations: "Colaborar entre comunidades",
  "co-organisers": "Coorganizar",
  speakers: "Ponentes",
  sponsors: "Patrocinio",
  venues: "Espacios",
  mentors: "Mentoría",
};

// De la taxonomía `targetAudience` de ComBuilders solo se pinta la categoría
// "Etapa profesional": es la que responde a "¿puedo ir si acabo de empezar?".
// Los perfiles de rol (Cybersecurity Engineer, Game Developer…) ya se intuyen
// por los tags y llenarían la tarjeta de ruido.
// https://github.com/ComBuildersES/communities-directory/blob/master/public/data/audience.json
const AUDIENCE_SHORT = {
  minors: "Menores",
  student: "Estudiantes",
  "junior-developer": "Junior",
  "career-changer": "Cambio de sector",
  "senior-staff": "Senior",
  mentee: "Mentoría",
  mentor: "Mentoría",
};

const audienceStage = (ids = []) => [
  ...new Set(ids.map((id) => AUDIENCE_SHORT[id]).filter(Boolean)),
];

// Provincia incluida: "Almería", "Almeria, Spain", "Roquetas de Mar, Almería"…
// Mantener idéntico en tools/build-seed.mjs y tools/fetch-logos.mjs.
const isAlmeria = (c) => /almer[íi]a/i.test(c.location ?? "");

// El directorio está migrando `urls` de objeto a lista y la mayoría de las
// entradas nuevas vienen SIN `kind`: la convención upstream es que el dominio
// ya lo dice. Esto normaliza las dos formas a una lista de [kind, url].
//
// Mantener idéntico en tools/build-seed.mjs y assets/js/communities.js.
const KIND_BY_HOST = [
  [/(^|\.)github\.com$/, "github"],
  [/(^|\.)t\.me$|(^|\.)telegram\.(me|org)$/, "telegram"],
  [/(^|\.)linkedin\.com$/, "linkedin"],
  [/(^|\.)meetup\.com$/, "eventsUrl"],
  [/(^|\.)eventbrite\.[a-z.]+$/, "eventsUrl"],
  [/(^|\.)lu\.ma$/, "eventsUrl"],
  [/(^|\.)x\.com$|(^|\.)twitter\.com$/, "twitter"],
  [/(^|\.)youtube\.com$|(^|\.)youtu\.be$/, "youtube"],
  [/(^|\.)instagram\.com$/, "instagram"],
  [/(^|\.)twitch\.tv$/, "twitch"],
  [/(^|\.)tiktok\.com$/, "tiktok"],
  [/(^|\.)mastodon\.[a-z.]+$|(^|\.)fosstodon\.org$|(^|\.)masto\.es$/, "mastodon"],
  [/(^|\.)chat\.whatsapp\.com$/, "whatsapp"],
  [/(^|\.)discord\.(gg|com)$/, "discord"],
];

function kindOf(url, declared) {
  if (declared && declared !== "web") return declared;
  let host = "";
  try {
    host = new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return declared ?? "";
  }
  for (const [re, kind] of KIND_BY_HOST) if (re.test(host)) return kind;
  return declared ?? "";
}

/** Devuelve { kind: url } con la primera URL de cada tipo, que es lo que pinta
 *  la tarjeta. Acepta las dos formas del directorio. */
function urlsByKind(urls) {
  const out = {};
  if (Array.isArray(urls)) {
    for (const entry of urls) {
      const url = typeof entry === "string" ? entry : entry?.url;
      if (!url) continue;
      const kind = kindOf(url, typeof entry === "object" ? entry.kind : "");
      if (kind && !out[kind]) out[kind] = url;
    }
    return out;
  }
  for (const [kind, url] of Object.entries(urls ?? {})) {
    if (typeof url === "string" && url) out[kind] = url;
  }
  return out;
}

/* ---------- utilidades ---------- */

/** Fisher–Yates. Barajado in situ. */
function shuffle(list) {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

function initials(name) {
  const words = name.replace(/[^\p{L}\p{N} ]/gu, " ").trim().split(/\s+/);
  const [first, second] = words;
  // Nombres con mayúscula interna (IxDF, AlmeriaTech) se leen mejor con las dos
  // primeras letras que cogiendo una inicial de cada palabra.
  if (/\p{Lu}[\p{L}]*\p{Lu}/u.test(first)) return first.slice(0, 2).toUpperCase();
  if (!second) return first.slice(0, 2).toUpperCase();
  return (first[0] + second[0]).toUpperCase();
}

const el = (tag, props = {}, children = []) => {
  const node = Object.assign(document.createElement(tag), props);
  for (const child of [].concat(children)) {
    if (child) node.append(child);
  }
  return node;
};

/* ---------- datos ---------- */

async function loadJson(url, { signal } = {}) {
  const res = await fetch(url, { signal });
  if (!res.ok) throw new Error(`${url} → HTTP ${res.status}`);
  return res.json();
}

/** Añade la descripción (lo único que es nuestro) sin tocar nada más.
 *  Esta web NO sobrescribe el directorio: si un dato está mal, se corrige allí. */
const withDescription = (c, descriptions) => ({
  ...c,
  descriptionEs: descriptions[String(c.id)] ?? "",
});

function normalize(c) {
  return {
    id: c.id,
    name: c.name,
    status: c.status ?? "unknown",
    communityType: c.communityType ?? "",
    location: c.location ?? "Almería",
    descriptionEs: c.descriptionEs ?? "",
    tags: Array.isArray(c.tags) ? c.tags : [],
    // El seed ya trae `audience` resuelto; de upstream llega como targetAudience.
    audience: Array.isArray(c.audience)
      ? c.audience
      : audienceStage(c.targetAudience),
    communityUrl: c.communityUrl ?? "",
    urls: urlsByKind(c.urls),
    // Disponibilidad DECLARADA. Vacío o ausente = sin información, no rechazo.
    openTo: Array.isArray(c.openTo) ? c.openTo : [],
    // Copia local del logo del directorio (tools/fetch-logos.mjs). El seed ya lo
    // trae resuelto; de upstream se deduce de que exista thumbnailUrl.
    logo: c.logo ?? (c.thumbnailUrl ? `${c.id}.webp` : null),
    // Se deduce de la URL, no se marca a mano.
    archivedUrl: /web\.archive\.org/.test(c.communityUrl ?? ""),
    icsUrl: urlsByKind(c.urls).icsUrl ?? c.icsUrl ?? null,
    oteFeedUrl: urlsByKind(c.urls).ote ?? c.oteFeedUrl ?? null,
  };
}

/** Comparación estable para decidir si el grid ha cambiado de verdad. */
const fingerprint = (list) =>
  JSON.stringify(
    [...list]
      .sort((a, b) => a.id - b.id)
      .map((c) => [c.id, c.name, c.status, c.tags.join(","), c.communityUrl])
  );

/** Caché válida solo si se escribió sobre el mismo despliegue que se está viendo.
 *  Si el HTML es más nuevo (hubo deploy), la caché está obsoleta por definición:
 *  se tira. Sin esto, una caché reciente puede *ocultar* comunidades que el
 *  despliegue ya trae — que es exactamente el fallo que tuvo GDG Almería. */
function readCache(seedHash) {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed?.seedHash !== seedHash) {
      localStorage.removeItem(CACHE_KEY);
      return null;
    }
    return Array.isArray(parsed.communities) && parsed.communities.length
      ? parsed.communities.map(normalize)
      : null;
  } catch {
    return null; // localStorage bloqueado o JSON corrupto: da igual, está el HTML.
  }
}

/** Borra cachés de versiones anteriores para no dejar basura en el navegador. */
function dropOldCaches() {
  try {
    for (const key of Object.keys(localStorage)) {
      if (key.startsWith("almerihub:communities:") && !key.includes(CACHE_VERSION)) {
        localStorage.removeItem(key);
      }
    }
  } catch {
    /* localStorage bloqueado: nada que limpiar */
  }
}

function writeCache(list, seedHash) {
  try {
    localStorage.setItem(
      CACHE_KEY,
      JSON.stringify({ seedHash, communities: list })
    );
  } catch {
    /* modo privado, cuota llena… no es motivo para romper nada */
  }
}

/* ---------- render ---------- */

function renderTags(tags) {
  const list = el("ul", { className: "tags" });
  // 4 visibles como máximo (3 en móvil, lo decide el CSS); el resto va al contador.
  const shown = tags.slice(0, 4);
  shown.forEach((tag, i) => {
    const li = el("li", { textContent: `#${tag}` });
    if (i === 3) li.dataset.overflow = "4";
    list.append(li);
  });

  const hiddenSm = tags.length - 3; // ocultos en móvil
  const hiddenMd = tags.length - 4; // ocultos de tablet en adelante
  if (hiddenSm > 0) {
    const more = el("li", { className: "more" });
    more.append(el("span", { className: "at-sm", textContent: `+${hiddenSm}` }));
    if (hiddenMd > 0) {
      more.append(el("span", { className: "at-md", textContent: `+${hiddenMd}` }));
    } else {
      // A partir de tablet caben todos: el contador sobra y el CSS lo esconde.
      more.classList.add("sm-only");
    }
    list.append(more);
  }
  return list;
}

function renderLinks(c) {
  const links = el("div", { className: "links" });

  const main = el("a", {
    href: c.communityUrl,
    rel: "noopener",
    textContent: c.archivedUrl ? "Copia archivada" : "Web",
  });
  links.append(main);

  for (const key of LINK_ORDER) {
    const href = c.urls?.[key];
    if (!href || href === c.communityUrl) continue;
    links.append(
      el("a", { href, rel: "noopener", textContent: LINK_LABEL[key] ?? key })
    );
  }
  return links;
}

/** Logo del directorio si lo hay; si no (o si falla la carga), iniciales. */
function avatar(c) {
  const fallback = () =>
    el("div", {
      className: "avatar",
      textContent: initials(c.name),
      ariaHidden: "true",
    });

  if (!c.logo) return fallback();

  const img = el("img", {
    className: "avatar",
    src: new URL(c.logo, LOGOS).href,
    alt: "",
    width: 128,
    height: 128,
    loading: "lazy",
    decoding: "async",
  });
  // Si el fichero no está (logo nuevo upstream aún no descargado), iniciales.
  img.addEventListener("error", () => img.replaceWith(fallback()), { once: true });
  return img;
}

function renderCard(c) {
  const card = el("li", { className: "card" });
  card.dataset.type = c.communityType;
  // Lo que lee el filtro de "abierta a…" (assets/js/filtros.js).
  card.dataset.opento = c.openTo.join(" ");

  const heading = el("h3");
  const titleLink = el("a", {
    href: c.communityUrl,
    rel: "noopener",
    textContent: c.name,
  });
  titleLink.append(
    el("span", { className: "sr-only", textContent: " (sitio externo)" })
  );
  heading.append(titleLink);

  const meta = el("div", { className: "meta" }, [
    el("span", {
      className: "type",
      textContent: TYPE_LABEL[c.communityType] ?? "Comunidad",
    }),
    el("span", { textContent: c.location }),
  ]);
  if (c.status !== "active") {
    meta.append(el("span", { className: "badge", textContent: "En stand-by" }));
  }
  if (c.archivedUrl) {
    meta.append(
      el("span", { className: "badge badge-archived", textContent: "Archivada" })
    );
  }

  card.append(
    el("div", { className: "card-top" }, [avatar(c), el("div", {}, [heading, meta])])
  );

  if (c.descriptionEs) {
    card.append(el("p", { className: "desc", textContent: c.descriptionEs }));
  }
  if (c.audience.length) {
    card.append(
      el("p", { className: "audience" }, [
        el("span", { textContent: "Va bien para" }),
        ` ${c.audience.join(" · ")}`,
      ])
    );
  }
  if (c.openTo.length) {
    const abierta = el("ul", { className: "tags tags-open" });
    for (const id of c.openTo) {
      if (OPEN_TO_LABEL[id]) abierta.append(el("li", { textContent: OPEN_TO_LABEL[id] }));
    }
    if (abierta.children.length) card.append(abierta);
  }
  if (c.tags.length) card.append(renderTags(c.tags));
  card.append(renderLinks(c));

  return card;
}

function paint(gridEl, list) {
  gridEl.replaceChildren(...list.map(renderCard));
  // La tarjeta CTA no cuenta como comunidad: va detrás y no toca el contador.
  const cta = ctaCards.get(gridEl);
  if (cta) gridEl.append(cta);
  const counter = document.querySelector(
    `[data-count-for="${gridEl.id}"]`
  );
  if (counter) counter.textContent = `${list.length}`;

  // Este módulo reemplaza las tarjetas por nodos nuevos (barajado y
  // revalidación). Quien dependa de ellas —los filtros— se quedaría mirando
  // nodos huérfanos: por eso se avisa en cada repintado.
  document.dispatchEvent(new CustomEvent("almerihub:repintado", { detail: { grid: gridEl } }));
}

function toast(message) {
  const node = document.getElementById("toast");
  if (!node) return;
  node.textContent = message;
  node.hidden = false;
  setTimeout(() => {
    node.hidden = true;
  }, 6000);
}

/* ---------- arranque ---------- */

const gridActive = document.getElementById("grid-activas");
const gridStandby = document.getElementById("grid-standby");

// Tarjetas de "call to action" (¿falta la mía?, ¿recuerdas otra?). Viven en el
// HTML y no son datos: no se barajan ni se repintan, solo se mantienen fijas al
// final de su grid pase lo que pase (shuffle, render desde caché, revalidación).
const ctaCards = new Map();
for (const grid of [gridActive, gridStandby]) {
  if (!grid) continue;
  const cta = grid.querySelector(":scope > .card-cta");
  if (cta) ctaCards.set(grid, cta);
}

const isActive = (c) => c.status === "active";

function render(list) {
  // Se barajan por separado para que las inactivas no se cuelen entre las activas.
  if (gridActive) paint(gridActive, shuffle(list.filter(isActive)));
  if (gridStandby) paint(gridStandby, shuffle(list.filter((c) => !isActive(c))));
}

/** Baraja las tarjetas que ya vienen en el HTML, sin repintarlas.
 *  Es lo primero que pasa y no necesita ni datos ni red: el HTML estático ya
 *  trae el contenido correcto del último despliegue. */
function shuffleStaticCards() {
  for (const grid of [gridActive, gridStandby]) {
    if (!grid) continue;
    const cta = ctaCards.get(grid);
    const cards = [...grid.children].filter((c) => c !== cta);
    if (cards.length > 1) grid.replaceChildren(...shuffle(cards));
    else grid.replaceChildren(...cards);
    if (cta) grid.append(cta); // siempre la última.
  }
}

async function boot() {
  if (!gridActive && !gridStandby) return;
  dropOldCaches();

  // 1. Barajar lo que ya está pintado. Instantáneo y sin red.
  shuffleStaticCards();

  // 2. ¿Hubo cambios en el directorio DESPUÉS del último despliegue? Eso es lo
  //    único que la caché puede aportar sobre el HTML, y solo vale si se guardó
  //    sobre este mismo despliegue.
  let seed;
  try {
    seed = await loadJson(SEED);
  } catch {
    return; // Sin seed no hay con qué comparar. El HTML ya es correcto.
  }
  const seedHash = seed.contentHash ?? "";
  const seedList = seed.communities.map(normalize);

  // La caché solo sirve para pintar al instante lo último que se vio mientras
  // llega la respuesta del directorio; no frena la revalidación.
  const cached = readCache(seedHash);
  if (cached && fingerprint(cached) !== fingerprint(seedList)) {
    render(cached);
  }

  // 3. Revalidar contra el directorio en cada carga, en segundo plano.
  revalidate(cached ?? seedList, seedHash);
}

async function revalidate(current, seedHash) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15000);

  try {
    const [all, filter, descriptions, pending] = await Promise.all([
      loadJson(UPSTREAM, { signal: controller.signal }),
      loadJson(FILTER, { signal: controller.signal }),
      loadJson(DESCRIPTIONS, { signal: controller.signal }).catch(() => ({})),
      loadJson(PENDING, { signal: controller.signal }).catch(() => ({})),
    ]);

    // Se muestran solas todas las de Almería del directorio (una nueva aparece
    // sin tocar el repo). data/community-filter.json solo ajusta casos raros:
    // `include` fuerza mostrar sin location de Almería; `exclude` oculta.
    // MISMA lógica en tools/build-seed.mjs y tools/fetch-logos.mjs: si tocas una,
    // toca las otras.
    const include = new Set(Object.keys(filter.include ?? {}).map(Number));
    const exclude = new Set(Object.keys(filter.exclude ?? {}).map(Number));
    // `merged` = la comunidad se fusionó con otra y ya no existe por separado:
    // listarla mandaría a la gente a un sitio muerto (upstream dice a cuál
    // continúa en `mergedIntoId`).
    const show = (c) =>
      (isAlmeria(c) || include.has(c.id)) &&
      !exclude.has(c.id) &&
      c.status !== "merged";
    const fresh = [
      ...all.filter(show),
      // Fichas provisionales: comunidades cuya alta upstream está en curso.
      ...(pending.communities ?? []).filter(
        (p) => !all.some((c) => c.communityUrl === p.communityUrl)
      ),
    ]
      .map((c) => withDescription(c, descriptions.byId ?? {}))
      .map(normalize);
    if (!fresh.length) return; // Filtro roto o formato cambiado: no pisamos nada.

    writeCache(fresh, seedHash);

    if (fingerprint(fresh) !== fingerprint(current)) {
      render(fresh);
      toast("Directorio actualizado");
    }
  } catch {
    // Sin red, upstream caído, CORS, JSON inválido: silencio. Ya hay datos en pantalla.
  } finally {
    clearTimeout(timeout);
  }
}

// requestIdleCallback donde exista: la revalidación no compite con el primer render.
if ("requestIdleCallback" in window) {
  requestIdleCallback(boot, { timeout: 2000 });
} else {
  setTimeout(boot, 200);
}
