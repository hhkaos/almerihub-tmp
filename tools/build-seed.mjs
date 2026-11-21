// Herramienta de mantenimiento. NO hace falta para contribuir a la web:
// solo la ejecuta quien mantiene el repo, de vez en cuando.
//
//   node tools/build-seed.mjs            → regenera seed + bloques generados del HTML
//   node tools/build-seed.mjs --check    → falla si algo está desactualizado (CI)
//   node tools/build-seed.mjs --offline  → sin red: re-renderiza desde el seed ya commiteado
//
// Qué hace:
//   1. Descarga el directorio de ComBuilders y filtra Almería (salvo --offline).
//   2. Aplica data/descriptions.json, data/community-filter.json y
//      data/pending-upstream.json.
//   3. Escribe data/communities.seed.json.
//   4. Reescribe los bloques generados del HTML, para que la página funcione
//      sin JavaScript (SPEC.md §6.3):
//        <!-- CARDS:activas -->      comunidades en marcha
//        <!-- CARDS:standby -->      comunidades paradas
//        <!-- CARDS:personas -->     perfiles del prototipo (data/people-prototype.json)
//        <!-- CARDS:iniciativas -->  iniciativas que buscan gente (data/initiatives.json)
//        <!-- CTA:… -->              botones cuyo destino sale de data/config.json
//   5. Normaliza la URL del repositorio en todas las páginas a partir de
//      `repoUrl` de data/config.json: renombrar el repo es cambiar una línea.
//
// El HTML de las comunidades que sale de aquí tiene que coincidir con lo que
// pinta assets/js/communities.js. Si tocas uno, toca el otro. Los perfiles y
// las iniciativas NO se pintan en cliente: son solo estáticos.

import { readFile, writeFile, readdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { markdown, frontMatter } from "./markdown.mjs";

const root = new URL("../", import.meta.url);
// El artefacto publicado del directorio. OJO: hasta 2026 esto vivía en
// raw.githubusercontent (public/data/communities.json); esa ruta ya no existe,
// el fichero se genera en el build de ComBuilders y solo se publica aquí.
const UPSTREAM = "https://directory.communitybuilders.dev/data/communities.json";

const check = process.argv.includes("--check");
// Sin red (o para re-renderizar solo el HTML): la fuente pasa a ser el seed ya
// commiteado, que ya viene filtrado y con las descripciones aplicadas. No
// actualiza los datos de las comunidades, por eso CI usa siempre la vía con red.
const offline = process.argv.includes("--offline");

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
  mastodon: "Mastodon",
  linkedin: "LinkedIn",
};
const LINK_ORDER = ["eventsUrl", "github", "telegram", "mastodon", "linkedin"];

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

const isActive = (c) => c.status === "active";
// Provincia incluida: "Almería", "Almeria, Spain", "Roquetas de Mar, Almería"…
// Mantener idéntico en assets/js/communities.js y tools/fetch-logos.mjs.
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

