# Hand-off

Dónde está el proyecto, por qué está así y qué hay que saber para seguir. Para
quien lo retome dentro de seis meses, y para quien llegue nuevo.

Fecha: 20/11/2026. Rama `personas-first`.

> **Lo que te queda por hacer está en [TODO.md](TODO.md).** Este documento explica
> el estado y las decisiones; aquel es la lista de tareas.

---

## La idea en una frase

**AlmeriHub es un tablón.** Un sitio donde se ve lo que hay en Almería —personas,
comunidades, ideas que buscan gente— puesto por quien lo pone.

Un tablón no organiza nada, no es dueño de lo que cuelga en él y no habla en nombre
de nadie. Solo hace que se vea. Si alguna vez dudas de si algo encaja en el
proyecto, esa frase decide: casi todas las decisiones de abajo salen de ahí.

## Qué funciona hoy

| | |
|---|---|
| **Funciona** | El directorio de comunidades (16: 7 activas, 9 paradas), sincronizado con el directorio nacional, con filtros por tipo y por "abierta a…" |
| **Es una demostración** | El prototipo de directorio de personas: 5 perfiles **inventados** con filtros reales |
| **Es una propuesta** | Las iniciativas: hoy una, el Open Space de IA, sin fecha ni sitio |
| **No existe** | El directorio de personas real, el de eventos, y cualquier automatismo |

## Las páginas

```
/              el dolor primero: qué necesitas → por dónde seguir
/directorio/   personas (prototipo) + comunidades, en pestañas, con filtros
/iniciativas/  ideas que buscan colaboradores
/proyecto/     por qué existe, quién es bienvenido, independencia, gobernanza
/faq/          preguntas frecuentes
/contribuir/   cómo aparecer, corregir datos o tocar la web
```

---

## Cómo se trabaja aquí

**Los textos no están en el HTML.** Están en [`content/`](content/), en Markdown, y
se editan desde la web de GitHub sin instalar nada. El nombre del fichero dice dónde
sale. Dos marcas propias: `{.clase}` y `{#ancla}`.

**Partes del HTML están generadas.** Después de tocar `content/` o `data/`:

```bash
node tools/build-seed.mjs            # regenera todo lo generado
node tools/build-seed.mjs --check    # falla si algo quedó desactualizado (lo usa CI)
node tools/build-seed.mjs --offline  # sin red, re-renderiza desde el seed commiteado
```

| Bloque del HTML | Sale de |
|---|---|
| `<!-- MD:nombre -->` | `content/nombre.md` |
| `<!-- CARDS:dolores -->`, `<!-- RESP:dolores -->` | `content/dolores/*.md` |
| `<!-- GRAFO:escenas -->`, `<!-- GRAFO:leyenda -->` | `data/grafo.json` |
| `<!-- CARDS:activas -->`, `<!-- CARDS:standby -->`, `<!-- MURO:comunidades -->` | el directorio nacional |
| `<!-- CARDS:personas… -->` | `data/people-prototype.json` |
| `<!-- CARDS:iniciativas -->`, `<!-- INI:teaser -->` | `data/initiatives.json` |
| `<!-- CTA:… -->` | `data/config.json` |

**Regla que se cumple en todo el sitio:** sin JavaScript la web funciona. Todo el
contenido va en el HTML; el JS solo baraja, filtra y anima. Los controles que no
servirían de nada sin JS llegan con `hidden` y los destapa el propio script. Si
añades un control, hazlo igual.

---

## Las decisiones que no son obvias

Las que tienen más probabilidad de deshacerse por accidente.

### 1. Nadie es dueño de esto

La web **no dice** que la mantengan las comunidades listadas. Lo mantiene un grupo
muy pequeño de personas y no hay estructura de gobernanza. Aparecer en el directorio
**no implica respaldar el proyecto**, y eso se dice explícitamente.

Había una versión anterior escrita en primera persona del plural —"lo mantenemos
entre quienes organizamos estas comunidades"— que suena cercana y es falsa: implica
un respaldo que ninguna comunidad ha dado. Si esa voz reaparece en algún texto, hay
que corregirla. Está en `SPEC.md` §1.1.

### 2. El prototipo de personas es ficticio, y se dice dos veces

Aviso en la sección **y** "Perfil ficticio" en cada tarjeta. La redundancia es a
propósito: una captura de una tarjeta suelta tiene que seguir diciendo que es
inventada. Sin contactos, sin testimonios, sin cifras de seguidores.

### 3. No se inventan datos. Nunca

Si una iniciativa no tiene fecha, sitio o persona de contacto, se deja en `null` y la
web escribe "por definir". Si una URL de formulario no está configurada, la web dice
que no lo está en vez de enlazar a cualquier sitio. Un hueco honesto vale más que un
dato falso.

Lo mismo con `openTo` ("abierta a…"): vacío significa **sin información**, nunca
rechazo. Hoy ninguna comunidad de Almería lo tiene relleno, y la web lo explica en
vez de enseñar un filtro que no devuelve nada.

### 4. En el grafo, AlmeriHub no es un nodo

