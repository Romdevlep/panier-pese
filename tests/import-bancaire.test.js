const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const entete = 'Date de comptabilisation;Libelle simplifie;Libelle operation;Reference;' +
  'Informations complementaires;Type operation;Categorie;Sous categorie;Debit;Credit;' +
  'Date operation;Date de valeur;Pointage operation';
const achat = '01/02/2026;Magasin;"Achat; ""épicerie""";;;;;;-12,34;;01/02/2026;01/02/2026;';
const revenu = '02/02/2026;Salaire;Salaire;;;;;;;+1000,00;02/02/2026;02/02/2026;';
const differe = '03/02/2026;Carte;CUMUL DES DEBITS DIFFERES;;;;Transaction exclue;' +
  'Transaction differee;-20,00;;03/02/2026;03/02/2026;';

function application({ confirme = true, erreurStockage = false } = {}) {
  class DateFixe extends Date {
    constructor(...args) {
      super(...(args.length ? args : [2026, 2, 15, 12]));
    }
    static now() { return new Date(2026, 2, 15, 12).getTime(); }
  }
  const stockage = new Map();
  const alertes = [];
  const confirmations = [];
  const contexte = vm.createContext({
    Date: DateFixe, TextDecoder, TypeError,
    console: { error() {}, warn() {} },
    alert: (message) => alertes.push(message),
    confirm: (message) => { confirmations.push(message); return confirme; },
    localStorage: {
      getItem: (cle) => stockage.get(cle) ?? null,
      setItem: (cle, valeur) => {
        if (erreurStockage) throw new Error('stockage indisponible');
        stockage.set(cle, String(valeur));
      },
    },
  });
  vm.runInContext(fs.readFileSync('app.js', 'utf8').replace(/\ndemarrer\(\);\s*$/, '\n'), contexte);
  const exec = (expression) => vm.runInContext(expression, contexte);
  exec('rafraichirTout = () => {};');
  return { exec, contexte, stockage, alertes, confirmations };
}

test('lit le CSV bancaire, les guillemets, les montants signés et les débits différés', () => {
  const { exec, contexte } = application();
  contexte.csv = '\ufeff' + [entete, achat, revenu, differe].join('\r\n') + '\r\n';
  const operations = JSON.parse(exec('JSON.stringify(analyserCSVBanque(csv))'));
  assert.deepEqual(operations.map(({ date, type, montant, note }) =>
    ({ date, type, montant, note })), [
    { date: '2026-02-01', type: 'depense', montant: 1234, note: 'Achat; "épicerie"' },
    { date: '2026-02-02', type: 'revenu', montant: 100000, note: 'Salaire' },
    { date: '2026-02-03', type: 'depense', montant: 2000, note: 'CUMUL DES DEBITS DIFFERES' },
  ]);
});

test('refuse intégralement les formats, dates et montants invalides', () => {
  const { exec, contexte } = application();
  for (const csv of [
    'autre;format\n1;2',
    entete + '\n' + achat.replace('01/02/2026', '30/02/2026'),
    entete + '\n' + achat.replace('-12,34', '+12,34'),
    entete + '\n' + achat.replace('-12,34', '-0,00'),
    entete + '\n' + achat.replace('01/02/2026', '16/03/2026'),
    entete + '\n' + achat + '\nligne;incomplète',
    entete + '\n' + achat.replace('""épicerie"""', 'épicerie'),
  ]) {
    contexte.csv = csv;
    assert.throws(() => exec('analyserCSVBanque(csv)'));
  }
});

test('importe localement en Windows-1252, signale les doublons et conserve le solde', async () => {
  const { exec, contexte, stockage, confirmations } = application();
  exec(`soldeInitial = 10000; dateSoldeInitial = '2026-02-02'; soldeInitialVerrouille = true;
    depenses = [{id:'d', date:'2026-02-01', montant:1234, categorieId:'c',
      note:'Achat; "épicerie"'}]; categories = [{id:'c', nom:'Divers'}];`);
  const csv = [entete, achat, revenu, differe].join('\r\n');
  const bytes = Buffer.from(csv.replace('é', '\xe9'), 'latin1');
  contexte.fichier = { arrayBuffer: async () => bytes };
  await exec('importerCSVBanque(fichier)');
  assert.match(confirmations[0], /1 doublon\(s\) potentiel\(s\)/);
  assert.doesNotMatch(confirmations[0], /différé/);
  assert.equal(exec('depenses.length'), 3);
  assert.equal(exec('revenus.length'), 1);
  assert.match(exec('depenses[1].alerteImport'), /Doublon possible/);
  assert.equal(exec('depenses[2].alerteImport'), undefined);
  assert.equal(exec('soldeActuel()'), 8000);
  assert.equal(exec('dateDebutHistorique()'), '2026-02-01');
  assert.equal(JSON.parse(stockage.get('pp_sauvegarde')).donnees.depenses.length, 3);
});

test('annule sans modification et restaure les données si la sauvegarde échoue', async () => {
  for (const options of [{ confirme: false }, { erreurStockage: true }]) {
    const { exec, contexte } = application(options);
    exec("categories = [{id:'c',nom:'Divers'}]; depenses = [{id:'d'}];");
    contexte.fichier = { arrayBuffer: async () => Buffer.from(entete + '\n' + revenu) };
    await exec('importerCSVBanque(fichier)');
    assert.equal(exec('depenses.length'), 1);
    assert.equal(exec('revenus.length'), 0);
    assert.equal(exec('categoriesRevenus.length'), 0);
  }
});

test('retire les anciennes alertes de débit différé sans supprimer les alertes de doublon', async () => {
  const { exec, contexte, stockage } = application();
  exec(`chargerDepuisStockage();
    depenses = [
      {id:'a', date:'2026-02-01', montant:100, categorieId:categories[0].id,
        source:SOURCE_BANCAIRE, alerteImport:'Débit différé à vérifier'},
      {id:'b', date:'2026-02-02', montant:200, categorieId:categories[0].id,
        source:SOURCE_BANCAIRE, alerteImport:'Doublon possible · Débit différé à vérifier'}
    ];
    sauvegarder();`);
  const ancienExport = exec('JSON.stringify({categories, depenses, categoriesRevenus, revenus})');
  exec('chargerDepuisStockage()');
  assert.equal(exec('depenses[0].alerteImport'), undefined);
  assert.equal(exec('depenses[1].alerteImport'), 'Doublon possible');
  assert.equal(JSON.parse(stockage.get('pp_sauvegarde')).donnees.depenses[1].alerteImport, 'Doublon possible');

  contexte.fichier = { text: async () => ancienExport };
  await exec('importerJSON(fichier)');
  assert.equal(exec('depenses[0].alerteImport'), undefined);
  assert.equal(exec('depenses[1].alerteImport'), 'Doublon possible');
});
