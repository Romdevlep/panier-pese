const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

function application() {
  class DateFixe extends Date {
    constructor(...args) {
      super(...(args.length ? args : [2026, 2, 15, 12]));
    }
    static now() { return new Date(2026, 2, 15, 12).getTime(); }
  }
  const contexte = vm.createContext({
    Date: DateFixe,
    localStorage: { getItem: () => null, setItem() {} },
  });
  const script = fs.readFileSync('app.js', 'utf8').replace(/\ndemarrer\(\);\s*$/, '\n');
  vm.runInContext(script, contexte);
  return (expression) => vm.runInContext(expression, contexte);
}

test('le solde actuel part du solde initial en fin de date et ignore les opérations futures', () => {
  const exec = application();
  exec(`
    soldeInitial = 10000;
    dateSoldeInitial = '2026-03-01';
    depenses = [
      {date:'2026-03-01', montant:900},
      {date:'2026-03-02', montant:100},
      {date:'2026-03-16', montant:500}
    ];
    revenus = [
      {date:'2026-03-01', montant:800},
      {date:'2026-03-02', montant:200},
      {date:'2026-03-16', montant:700}
    ];
  `);
  assert.equal(exec('soldeActuel()'), 10100);
});

test('les bornes du bilan distinguent les mois calendaires, les plages et le mois glissant', () => {
  const exec = application();
  assert.deepEqual(
    JSON.parse(exec(`bilanMode='un-mois'; bilanMois='2024-02'; prefMois=()=>'glissant';
      JSON.stringify(bornesBilan())`)),
    { debut: '2024-02-01', fin: '2024-02-29' }
  );
  assert.deepEqual(
    JSON.parse(exec(`bilanMode='plage'; bilanMoisDeb='2026-01'; bilanMoisFin='2026-03';
      JSON.stringify(bornesBilan())`)),
    { debut: '2026-01-01', fin: '2026-03-31' }
  );
  assert.deepEqual(
    JSON.parse(exec(`bilanMode='mois-courant'; prefMois=()=>'glissant';
      JSON.stringify(bornesBilan())`)),
    { debut: '2026-02-15', fin: '2026-03-15' }
  );
});

test('les totaux d’évolution excluent le futur et ne doublent pas les dépenses de tickets', () => {
  const exec = application();
  exec(`
    categories = [
      {id:'tracked', suiviEvolution:true},
      {id:'untracked', suiviEvolution:false}
    ];
    labels = [{id:'label', nom:'BIO'}];
    depenses = [
      {date:'2026-03-10', montant:100, categorieId:'untracked'},
      {date:'2026-03-11', montant:200, categorieId:'tracked', labels:['label']},
      {date:'2026-03-12', montant:50, categorieId:'tracked', labels:['label'], ticketId:'t1'},
      {date:'2026-03-20', montant:900, categorieId:'untracked'}
    ];
    tickets = [{
      id:'t1', date:'2026-03-12',
      lignes:[{cents:50, labels:['label']}]
    }];
  `);
  assert.equal(exec("bilanPerimetre='non-suivies'; totalMoisEvolution('2026-03')"), 100);
  assert.equal(exec("bilanPerimetre='label:label'; totalMoisEvolution('2026-03')"), 250);
});