const esc = (s) =>
  String(s).replace(
    /[&<>"']/g,
    (ch) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[ch]
  );

function initials(name) {
  const words = name.replace(/[^\p{L}\p{N} ]/gu, " ").trim().split(/\s+/);
  const [first, second] = words;
  // Nombres con mayúscula interna (IxDF, AlmeriaTech) se leen mejor con las dos
  // primeras letras que cogiendo una inicial de cada palabra.
  if (/\p{Lu}[\p{L}]*\p{Lu}/u.test(first)) return first.slice(0, 2).toUpperCase();
  if (!second) return first.slice(0, 2).toUpperCase();
  return (first[0] + second[0]).toUpperCase();
}

/** Añade la descripción (lo único que es nuestro) sin tocar nada más.
 *  Esta web NO sobrescribe el directorio: si un dato está mal, se corrige allí. */
const withDescription = (c, descriptions) => ({
  ...c,
  descriptionEs: descriptions[String(c.id)] ?? "",
});

const normalize = (c) => ({
  id: c.id,
  name: c.name,
  status: c.status ?? "unknown",
  communityType: c.communityType ?? "",
  location: c.location ?? "Almería",
  descriptionEs: c.descriptionEs ?? "",
  tags: Array.isArray(c.tags) ? c.tags : [],
  // De upstream llega como `targetAudience`; el seed ya lo trae resuelto.
  audience: Array.isArray(c.audience) ? c.audience : audienceStage(c.targetAudience),
  communityUrl: c.communityUrl ?? "",
  urls: urlsByKind(c.urls),
  // Disponibilidad DECLARADA por la comunidad. Vacío o ausente significa "sin
  // información", nunca rechazo: eso manda en cómo se pinta y cómo se filtra.
  openTo: Array.isArray(c.openTo) ? c.openTo : [],
  // Copia local del logo del directorio, descargada con tools/fetch-logos.mjs.
  // Si el directorio no tiene logo, la tarjeta cae en las iniciales.
  logo: c.logo ?? (c.thumbnailUrl ? `${c.id}.webp` : null),
  // Se deduce de la URL, no se marca a mano.
  ...(/web\.archive\.org/.test(c.communityUrl ?? "") ? { archivedUrl: true } : {}),
  icsUrl: urlsByKind(c.urls).icsUrl ?? null,
  oteFeedUrl: urlsByKind(c.urls).ote ?? urlsByKind(c.urls).oteFeedUrl ?? null,
});

function tagsHtml(tags) {
  if (!tags.length) return "";
  const shown = tags
    .slice(0, 4)
    .map(
      (t, i) =>
        `<li${i === 3 ? ' data-overflow="4"' : ""}>#${esc(t)}</li>`
    )
    .join("");

  const hiddenSm = tags.length - 3;
  const hiddenMd = tags.length - 4;
  let more = "";
  if (hiddenSm > 0) {
    more =
      hiddenMd > 0
        ? `<li class="more"><span class="at-sm">+${hiddenSm}</span><span class="at-md">+${hiddenMd}</span></li>`
        : `<li class="more sm-only"><span class="at-sm">+${hiddenSm}</span></li>`;
  }
  return `<ul class="tags">${shown}${more}</ul>`;
}

function linksHtml(c) {
  const items = [
    `<a href="${esc(c.communityUrl)}" rel="noopener">${
      c.archivedUrl ? "Copia archivada" : "Web"
    }</a>`,
  ];
  for (const key of LINK_ORDER) {
    const href = c.urls?.[key];
    if (!href || href === c.communityUrl) continue;
    items.push(
      `<a href="${esc(href)}" rel="noopener">${esc(LINK_LABEL[key] ?? key)}</a>`
    );
  }
  return `<div class="links">${items.join("")}</div>`;
}

function cardHtml(c) {
  const badges = [
    c.status !== "active" ? '<span class="badge">En stand-by</span>' : "",
    c.archivedUrl
      ? '<span class="badge badge-archived">Archivada</span>'
      : "",
  ].join("");

  return `      <li class="card" data-type="${esc(c.communityType)}" data-opento="${esc(
    (c.openTo ?? []).join(" ")
  )}">
        <div class="card-top">
          ${
            c.logo
              ? `<img class="avatar" src="assets/img/logos/${esc(
                  c.logo
                )}" alt="" width="128" height="128" loading="lazy" decoding="async">`
              : `<div class="avatar" aria-hidden="true">${esc(
                  initials(c.name)
                )}</div>`
          }
          <div>
            <h3><a href="${esc(c.communityUrl)}" rel="noopener">${esc(
              c.name
            )}<span class="sr-only"> (sitio externo)</span></a></h3>
            <div class="meta"><span class="type">${esc(
              TYPE_LABEL[c.communityType] ?? "Comunidad"
            )}</span><span>${esc(c.location)}</span>${badges}</div>
          </div>
        </div>
        ${c.descriptionEs ? `<p class="desc">${esc(c.descriptionEs)}</p>` : ""}
        ${
          c.audience.length
            ? `<p class="audience"><span>Va bien para</span> ${c.audience
                .map(esc)
                .join(" · ")}</p>`
            : ""
        }
        ${openToHtml(c.openTo)}
        ${tagsHtml(c.tags)}
        ${linksHtml(c)}
      </li>`;
}

/** "Abierta a…": solo si la comunidad lo ha declarado. No se deduce de nada. */
function openToHtml(openTo = []) {
  if (!openTo.length) return "";
  const items = openTo
    .map((id) => OPEN_TO_LABEL[id])
    .filter(Boolean)
    .map((l) => `<li>${esc(l)}</li>`)
    .join("");
  return items ? `<ul class="tags tags-open">${items}</ul>` : "";
}

/** Filtros de comunidades: tipo y "abierta a". Compactos y plegables, porque
 *  una barra de filtros que ocupa media pantalla estorba más que ayuda. */
function communityFiltersHtml(list) {
  const tipos = [...new Set(list.map((c) => c.communityType).filter(Boolean))];
  const declarados = [...new Set(list.flatMap((c) => c.openTo))];

  const chips = (vocab, kind) =>
    vocab
      .map(
        ([slug, label]) =>
          `<button type="button" class="chip" data-filter="${kind}" data-value="${esc(
            slug
          )}" aria-pressed="false">${esc(label)}</button>`
      )
      .join("");

  // Si NADIE ha declarado disponibilidad, un filtro vacío solo frustra: se
  // explica por qué no está en vez de enseñar botones que no devuelven nada.
  const abierta = declarados.length
    ? `<div class="filter-group" role="group" aria-label="Abierta a">
            <span class="facet-label">Abierta a</span>
            <div class="filter-chips">${chips(
              Object.entries(OPEN_TO_LABEL).filter(([id]) => declarados.includes(id)),
              "opento"
            )}</div>
          </div>`
    : `<p class="filters-nota">Todavía ninguna comunidad de Almería ha indicado a qué está abierta (ponentes, voluntariado, colaboraciones…). Es un campo nuevo del directorio nacional: que esté vacío significa que no hay información, <strong>no que digan que no</strong>. Pregúntales por su canal.</p>`;

  return `      <details class="filters filters-compact" id="filtros-comunidades" hidden>
        <summary><span>Filtrar comunidades activas</span><span class="filters-count" id="cuenta-comunidades"></span></summary>
        <div class="filters-body">
          <div class="filter-group" role="group" aria-label="Tipo">
            <span class="facet-label">Tipo</span>
            <div class="filter-chips">${chips(
              tipos.map((t) => [t, TYPE_LABEL[t] ?? t]),
              // "type" y no "tipo": tiene que coincidir con `data-type` de la
              // tarjeta, que es lo que lee el filtro (dataset.type).
              "type"
            )}</div>
          </div>
          ${abierta}
          <div class="filters-foot">
            <button type="button" class="btn btn-ghost btn-sm" id="limpiar-comunidades" hidden>Quitar filtros</button>
          </div>
        </div>
      </details>`;
}


// Disponibilidad declarada por la comunidad. Etiquetas y semántica son las del
// directorio nacional: vacío o ausente significa SIN INFORMACIÓN, nunca rechazo.
// https://github.com/ComBuildersES/communities-directory/blob/master/docs/DATA.md
const OPEN_TO_LABEL = {
  volunteers: "Voluntariado",
  collaborations: "Colaborar entre comunidades",
  "co-organisers": "Coorganizar",
  speakers: "Ponentes",
  sponsors: "Patrocinio",
  venues: "Espacios",
  mentors: "Mentoría",
};

