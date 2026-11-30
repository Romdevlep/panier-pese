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
