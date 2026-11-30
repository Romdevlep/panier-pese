const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

function application() {
  const contexte = vm.createContext({
    document: { body: { dataset: { ecran: 'saisir' } } },
    localStorage: { getItem: () => '1', setItem: () => {} },
  });
  const script = fs.readFileSync('app.js', 'utf8').replace(/\ndemarrer\(\);\s*$/, '\n');
  vm.runInContext(script, contexte);
  vm.runInContext(`
    afficherOnglet = (nom) => { document.body.dataset.ecran = nom; };
    fermerPicker = () => {};
    rendreSimulation = () => {};
    genererTicketSimule = () => { simuLignes = [{label:'Nouvelle ligne'}]; };
  `, contexte);
  return (expression) => vm.runInContext(expression, contexte);
}

test('abandonne un nouveau ticket vers son origine budget ou courses', () => {
  const exec = application();
  for (const origine of ['bilan', 'projection', 'historique', 'saisir']) {
    exec(`origineSaisieTicket = '${origine}'; ouvrirTicketSimule();`);
    assert.equal(exec('document.body.dataset.ecran'), 'simulation');
    exec('retourTicket()');
    assert.equal(exec('document.body.dataset.ecran'), origine);
    assert.equal(exec('simuLignes.length'), 0);
  }
});

test('abandonne les modifications vers la fiche originale puis revient à l’historique', () => {
  const exec = application();
  exec(`document.body.dataset.ecran = 'historique';
    tickets = [{id:'t', magasin:'Magasin', labels:['a'],
      lignes:[{id:'l', label:'Produit', cents:100, catId:'c', labels:['a']}]}];
    ouvrirFicheTicket('t');
    simuMode = 'edition';
    simuLignes[0].catId = 'autre';
    simuLignes[0].labels.push('b');
    simuLabels.push('b');
    retourTicket();`);
  assert.equal(exec('document.body.dataset.ecran'), 'simulation');
  assert.equal(exec('simuMode'), 'consultation');
  assert.equal(exec('simuLignes[0].catId'), 'c');
  assert.equal(exec("simuLignes[0].labels.join(',')"), 'a');
  assert.equal(exec("simuLabels.join(',')"), 'a');
  assert.equal(exec('tickets[0].lignes[0].catId'), 'c');
  exec('retourTicket()');
  assert.equal(exec('document.body.dataset.ecran'), 'historique');
});

test('abandonne une modification de dépense ou revenu et revient à sa fiche', () => {
  const exec = application();
  exec(`const champs = {};
    document.getElementById = (id) => champs[id] ||= {};
    mettreAJourFormulaireType = () => {};
    ouvrirFicheOperation = (id, type) => { document.body.dataset.ecran = 'operation:' + type + ':' + id; };`);
  for (const type of ['depense', 'revenu']) {
    exec(`document.body.dataset.ecran = 'historique';
      ${type === 'depense' ? 'depenses' : 'revenus'} = [{
        id:'operation', montant:1234, date:'2026-03-10',
        categorieId:'c', note:'Initiale', labels:['a']
      }];
      modifierOperation('operation', '${type}');
      champs['champ-montant'].value = '99';
      champs['champ-note'].value = 'Modification';
      labelsOperation.push('b');
      annulerModificationOperation();`);
    assert.equal(exec('document.body.dataset.ecran'), `operation:${type}:operation`);
    assert.equal(exec('editionEnCours'), null);
    assert.equal(exec("champs['bouton-annuler'].hidden"), true);
    assert.equal(exec("champs['champ-montant'].value"), '');
    assert.equal(exec("champs['select-type-operation'].disabled"), false);
    assert.equal(exec(`${type === 'depense' ? 'depenses' : 'revenus'}[0].montant`), 1234);
    assert.equal(exec(`${type === 'depense' ? 'depenses' : 'revenus'}[0].note`), 'Initiale');
    assert.equal(exec(`${type === 'depense' ? 'depenses' : 'revenus'}[0].labels.join(',')`), 'a');
  }
});
