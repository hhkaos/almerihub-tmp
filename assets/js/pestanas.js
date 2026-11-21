// AlmeriHub — pestañas del directorio.
//
// En el HTML son dos enlaces a dos secciones que están las dos en la página:
// sin JavaScript funciona como un índice y se ve todo. Aquí se convierten en
// pestañas de verdad (role="tab") y solo se enseña una, que es lo que hace
// manejable una página con cinco perfiles y dieciséis comunidades.
//
// La pestaña activa va en el hash (#personas / #comunidades), así que un enlace
// compartido abre la que toca y el botón de atrás funciona.

const nav = document.getElementById("tabs-directorio");
const panels = [...document.querySelectorAll(".tab-panel")];

if (nav && panels.length) {
  const tabs = [...nav.querySelectorAll("a[data-tab]")];
  nav.setAttribute("role", "tablist");

  for (const tab of tabs) {
    const panel = document.getElementById(tab.dataset.tab);
    tab.setAttribute("role", "tab");
    tab.id = `tab-${tab.dataset.tab}`;
    if (panel) {
      panel.setAttribute("role", "tabpanel");
      panel.setAttribute("aria-labelledby", tab.id);
    }
  }

  function show(name, { focus = false } = {}) {
    const valido = tabs.some((t) => t.dataset.tab === name) ? name : tabs[0].dataset.tab;
    for (const tab of tabs) {
      const activa = tab.dataset.tab === valido;
      tab.setAttribute("aria-selected", String(activa));
      // Solo la pestaña activa entra en el orden de tabulación: dentro del
      // grupo se navega con las flechas, que es lo que espera un lector de
      // pantalla en un tablist.
      tab.tabIndex = activa ? 0 : -1;
    }
    for (const panel of panels) panel.hidden = panel.id !== valido;
    if (focus) tabs.find((t) => t.dataset.tab === valido)?.focus();
    return valido;
  }

  for (const [i, tab] of tabs.entries()) {
    tab.addEventListener("click", (e) => {
      e.preventDefault();
      const name = show(tab.dataset.tab);
      // replaceState y no el salto del ancla: cambiar de pestaña no debería
      // mover la página ni llenar el historial.
      history.replaceState(null, "", `#${name}`);
    });
    tab.addEventListener("keydown", (e) => {
      const paso = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
      if (!paso) return;
      e.preventDefault();
      const siguiente = tabs[(i + paso + tabs.length) % tabs.length];
      history.replaceState(null, "", `#${show(siguiente.dataset.tab, { focus: true })}`);
    });
  }

  // Un ancla a algo de dentro de una pestaña (por ejemplo #standby) tiene que
  // abrir su pestaña, no dejar la página en blanco.
  const desdeHash = () => {
    const hash = location.hash.slice(1);
    if (!hash) return tabs[0].dataset.tab;
    const panel = document.getElementById(hash)?.closest(".tab-panel");
    if (panel && hash === "standby") document.getElementById("standby").open = true;
    return panel ? panel.id : hash;
  };

  show(desdeHash());
  addEventListener("hashchange", () => show(desdeHash()));
}
