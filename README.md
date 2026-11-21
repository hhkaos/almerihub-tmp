# AlmeriHub

**El tablón del Almería tecnológico.**

Un sitio donde se ve lo que hay — personas, comunidades e ideas que buscan gente —
para que sea más fácil encontrar a quien comparte tus inquietudes y montar cosas
juntos. Un tablón no organiza nada ni es dueño de lo que cuelga en él: solo hace
que se vea. Web estática, sin backend.

AlmeriHub es una iniciativa **independiente, abierta y en construcción**. No es una
comunidad nueva, no organiza eventos y no representa al ecosistema almeriense:
**aparecer en el directorio no implica respaldar este proyecto**. La idea salió de
conversaciones informales entre gente relacionada con distintas comunidades de la
provincia, pero ninguna lo ha adoptado ni responde por él. Está contado en
[`/proyecto/`](proyecto/index.html).

Hay iniciativas parecidas en otras provincias, como
[GranadaTech](https://www.granadatech.org/); no existe ninguna relación formal entre ellas.

## Qué funciona y qué no

Para no vender humo, lo que hay ahora mismo:

| Estado | Qué es |
|---|---|
| **Funciona** | El **directorio de comunidades** de la provincia (activas y en stand-by), sincronizado con el [directorio nacional de comunidades tech](https://directory.communitybuilders.dev/), con filtros por tipo y por "abierta a…". |
| **Es una demostración** | El **prototipo de directorio de personas**: cinco perfiles ficticios y un perfil real incluido con autorización, con filtros para validar la idea. |
| **Es una propuesta** | La sección de **iniciativas**: ideas que buscan colaboradores. Nada confirmado, y AlmeriHub no las organiza. |
| **No existe todavía** | **Un directorio de eventos.** Es lo siguiente: hoy hay que seguir a cada comunidad por su cuenta. |
| **Planeado, no existe** | Directorio de personas real con altas voluntarias, calendario unificado de eventos, mantenimiento distribuido. Ver [SPEC.md](SPEC.md). |

## Cómo participar

**Para decir que algo te interesa no hace falta cuenta de GitHub ni saber programar.**
Las vías están en [Contribuir](https://almerihub.github.io/contribuir/) y en el [directorio de personas](https://almerihub.github.io/directorio/#personas):

- Decir que te interesaría aparecer en el futuro directorio de personas.
- Proponer una iniciativa que busque gente.
- Añadir o corregir una comunidad (se hace en el directorio nacional).
- Echar una mano con la web o con el rumbo del proyecto.

Lo técnico está en [CONTRIBUTING.md](CONTRIBUTING.md). Si vas a retomar el
proyecto o quieres entender por qué está hecho así, empieza por
[HANDOFF.md](HANDOFF.md).

## ¿Falta tu comunidad?

Date de alta en el
[directorio nacional de comunidades tech](https://combuilderses.github.io/communities-directory/es/)
con la ubicación en Almería. **Y ya**: esta web muestra sola todas las comunidades del
directorio cuya ubicación sea de la provincia, así que aparecerás sin tocar este repo.

Si tu comunidad es de aquí pero no tiene una ubicación concreta en el directorio (una
iniciativa regional, un evento itinerante…), abre un issue y la añadimos a mano.

## Cómo funciona

Web estática, sin build ni dependencias: HTML, CSS y dos módulos de JavaScript.
Se abre `index.html` en el navegador y ya.

- **Los datos de las comunidades vienen del [directorio nacional](https://github.com/ComBuildersES/communities-directory)**.
  Se muestran solas las de Almería: **esta web no sobrescribe el directorio**. Si un dato
  está mal, se corrige allí y se refleja aquí solo. `data/community-filter.json` solo
  afina casos raros.
- **El contenido está en el HTML**, así que la web funciona con JavaScript desactivado.
  El JS solo baraja el orden de las comunidades, revalida sus datos en segundo plano y
  activa los filtros del prototipo de personas.
- **El orden de las comunidades es aleatorio** en cada carga. No hay ranking.
- **Los perfiles ficticios y reales están etiquetados** en sus tarjetas. El perfil real
  se ha incluido con autorización de la persona.
- **Sin cookies ni analítica.** La foto del perfil real se carga desde su web. Lo único que se guarda es una
  copia del directorio en `localStorage` para que cargue rápido.

```text
index.html                   portada: el dolor primero, luego por dónde tirar
directorio/                  personas (prototipo) + comunidades, con filtros
iniciativas/                 ideas que buscan gente
proyecto/                    por qué existe, quién es bienvenido, gobernanza
faq/                         preguntas frecuentes
contribuir/                  cómo añadir o corregir una comunidad, y tocar la web

content/*.md                 LOS TEXTOS DE LA WEB. Ver abajo
content/dolores/*.md         los dolores de la portada, uno por fichero

assets/css/main.css          estilos (mobile-first)
assets/js/communities.js     barajado + revalidación del directorio
assets/js/dolores.js         selector de dolores de la portada
assets/js/filtros.js         filtros del prototipo de personas
assets/js/perfiles.js        modal y pestañas de los perfiles
assets/img/logos/            copias locales de los logos del directorio
assets/img/personas/         fotos de quien propone una iniciativa, si las cede

data/config.json             URLs externas (repo, formularios). Ver abajo
data/people-prototype.json   perfiles FICTICIOS del prototipo
data/people-real.json        perfiles reales autorizados
data/initiatives.json        iniciativas que buscan gente
data/community-filter.json   afina el filtro de comunidades, normalmente vacío
data/descriptions.json       descripciones de las tarjetas de comunidad
data/pending-upstream.json   fichas provisionales, alta en el directorio en curso
data/communities.seed.json   snapshot generado, no editar a mano

tools/build-seed.mjs         regenera el seed y los bloques generados del HTML
tools/markdown.mjs           conversor de Markdown mínimo que usa el build
tools/fetch-logos.mjs        descarga y reescala los logos
SPEC.md                      por qué está hecho así
```

## Cambiar los textos

**Los textos de la web están en `content/*.md`, no en el HTML.** Se editan como
texto normal (negritas con `**`, enlaces con `[texto](url)`, listas con `-`) desde la
web de GitHub, sin instalar nada. El nombre del fichero dice dónde sale:

| Fichero | Dónde aparece |
|---|---|
| `home-hero.md` | el titular de la portada |
| `home-selector.md` | la pregunta "¿con cuál te identificas?" |
| `home-personas.md`, `home-iniciativas.md`, `home-comunidades.md` | los bloques de la portada |
| `home-que-es.md`, `home-que-no-es.md` | los dos paneles |
| `home-participar.md` | la sección de participación |
| `directorio-personas.md`, `directorio-comunidades.md` | las cabeceras del directorio |
| `iniciativas-intro.md` | la entradilla de iniciativas |
| `proyecto.md` | la página del proyecto entera |

Hay dos marcas propias al final de una línea: `{.clase}` para darle un estilo al
bloque y `{#ancla}` para fijar el id de un encabezado (así un enlace no se rompe
si el título cambia).

**Las necesidades de la portada** son un fichero cada una en `content/dolores/`. La
cabecera dice en qué orden sale, qué texto lleva el botón, **a dónde lleva** y, si
toca, qué filtros del directorio activa:

```markdown
---
orden: 3
etiqueta: Sé cosas y me encantaría compartirlas
destino: directorio/?ot=speakers#comunidades
cta: Comunidades abiertas a ponentes
motivaciones: compartir
---

El texto que se enseña al marcarla.
```

`destino` y `cta` son lo importante: una necesidad sin destino concreto no orienta a
nadie. Añadir o quitar una es añadir o borrar un fichero. Después,
`node tools/build-seed.mjs`.

## Configuración

Los destinos de los botones salen de `data/config.json` y se inyectan en el HTML al
ejecutar el build. **Una URL vacía no se inventa**: la web dice que no está configurada y
ofrece la vía que sí existe (el repositorio).

| Clave | Para qué |
|---|---|
| `repoUrl` | Repositorio del proyecto. Se normaliza en todas las páginas: renombrarlo es cambiar esta línea. |
| `interestFormUrl` | Formulario de "me gustaría formar parte". **Configurado** (Google Forms). |
| `initiativeFormUrl` | Formulario para proponer una iniciativa. Vacío: la vía es el repositorio. |
| `contactUrl` | Contacto que no requiera GitHub. Vacío de momento. |

No se incrustan formularios de terceros: un enlace externo basta y no mete scripts
ajenos en una web que promete no tener ninguno.

Los datos editables a mano:

- **Perfiles del prototipo**: `data/people-prototype.json`. Todos ficticios, sin datos de
  contacto y sin nada que simule adopción. Los vocabularios `interests` y `motivations`
  del propio fichero generan los filtros.
- **Perfiles reales autorizados**: `data/people-real.json`, separados de los ejemplos.
- **Iniciativas**: `data/initiatives.json`. Lo que no está decidido se deja en `null` y la
  web escribe "por definir".
- **Futuro directorio real de personas**: no implementado. El esquema del prototipo está
  pensado para poder reutilizarse (alias, intereses, motivaciones, formas de aportar),
  añadiéndole lo que un directorio real necesita: alta voluntaria, contacto controlado por
  cada persona y forma de editar o desaparecer.

Al cambiar cualquiera de estos ficheros hay que regenerar el HTML.

## Mantenimiento

```bash
node tools/build-seed.mjs            # regenera seed + bloques generados del HTML
node tools/build-seed.mjs --check    # falla si algo está desactualizado (CI)
node tools/build-seed.mjs --offline  # sin red: re-renderiza desde el seed commiteado
node tools/fetch-logos.mjs           # descarga los logos nuevos del directorio
```

Requiere Node 18+. Sin `npm install`.

Al tocar cómo se pinta una tarjeta **de comunidad** hay que tocar **los dos** renders:
`tools/build-seed.mjs` (estático) y `assets/js/communities.js` (cliente). Producen el
mismo HTML a propósito. Los perfiles y las iniciativas solo se pintan en build.

## Licencia

Código bajo [MIT](LICENSE). Contenido de la web bajo
[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/deed.es).
Los datos de las comunidades son del directorio de ComBuilders, con su licencia.
