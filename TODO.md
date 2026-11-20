# TODO

Lo que queda pendiente **por tu parte**: decisiones que no puedo tomar yo, cosas que
solo tú puedes crear o confirmar, y textos que conviene que revises.

Estado a 20/11/2026. Rama `personas-first`, 14 commits sin mergear a `main`. El estado completo del proyecto está en [HANDOFF.md](HANDOFF.md).

---

## 🚨 Bloqueante: la web enlaza a un repositorio que no existe

El remoto sigue siendo `hhkaos/almerihub-tmp`, pero **todos los enlaces del sitio
apuntan a `AlmeriHub/almerihub.github.io`** porque así lo elegiste. Hasta que ese repo
exista y sea público, los enlaces de "Ir al repositorio", "Proponerla en el
repositorio" y los del `CONTRIBUTING.md` dan 404.

- [ ] Crear la organización `AlmeriHub` y el repo `almerihub.github.io` (o renombrar y
      transferir el actual).
- [ ] Si prefieres otra URL, se cambia **una línea**: `repoUrl` en
      [`data/config.json`](data/config.json) y `node tools/build-seed.mjs` la propaga a
      todas las páginas.

---

## Formulario de interés

Ya está conectado y funcionando. Lo que falta es **dentro del formulario**, en Google
Forms, no en la web:

- [ ] **Decir qué pasa con los datos.** La web promete que "con lo que envíes no se crea
      ningún perfil público", pero quien llegue por un enlace directo no lee eso.
      Propuesta para la descripción del formulario:
      > Esto es para saber si tiene sentido montar un directorio de personas en
      > Almería. **No se publica ningún perfil con lo que envíes.** Los datos los ve
      > solo quien mantiene AlmeriHub y se usan para avisarte si la cosa echa a andar.
- [ ] **Consentimiento separado** si en algún momento quieres escribir para algo que no
      sea "ya existe el directorio". Hoy pides email obligatorio sin decir para qué.
- [ ] **"¿Estarías dispuesto/a…"** → la barra de género es lo único del proyecto que
      interpela por género. *"¿Te gustaría aparecer en un futuro directorio público?"*
      dice lo mismo.
- [ ] **Añadir la pregunta de necesidades** (casillas). Es la única forma de saber
      cuáles resuenan: el selector de la portada no se puede medir, porque no hay
      analítica ni rastreo y las selecciones solo viven en la URL. Texto listo para
      pegar:

      > **¿Te suena alguna de estas? (marca las que te pasen)**
      > - No sé qué comunidades o eventos hay
      > - Estoy aprendiendo y no conozco a nadie
      > - Me da palo ir a algo donde no conozco a nadie
      > - Sé cosas y me encantaría compartirlas
      > - Quiero montar algo y busco sinergias
      > - Quiero echar una mano en lo que ya existe
      > - No soy perfil técnico y me da que esto no es para mí
      > - Otra (cuéntamela abajo)

      Si cambias las necesidades de [`content/dolores/`](content/dolores/), acuérdate
      de cambiarlas también aquí: si no, los datos dejan de ser comparables.

## Formulario de iniciativas

- [ ] **Decidir**: ¿creas un segundo formulario para "proponer una iniciativa", o
      reutilizo el mismo? Hoy `initiativeFormUrl` está vacío y proponer una idea pasa
      por un issue de GitHub, que es justo la fricción que querías quitar.
- [ ] Opcional: `contactUrl` (un correo con `mailto:`, por ejemplo) para quien no quiera
      ni formulario ni GitHub.

---

## Textos para revisar

Todos se editan directamente, sin tocar HTML. Después, `node tools/build-seed.mjs`.

- [ ] **Las 7 necesidades de la portada** — [`content/dolores/`](content/dolores/). Son
      lo primero que lee alguien: merece una lectura tuya. Cada fichero tiene la
      etiqueta del botón, el texto de respuesta y a dónde lleva.
- [ ] **El resto de bloques** — [`content/`](content/), 12 ficheros. Hero, personas,
      iniciativas, comunidades, qué es / qué no es, participar.
- [ ] **La página del proyecto** — [`content/proyecto.md`](content/proyecto.md). Es la
      que fija el posicionamiento (independencia, gobernanza, qué no es). Es la que más
      me interesa que valides.
- [ ] **Los 5 perfiles ficticios** — [`data/people-prototype.json`](data/people-prototype.json).
      Nombres, situaciones y vocabularios de intereses/motivaciones.