/* ---------- el indalo ----------
   Grafismo de la casa. Siempre decorativo: aria-hidden y nunca como único
   portador de información. */

const INDALO = (cls = "indalo") =>
  `<svg class="${cls}" viewBox="0 0 100 100" aria-hidden="true" focusable="false" stroke-linecap="round" stroke-linejoin="round"><path d="M50 40v40"/><path d="M50 80 36 97M50 80l14 17"/><path d="M50 46 18 52M50 46l32 6"/><path d="M18 52C18 14 82 14 82 52"/></svg>`;

/* ---------- muro de comunidades (portada) ----------
   16 fichas en la home eran 16 fichas de scroll. Aquí van como un muro de
   nombres con su logo, que cabe de un vistazo y lleva al directorio. */

function muroHtml(list) {
  const item = (c) => {
    const marca = c.logo
      ? `<img src="assets/img/logos/${esc(c.logo)}" alt="" width="24" height="24" loading="lazy" decoding="async">`
      : `<span class="ini" aria-hidden="true">${esc(initials(c.name))}</span>`;
    const off = isActive(c) ? "" : ' class="off"';
    const nota = isActive(c) ? "" : '<span class="sr-only"> (en stand-by)</span>';
    return `        <li${off}><a href="directorio/#comunidades">${marca}${esc(c.name)}${nota}</a></li>`;
  };
  return `      <div class="comunidades-fila"><div class="muro-ventana"><ul class="muro">\n${list.filter(isActive).map(item).join("\n")}\n      </ul></div><a class="comunidad-falta" href="contribuir/"><span class="ini" aria-hidden="true">?</span>¿Cuál echas en falta?</a></div>`;
}

/* ---------- prototipo de directorio de personas ----------
   Perfiles INVENTADOS (data/people-prototype.json). La tarjeta lo dice en su
   propia etiqueta de tipo, no solo en el aviso de la sección: si alguien
   comparte una captura de una tarjeta suelta, el aviso tiene que viajar con
   ella. Sin enlaces de contacto y sin nada que simule adopción.

   La ficha larga fue el primer problema de usabilidad del prototipo: ahora lo
   escaneable (quién es y qué le mueve) va visible y el resto, plegado. */

function facetList(label, items) {
  if (!items?.length) return "";
  return `<div class="facet"><span class="facet-label">${esc(label)}</span><ul class="facet-items">${items
    .map((i) => `<li>${esc(i)}</li>`)
    .join("")}</ul></div>`;
}

function chipList(slugs, vocab) {
  const labels = slugs.map((s) => vocab[s]).filter(Boolean);
  if (!labels.length) return "";
  return `<ul class="tags">${labels.map((l) => `<li>${esc(l)}</li>`).join("")}</ul>`;
}

function personCardHtml(p, { interests, motivations }) {
  const data = `data-interests="${esc(p.interests.join(" "))}" data-motivations="${esc(p.motivations.join(" "))}"`;
  const tags = `<ul class="tags person-tags">${p.interests.map((v) => `<li class="tag-topic">${esc(interests[v])}</li>`).join("")}${p.motivations.map((v) => `<li class="tag-${["compartir", "acompanar"].includes(v) ? "contribution" : "open"}">${esc(motivations[v])}</li>`).join("")}</ul>`;
  return `      <li class="card card-person" data-type="persona" ${data}>
        <div class="card-top"><div class="avatar" aria-hidden="true">${esc(p.alias.slice(0, 1).toUpperCase())}</div><div><h3>${esc(p.alias)}</h3><div class="meta"><span class="type">Perfil ficticio</span></div></div></div>
        ${tags}
        <details class="person-details"><summary>Ver perfil de ${esc(p.alias)}</summary><div class="person-detail-content">
          <h2>${esc(p.alias)}</h2><p class="person-profile-kind">Perfil ficticio</p>
          <div class="person-group"><span class="facet-label">Intereses y motivaciones</span>${tags}</div>
          ${facetList("Cómo le gustaría aportar", p.contributions)}
        </div></details>
      </li>`;
}

