// Conversor de Markdown mínimo. Sin dependencias y a propósito limitado:
// lo justo para escribir los textos de la web en content/*.md sin tocar HTML.
//
// Soporta: # ## ###, párrafos, listas con "-", > cita, --- separador,
// **negrita**, *cursiva*, `código`, [texto](enlace) y {.clase} al final de una
// línea para darle una clase al bloque.
//
// Lo que NO soporta (y no debería): HTML crudo, imágenes, tablas, anidamiento.
// Si algún texto necesita eso, el sitio es el HTML, no un fichero de contenido.

const ESC = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ESC[c]);

/** Enlaces externos con rel="noopener"; los internos, limpios. */
const link = (text, href) => {
  const external = /^https?:\/\//.test(href);
  return `<a href="${esc(href)}"${external ? ' rel="noopener"' : ""}>${text}</a>`;
};

/** Marcas dentro de una línea. Se escapa ANTES, así que aquí ya no hay HTML. */
function inline(raw) {
  let s = esc(raw);
  s = s.replace(/`([^`]+)`/g, "<code>$1</code>");
  s = s.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_, t, h) => link(t, h));
  s = s.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
  s = s.replace(/(^|[^*])\*([^*]+)\*/g, "$1<em>$2</em>");
  // Guion largo con espacios: se evita que quede huérfano al final de línea.
  return s.replace(/ — /g, "&nbsp;— ");
}

/** "{.clase}" y "{#ancla}" al final de un bloque. Devuelve [texto, atributos].
 *  El ancla explícita importa: si un encabezado se renombra, el enlace que
 *  apuntaba a él sigue funcionando. */
function pullAttrs(text) {
  let attrs = "";
  let out = text;
  for (;;) {
    const m = out.match(/\s*\{([.#])([a-z0-9 _-]+)\}\s*$/i);
    if (!m) break;
    attrs = (m[1] === "." ? ` class="${esc(m[2])}"` : ` id="${esc(m[2])}"`) + attrs;
    out = out.slice(0, m.index);
  }
  return [out, attrs];
}

/** Id estable para un encabezado, para poder enlazarlo. */
const slug = (s) =>
  s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

/** Cabecera "---\nclave: valor\n---" al principio de un .md.
 *  Devuelve { data, body }. Sin cabecera, data queda vacío. */
export function frontMatter(src) {
  const m = String(src).match(/^---\n([\s\S]*?)\n---\n?/);
  if (!m) return { data: {}, body: String(src) };
  const data = {};
  for (const line of m[1].split("\n")) {
    const kv = line.match(/^([a-zA-Z0-9_-]+):\s*(.*)$/);
    if (kv) data[kv[1]] = kv[2].trim();
  }
  return { data, body: String(src).slice(m[0].length) };
}

export function markdown(src, { headingIds = true, indent = "" } = {}) {
  const blocks = String(src).trim().split(/\n{2,}/);
  const out = [];

  for (const block of blocks) {
    const lines = block.split("\n").map((l) => l.trimEnd());
    const first = lines[0].trim();

    if (/^---+$/.test(first)) {
      out.push("<hr>");
      continue;
    }

    const heading = first.match(/^(#{1,4})\s+(.*)$/);
    if (heading) {
      const level = heading[1].length;
      // Un encabezado puede continuar en la línea siguiente sin perder el nivel.
      const text = [heading[2], ...lines.slice(1)].join(" ").trim();
      const [clean, attrs] = pullAttrs(text);
      // Un id explícito ({#ancla}) manda sobre el deducido del texto.
      const id = /\bid=/.test(attrs) || !headingIds ? "" : ` id="${slug(clean)}"`;
      out.push(`<h${level}${id}${attrs}>${inline(clean)}</h${level}>`);
      continue;
    }

    if (lines.every((l) => /^-\s+/.test(l.trim()))) {
      const items = lines
        .map((l) => `<li>${inline(l.trim().replace(/^-\s+/, ""))}</li>`)
        .join("");
      out.push(`<ul>${items}</ul>`);
      continue;
    }

    if (lines.every((l) => /^>\s?/.test(l.trim()))) {
      const text = lines.map((l) => l.trim().replace(/^>\s?/, "")).join(" ");
      out.push(`<blockquote><p>${inline(text)}</p></blockquote>`);
      continue;
    }

    const [clean, attrs] = pullAttrs(lines.join(" ").trim());
    if (clean) out.push(`<p${attrs}>${inline(clean)}</p>`);
  }

  return out.map((b) => indent + b).join("\n");
}
