// Barajado Fisher-Yates de los nodos existentes, una vez por visita.
const grid = document.getElementById('grid-personas');
if (grid) {
  const cards = [...grid.children];
  for (let i = cards.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [cards[i], cards[j]] = [cards[j], cards[i]];
  }
  grid.append(...cards);
}

// Mejora progresiva: sin JavaScript los detalles permanecen en la ficha.
for (const card of document.querySelectorAll('.card-person')) {
  const details = card.querySelector('.person-details');
  const content = details?.querySelector('.person-detail-content');
  const title = card.querySelector('h3');
  if (!details || !content || !title || typeof HTMLDialogElement === 'undefined') continue;

  const dialog = document.createElement('dialog');
  dialog.className = 'person-modal';
  const heading = content.querySelector('h2');
  heading.id = `perfil-${Math.random().toString(36).slice(2)}`;
  dialog.setAttribute('aria-labelledby', heading.id);
  const close = document.createElement('button');
  close.type = 'button';
  close.className = 'person-modal-close';
  close.setAttribute('aria-label', 'Cerrar perfil');
  close.textContent = '×';
  const tabContainer = content.querySelector('.profile-tabs-content');
  if (tabContainer) {
    const panels = [...tabContainer.querySelectorAll('.profile-tab-panel')];
    const tablist = document.createElement('div');
    tablist.className = 'profile-tabs';
    tablist.setAttribute('role', 'tablist');
    tablist.setAttribute('aria-label', 'Información del perfil');
    const tabs = panels.map((panel, i) => {
      const tab = document.createElement('button');
      tab.type = 'button';
      tab.textContent = panel.dataset.tabLabel;
      tab.id = `${heading.id}-tab-${i}`;
      panel.id = `${heading.id}-panel-${i}`;
      tab.setAttribute('role', 'tab');
      tab.setAttribute('aria-controls', panel.id);
      panel.setAttribute('role', 'tabpanel');
      panel.setAttribute('aria-labelledby', tab.id);
      tablist.append(tab);
      return tab;
    });
    const select = (index, focus = false) => {
      tabs.forEach((tab, i) => {
        tab.setAttribute('aria-selected', String(i === index));
        tab.tabIndex = i === index ? 0 : -1;
        panels[i].hidden = i !== index;
      });
      if (focus) tabs[index].focus();
    };
    tabs.forEach((tab, i) => {
      tab.addEventListener('click', () => select(i));
      tab.addEventListener('keydown', (event) => {
        const direction = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
        if (!direction) return;
        event.preventDefault();
        select((i + direction + tabs.length) % tabs.length, true);
      });
    });
    tabContainer.prepend(tablist);
    select(0);
  }
  dialog.append(close, content);
  document.body.append(dialog);

  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'person-open';
  button.textContent = title.textContent;
  button.setAttribute('aria-haspopup', 'dialog');
  title.replaceChildren(button);
  details.remove();
  button.addEventListener('click', () => dialog.showModal());
  close.addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', (event) => { if (event.target === dialog) dialog.close(); });
  dialog.addEventListener('close', () => button.focus());
}