function realPersonCardHtml(p) {
  const tags = (items, kind) => `<ul class="tags person-tags">${items.map((item) => `<li class="tag-${kind}">${esc(item)}</li>`).join("")}</ul>`;
  const group = (label, items, kind) => `<section class="person-group"><h3>${esc(label)}</h3>${tags(items, kind)}</section>`;
  const intensity = { "Me llama la atención": 1, "Me interesa": 2, "Me interesa mucho": 3 };
  const bars = (level) => `<span class="interest-bars level-${level}" aria-hidden="true"><i></i><i></i><i></i></span>`;
  const legend = Object.entries(intensity).map(([label, level]) => `<li>${bars(level)} ${esc(label)}</li>`).join("");
  const interestTags = (levels) => Object.entries(levels).flatMap(([label, items]) => items.map((item) => `<li class="tag-topic">${bars(intensity[label])}<span>${esc(item)}</span><span class="sr-only">: ${esc(label)}</span></li>`)).join("");
  const topics = interestTags(p.interestLevels);
  const hobbies = interestTags(p.hobbyLevels ?? {});
  const socialPaths = {
    GitHub: "M12 .7a11.3 11.3 0 0 0-3.57 22.02c.56.1.77-.24.77-.54v-2.18c-3.14.68-3.8-1.33-3.8-1.33-.51-1.31-1.26-1.66-1.26-1.66-1.03-.7.08-.69.08-.69 1.13.08 1.72 1.16 1.72 1.16 1.01 1.72 2.64 1.22 3.28.93.1-.73.4-1.22.72-1.5-2.5-.28-5.14-1.25-5.14-5.58 0-1.23.44-2.24 1.16-3.03-.12-.28-.5-1.43.11-2.99 0 0 .95-.3 3.1 1.16a10.8 10.8 0 0 1 5.64 0c2.16-1.46 3.1-1.16 3.1-1.16.62 1.56.23 2.71.11 2.99.73.79 1.16 1.8 1.16 3.03 0 4.34-2.64 5.29-5.15 5.57.4.35.76 1.04.76 2.1v3.12c0 .3.21.65.78.54A11.3 11.3 0 0 0 12 .7Z",
    LinkedIn: "M5 3.5a2 2 0 1 1 0 4 2 2 0 0 1 0-4ZM3.3 9H6.7V21H3.3ZM9 9h3.3v1.64h.05A3.62 3.62 0 0 1 15.6 8.7c3.48 0 4.1 2.29 4.1 5.26V21h-3.4v-6.24c0-1.49-.03-3.4-2.08-3.4-2.08 0-2.4 1.62-2.4 3.29V21H9Z",
    Bluesky: "M12 10.4C10.9 8.3 7.9 4.3 5.1 2.4 2.5.6 1.5.9.9 1.2.3 1.5.2 2.5.2 3.1c0 .6.3 5  .5 5.7.6 2.3 3 3 5.2 2.7-3.8.6-7.2 2-2.8 6.8 4.8 5 6.5-1.1 7.4-4.2.2-.6.3-.9.5-.9s.3.3.5.9c.9 3.1 2.6 9.2 7.4 4.2 4.4-4.8 1-6.2-2.8-6.8 2.2.3 4.6-.4 5.2-2.7.2-.7.5-5.1.5-5.7 0-.6-.1-1.6-.7-1.9-.6-.3-1.6-.6-4.2 1.2-2.8 1.9-5.8 5.9-6.9 8Z"
  };
  const socials = (p.socials ?? []).map(({ name, url }) => `<a href="${esc(url)}" rel="noopener" aria-label="${esc(name)} (sitio externo)" title="${esc(name)}"><svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="${socialPaths[name] ?? ""}"/></svg></a>`).join("");
  const previewTopics = p.interestLevels["Me interesa mucho"].slice(0, 4);
  const remainingTopics = [...Object.values(p.interestLevels), ...Object.values(p.hobbyLevels ?? {})].reduce((total, items) => total + items.length, 0) - previewTopics.length;
  const photo = p.photo ? `<img class="avatar person-photo" src="${esc(p.photo)}" alt="" width="128" height="128" loading="lazy" decoding="async">` : `<div class="avatar" aria-hidden="true">${esc(p.name.slice(0, 1).toUpperCase())}</div>`;
  return `      <li class="card card-person card-person-real" data-type="persona" data-interests="${esc(p.interests.join(" "))}" data-motivations="${esc(p.motivations.join(" "))}">
        <div class="card-top">${photo}<div><h3>${esc(p.name)}</h3><div class="meta"><span class="type">Perfil real</span></div></div></div>
        <ul class="tags person-tags">${previewTopics.map((item) => `<li class="tag-topic">${esc(item)}</li>`).join("")}${remainingTopics > 0 ? `<li class="more">Ver ${remainingTopics} más</li>` : ""}</ul>
        <details class="person-details"><summary>Ver perfil de ${esc(p.name)}</summary><div class="person-detail-content">
          <header class="person-profile-header">${photo}<div><div class="person-name-row"><h2>${esc(p.name)}</h2><span class="person-kind-chip">Perfil real</span></div><nav class="person-socials" aria-label="Perfiles sociales">${socials}</nav></div></header>
          <div class="profile-tabs-content">
            <section class="person-group profile-tab-panel" data-tab-label="Estoy abierto a"><h3>Estoy abierto a</h3>${tags(p.openTo, "open")}</section>
            <section class="person-group profile-tab-panel" data-tab-label="Puedo aportar"><h3>Puedo aportar</h3>${tags(p.contributions, "contribution")}</section>
            <section class="person-group profile-tab-panel" data-tab-label="Temas"><h3>Temas</h3><ul class="interest-legend" aria-label="Intensidad del interés">${legend}</ul><ul class="tags person-tags interest-tags">${topics}</ul></section>
            ${hobbies ? `<section class="person-group profile-tab-panel" data-tab-label="Hobbies"><h3>Hobbies</h3><ul class="interest-legend" aria-label="Intensidad del interés">${legend}</ul><ul class="tags person-tags interest-tags">${hobbies}</ul></section>` : ""}
          </div>
          ${group("Comunidades en las que he participado", p.communities, "community")}
          <div class="person-group"><span class="facet-label">Iniciativa propuesta</span><p><a href="../iniciativas/#h-open-space-ia">Open Space sobre IA</a></p></div>
        </div></details>
      </li>`;
}

/** Botones de filtro. Llegan `hidden`: sin JavaScript no harían nada y un
 *  control muerto es peor que ninguno (assets/js/filtros.js los destapa). */
