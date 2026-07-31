# AlmeriHub

Las comunidades tech de Almería, en un solo sitio.

Un nexo entre las iniciativas que ya existen —meetups, hacklabs, congresos,
asociaciones— para que se vean, se encuentren y colaboren. **No es una comunidad
nueva** ni organiza eventos propios: lo mantenemos entre quienes organizamos varias
de las comunidades que salen listadas aquí.

Iniciativa hermana de [GranadaTech](https://www.granadatech.org/) y equivalentes en
otras provincias.

## ¿Falta tu comunidad?

Date de alta en el
[directorio nacional de comunidades tech](https://combuilderses.github.io/communities-directory/es/)
con la ubicación en Almería. **Y ya**: esta web muestra sola todas las comunidades
del directorio cuya ubicación sea de la provincia, así que aparecerás sin tocar este
repo. Los detalles, en [CONTRIBUTING.md](CONTRIBUTING.md).

Si tu comunidad es de aquí pero no tiene una ubicación concreta en el directorio (una
iniciativa regional, un evento itinerante…), abre un issue y la añadimos a mano.

## Cómo funciona

Web estática, sin build ni dependencias: HTML, CSS y un módulo de JavaScript.
Se abre `index.html` en el navegador y ya.

- **Los datos vienen del [directorio nacional de comunidades tech](https://github.com/ComBuildersES/communities-directory)**.
  Se muestran solas las comunidades cuya ubicación es de Almería: **esta web no
  sobrescribe el directorio**. Si un dato está mal, se corrige allí y se refleja aquí
  solo. `data/community-filter.json` solo afina casos raros (incluir/excluir a mano).
- **Las tarjetas están en el HTML**, así que la web funciona con JavaScript desactivado.
  El JS solo baraja el orden y revalida los datos en segundo plano.
- **El orden es aleatorio** en cada carga. No hay ranking.
- **Sin cookies, sin analítica, sin recursos de terceros.** Lo único que se guarda es
  una copia del directorio en `localStorage` para que cargue rápido.

```text
index.html              portada
faq/                    preguntas frecuentes
contribuir/             cómo añadir o corregir una comunidad
assets/css/main.css     estilos (mobile-first)
assets/js/communities.js  barajado + revalidación en segundo plano
assets/img/logos/       copias locales de los logos del directorio
data/community-filter.json  afina el filtro (incluir/excluir a mano), normalmente vacío
data/descriptions.json  las descripciones de las tarjetas (lo único propio)
data/pending-upstream.json  fichas provisionales, alta en el directorio en curso
data/communities.seed.json  snapshot generado, no editar a mano
tools/build-seed.mjs    regenera el seed y las tarjetas del index
tools/fetch-logos.mjs   descarga y reescala los logos
SPEC.md                 por qué está hecho así
```

## Mantenimiento

```bash
node tools/build-seed.mjs          # regenera seed + tarjetas de index.html
node tools/build-seed.mjs --check  # falla si algo está desactualizado (CI)
node tools/fetch-logos.mjs         # descarga los logos nuevos del directorio
```

Requiere Node 18+. Sin `npm install`.

Al tocar cómo se pinta una tarjeta hay que tocar **los dos** renders:
`tools/build-seed.mjs` (estático) y `assets/js/communities.js` (cliente).
Producen el mismo HTML a propósito.

## Licencia

Código bajo [MIT](LICENSE). Contenido de la web bajo
[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/deed.es).
Los datos de las comunidades son del directorio de ComBuilders, con su licencia.
