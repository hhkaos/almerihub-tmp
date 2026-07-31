// Herramienta de mantenimiento. Descarga los logos de las comunidades desde el
// directorio nacional y los deja en assets/img/logos/.
//
//   node tools/fetch-logos.mjs
//
// ¿Por qué copiarlos en vez de enlazarlos? Porque la web promete "sin recursos
// de terceros": si el navegador pidiera las imágenes a otro dominio, ese dominio
// vería la IP de quien visita la página. Copiarlos cuesta una ejecución manual
// de vez en cuando y mantiene la promesa.
//
// Se reescalan a 128 px porque en la tarjeta se ven a ~46 px y los originales
// llegan a pesar 100 KB. Necesita `sips` (macOS) y `cwebp`; si no están, guarda
// el original y avisa.

import { mkdir, writeFile, unlink, stat, readFile } from "node:fs/promises";
import { execFile } from "node:child_process";
import { promisify } from "node:util";

const run = promisify(execFile);
const root = new URL("../", import.meta.url);
const outDir = new URL("assets/img/logos/", root);

const UPSTREAM =
  "https://raw.githubusercontent.com/ComBuildersES/communities-directory/master/public/data/communities.json";
const IMAGES_BASE = "https://combuilderses.github.io/communities-directory/";
const MAX_PX = 128;

const has = async (bin) =>
  run("which", [bin]).then(
    () => true,
    () => false
  );

// Mismo filtro que assets/js/communities.js y tools/build-seed.mjs: todo
// Almería del directorio, más los ajustes de data/community-filter.json.
const isAlmeria = (c) => /almer[íi]a/i.test(c.location ?? "");
const filter = JSON.parse(
  await readFile(new URL("data/community-filter.json", root), "utf8")
);
const include = new Set(Object.keys(filter.include ?? {}).map(Number));
const exclude = new Set(Object.keys(filter.exclude ?? {}).map(Number));
const show = (c) => (isAlmeria(c) || include.has(c.id)) && !exclude.has(c.id);

const all = await (await fetch(UPSTREAM)).json();
await mkdir(outDir, { recursive: true });

const puedeReescalar = (await has("sips")) && (await has("cwebp"));
if (!puedeReescalar) {
  console.warn(
    "Aviso: falta sips o cwebp. Se guardan los originales sin reescalar (pueden pesar ~100 KB).\n"
  );
}

let ok = 0;
const sinLogo = [];

for (const c of all.filter(show)) {
  if (!c.thumbnailUrl) {
    sinLogo.push(c.name);
    continue;
  }

  const url = new URL(c.thumbnailUrl, IMAGES_BASE).href;
  const res = await fetch(url);
  if (!res.ok) {
    console.warn(`  ${c.name}: HTTP ${res.status} en ${url}`);
    sinLogo.push(c.name);
    continue;
  }

  const original = Buffer.from(await res.arrayBuffer());
  const dest = new URL(`${c.id}.webp`, outDir);

  if (!puedeReescalar) {
    await writeFile(dest, original);
  } else {
    // sips no escribe webp, así que se pasa por png y se recodifica con cwebp.
    const tmpIn = new URL(`.${c.id}.in.webp`, outDir);
    const tmpPng = new URL(`.${c.id}.png`, outDir);
    await writeFile(tmpIn, original);
    try {
      await run("sips", [
        "-s",
        "format",
        "png",
        "-Z",
        String(MAX_PX),
        tmpIn.pathname,
        "--out",
        tmpPng.pathname,
      ]);
      await run("cwebp", ["-quiet", "-q", "82", tmpPng.pathname, "-o", dest.pathname]);
    } finally {
      await unlink(tmpIn).catch(() => {});
      await unlink(tmpPng).catch(() => {});
    }
  }

  const { size } = await stat(dest);
  console.log(
    `  ${String(c.id).padStart(4)}  ${c.name.padEnd(24)} ${(size / 1024).toFixed(1)} KB`
  );
  ok++;
}

console.log(`\n${ok} logos en assets/img/logos/.`);
if (sinLogo.length) {
  console.log(
    `Sin logo en el directorio (saldrán con iniciales): ${sinLogo.join(", ")}.`
  );
  console.log(
    "Si alguna quiere logo, se sube al directorio nacional, no a este repo."
  );
}
console.log("\nAhora ejecuta `node tools/build-seed.mjs` para regenerar las tarjetas.");