function personFiltersHtml({ interests, motivations }) {
  const group = (legend, vocab, kind) => `
        <div class="filter-group" role="group" aria-label="${esc(legend)}">
          <span class="facet-label">${esc(legend)}</span>
          <div class="filter-chips">${Object.entries(vocab)
            .map(
              ([slug, label]) =>
                `<button type="button" class="chip" data-filter="${kind}" data-value="${esc(
                  slug
                )}" aria-pressed="false">${esc(label)}</button>`
            )
            .join("")}</div>
        </div>`;

  return `      <details class="filters filters-compact" id="filtros-personas" hidden>
        <summary><span>Filtra para ver cómo se buscaría a alguien afín.</span><span class="filters-count" id="cuenta-personas" role="status" aria-live="polite"></span></summary>
        <div class="filters-body">${group("Intereses", interests, "interests")}${group(
          "Motivaciones",
          motivations,
          "motivations"
        )}
          <div class="filters-foot">
            <button type="button" class="btn btn-ghost btn-sm" id="limpiar-filtros" hidden>Quitar filtros</button>
          </div>
        </div>
      </details>`;
}

/* ---------- iniciativas ----------
   Propuestas de gente concreta. Lo que no está decidido se escribe "por
   definir": nunca se rellena con un dato inventado. */

const PENDIENTE = '<span class="pending">Por definir</span>';

/** Quién lo propone. Foto solo si existe el fichero en data: no se inventa
 *  ninguna, igual que no se inventa una fecha. */
function proposersHtml(list) {
  if (!list?.length) return PENDIENTE;
  const one = (p) => {
    const cara = p.photo
      ? `<img src="../assets/img/personas/${esc(p.photo)}" alt="" width="34" height="34" loading="lazy" decoding="async">`
      : `<span class="avatar-xs" aria-hidden="true">${esc(initials(p.name))}</span>`;
    const nombre = p.contactUrl
      ? `<a href="${esc(p.contactUrl)}" rel="noopener">${esc(p.name)}</a>`
      : esc(p.name);
    return `<span class="proposer">${cara}${nombre}</span>`;
  };
  return `<span class="proposers">${list.map(one).join("")}</span>`;
}

function initiativeHtml(ini, statuses) {
  const status = statuses[ini.status] ?? ini.status;
  const row = (label, value) =>
    `<div class="initiative-row"><span class="facet-label">${esc(label)}</span><p>${value}</p></div>`;

  const contacto = ini.contactUrl
    ? `<a class="btn btn-primary btn-sm" href="${esc(ini.contactUrl)}" rel="noopener">Escribir a quien lo propone</a>`
    : "";

  return `      <article class="panel initiative" id="${esc(ini.id)}" aria-labelledby="h-${esc(ini.id)}">
        <p class="initiative-status"><span class="badge badge-seeking">${esc(status)}</span></p>
        <h3 id="h-${esc(ini.id)}">${esc(ini.title)}</h3>
        <p>${esc(ini.summary)}</p>
        <details class="card-mas">
          <summary>En qué consiste y qué hace falta</summary>
          ${ini.what ? `<p>${esc(ini.what)}</p>` : ""}
          ${ini.why ? `<p>${esc(ini.why)}</p>` : ""}
          ${facetList("Qué hace falta", ini.helpNeeded)}
        </details>
        <div class="initiative-meta">
          ${row("Quién lo propone", proposersHtml(ini.proposers))}
          ${row("Fecha", ini.date ? esc(ini.date) : PENDIENTE)}
          ${row("Sitio", ini.place ? esc(ini.place) : PENDIENTE)}
        </div>
        ${ini.notes ? `<p class="initiative-note"><strong>Ojo:</strong> ${esc(ini.notes)}</p>` : ""}
        ${contacto ? `<div class="cta">${contacto}</div>` : ""}
      </article>`;
}

/** Resumen de una iniciativa para la portada: titular, estado y enlace. */
function initiativeTeaserHtml(ini, statuses) {
  return `      <article class="panel initiative">
        <p class="initiative-status"><span class="badge badge-seeking">${esc(
          statuses[ini.status] ?? ini.status
        )}</span></p>
        <h3>${esc(ini.title)}</h3>
        <p>${esc(ini.summary)}</p>
        <div class="cta"><a class="btn btn-ghost btn-sm" href="iniciativas/#${esc(
          ini.id
        )}">Qué hace falta</a></div>
      </article>`;
}

/* ---------- selector de dolores (portada) ----------
   Sin JavaScript, cada dolor es un enlace al directorio con su filtro en la
   URL. Con JavaScript, assets/js/dolores.js los convierte en botones de
   selección múltiple y enseña la respuesta correspondiente. */

const iconosDolores = {"que-hay":"⌕", "empiezo":"✦", "solo":"♡", "comparto":"✳", "monto":"◇", "manos":"✋", "fuera":"☼"};

function doloresHtml(dolores) {
  const item = (d) =>
    `        <li><a class="dolor" href="${esc(d.destino)}" data-dolor="${esc(
      d.id
    )}"><span class="marca" aria-hidden="true">${iconosDolores[d.id] || "✦"}</span>${esc(d.etiqueta)}</a></li>`;
  return `      <ul class="dolor-list">\n${dolores.map(item).join("\n")}\n      </ul>`;
}

/** Las respuestas van en el HTML desde el principio para que existan sin
 *  JavaScript; el JS solo decide cuáles se ven. */
function respuestasHtml(dolores) {
  const bloque = (d) =>
    `        <div class="dolor-texto" data-dolor="${esc(d.id)}">
          <h3 tabindex="-1"><span class="marca" aria-hidden="true">${iconosDolores[d.id] || "✦"}</span><span>${esc(d.etiqueta)}</span></h3>
          ${markdown(d.body, { headingIds: false })}
          <div class="respuesta-acciones">
            <button class="volver" type="button">Volver a las opciones</button>
            <a class="btn btn-primary btn-sm" href="${esc(d.destino)}">${esc(d.cta)}</a>
          </div>
        </div>`;
  return `      <div class="respuesta" id="respuesta" hidden>
${dolores.map(bloque).join("\n")}
      </div>`;
}

