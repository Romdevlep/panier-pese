const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

function application() {
  const stockage = new Map();
  class DateFixe extends Date {
    constructor(...args) {
      super(...(args.length ? args : [2026, 2, 31, 12]));
    }
    static now() { return new Date(2026, 2, 31, 12).getTime(); }
  }
  const contexte = vm.createContext({
    Date: DateFixe,
    localStorage: {
      getItem: (cle) => stockage.get(cle) ?? null,
      setItem: (cle, valeur) => stockage.set(cle, String(valeur)),
    },
  });
  const script = fs.readFileSync('app.js', 'utf8').replace(/\ndemarrer\(\);\s*$/, '\n');
  vm.runInContext(script, contexte);
  return (expression) => vm.runInContext(expression, contexte);
}

test('calcule les jours de fin de mois, y compris février bissextile', () => {
  const exec = application();
  assert.equal(exec("dateSuivanteAbonnement({frequence:'mensuelle', jourFinMois:0}, '2028-01-31')"), '2028-02-29');
  assert.equal(exec("dateSuivanteAbonnement({frequence:'mensuelle', jourFinMois:1}, '2028-01-30')"), '2028-02-28');
  assert.equal(exec("dateSuivanteAbonnement({frequence:'mensuelle', jourFinMois:0}, '2028-02-29')"), '2028-03-31');
  assert.equal(exec("prochaineDateAbonnement({frequence:'mensuelle', jourFinMois:1}, '2026-02-28')"), '2026-03-30');
});

test('calcule la prochaine occurrence hebdomadaire ou annuelle', () => {
  const exec = application();
  assert.equal(exec("prochaineDateAbonnement({frequence:'hebdomadaire', jourSemaine:1}, '2026-03-31')"), '2026-04-06');
  assert.equal(exec("prochaineDateAbonnement({frequence:'hebdomadaire', jourSemaine:2}, '2026-03-31')"), '2026-03-31');
  assert.equal(exec("prochaineDateAbonnement({frequence:'annuelle', jourMois:29, moisAnnee:1}, '2025-01-01')"), '2025-02-28');
  assert.equal(exec("dateSuivanteAbonnement({frequence:'annuelle', jourMois:29, moisAnnee:1}, '2027-02-28')"), '2028-02-29');
});

test('rattrape les échéances arrivées une seule fois sans traiter les récurrents suspendus', () => {
  const exec = application();
  exec(`abonnements = [
    {id:'a', nom:'Loyer', type:'depense', montant:1200, categorieId:'c',
      frequence:'mensuelle', jourFinMois:0, prochaineDate:'2026-01-31'},
    {id:'b', nom:'Pause', type:'revenu', montant:300, categorieId:'r',
      frequence:'mensuelle', jourMois:1, prochaineDate:'2026-01-01', archivee:true}
  ];
  depenses = [{id:'existant', abonnementId:'a', date:'2026-02-28'}]; revenus = [];`);
  assert.equal(exec('enregistrerEcheancesArrivees()'), true);
  assert.equal(exec('depenses.length'), 3);
  assert.equal(exec("depenses.filter(d => d.abonnementId === 'a').map(d => d.date).sort().join(',')"), '2026-01-31,2026-02-28,2026-03-31');
  assert.equal(exec("abonnements[0].prochaineDate"), '2026-04-30');
  assert.equal(exec('revenus.length'), 0);
  assert.equal(exec('enregistrerEcheancesArrivees()'), false);
  assert.equal(exec('depenses.length'), 3);
});

test('conserve le jour des anciens récurrents mensuels', () => {
  const exec = application();
  assert.equal(exec("regleAbonnement({frequence:'mensuelle', jourMois:31, prochaineDate:'2026-02-28'}).jourMois"), 31);
  assert.equal(exec("dateSuivanteAbonnement({frequence:'mensuelle', jourMois:31}, '2026-02-28')"), '2026-03-31');
});

test('lit un jour mensuel personnalisé et borne le jour annuel selon le mois', () => {
  const exec = application();
  exec(`const champs = {
    'select-frequence-abonnement': {value:'mensuelle'},
    'select-jour-mois': {value:'autre'},
    'champ-autre-jour-mois': {value:'17'},
    'select-mois-annee': {value:'1'},
    'champ-jour-annee': {value:'29'}
  };
  globalThis.document = {getElementById: (id) => champs[id]};`);
  assert.equal(exec('regleFormulaireAbonnement().jourMois'), 17);
  assert.equal(exec("champs['select-frequence-abonnement'].value = 'annuelle'; regleFormulaireAbonnement().jourMois"), 29);
  assert.equal(exec("mettreAJourJourAnnuel(); champs['champ-jour-annee'].max"), '29');
  assert.equal(exec("champs['select-mois-annee'].value = '3'; mettreAJourJourAnnuel(); champs['champ-jour-annee'].max"), '30');
  assert.equal(exec("champs['select-mois-annee'].value = '0'; mettreAJourJourAnnuel(); champs['champ-jour-annee'].max"), '31');
});

test('ignore les échéances pendant la suspension à la reprise', () => {
  const exec = application();
  exec(`abonnements = [{id:'a', nom:'Pause', type:'depense', montant:100,
    categorieId:'c', frequence:'mensuelle', jourMois:15,
    prochaineDate:'2026-01-15', archivee:true}];
    depenses = []; revenus = [];
    const boutonsCrees = [];
    const element = () => ({
      append() {}, appendChild() {}, setAttribute() {},
      addEventListener(type, action) { this.action = action; }
    });
    const listes = {'liste-abonnements-depense': element(), 'liste-abonnements-revenu': element()};
    globalThis.document = {
      getElementById: (id) => listes[id],
      createElement: (type) => {
        const nouveau = element();
        if (type === 'button') boutonsCrees.push(nouveau);
        return nouveau;
      }
    };
    rafraichirTout = () => enregistrerEcheancesArrivees();
    rendreAbonnements();
    boutonsCrees[0].action();`);
  assert.equal(exec('abonnements[0].prochaineDate'), '2026-04-15');
  assert.equal(exec('depenses.length'), 0);
});