- [ ] **FAQ y Contribuir** siguen en HTML (llevan `<details>` y pasos); si quieres, los
      paso también a Markdown.

---

## La iniciativa del Open Space

Está publicada como propuesta, con "por definir" en todo lo que no sabemos. Para que
sea útil de verdad le falta:

- [ ] **Quién la propone.** Hoy sale "por definir". Si eres tú u otra persona, va en
      `proposers` de [`data/initiatives.json`](data/initiatives.json), con nombre,
      foto opcional ([`assets/img/personas/`](assets/img/personas/)) y una forma de
      contactar. **Solo con permiso de quien aparezca.**
- [ ] **Una vía de contacto** (`contactUrl`): sin ella, quien quiera colaborar no tiene
      dónde escribir.
- [ ] ¿Hay más iniciativas que añadir?

---

## Decisiones abiertas

- [ ] **Directorio de eventos.** Lo dejé declarado como "lo siguiente que no existe".
      ¿Lo quieres ya como sección vacía con un "en construcción", o sigue así hasta que
      haya algo?
- [ ] **La marca escrita.** La web, el repo y el dominio usan **AlmeriHub**; tú escribes
      "Almeri Hub" a veces. Conviene cerrarlo antes de difundir nada.
- [ ] **Dominio propio** o seguir en `*.github.io`.
- [ ] **SPEC.md está en `.gitignore`** y por tanto no se versiona ni se publica. Lo he
      mantenido actualizado en local, pero **no entra en ningún commit**. ¿Lo sacamos
      del ignore? Es donde está el porqué de cada decisión.
- [ ] **Mergear `personas-first` a `main`** cuando lo des por bueno. Son 14 commits.

---

## Cosas que dependen de otras personas

- [ ] **`openTo` está vacío en toda Almería.** Es el campo del directorio nacional que
      dice si una comunidad acepta ponentes, voluntariado o colaboraciones — y es lo
      que hace útil medio selector de necesidades. Ninguna ficha de la provincia lo
      tiene relleno. Si hablas con quien organiza, **pedirles que lo rellenen upstream
      es de lo más rentable que se puede hacer ahora mismo**.
- [ ] **IxDF Almería y GDG Almería** siguen sin estar en el directorio nacional: viven
      como fichas provisionales en
      [`data/pending-upstream.json`](data/pending-upstream.json). Darlas de alta allí
      las quita de aquí y las sincroniza solas.
- [ ] **Las descripciones de las comunidades** ([`data/descriptions.json`](data/descriptions.json))
      las escribimos nosotros sin consultarles. Estaría bien avisar a cada comunidad de
      que puede cambiarla.
- [ ] **El grupo de coordinación entre comunidades** (el de WhatsApp) sigue mencionado
      en `CONTRIBUTING.md`, reformulado como "canal entre comunidades, no el órgano que
      gobierna esta web". Confirma que sigue existiendo y que la vía de entrada es
      correcta.
- [ ] **GranadaTech**: suavicé "iniciativa hermana" a "iniciativas parecidas, sin
      relación formal". Si existe algún acuerdo real, dímelo y lo digo.

---

## Verificación que no he podido hacer yo

- [ ] **Que CI pase.** `node tools/build-seed.mjs --check` necesita red y lo he
      validado en local contra el dataset real, pero el workflow no se ha ejecutado
      todavía con la URL nueva.
- [ ] **Logos nuevos.** `tools/fetch-logos.mjs` apunta ya al dominio nuevo, pero no lo
      he ejecutado (necesita `sips` y `cwebp`). Si upstream ha añadido logos, se
      descargan con `node tools/fetch-logos.mjs`.
- [ ] **Mirarlo en tu móvil.** Lo he probado a 360/390/1280 px, en claro y oscuro, pero
      no es lo mismo que verlo en la mano.

---

## Para tu información (hecho, no requiere acción)

- **El directorio nacional movió sus datos** y la web llevaba tiempo sin refrescarse en
  silencio. Arreglado: URL nueva, `urls` en sus dos formatos y `status: merged`
  descartado. Si alguna vez vuelve a moverse, el síntoma será el mismo: todo se ve bien
  pero los datos dejan de actualizarse.
- **Puede que le pase lo mismo a otras webs provinciales** que leyeran de la URL vieja.
  Si tienes contacto con ellas, es un aviso que agradecerán.