/* ---------- el grafo de la portada ----------
   El guion vive en data/grafo.json para que sus textos se editen como los
   demás. Se deja en el HTML de dos formas: el texto de la primera escena
   visible (así hay algo que leer sin JavaScript) y el guion entero en un
   <script type="application/json">, que es lo que lee assets/js/grafo.js. */

const FORMAS = {
  comunidad: "marca-comunidad",
  persona: "marca-persona",
  directo: "marca-directo",
  iniciativa: "marca-iniciativa",
};

function grafoEscenasHtml(guion) {
  const escenas = guion.escenas.map((e) => ({
    id: e.id,
    dur: e.dur,
    // El texto se escribe en Markdown y se convierte aquí: en cliente no hay
    // conversor, y meterlo sería cargar un parser para cuatro negritas.
    html: markdown(e.texto, { headingIds: false })
      .replace(/^<p>/, "")
      .replace(/<\/p>$/, ""),
  }));

  return `          <p class="historia" id="historia">${escenas[0].html}</p>
          <script type="application/json" id="guion-grafo">${JSON.stringify({
            escenas,
          })}</script>`;
}

function grafoLeyendaHtml(guion) {
  const items = (guion.leyenda ?? [])
    .map(
      (l) =>
        `<li><span class="marca-forma ${esc(FORMAS[l.forma] ?? "")}"></span>${esc(
          l.texto
        )}</li>`
    )
    .join("");
  return `      <ul class="leyenda" id="leyenda-grafo" hidden>${items}</ul>`;
}

/* ---------- botones cuyo destino sale de data/config.json ----------
   Si la URL no está configurada NO se inventa ni se simula un envío: se dice
   que falta y se ofrece la vía que sí existe. */

function ctaHtml({ url, label, pendingText, fallbackLabel, fallbackUrl }) {
  if (url) {
    return `        <a class="btn btn-primary" href="${esc(url)}" rel="noopener">${esc(
      label
    )}<span class="sr-only"> (formulario externo)</span></a>`;
  }
  return `        <p class="cta-pending"><strong>${esc(label)}:</strong> ${esc(pendingText)}</p>
        <a class="btn btn-ghost" href="${esc(fallbackUrl)}" rel="noopener">${esc(fallbackLabel)}</a>`;
}

/** Las cifras del hero. Solo cuenta lo que hay de verdad: comunidades del
 *  directorio e iniciativas que siguen buscando gente. Nada de inventar un
 *  número redondo para que la portada parezca más llena. */
function cifrasHtml(nComunidades, nIniciativas) {
  const ini = nIniciativas === 1 ? "iniciativa buscando gente" : "iniciativas buscando gente";
  return [
    '      <ul class="cifras">',
    `        <li><b>${nComunidades}</b><span>comunidades</span></li>`,
    `        <li><b>${nIniciativas}</b><span>${ini}</span></li>`,
    "      </ul>",
  ].join("\n");
}

/* ---------- bloques del HTML ---------- */

/** Sustituye el cuerpo de un bloque generado.
 *  `name` es el marcador completo: "CARDS:activas", "MD:home-hero"… */
function replaceBlock(html, name, body) {
  const re = new RegExp(`(<!-- ${name}[\\s\\S]*?-->)[\\s\\S]*?(<!-- /${name} -->)`);
  if (!re.test(html)) throw new Error(`No encuentro el bloque ${name}`);
  return html.replace(re, `$1\n${body}\n        $2`);
}

const hasBlock = (html, name) => new RegExp(`<!-- ${name}[\\s\\S]*?-->`).test(html);

function replaceCount(html, gridId, n) {
  const re = new RegExp(`(<span data-count-for="${gridId}">)\\d+(</span>)`);
  return html.replace(re, `$1${n}$2`);
}

/** Rellena todos los <!-- MD:nombre --> de una página con content/nombre.md.
 *  Es lo que permite editar los textos sin tocar HTML. */
// Páginas de prosa: sus encabezados llevan ancla automática para poder
// enlazarlos. En los bloques sueltos de la portada no, porque chocarían con los
// id de las secciones que los contienen.
const PROSE = new Set(["proyecto"]);

function fillContent(html, content, indent = "      ") {
  for (const name of [...html.matchAll(/<!-- MD:([a-z0-9-]+)/g)].map((m) => m[1])) {
    const md = content.get(name);
    if (md === undefined) throw new Error(`Falta content/${name}.md (lo pide el HTML)`);
    html = replaceBlock(
      html,
      `MD:${name}`,
      markdown(md, { headingIds: PROSE.has(name), indent })
    );
  }
  return html;
}

/* ---------- URL del repositorio ----------
   Se normaliza en todas las páginas a partir de `repoUrl` de data/config.json,
   para que renombrar o mover el repo sea cambiar una línea. Solo se toca el
   tramo `github.com/owner/repo`: lo que va detrás se conserva. Los repos de
   terceros se dejan en paz. */

const FOREIGN_OWNERS = ["ComBuildersES"];

function normalizeRepoUrls(html, repoUrl) {
  const skip = FOREIGN_OWNERS.join("|");
  const re = new RegExp(
    `https://github\\.com/(?!(?:${skip})/)[A-Za-z0-9._-]+/[A-Za-z0-9._-]+`,
    "g"
  );
  return html.replace(re, repoUrl.replace(/\/$/, ""));
}

/* ---------- main ---------- */

const read = async (file) =>
  JSON.parse(await readFile(new URL(`data/${file}`, root), "utf8"));

