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

import { readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

const root = new URL("../", import.meta.url);
const UPSTREAM =
  "https://raw.githubusercontent.com/ComBuildersES/communities-directory/master/public/data/communities.json";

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
  urls: c.urls ?? {},
  // Copia local del logo del directorio, descargada con tools/fetch-logos.mjs.
  // Si el directorio no tiene logo, la tarjeta cae en las iniciales.
  logo: c.logo ?? (c.thumbnailUrl ? `${c.id}.webp` : null),
  // Se deduce de la URL, no se marca a mano.
  ...(/web\.archive\.org/.test(c.communityUrl ?? "") ? { archivedUrl: true } : {}),
  icsUrl: c.urls?.icsUrl ?? null,
  oteFeedUrl: c.urls?.oteFeedUrl ?? null,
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

  return `      <li class="card" data-type="${esc(c.communityType)}">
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
        ${tagsHtml(c.tags)}
        ${linksHtml(c)}
      </li>`;
}

/* ---------- prototipo de directorio de personas ----------
   Perfiles INVENTADOS (data/people-prototype.json). La tarjeta lo dice en su
   propia etiqueta de tipo, no solo en el aviso de la sección: si alguien
   comparte una captura de una tarjeta suelta, el aviso tiene que viajar con
   ella. Sin enlaces de contacto y sin nada que simule adopción. */

function facetList(label, items) {
  if (!items?.length) return "";
  return `<div class="facet"><span class="facet-label">${esc(label)}</span><ul class="facet-items">${items
    .map((i) => `<li>${esc(i)}</li>`)
    .join("")}</ul></div>`;
}

function chipList(label, slugs, vocab, extraClass = "") {
  const labels = slugs.map((s) => vocab[s]).filter(Boolean);
  if (!labels.length) return "";
  return `<div class="facet"><span class="facet-label">${esc(
    label
  )}</span><ul class="tags${extraClass ? ` ${extraClass}` : ""}">${labels
    .map((l) => `<li>${esc(l)}</li>`)
    .join("")}</ul></div>`;
}

function personCardHtml(p, { interests, motivations }) {
  // data-* en slugs: es sobre lo que filtra assets/js/people-prototype.js.
  const data = [
    `data-interests="${esc(p.interests.join(" "))}"`,
    `data-motivations="${esc(p.motivations.join(" "))}"`,
  ].join(" ");

  return `      <li class="card card-person" data-type="persona" ${data}>
        <div class="card-top">
          <div class="avatar" aria-hidden="true">${esc(
            p.alias.slice(0, 1).toUpperCase()
          )}</div>
          <div>
            <h3>${esc(p.alias)}</h3>
            <div class="meta"><span class="type">Perfil ficticio</span></div>
          </div>
        </div>
        <p class="person-headline">${esc(p.headline)}</p>
        <p class="desc">${esc(p.bio)}</p>
        ${chipList("Le interesa", p.interests, interests)}
        ${chipList("Participaría para", p.motivations, motivations, "tags-motivation")}
        ${facetList("Cómo le gustaría aportar", p.contributions)}
        ${facetList("Comunidades que le encajarían", p.communityInterests)}
      </li>`;
}

/** Botones de filtro del prototipo. Llegan `hidden`: sin JavaScript no harían
 *  nada y un control muerto es peor que ninguno (assets/js/people-prototype.js
 *  los destapa). */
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

  return `      <div class="filters" id="filtros-personas" hidden>
        <p class="filters-intro">Filtra para ver cómo se buscaría a alguien con intereses parecidos a los tuyos.</p>${group(
          "Intereses",
          interests,
          "interests"
        )}${group("Motivaciones", motivations, "motivations")}
        <div class="filters-foot">
          <button type="button" class="btn btn-ghost btn-sm" id="limpiar-filtros" hidden>Quitar filtros</button>
          <p class="filters-count" id="cuenta-personas" role="status" aria-live="polite"></p>
        </div>
      </div>`;
}

/* ---------- iniciativas ----------
   Propuestas de gente concreta (data/initiatives.json). Lo que no está
   decidido se escribe "por definir": nunca se rellena con un dato inventado. */

const PENDING = '<span class="pending">Por definir</span>';

