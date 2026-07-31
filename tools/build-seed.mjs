// Herramienta de mantenimiento. NO hace falta para contribuir a la web:
// solo la ejecuta quien mantiene el repo, de vez en cuando.
//
//   node tools/build-seed.mjs          → regenera seed + tarjetas del index
//   node tools/build-seed.mjs --check  → falla si algo está desactualizado (CI)
//
// Qué hace:
//   1. Descarga el directorio de ComBuilders y filtra Almería.
//   2. Aplica data/overrides.json.
//   3. Escribe data/communities.seed.json.
//   4. Reescribe los bloques <!-- CARDS:… --> de index.html, para que la
//      página funcione sin JavaScript (SPEC.md §6.3).
//
// El HTML que sale de aquí tiene que coincidir con lo que pinta
// assets/js/communities.js. Si tocas uno, toca el otro.

import { readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

const root = new URL("../", import.meta.url);
const UPSTREAM =
  "https://raw.githubusercontent.com/ComBuildersES/communities-directory/master/public/data/communities.json";

const check = process.argv.includes("--check");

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
  audience: audienceStage(c.targetAudience),
  communityUrl: c.communityUrl ?? "",
  urls: c.urls ?? {},
  // Copia local del logo del directorio, descargada con tools/fetch-logos.mjs.
  // Si el directorio no tiene logo, la tarjeta cae en las iniciales.
  logo: c.thumbnailUrl ? `${c.id}.webp` : null,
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

function replaceBlock(html, name, body) {
  const re = new RegExp(
    `(<!-- CARDS:${name}[\\s\\S]*?-->)[\\s\\S]*?(<!-- /CARDS:${name} -->)`
  );
  if (!re.test(html)) throw new Error(`No encuentro el bloque CARDS:${name}`);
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

const communities = [...all.filter(show), ...pending]
  .map((c) => withDescription(c, descriptions))
  .map(normalize)
  // Activas primero y, dentro de cada grupo, por id: orden estable para que
  // el diff del seed sea legible. El orden que ve la gente se baraja aparte.
  .sort((a, b) => Number(isActive(b)) - Number(isActive(a)) || a.id - b.id);

const activas = communities.filter(isActive);
const standby = communities.filter((c) => !isActive(c));

console.log(
  `Almería: ${communities.length} comunidades (${activas.length} activas, ${standby.length} en stand-by)`
);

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
        "Snapshot del directorio de ComBuilders filtrado a Almería, con los overrides ya aplicados. Sirve para el primer render (sin caché) y como red de seguridad si el directorio no responde. NO se edita a mano: se regenera con `node tools/build-seed.mjs`. Para cambiar datos ve a ComBuilders o, si no cabe allí, a data/overrides.json.",
      generatedAt: new Date().toISOString().slice(0, 10),
      contentHash,
      source: UPSTREAM,
      communities,
    },
    null,
    2
  ) + "\n";

const indexPath = new URL("index.html", root);
let html = await readFile(indexPath, "utf8");
html = replaceBlock(html, "activas", activas.map(cardHtml).join("\n"));
html = replaceBlock(html, "standby", standby.map(cardHtml).join("\n"));
html = replaceCount(html, "grid-activas", activas.length);
html = replaceCount(html, "grid-standby", standby.length);

const seedPath = new URL("data/communities.seed.json", root);

if (check) {
  const currentSeed = await readFile(seedPath, "utf8");
  const currentHtml = await readFile(indexPath, "utf8");
  // generatedAt cambia cada día: se ignora al comparar.
  const strip = (s) => s.replace(/"generatedAt": "[^"]*",\n/, "");
  const stale = [];
  if (strip(currentSeed) !== strip(seed)) stale.push("data/communities.seed.json");
  if (currentHtml !== html) stale.push("index.html");
  if (stale.length) {
    console.error(
      `Desactualizado: ${stale.join(", ")}. Ejecuta \`node tools/build-seed.mjs\` y commitea.`
    );
    process.exit(1);
  }
  console.log("Todo al día.");
} else {
  await writeFile(seedPath, seed);
  await writeFile(indexPath, html);
  console.log(
    `Escritos ${fileURLToPath(seedPath)} y ${fileURLToPath(indexPath)}`
  );
}