const config = await read("config.json");
const people = await read("people-prototype.json");
const realPeople = await read("people-real.json");
const initiativesFile = await read("initiatives.json");
const guionGrafo = await read("grafo.json");
const repoUrl = (config.repoUrl ?? "").replace(/\/$/, "");
if (!repoUrl) throw new Error("data/config.json: falta `repoUrl`");

// Textos: content/*.md. El nombre del fichero es el nombre del bloque.
const contentDir = new URL("content/", root);
const content = new Map();
for (const file of await readdir(contentDir)) {
  if (!file.endsWith(".md")) continue;
  content.set(file.replace(/\.md$/, ""), await readFile(new URL(file, contentDir), "utf8"));
}

// Dolores: un .md por dolor, con su cabecera de filtros.
const doloresDir = new URL("content/dolores/", root);
const dolores = [];
for (const file of await readdir(doloresDir)) {
  if (!file.endsWith(".md")) continue;
  const { data, body } = frontMatter(await readFile(new URL(file, doloresDir), "utf8"));
  const lista = (v) => (v ?? "").split(",").map((s) => s.trim()).filter(Boolean);
  dolores.push({
    orden: Number(data.orden ?? 99),
    id: file.replace(/\.md$/, ""),
    etiqueta: data.etiqueta ?? file,
    intereses: lista(data.intereses),
    motivaciones: lista(data.motivaciones),
    openTo: lista(data.openTo),
    // A dónde lleva esta necesidad y con qué texto. Es lo que la convierte en
    // una respuesta útil y no en un test de personalidad.
    destino: data.destino ?? "directorio/",
    cta: data.cta ?? "Ver el directorio",
    body,
  });
}

// El orden lo manda la cabecera `orden:` de cada fichero, no el alfabético.
dolores.sort((a, b) => a.orden - b.orden || a.id.localeCompare(b.id));

let communities;

if (offline) {
  // Re-render puro: el seed commiteado ya viene filtrado, con descripciones y
  // con las fichas provisionales dentro. No se toca ningún dato.
  const seedFile = await read("communities.seed.json");
  communities = seedFile.communities.map(normalize);
  console.log(
    `Modo --offline: ${communities.length} comunidades desde el seed commiteado (no se consulta el directorio)`
  );
} else {
  const descriptions = (await read("descriptions.json")).byId ?? {};
  const pending = (await read("pending-upstream.json")).communities ?? [];
  const filter = await read("community-filter.json");
  const include = new Set(Object.keys(filter.include ?? {}).map(Number));
  const exclude = new Set(Object.keys(filter.exclude ?? {}).map(Number));
  // Se muestra todo Almería del directorio; community-filter.json solo ajusta
  // casos raros. Misma lógica que assets/js/communities.js.
  // `merged` = la comunidad se fusionó con otra y ya no existe por separado:
  // listarla mandaría a la gente a un sitio muerto (upstream dice a cuál
  // continúa en `mergedIntoId`).
  const show = (c) =>
    (isAlmeria(c) || include.has(c.id)) && !exclude.has(c.id) && c.status !== "merged";

  // Cache-buster: raw.githubusercontent (Fastly) cachea 5 min y durante ese rato
  // distintos POP sirven copias distintas tras un cambio. El snapshot committeado
  // tiene que reflejar el estado REAL del directorio, no una copia rezagada.
  const res = await fetch(`${UPSTREAM}?_=${Date.now()}`);
  if (!res.ok) throw new Error(`Upstream devolvió HTTP ${res.status}`);
  const all = await res.json();

  const fantasma = [...include, ...exclude].filter((id) => !all.some((c) => c.id === id));
  if (fantasma.length) {
    console.warn(
      `Aviso: ids en community-filter.json que ya no existen upstream: ${fantasma.join(", ")}`
    );
  }

  const yaUpstream = pending.filter((p) =>
    all.some((c) => c.communityUrl === p.communityUrl)
  );
  if (yaUpstream.length) {
    console.warn(
      `\nYa están en el directorio y siguen en pending-upstream.json: ${yaUpstream
        .map((c) => c.name)
        .join(", ")}.\nBórralas de ahí (community-filter.json solo si no son de Almería).\n`
    );
  }

  communities = [...all.filter(show), ...pending]
    .map((c) => withDescription(c, descriptions))
    .map(normalize);
}

// Activas primero y, dentro de cada grupo, por id: orden estable para que el
// diff del seed sea legible. El orden que ve la gente se baraja aparte.
communities.sort((a, b) => Number(isActive(b)) - Number(isActive(a)) || a.id - b.id);

const activas = communities.filter(isActive);
const standby = communities.filter((c) => !isActive(c));

if (!offline) {
  console.log(
    `Almería: ${communities.length} comunidades (${activas.length} activas, ${standby.length} en stand-by)`
  );
}

// Huella del contenido: cambia solo si cambian las comunidades, no en cada
// ejecución. El navegador la usa para saber si su caché es de un despliegue
// anterior y hay que tirarla (ver assets/js/communities.js).
const contentHash = (() => {
  const canonical = JSON.stringify(
    [...communities]
      .sort((a, b) => a.id - b.id)
      .map((c) => [c.id, c.name, c.status, c.tags.join(","), c.communityUrl])
  );
  let h = 5381;
  for (let i = 0; i < canonical.length; i++) {
    h = ((h << 5) + h + canonical.charCodeAt(i)) >>> 0;
  }
  return h.toString(36);
})();