function initiativeHtml(ini, statuses, config) {
  const status = statuses[ini.status] ?? ini.status;
  const contact = ini.contactUrl
    ? `<a href="${esc(ini.contactUrl)}" rel="noopener">${esc(
        ini.organizer || "Escribir a quien lo propone"
      )}</a>`
    : ini.organizer
    ? esc(ini.organizer)
    : PENDING;

  const row = (label, value) =>
    `<div class="initiative-row"><span class="facet-label">${esc(
      label
    )}</span><p>${value}</p></div>`;

  return `      <article class="panel initiative" aria-labelledby="ini-${esc(ini.id)}">
        <p class="initiative-status"><span class="badge badge-seeking">${esc(status)}</span></p>
        <h3 id="ini-${esc(ini.id)}">${esc(ini.title)}</h3>
        <p class="initiative-summary">${esc(ini.summary)}</p>
        ${ini.what ? `<p>${esc(ini.what)}</p>` : ""}
        ${ini.why ? `<p>${esc(ini.why)}</p>` : ""}
        ${facetList("Qué hace falta", ini.helpNeeded)}
        <div class="initiative-meta">
          ${row("Quién lo propone", contact)}
          ${row("Fecha", ini.date ? esc(ini.date) : PENDING)}
          ${row("Sitio", ini.place ? esc(ini.place) : PENDING)}
        </div>
        ${
          ini.notes
            ? `<p class="initiative-note"><strong>Ojo:</strong> ${esc(ini.notes)}</p>`
            : ""
        }
      </article>`;
}

/* ---------- botones cuyo destino sale de data/config.json ----------
   Si la URL no está configurada NO se inventa ni se simula un envío: se dice
   que falta y se ofrece la vía que sí existe. */

function ctaHtml({ url, label, pendingText, fallbackLabel, fallbackUrl }) {
  if (url) {
    return `        <a class="btn btn-primary" href="${esc(
      url
    )}" rel="noopener">${esc(label)}<span class="sr-only"> (formulario externo)</span></a>`;
  }
  return `        <p class="cta-pending"><strong>${esc(
    label
  )}:</strong> ${esc(pendingText)}</p>
        <a class="btn btn-ghost" href="${esc(fallbackUrl)}" rel="noopener">${esc(
    fallbackLabel
  )}</a>`;
}

/* ---------- URL del repositorio ----------
   Se normaliza en todas las páginas a partir de `repoUrl` de data/config.json,
   para que renombrar o mover el repo sea cambiar una línea. Solo se toca el
   tramo `github.com/owner/repo`: lo que va detrás (/issues/new, /blob/main/…)
   se conserva. Los repos de terceros se dejan en paz. */

const FOREIGN_OWNERS = ["ComBuildersES"];

function normalizeRepoUrls(html, repoUrl) {
  const skip = FOREIGN_OWNERS.join("|");
  const re = new RegExp(
    `https://github\\.com/(?!(?:${skip})/)[A-Za-z0-9._-]+/[A-Za-z0-9._-]+`,
    "g"
  );
  return html.replace(re, repoUrl.replace(/\/$/, ""));
}

/** Sustituye el cuerpo de un bloque generado del HTML.
 *  `name` es el marcador completo: "CARDS:activas", "CTA:iniciativa"… */
function replaceBlock(html, name, body) {
  const re = new RegExp(
    `(<!-- ${name}[\\s\\S]*?-->)[\\s\\S]*?(<!-- /${name} -->)`
  );
  if (!re.test(html)) throw new Error(`No encuentro el bloque ${name}`);
  return html.replace(re, `$1\n${body}\n        $2`);
}

function replaceCount(html, gridId, n) {
  const re = new RegExp(
    `(<span data-count-for="${gridId}">)\\d+(</span>)`
  );
  return html.replace(re, `$1${n}$2`);
}

/* ---------- main ---------- */

const read = async (file) =>
  JSON.parse(await readFile(new URL(`data/${file}`, root), "utf8"));

