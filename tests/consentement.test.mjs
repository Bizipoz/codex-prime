import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source = readFileSync(new URL('../public/consentement.js', import.meta.url), 'utf8');
const key = 'point-par-point.consentement';

// Exécute le contrôleur sur une page de crédits simulée, sans importer l’atelier.
function page(initial, now = '2026-12-03T12:00:00Z') {
  const values = new Map(initial ? [[key, initial]] : []);
  const fields = new Map();
  const events = {};
  const dialog = {
    open: false,
    setAttribute() {},
    showModal() { this.open = true; },
    close() { this.open = false; },
    addEventListener(name, fn) { events[name] = fn; },
    querySelector(id) {
      if (!fields.has(id)) fields.set(id, { focus() {} });
      return fields.get(id);
    }
  };
  const link = { addEventListener() {}, focus() {} };
  class Clock extends Date {
    constructor(...args) { super(...(args.length ? args : [now])); }
    static now() { return Date.parse(now); }
  }
  const window = { addEventListener() {} };
  vm.runInNewContext(source, {
    Date: Clock, window, setTimeout() {}, clearTimeout() {},
    localStorage: { getItem: k => values.get(k) ?? null, setItem: (k,v) => values.set(k,v) },
    document: {
      body: { hasAttribute: () => false, append() {} },
      querySelector: () => link, createElement: () => dialog
    }
  });
  return { dialog, fields, events, values, window };
}

test('première visite et personnalisation désactivée par défaut', () => {
  const p = page();
  assert.equal(p.dialog.open, true);
  assert.equal(p.values.size, 0);
  p.fields.get('#personnaliser').onclick();
  assert.equal(p.fields.get('#sauvegarder').checked, false);
  p.fields.get('#sauvegarder').checked = true;
  p.fields.get('#enregistrer').onclick();
  assert.equal(p.window.atelierPersistant(), true);
});

test('acceptation, refus et Échap sont mémorisés pour six mois', () => {
  for (const action of ['#accepter', '#refuser', 'Escape']) {
    const p = page();
    if (action === 'Escape') p.events.cancel({ preventDefault() {} });
    else p.fields.get(action).onclick();
    const raw = p.values.get(key);
    const choice = JSON.parse(raw);
    assert.equal(choice.atelier, action === '#accepter');
    assert.equal(choice.version, '2026-12-03');
    assert.equal(choice.limite, '2027-06-03T12:00:00.000Z');
    assert.equal(page(raw).dialog.open, false);
    assert.equal(page(raw, choice.limite).dialog.open, true);
    assert.equal(page(JSON.stringify({ ...choice, version: 'ancienne' })).dialog.open, true);
  }
});

test('valeurs invalides et fins de mois', () => {
  assert.equal(page('corrompu').dialog.open, true);
  const p = page(null, '2026-08-31T12:00:00Z');
  p.fields.get('#accepter').onclick();
  assert.equal(JSON.parse(p.values.get(key)).limite, '2027-02-28T12:00:00.000Z');
});