const seed =
  JSON.stringify(
    {
      _readme:
        "Snapshot del directorio de ComBuilders filtrado a Almería, con las descripciones ya aplicadas. Sirve para el primer render (sin caché) y como red de seguridad si el directorio no responde. NO se edita a mano: se regenera con `node tools/build-seed.mjs`. Para cambiar datos ve a ComBuilders; las descripciones están en data/descriptions.json.",
      generatedAt: new Date().toISOString().slice(0, 10),
      contentHash,
      source: UPSTREAM,
      communities,
    },
    null,
    2
  ) + "\n";

/* ---------- páginas ---------- */

const interesCta = (label) =>
  ctaHtml({
    url: config.interestFormUrl,
    label,
    pendingText:
      "el formulario todavía no está abierto. Mientras tanto, la vía que hay es el repositorio.",
    fallbackLabel: "Decirlo en el repositorio",
    fallbackUrl: `${repoUrl}/issues/new`,
  });

/** Transformaciones propias de cada página, además de los bloques MD y la
 *  normalización de la URL del repo, que se aplican a todas. */
const PAGES = {
  "index.html": (html) => {
    html = replaceBlock(html, "GRAFO:escenas", grafoEscenasHtml(guionGrafo));
    html = replaceBlock(html, "GRAFO:leyenda", grafoLeyendaHtml(guionGrafo));
    html = replaceBlock(html, "CARDS:dolores", doloresHtml(dolores));
    html = replaceBlock(html, "RESP:dolores", respuestasHtml(dolores));
    html = replaceBlock(html, "MURO:comunidades", muroHtml(communities));
    return html;
  },

  "directorio/index.html": (html) => {
    html = replaceBlock(
      html,
      "CARDS:personas",
      [
        personFiltersHtml(people),
        '      <ul class="person-legend" aria-label="Leyenda de etiquetas"><li><span class="legend-dot tag-topic" aria-hidden="true"></span>Temáticas y hobbies</li><li><span class="legend-dot tag-open" aria-hidden="true"></span>Estoy abierto a</li><li><span class="legend-dot tag-contribution" aria-hidden="true"></span>Puedo aportar</li></ul>',
        '      <ul class="grid grid-personas" id="grid-personas">',
        realPeople.profiles.map(realPersonCardHtml).join("\n"),
        people.profiles.map((p) => personCardHtml(p, people)).join("\n"),
        "      </ul>",
      ].join("\n")
    );
    html = replaceBlock(html, "FILTROS:comunidades", communityFiltersHtml(communities));
    html = replaceBlock(html, "CARDS:activas", activas.map(cardHtml).join("\n"));
    html = replaceBlock(html, "CARDS:standby", standby.map(cardHtml).join("\n"));
    html = replaceCount(html, "grid-activas", activas.length);
    html = replaceCount(html, "grid-standby", standby.length);
    return replaceBlock(html, "CTA:interes-personas", interesCta("Me gustaría formar parte"));
  },

  "iniciativas/index.html": (html) => {
    html = replaceBlock(
      html,
      "CARDS:iniciativas",
      initiativesFile.initiatives
        .map((i) => initiativeHtml(i, initiativesFile.statuses))
        .join("\n")
    );
    return replaceBlock(
      html,
      "CTA:iniciativa",
      ctaHtml({
        url: config.initiativeFormUrl,
        label: "Proponer una iniciativa",
        pendingText:
          "todavía no hay formulario. De momento se propone en el repositorio, que pide cuenta de GitHub.",
        fallbackLabel: "Proponerla en el repositorio",
        fallbackUrl: `${repoUrl}/issues/new`,
      })
    );
  },
};

// Las rutas de las comunidades en el HTML son relativas a la página: el muro
// vive en la portada y las tarjetas, un nivel más abajo.
const ALL_PAGES = [
  "index.html",
  "directorio/index.html",
  "iniciativas/index.html",
  "proyecto/index.html",
  "faq/index.html",
  "contribuir/index.html",
];

const pages = [];
for (const rel of ALL_PAGES) {
  const url = new URL(rel, root);
  let current;
  try {
    current = await readFile(url, "utf8");
  } catch {
    continue; // página que todavía no existe: no es un error.
  }
  let next = fillContent(current, content);
  if (PAGES[rel]) next = PAGES[rel](next);
  // Las tarjetas de comunidad llevan rutas de logos relativas a la raíz.
  if (rel !== "index.html") next = next.replaceAll('src="assets/img/', 'src="../assets/img/');
  next = normalizeRepoUrls(next, repoUrl);
  pages.push({ rel, url, current, next });
}

const seedPath = new URL("data/communities.seed.json", root);

if (check) {
  const currentSeed = await readFile(seedPath, "utf8");
  // generatedAt cambia cada día: se ignora al comparar.
  const strip = (s) => s.replace(/"generatedAt": "[^"]*",\n/, "");
  const stale = [];
  if (strip(currentSeed) !== strip(seed)) stale.push("data/communities.seed.json");
  for (const p of pages) if (p.current !== p.next) stale.push(p.rel);
  if (stale.length) {
    console.error(
      `Desactualizado: ${stale.join(", ")}. Ejecuta \`node tools/build-seed.mjs\` y commitea.`
    );
    process.exit(1);
  }
  console.log("Todo al día.");
} else {
  const written = [];
  // En --offline el seed sale del propio seed: reescribirlo solo movería
  // `generatedAt` y ensuciaría el diff.
  if (!offline) {
    await writeFile(seedPath, seed);
    written.push(fileURLToPath(seedPath));
  }
  for (const p of pages) {
    if (p.current === p.next) continue;
    await writeFile(p.url, p.next);
    written.push(fileURLToPath(p.url));
  }
  console.log(written.length ? `Escritos:\n  ${written.join("\n  ")}` : "Nada que escribir.");
}