const config = await read("config.json");
const people = await read("people-prototype.json");
const initiativesFile = await read("initiatives.json");
const repoUrl = (config.repoUrl ?? "").replace(/\/$/, "");
if (!repoUrl) throw new Error("data/config.json: falta `repoUrl`");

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
  const show = (c) => (isAlmeria(c) || include.has(c.id)) && !exclude.has(c.id);

  // Cache-buster: raw.githubusercontent (Fastly) cachea 5 min y durante ese rato
  // distintos POP sirven copias distintas tras un cambio. El snapshot committeado
  // tiene que reflejar el estado REAL del directorio, no una copia rezagada.
  const res = await fetch(`${UPSTREAM}?_=${Date.now()}`);
  if (!res.ok) throw new Error(`Upstream devolvió HTTP ${res.status}`);
  const all = await res.json();

  // include/exclude son la única curación manual. Avisa si alguno ya no existe
  // upstream (id renumerado o comunidad borrada), para poder limpiarlo.
  const fantasma = [...include, ...exclude].filter(
    (id) => !all.some((c) => c.id === id)
  );
  if (fantasma.length) {
    console.warn(
      `Aviso: ids en community-filter.json que ya no existen upstream: ${fantasma.join(", ")}`
    );
  }

  // Las fichas provisionales dejan de serlo en cuanto la comunidad aparece en el
  // directorio: entonces basta con borrarlas de aquí (si su location es de Almería
  // se muestran solas; si no, se añade su id a `include` en community-filter.json).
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

// Activas primero y, dentro de cada grupo, por id: orden estable para que
// el diff del seed sea legible. El orden que ve la gente se baraja aparte.
communities.sort(
  (a, b) => Number(isActive(b)) - Number(isActive(a)) || a.id - b.id
);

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

/* ---------- HTML ---------- */

const indexPath = new URL("index.html", root);
let html = await readFile(indexPath, "utf8");

html = replaceBlock(html, "CARDS:activas", activas.map(cardHtml).join("\n"));
html = replaceBlock(html, "CARDS:standby", standby.map(cardHtml).join("\n"));
html = replaceCount(html, "grid-activas", activas.length);
html = replaceCount(html, "grid-standby", standby.length);

html = replaceBlock(
  html,
  "CARDS:personas",
  [
    personFiltersHtml(people),
    `      <ul class="grid grid-personas" id="grid-personas">`,
    people.profiles.map((p) => personCardHtml(p, people)).join("\n"),
    `      </ul>`,
  ].join("\n")
);

html = replaceBlock(
  html,
  "CARDS:iniciativas",
  initiativesFile.initiatives
    .map((i) => initiativeHtml(i, initiativesFile.statuses, config))
    .join("\n")
);

// Un bloque por sitio donde aparece el botón: replaceBlock sustituye la primera
// coincidencia, así que cada uno lleva su nombre.
const interesCta = (label) =>
  ctaHtml({
    url: config.interestFormUrl,
    label,
    pendingText:
      "el formulario todavía no está abierto. Mientras tanto, la vía que hay es el repositorio.",
    fallbackLabel: "Decirlo en el repositorio",
    fallbackUrl: `${repoUrl}/issues/new`,
  });

html = replaceBlock(html, "CTA:interes-personas", interesCta("Me gustaría formar parte"));
html = replaceBlock(html, "CTA:interes-participar", interesCta("Me gustaría formar parte"));
html = replaceBlock(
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

// Páginas que solo necesitan la URL del repo normalizada.
const PAGES = ["faq/index.html", "contribuir/index.html", "proyecto/index.html"];
const pages = [];
for (const rel of PAGES) {
  const url = new URL(rel, root);
  let current;
  try {
    current = await readFile(url, "utf8");
  } catch {
    continue; // página que todavía no existe: no es un error.
  }
  pages.push({ rel, url, current, next: normalizeRepoUrls(current, repoUrl) });
}

html = normalizeRepoUrls(html, repoUrl);

const seedPath = new URL("data/communities.seed.json", root);

if (check) {
  const currentSeed = await readFile(seedPath, "utf8");
  const currentHtml = await readFile(indexPath, "utf8");
  // generatedAt cambia cada día: se ignora al comparar.
  const strip = (s) => s.replace(/"generatedAt": "[^"]*",\n/, "");
  const stale = [];
  if (strip(currentSeed) !== strip(seed)) stale.push("data/communities.seed.json");
  if (currentHtml !== html) stale.push("index.html");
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
  await writeFile(indexPath, html);
  written.push(fileURLToPath(indexPath));
  for (const p of pages) {
    if (p.current === p.next) continue;
    await writeFile(p.url, p.next);
    written.push(fileURLToPath(p.url));
  }
  console.log(`Escritos:\n  ${written.join("\n  ")}`);
}