La representación obvia —un círculo en el centro con líneas hacia todo lo demás— es
el esquema de una organización paraguas, justo lo que el proyecto dice no ser.

Lo que se dibuja: en su escena **aparecen más comunidades, una iniciativa y más
gente**, nodos que llevaban ahí desde el primer fotograma sin verse (`latente` en el
código). No se
añade nada al grafo: a partir de ahí se ve lo que ya había. Es el tablón: no
participa, hace que se vea el resto. **Nada apunta hacia él, y debe seguir siendo
así.**

Hubo una versión anterior en la que todo empezaba en gris y AlmeriHub era un barrido
de luz que devolvía el color. Contaba lo mismo, pero dejaba las dos primeras escenas
apagadas y eso se lee como "no ha cargado".

### 5. Ir a una escena es reproducirla

La barra de escenas y un click en el lienzo pasan los dos por `reproducir()`: se
salta a la escena, se reanuda y, al acabar **esa** escena, el motor se para solo
(`soloUna`). Quien pulsa un tramo quiere ver ese tramo, no quedarse otra vez dentro
del bucle. El botón de play devuelve el bucle completo.

### 6. Los textos del grafo se escriben en data/grafo.json

Y el motor (`assets/js/grafo.js`) usa los `id` de cada escena para saber qué dibujar.
Si renombras un `id`, hay que cambiarlo también en el JS. El guion es un arco:
problema (01-02) → AlmeriHub (03) → consecuencias (04-07).

### 7. Esta web no sobrescribe el directorio nacional

Los datos de una comunidad se corrigen allí y se reflejan aquí solos. Lo único
nuestro son las descripciones (`data/descriptions.json`).

---

## Tres trampas que ya nos han mordido

**El directorio nacional movió su dataset.** La URL vieja devolvía 404 **en
silencio**: la web seguía viéndose perfecta porque manda el HTML generado, pero los
datos llevaban tiempo sin refrescarse. Hoy apunta a
`https://directory.communitybuilders.dev/data/communities.json`.

> Si algún día los datos "se quedan viejos" sin que nada falle a la vista, mira esa
> URL antes que nada. El fallo de red es silencioso por diseño, así que no se nota.

Y su esquema está en migración: `urls` llega como objeto o como lista, y la mayoría
de entradas nuevas **no traen `kind`** (se deduce del dominio). Eso lo resuelve
`urlsByKind()`, duplicada a propósito en `tools/build-seed.mjs` y
`assets/js/communities.js`: **si tocas una, toca la otra.**

**`[hidden]` no gana a `display`.** `.card` y `.btn` traen `display` propio en el
CSS, que pisa al atributo `hidden`. Hay un `[hidden] { display: none !important }`
global en `main.css` por eso. Si lo quitas, los filtros dejan de ocultar nada.

**Medir un lienzo que todavía está `hidden`.** Da 0x0, el canvas se queda con un mapa
de bits de 0x0 y nada vuelve a tocarlo salvo un `resize`: el grafo se ve como un
recuadro en blanco y no hay ningún error en consola que lo delate. Por eso
`grafo.js` destapa `.grafo-caja` **antes** de medir. Si añades otro dibujo que llegue
oculto, hazlo en ese orden.

---

## Mapa del repositorio

```
content/*.md              LOS TEXTOS. Se editan aquí, no en el HTML
content/dolores/*.md      las necesidades de la portada, una por fichero
data/config.json          URLs externas (repo, formularios)
data/grafo.json           guion del grafo de la portada
data/people-prototype.json  perfiles FICTICIOS
data/initiatives.json     iniciativas que buscan gente
data/descriptions.json    descripciones de las tarjetas de comunidad
data/community-filter.json  ajustes del filtro de comunidades, normalmente vacío
data/pending-upstream.json  fichas provisionales (alta upstream en curso)
data/communities.seed.json  snapshot generado, no editar
assets/js/communities.js  barajado + revalidación del directorio
assets/js/grafo.js        el grafo de la portada
assets/js/dolores.js      selector de necesidades + barajado del muro
assets/js/filtros.js      filtros de personas y comunidades
assets/js/pestanas.js     pestañas del directorio
tools/build-seed.mjs      genera todo lo generado
tools/markdown.mjs        conversor de Markdown mínimo, sin dependencias
tools/fetch-logos.mjs     descarga y reescala los logos
SPEC.md                   el porqué de cada decisión (OJO: está en .gitignore)
TODO.md                   lo que queda pendiente
```

Node 18+. Sin `npm install`: no hay dependencias.

---

## Lo que yo miraría primero si lo retomo

1. **¿Sigue viva la URL del directorio nacional?** `node tools/build-seed.mjs` lo
   dice en el acto.
2. **¿Existe ya el repo `AlmeriHub/almerihub.github.io`?** Mientras no exista, los
   enlaces al repositorio dan 404 (ver TODO.md).
3. **¿Ha rellenado alguien `openTo`?** En cuanto una comunidad lo haga, el filtro
   "abierta a…" aparece solo y media portada gana sentido.
4. **¿Qué ha contestado la gente en el formulario?** Es lo único que puede decir si
   el directorio de personas merece construirse.
