// Cada opción conserva su enlace como alternativa cuando no hay JavaScript.
const lista = document.querySelector('.dolor-list');
const respuesta = document.getElementById('respuesta');
const modal = document.querySelector('.buscador-modal');
const abrir = document.querySelector('.buscador-abrir');
const cerrar = document.querySelector('.buscador-cerrar');
if (modal && abrir && cerrar) {
  abrir.addEventListener('click', () => modal.showModal());
  cerrar.addEventListener('click', () => modal.close());
  modal.addEventListener('click', (event) => { if (event.target === modal) modal.close(); });
}

if (lista && respuesta) {
  const items = [...lista.querySelectorAll('.dolor')];
  const textos = [...respuesta.querySelectorAll('.dolor-texto')];
  const volver = respuesta.querySelectorAll('.volver');
  const pie = document.querySelector('.selector-pie');
  let ultimaOpcion = null;
  function mostrar(id, actualizar = true) {
    const item = items.find((opcion) => opcion.dataset.dolor === id);
    if (item) ultimaOpcion = item;
    lista.hidden = Boolean(item);
    respuesta.hidden = !item;
    pie.hidden = Boolean(item);
    textos.forEach((texto) => { texto.hidden = texto.dataset.dolor !== id; });
    if (actualizar) {
      const url = new URL(location.href);
      if (item) url.searchParams.set('d', id);
      else url.searchParams.delete('d');
      history.replaceState(null, '', url);
    }
    if (actualizar) {
      const destino = item ? respuesta : lista;
      if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
        destino.animate(
          [{ opacity: 0, transform: `translateX(${item ? '12px' : '-12px'})` }, { opacity: 1, transform: 'translateX(0)' }],
          { duration: 220, easing: 'ease-out' }
        );
      }
      (item ? respuesta.querySelector(`.dolor-texto[data-dolor="${id}"] h3`) : ultimaOpcion || items[0]).focus({ preventScroll: true });
    }
  }
  items.forEach((item) => item.addEventListener('click', (event) => {
    event.preventDefault();
    mostrar(item.dataset.dolor);
  }));
  volver.forEach((boton) => boton.addEventListener('click', () => mostrar(null)));
  const inicial = new URLSearchParams(location.search).get('d')?.split(',')[0];
  if (items.some((item) => item.dataset.dolor === inicial)) {
    modal.showModal();
    mostrar(inicial, false);
  }
}

const muro = document.querySelector('.muro');
if (muro) {
  const items = [...muro.children];
  for (let i = items.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [items[i], items[j]] = [items[j], items[i]];
  }
  muro.replaceChildren(...items);
  const copia = muro.cloneNode(true);
  copia.setAttribute("aria-hidden", "true");
  copia.inert = true;
  muro.parentElement.append(copia);
  muro.parentElement.classList.add("animada");
}
