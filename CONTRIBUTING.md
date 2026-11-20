# Cómo contribuir a AlmeriHub

AlmeriHub es una iniciativa **independiente**: no pertenece a ninguna comunidad y
aparecer en el directorio no implica respaldarla. Hoy la mantiene un grupo muy pequeño
de personas, y la intención es que la cuide más gente con el tiempo.

Es un repo de GitHub. Todo lo que ves se cambia con un *pull request*, y no hace falta
saber programar para la mayoría de cosas.

> **Si solo quieres decir que te interesa participar, no necesitas nada de esto.**
> Ni cuenta de GitHub, ni saber programar: puedes expresarlo desde el
> [directorio de personas](https://almerihub.github.io/directorio/#personas). Este documento es para
> quien quiere cambiar el contenido o el código.

Si algo de aquí no se entiende, [abre un issue](https://github.com/AlmeriHub/almerihub.github.io/issues/new)
y lo hacemos por ti. En serio: preferimos eso a que te quedes fuera.

---

## Añadir una comunidad

**La regla corta: da de alta tu comunidad en el directorio nacional de comunidades tech y aparecerás aquí.**

AlmeriHub no mantiene su propio censo de comunidades. Es la vista de Almería del
[directorio nacional de comunidades tech](https://combuilderses.github.io/communities-directory/es/),
un proyecto nacional, ajeno a esta web, que ya recoge más de 600 comunidades tech de
toda España. Con un
alta apareces en las dos webs (y en las de otras provincias que usan el mismo directorio),
y los datos viven en un único sitio en vez de desperdigados.

### Paso 1 — Alta en el directorio nacional

Ve a [combuilderses.github.io/communities-directory](https://combuilderses.github.io/communities-directory/es/)
y sigue su procedimiento de alta. Necesitarás, como mínimo: nombre, web, tipo de
comunidad, ubicación y unas etiquetas de temática.

### Paso 2 — Ya está

Si en el directorio tu comunidad tiene la ubicación en Almería (o en un municipio de la
provincia: Roquetas, Viator…), **no hay que hacer nada más**: esta web muestra sola
todas las de Almería y tu comunidad aparecerá en la portada en la siguiente carga.

La excepción es si tu comunidad es de aquí pero en el directorio no tiene una ubicación
concreta (una iniciativa regional o "virtual"). Entonces se añade su `id` a mano en
[`data/community-filter.json`](data/community-filter.json), dentro de `include`:

```json
{
  "include": { "TU_ID": "por qué se incluye pese a no tener location de Almería" }
}
```

Se puede editar desde la web de GitHub, sin instalar nada: abre el fichero, pulsa el
lápiz y GitHub te crea el PR solo. O abre un issue y lo hacemos nosotros.

> **¿Por qué por ubicación y no una lista a mano?** Para que una comunidad nueva de
> Almería aparezca sola, sin que nadie tenga que tocar este repo. `include`/`exclude`
> en `community-filter.json` quedan solo para los casos raros.

---

<a id="organizadores"></a>

## Coordinarse con otras comunidades

Hay un grupo informal donde quien organiza comunidades en la provincia se coordina para
no pisarse las fechas, compartir ponentes y espacios, y montar cosas juntas.

**Es un canal entre comunidades, no el órgano que gobierna esta web.** No decide sobre
AlmeriHub, y estar o no estar en él no cambia nada de lo que se puede proponer aquí: las
decisiones sobre el proyecto se discuten en abierto, en este repositorio.

**Si promueves una comunidad tech en Almería, te queremos ahí.** Da igual que lleve años
funcionando o que la estés empezando esta semana. Para entrar,
[abre un issue](https://github.com/AlmeriHub/almerihub.github.io/issues/new) y te
contamos. No hace falta que tu comunidad esté ya listada aquí.

---

<a id="participar"></a>

## Decir que te interesa participar

Esto **no requiere GitHub**. Son dos cosas distintas:

- **El futuro directorio de personas.** Todavía no existe: en la portada hay un
  prototipo con perfiles inventados. Si te interesaría aparecer, se dice en un
  [formulario](https://docs.google.com/forms/d/e/1FAIpQLSekU7pcYX8kH-RY5wyI8rid4tI36cMNCgSA1Up6u3ZP6VIY0A/viewform)
  (`interestFormUrl` en [`data/config.json`](data/config.json)). **Con lo que envíes no
  se crea ningún perfil público.** Quien prefiera no usar un formulario de Google puede
  decirlo por el repositorio.
- **Proponer una iniciativa.** Una idea que busca gente: una charla, un taller, un grupo
  de estudio, un evento. Se publica en la sección de iniciativas de la portada. La vía
  preferente es un formulario externo (`initiativeFormUrl`); el issue queda como opción
  técnica.

AlmeriHub no organiza esas iniciativas ni garantiza que salgan adelante: hace de tablón.

---

<a id="iniciativas"></a>

## Añadir o cambiar una iniciativa

Las iniciativas viven en [`data/initiatives.json`](data/initiatives.json). Para añadir
una, se copia un objeto de `initiatives` y se rellena:

```json
{
  "id": "slug-corto",
  "title": "Título de la iniciativa",
  "status": "buscando-colaboradores",
  "summary": "Dos o tres frases: qué es y a quién puede interesar.",
  "what": "Explicación del formato, si hace falta.",
  "why": "Por qué tiene sentido aquí. Opcional.",
  "organizer": null,
  "contactUrl": null,
  "date": null,
  "place": null,
  "helpNeeded": ["Qué hace falta", "Y qué más"],
  "notes": "Avisos. Por ejemplo: que no hay nada confirmado.",
  "proposers": [
    { "name": "Nombre", "photo": "nombre.jpg", "contactUrl": "https://…" }
  ]
}
```

`proposers` es opcional y solo se rellena **con permiso de quien aparece**. La foto
va en `assets/img/personas/` y `contactUrl` puede ser un perfil, un correo
(`mailto:`) o lo que esa persona prefiera. Sin `proposers`, la web pone
"por definir": nunca una foto ni un contacto inventados.

**La regla que no se salta: no se inventan datos.** Si no hay fecha, sitio, persona de
contacto o enlace, se deja en `null` y la web escribe "por definir" en su lugar. Los
estados disponibles están en `statuses`, en el mismo fichero.

Después hay que regenerar el HTML (`node tools/build-seed.mjs`): las tarjetas se pintan
en tiempo de build. Si no puedes ejecutarlo, abre el PR igual y lo regeneramos.

---

<a id="prototipo"></a>

## Tocar el prototipo de directorio de personas

Los perfiles están en [`data/people-prototype.json`](data/people-prototype.json) y
**todos son inventados**. Si los cambias:

- Que sigan siendo claramente ficticios y verosímiles.
- Sin datos de contacto, sin testimonios, sin cifras de seguidores ni nada que simule
  que hay gente apuntada.
- Los intereses y motivaciones de cada perfil son *slugs* de los vocabularios
  `interests` y `motivations` del propio fichero: con ellos se construyen los filtros.

Es una demostración para validar la idea, no el directorio real. El directorio real
exigirá altas voluntarias y control de cada persona sobre sus datos, y eso **no está
construido**.

---

<a id="dudas"></a>

## ¿Mi comunidad encaja en el directorio?

**En la duda, proponla.** Preferimos pecar de inclusivos.

Los requisitos son pocos: que tenga base en Almería, que sea tech en un sentido
amplio y que **no tenga ánimo de lucro**.

Dónde está el límite de "comunidad tech" no es una pregunta cerrada, y no la
respondemos nosotros por nuestra cuenta: se está debatiendo en abierto en
[este hilo de Community Builders](https://github.com/ComBuildersES/communities-directory/issues/62),
donde puedes leer los casos dudosos y opinar. Nuestra postura, alineada con ese hilo:

- **"Tech" en sentido transversal, no purista.** Si lo limitáramos a informática pura
  se quedaría fuera gente que claramente aporta. El Wikiproyecto Almería es el ejemplo:
  casi nadie allí es informático, pero comparten valores y dinámicas de comunidad tech.
- **Cuenta el espíritu de comunidad, no la etiqueta.** Una iniciativa que en la práctica
  funciona como negocio o escuela con envoltorio comunitario no encaja, aunque se
  declare *non-profit*.
- **Temática mixta no excluye.** Tech + cultura, tech + deporte, sectoriales tipo
  AgroTech o CivicTech: entran con sus etiquetas puestas, para que quien quiera
  pueda distinguirlas.
- **Los eventos sueltos no son comunidad.** Listamos comunidades y organizaciones,
  no un hackathón concreto — salvo conferencias recurrentes con identidad propia.

<a id="comercial"></a>

### Si tu actividad es comercial

Este no es tu sitio, y no es nada personal: la web existe para dar visibilidad a
iniciativas sin ánimo de lucro y mezclarlas con promoción comercial le quitaría
todo el sentido.

Para llegar a público tech en Almería tienes alternativas mejores:
[Meetup](https://www.meetup.com/), [Eventbrite](https://www.eventbrite.es/) o
[Luma](https://lu.ma/) para tus propios eventos, LinkedIn para difusión, y los
canales de las comunidades listadas si alguna considera que tu propuesta les
interesa — pregúntales directamente.

Cobrar entrada **no** te convierte en comercial: muchas conferencias sin ánimo de lucro
cobran para cubrir sala, catering o viajes de ponentes. La diferencia está en si alguien
se lleva beneficio.

---

<a id="eventos"></a>

## Que tus eventos aparezcan automáticamente

**Hoy: publica un `.ics` y pásanos el enlace.** Un calendario en una URL estable, nada más.
Meetup, Google Calendar, Luma y Eventbrite ya lo exportan; no tienes que montar nada.
El enlace va en tu ficha del directorio.

Es lo que nos permitirá montar el calendario unificado de la provincia: una sola
página donde ver qué pasa esta semana en Almería.

**A futuro: OpenTechEvents.** ICS se queda corto para eventos técnicos — no sabe de
ponentes, precios, CFP ni accesibilidad. Hay una conversación abierta entre varias
comunidades alrededor de la spec [OpenTechEvents](https://opentechevents.org/) para
llegar a algo más versátil:
un feed JSON en URL estable, descubrible con un `<link>` en el `<head>` de tu web y
exportable a iCal, RSS y schema.org sin duplicar trabajo. **No hace falta que hagas nada
ahora**; si te apetece seguir o participar en esa conversación, es pública.

---

<a id="corregir"></a>

## Mantener los datos al día

**Los datos de tu comunidad se corrigen en el
[directorio nacional](https://combuilderses.github.io/communities-directory/es/), no aquí.**
Nombre, web, redes, estado, etiquetas de temática, público al que os dirigís: todo eso
vive en su `communities.json`. Lo cambias allí y en unas horas se refleja en esta web
sola — y de paso en cualquier otra web provincial que use los mismos datos.

**Esta web no sobrescribe el directorio.** Es una decisión deliberada: si dejáramos
parches locales, acabaríamos con dos versiones de la verdad y el trabajo de mantener el
directorio nacional se desperdiciaría. Lo que se ve aquí es lo que hay allí.

Si organizas una comunidad, **revisa su ficha de vez en cuando**. Merece especialmente la pena:

- **Las etiquetas de temática** (`tags`). Sin ellas, tu tarjeta sale desnuda y cuesta más
  que alguien con tus mismos intereses te encuentre.
- **El público al que os dirigís** (`targetAudience`). Es lo que hace que la tarjeta diga
  "va bien para estudiantes / junior / cambio de sector", que es justo lo que mira quien
  duda de si encajará ahí. El catálogo de públicos está
  [aquí](https://github.com/ComBuildersES/communities-directory/blob/master/public/data/audience.json).
- **El estado** (`status`), si habéis parado o habéis vuelto.

### Lo único que vive en este repo

Las **descripciones** de las tarjetas: el directorio no tiene un campo para eso, así que
las hemos escrito nosotros, en [`data/descriptions.json`](data/descriptions.json). Son
texto nuestro, no datos del directorio.

Las escribimos sin consultaros. **Si la de tu comunidad no os representa, cambiadla.**
Es un PR de una línea y lo aceptamos sin discutir: es vuestra comunidad, no nuestra.

---

<a id="reactivar"></a>

## Comunidades en stand-by

Las comunidades paradas no se borran: se quedan marcadas como "en stand-by". Sirven
para saber qué se ha intentado ya en Almería, y varias podrían volver si alguien
coge el testigo.

**Si organizaste una de ellas**, nos gustaría hablar contigo:

- **¿Te replantearías retomarla?** Cuéntanos qué haría falta. A lo mejor es cuestión de
  encontrar a dos personas más, o un sitio donde quedar, y eso sí lo podemos mover.
- **¿Prefieres pasar el testigo?** Hay gente con ganas de organizar cosas que no sabe por
  dónde empezar, y arrancar sobre algo que ya existió es mucho más fácil que desde cero.
  Si te parece bien que otra gente lo retome, dínoslo y hacemos de puente.
- **¿No quieres ni una cosa ni otra?** Perfecto también. Y si prefieres que la
  comunidad no aparezca listada, la quitamos sin más.

**Si quieres coger tú una comunidad parada**, escríbenos y buscamos a quien la llevaba
para poneros en contacto.

Y lo operativo:

- **¿Tu comunidad ha vuelto?** Cambia su `status` a `active` en el directorio.
- **¿Quieres montar algo nuevo y buscas gente?** También va por issues. Difundir eso
  es literalmente para lo que existe esta web.

---

<a id="baja"></a>

## Quitar una comunidad

Pídelo y ya está, sin explicaciones. Un issue o un PR añadiendo tu `id` a `exclude` en
`community-filter.json`. Si además quieres salir del directorio nacional, eso se pide
allí.

---

<a id="textos"></a>

## Cambiar un texto de la web

**Los textos están en `content/*.md`.** No hay que tocar HTML: se abre el fichero
en GitHub, se pulsa el lápiz y se escribe. El nombre dice dónde sale (`home-hero.md`
es el titular de la portada, `proyecto.md` es la página del proyecto entera…).

Se escribe Markdown normal: `**negrita**`, `*cursiva*`, `[texto](enlace)`, listas
con `-` y encabezados con `#`. Dos marcas propias al final de una línea:

- `{.clase}` da un estilo al bloque. Lo usa el titular (`{.hero-title}`) y las
  entradillas (`{.lede}`).
- `{#ancla}` fija el id de un encabezado, para que un enlace no se rompa si el
  título cambia.

Lo que **no** se puede meter ahí: HTML, imágenes ni tablas. Si un texto necesita
eso, el sitio es el HTML.

**Las necesidades de la portada** son un fichero cada una en `content/dolores/`:

```markdown
---
orden: 3
etiqueta: Sé cosas y me encantaría compartirlas
destino: directorio/?ot=speakers#comunidades
cta: Comunidades abiertas a ponentes
motivaciones: compartir
---

El texto que se enseña cuando alguien la marca.
```

- `destino` y `cta`: a dónde lleva y con qué texto. **Es lo importante**: una
  necesidad sin destino concreto no orienta a nadie.
- `intereses` y `motivaciones`: slugs de los vocabularios de
  `data/people-prototype.json` (filtran el directorio de personas con `?i=` y `?m=`).
- Para filtrar comunidades, el destino lleva `?tipo=` (tipo de comunidad) o `?ot=`
  (a qué está abierta: `volunteers`, `collaborations`, `co-organisers`, `speakers`,
  `sponsors`, `venues`, `mentors`).

Añadir una necesidad nueva es añadir un fichero.

> **Sobre `openTo` / "abierta a…".** Es un campo del directorio nacional que recoge
> **disponibilidad declarada por la propia comunidad**. Vacío o ausente significa
> *sin información*, **nunca rechazo**, y no se deduce del tipo ni de la temática.
> Hoy ninguna comunidad de Almería lo tiene relleno, así que la web lo explica en vez
> de enseñar un filtro que no devuelve nada. Si organizas una comunidad, rellenarlo
> upstream es de lo más útil que puedes hacer por quien busca dónde encajar.

Después de cualquier cambio en `content/`, hay que ejecutar
`node tools/build-seed.mjs`. Si no puedes, abre el PR igual y lo regeneramos.

---

<a id="config"></a>

## Configurar los enlaces externos

Los destinos de los botones salen de [`data/config.json`](data/config.json), no del HTML:

| Clave | Para qué | Si está vacío |
|---|---|---|
| `repoUrl` | Repositorio del proyecto. Se inyecta en todas las páginas. | Error: es obligatorio |
| `interestFormUrl` | Formulario de "me gustaría formar parte" (previsto: Google Forms) | La web dice que no está abierto y ofrece el repositorio |
| `initiativeFormUrl` | Formulario para proponer una iniciativa | Igual: se ofrece el repositorio |
| `contactUrl` | Vía de contacto que no requiera GitHub | Se ofrece el repositorio |

Dos cosas importantes:

- **Una URL vacía no se inventa ni se simula.** No hay ningún formulario propio ni nada
  que finja guardar respuestas: si no hay destino configurado, la web lo dice.
- **No se incrustan formularios de terceros.** Un enlace externo basta y evita meter
  scripts ajenos en una web que promete no tener ninguno.

Al cambiar cualquiera de estas claves hay que ejecutar `node tools/build-seed.mjs` para
que se refleje en el HTML.

**Renombrar o mover el repositorio** es cambiar `repoUrl` y ejecutar el script: normaliza
la URL en todas las páginas HTML. En los `.md` hay que buscar y reemplazar a mano.

---

## Para quien mantiene el repo

Varias partes del HTML están generadas, no se editan a mano:

```bash
node tools/build-seed.mjs            # regenera el seed y los bloques generados del HTML
node tools/build-seed.mjs --check    # falla si algo está desactualizado (lo usa CI)
node tools/build-seed.mjs --offline  # sin red: re-renderiza desde el seed commiteado
```

Descarga el directorio, filtra por ubicación (Almería) aplicando los ajustes de
`data/community-filter.json`, y reescribe los bloques generados de `index.html`:

| Bloque | Sale de |
|---|---|
| `<!-- MD:nombre -->` | `content/nombre.md` |
| `<!-- CARDS:dolores -->`, `<!-- RESP:dolores -->` | `content/dolores/*.md` |
| `<!-- CARDS:activas -->`, `<!-- CARDS:standby -->` | el directorio nacional |
| `<!-- MURO:comunidades -->` | ídem, resumido para la portada |
| `<!-- CARDS:personas -->`, `<!-- CARDS:personas-teaser -->` | `data/people-prototype.json` |
| `<!-- CARDS:iniciativas -->`, `<!-- INI:teaser -->` | `data/initiatives.json` |
| `<!-- CTA:… -->` | `data/config.json` |

Eso es lo que hace que la web funcione con JavaScript desactivado. También normaliza
`repoUrl` en todas las páginas y avisa por consola si algún `id` de
`community-filter.json` ya no existe upstream.

`--offline` no toca los datos de las comunidades: re-renderiza el HTML a partir del seed
ya commiteado. Sirve para trabajar sin red; CI usa siempre la vía con red.

Requiere Node 18+. No hay dependencias que instalar.

Al tocar el render **de las comunidades** hay que tocar los dos sitios:
`tools/build-seed.mjs` (estático) y `assets/js/communities.js` (cliente). Producen el
mismo HTML a propósito. Los perfiles y las iniciativas solo se pintan en build: no hay
render en cliente que mantener.

---

<a id="gobernanza"></a>

## Gobernanza

Lo que hay hoy, dicho sin adornos: **no hay una estructura de gobernanza montada**. Lo
mantiene un grupo muy pequeño de personas, a ratos.

La intención, escrita para poder exigirla luego:

- Cualquiera puede proponer cambios, en el contenido y en el rumbo.
- Quien quiera implicarse de forma sostenida puede pasar a mantener el proyecto.
- Las decisiones se discuten en abierto, aquí.
- El objetivo es cuidado compartido, no propiedad de nadie.
- **Las comunidades listadas no son, por estar listadas, ni mantenedoras ni avalistas
  del proyecto.** Cualquiera puede pedir que su comunidad no aparezca.

Qué se revisa con más cuidado, según lo que se toque:

- **Datos de una comunidad:** se corrigen en el directorio nacional, no aquí.
- **Descripciones** (`data/descriptions.json`): si la propia comunidad pide un cambio en
  la suya, se acepta sin discutir.
- **Perfiles del prototipo:** solo se acepta contenido claramente ficticio.
- **Iniciativas:** solo se publica lo que la persona que la propone quiera hacer público,
  y nunca con datos inventados.
