# AlmeriHub

**Conecta con personas que comparten tus inquietudes tecnológicas en Almería.**

Una web estática para que sea más fácil encontrar a gente con intereses afines,
descubrir las comunidades que ya existen y montar cosas juntos.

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
| **Funciona** | El **directorio de comunidades** de la provincia (activas y en stand-by), sincronizado con el directorio nacional de comunidades tech. |
| **Es una demostración** | El **prototipo de directorio de personas** de la portada: 5 perfiles **inventados** con filtros que funcionan, para validar la idea. No hay directorio real y nadie está dado de alta. |
| **Es una propuesta** | La sección de **iniciativas**: ideas que buscan colaboradores. Nada confirmado, y AlmeriHub no las organiza. |
| **Planeado, no existe** | Directorio de personas real con altas voluntarias, calendario unificado de eventos, mantenimiento distribuido. Ver [SPEC.md](SPEC.md). |

## Cómo participar

**Para decir que algo te interesa no hace falta cuenta de GitHub ni saber programar.**
Las vías están en [la portada](https://almerihub.github.io/#participar):

- Decir que te interesaría aparecer en el futuro directorio de personas.
- Proponer una iniciativa que busque gente.
- Añadir o corregir una comunidad (se hace en el directorio nacional).
- Echar una mano con la web o con el rumbo del proyecto.

Lo técnico está en [CONTRIBUTING.md](CONTRIBUTING.md).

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
- **Los perfiles de personas son ficticios** y están etiquetados como tales en la propia
  tarjeta, no solo en el aviso de la sección.
- **Sin cookies, sin analítica, sin recursos de terceros.** Lo único que se guarda es una
  copia del directorio en `localStorage` para que cargue rápido.

```text
index.html                    portada (hero → personas → iniciativas → comunidades)
proyecto/                     por qué existe, quién es bienvenido, gobernanza, qué no es
faq/                          preguntas frecuentes
contribuir/                   cómo añadir o corregir una comunidad, y tocar la web
assets/css/main.css           estilos (mobile-first)
assets/js/communities.js      barajado + revalidación del directorio en segundo plano
assets/js/people-prototype.js filtros del prototipo de personas
assets/img/logos/             copias locales de los logos del directorio
data/config.json              URLs externas (repo, formularios). Ver abajo
data/people-prototype.json    perfiles FICTICIOS del prototipo
data/initiatives.json         iniciativas que buscan gente
data/community-filter.json    afina el filtro de comunidades, normalmente vacío
data/descriptions.json        descripciones de las tarjetas de comunidad
data/pending-upstream.json    fichas provisionales, alta en el directorio en curso
data/communities.seed.json    snapshot generado, no editar a mano
tools/build-seed.mjs          regenera el seed y los bloques generados del HTML
tools/fetch-logos.mjs         descarga y reescala los logos
SPEC.md                       por qué está hecho así
```

## Configuración

Los destinos de los botones salen de `data/config.json` y se inyectan en el HTML al
ejecutar el build. **Una URL vacía no se inventa**: la web dice que no está configurada y
ofrece la vía que sí existe (el repositorio).

| Clave | Para qué |
|---|---|
| `repoUrl` | Repositorio del proyecto. Se normaliza en todas las páginas: renombrarlo es cambiar esta línea. |
| `interestFormUrl` | Formulario externo de "me gustaría formar parte" (previsto: Google Forms). Vacío de momento. |
| `initiativeFormUrl` | Formulario externo para proponer una iniciativa. Vacío de momento. |
| `contactUrl` | Contacto que no requiera GitHub. Vacío de momento. |

No se incrustan formularios de terceros: un enlace externo basta y no mete scripts
ajenos en una web que promete no tener ninguno.

Los datos editables a mano:

- **Perfiles del prototipo**: `data/people-prototype.json`. Todos ficticios, sin datos de
  contacto y sin nada que simule adopción. Los vocabularios `interests` y `motivations`
  del propio fichero generan los filtros.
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
