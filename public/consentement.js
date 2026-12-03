(() => {
  const key = 'point-par-point.consentement';
  const version = '2026-12-03';
  const atelier = document.body.hasAttribute('data-atelier');
  const informations = document.body.hasAttribute('data-informations');
  const link = document.querySelector('[data-choix]');
  const dialog = document.createElement('dialog');
  dialog.id = 'consentement';
  dialog.setAttribute('aria-labelledby', 'titre-choix');
  dialog.innerHTML = `
    <h2 id="titre-choix" tabindex="-1">Paramétrer vos choix</h2>
    <div id="resume-choix">
      <p>Souhaitez-vous conserver vos patrons, projets et séances dans ce navigateur ?</p>
      <a href="cookies.html">Cookies et stockage</a>
      <div class="boutons">
        <button type="button" id="refuser">Tout refuser</button>
        <button type="button" id="personnaliser">Personnaliser</button>
        <button type="button" id="accepter">Tout accepter</button>
      </div>
    </div>
    <div id="detail-choix" hidden>
      <label><input type="checkbox" role="switch" id="sauvegarder"> Conserver mon atelier sur cet appareil</label>
      <p>Si vous choisissez non, vos saisies temporaires seront perdues au rechargement de la page.</p>
      <div class="boutons"><button type="button" id="enregistrer">Enregistrer mes choix</button></div>
    </div>`;
  document.body.append(dialog);
  const field = id => dialog.querySelector('#' + id);
  let decision;
  let timer;
  let started = false;

  function deadline(date) {
    const limit = new Date(date);
    const day = limit.getUTCDate();
    limit.setUTCDate(1);
    limit.setUTCMonth(limit.getUTCMonth() + 6);
    const end = new Date(limit);
    end.setUTCMonth(end.getUTCMonth() + 1, 0);
    limit.setUTCDate(Math.min(day, end.getUTCDate()));
    return limit;
  }

  function read() {
    try {
      const value = JSON.parse(localStorage.getItem(key));
      if (value?.version !== version || typeof value.atelier !== 'boolean') return null;
      const date = new Date(value.date);
      if (date.toISOString() !== value.date || date > Date.now()) return null;
      if (deadline(date).toISOString() !== value.limite || Date.parse(value.limite) <= Date.now()) return null;
      return value;
    } catch { return null; }
  }

  window.atelierPersistant = () => decision?.atelier === true && Date.parse(decision.limite) > Date.now();

  function openPanel() {
    field('resume-choix').hidden = false;
    field('detail-choix').hidden = true;
    field('sauvegarder').checked = window.atelierPersistant();
    if (!dialog.open) dialog.showModal();
    field('titre-choix').focus();
  }

  function apply(value) {
    const previous = decision?.atelier;
    decision = value;
    clearTimeout(timer);
    if (value) {
      // Les navigateurs limitent la durée d’un minuteur à environ 24 jours.
      const checkExpiry = () => {
        const remaining = Date.parse(value.limite) - Date.now();
        if (remaining <= 0) apply(null);
        else timer = setTimeout(checkExpiry, Math.min(remaining, 2_000_000_000));
      };
      checkExpiry();
      if (dialog.open) dialog.close();
      if (atelier && !started) {
        started = true;
        const css = document.createElement('link');
        css.rel = 'stylesheet';
        css.href = 'style.css';
        document.head.append(css);
        import('./app.mjs');
      }
    } else if (!informations) openPanel();
    if (started && previous !== decision?.atelier) window.dispatchEvent(new Event('atelier-mode'));
  }

  function save(allowed) {
    const date = new Date();
    const value = { version, date: date.toISOString(), limite: deadline(date).toISOString(), atelier: allowed };
    try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* Choix valable dans cet onglet. */ }
    apply(value);
    if (document.activeElement === document.body) link.focus();
  }

  field('refuser').onclick = () => save(false);
  field('accepter').onclick = () => save(true);
  field('enregistrer').onclick = () => save(field('sauvegarder').checked);
  field('personnaliser').onclick = () => {
    field('resume-choix').hidden = true;
    field('detail-choix').hidden = false;
    field('sauvegarder').focus();
  };
  dialog.addEventListener('cancel', event => { event.preventDefault(); save(false); });
  link.addEventListener('click', event => { event.preventDefault(); openPanel(); });
  window.addEventListener('storage', event => {
    if (event.key === key || event.key === null) apply(read());
  });
  apply(read());
  if (informations && location.hash === '#choix') openPanel();
})();
