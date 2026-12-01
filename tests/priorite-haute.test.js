const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

function application(stockage = new Map(), options = {}) {
  const alertes = [];
  const ecritures = [];
  const confirmations = [];
  const contexte = vm.createContext({
    Date,
    BigInt,
    console: { error() {}, warn() {} },
    alert: (message) => alertes.push(message),
    confirm: (message) => {
      confirmations.push(message);
      return true;
    },
    localStorage: {
      getItem: (cle) => stockage.get(cle) ?? null,
      setItem: (cle, valeur) => {
        ecritures.push([cle, String(valeur)]);
        if (options.echecCle === cle) throw new Error('QuotaExceededError');
        stockage.set(cle, String(valeur));
      },
      removeItem: (cle) => stockage.delete(cle),
    },
  });
  const script = fs.readFileSync('app.js', 'utf8').replace(/\ndemarrer\(\);\s*$/, '\n');
  vm.runInContext(script, contexte);
  return {
    exec: (expression) => vm.runInContext(expression, contexte),
    execAsync: (expression) => vm.runInContext(expression, contexte),
    stockage,
    alertes,
    confirmations,
    ecritures,
  };
}

function lireCSV(texte) {
  const lignes = [];
  let ligne = [];
  let cellule = '';
  let entreGuillemets = false;
  for (let i = 0; i < texte.length; i++) {
    const caractere = texte[i];
    if (entreGuillemets) {
      if (caractere === '"' && texte[i + 1] === '"') {
        cellule += '"';
        i++;
      } else if (caractere === '"') {
        entreGuillemets = false;
      } else {
        cellule += caractere;
      }
    } else if (caractere === '"') {
      entreGuillemets = true;
    } else if (caractere === ';') {
      ligne.push(cellule);
      cellule = '';
    } else if (caractere === '\r' && texte[i + 1] === '\n') {
      ligne.push(cellule);
      lignes.push(ligne);
      ligne = [];
      cellule = '';
      i++;
    } else {
      cellule += caractere;
    }
  }
  ligne.push(cellule);
  lignes.push(ligne);
  return lignes;
}

test('convertit les montants en centimes exacts et refuse les entrées invalides', () => {
  const { exec } = application();
  assert.equal(exec("parseMontant('12,5')"), 1250);
  assert.equal(exec("parseMontant('0,01')"), 1);
  assert.equal(exec("parseMontant('90071992547409,91')"), Number.MAX_SAFE_INTEGER);
  for (const valeur of ['0', '0,00', '-1', '+1', '1.001', '1e2', '90071992547409,92', '']) {
    assert.equal(exec(`parseMontant(${JSON.stringify(valeur)})`), null, valeur);
  }
  assert.equal(exec('montantCentimesValide(Number.MAX_SAFE_INTEGER)'), true);
  assert.equal(exec('montantCentimesValide(Number.MAX_SAFE_INTEGER + 1)'), false);
});

test('écrit une enveloppe versionnée atomiquement et conserve la sauvegarde précédente', () => {
  const contexte = application();
  contexte.exec("depenses = [{id:'d1', date:'2026-03-01', montant:1250, categorieId:'c1'}]");
  assert.equal(contexte.exec('sauvegarder()'), true);
  const premiere = contexte.stockage.get('pp_sauvegarde');
  assert.deepEqual(JSON.parse(premiere).version, 1);
  assert.equal(contexte.ecritures.length, 1);
  assert.equal(contexte.ecritures[0][0], 'pp_sauvegarde');

  contexte.exec("depenses[0].montant = 2000; sauvegarder()");
  assert.equal(contexte.stockage.get('pp_sauvegarde_precedente'), premiere);
  assert.equal(JSON.parse(contexte.stockage.get('pp_sauvegarde')).donnees.depenses[0].montant, 2000);

  const recharge = application(contexte.stockage);
  recharge.exec('chargerDepuisStockage()');
  assert.equal(recharge.exec('depenses[0].montant'), 2000);
});

test('un échec d’écriture conserve la sauvegarde active et affiche une erreur', () => {
  const stockage = new Map();
  const initial = application(stockage);
  initial.exec(`
    categories = [{id:'c1', nom:'Courses', couleur:'#123456', archivee:false}];
    categoriesRevenus = [{id:'r1', nom:'Salaire', archivee:false}];
    labels = [{id:'l1', nom:'BIO', couleur:'#654321', archivee:false}];
  `);
  initial.exec('sauvegarder()');
  const ancienneSauvegarde = stockage.get('pp_sauvegarde');

  const enEchec = application(stockage, { echecCle: 'pp_sauvegarde' });
  enEchec.exec('chargerDepuisStockage()');
  enEchec.exec("depenses = [{id:'d1', date:'2026-03-01', montant:100, categorieId:'c1'}]");
  assert.equal(enEchec.exec('sauvegarder()'), false);
  assert.equal(stockage.get('pp_sauvegarde'), ancienneSauvegarde);
  assert.equal(enEchec.alertes.length, 1);
  assert.match(enEchec.alertes[0], /sauvegarde locale a échoué/i);
});

test('rejette les montants importés non positifs, non sûrs et un solde initial négatif', async () => {
  const contexte = application();
  const donnees = {
    categories: [{ id: 'c', nom: 'Courses' }],
    depenses: [
      { id: 'ok', date: '2026-03-01', montant: 1, categorieId: 'c' },
      { id: 'zero', date: '2026-03-02', montant: 0, categorieId: 'c' },
      { id: 'unsafe', date: '2026-03-03', montant: Number.MAX_SAFE_INTEGER + 1, categorieId: 'c' },
    ],
    soldeInitialCentimes: -100,
    soldeInitialVerrouille: true,
  };
  contexte.exec('rafraichirTout = () => {};');
  await contexte.execAsync(
    `importerJSON({text: async () => ${JSON.stringify(JSON.stringify(donnees))}})`
  );
  assert.equal(contexte.exec('depenses.length'), 1);
  assert.equal(contexte.exec('depenses[0].montant'), 1);
  assert.equal(contexte.exec('soldeInitial'), 0);
  assert.equal(contexte.exec('soldeInitialVerrouille'), false);
  assert.match(contexte.confirmations[0], /2 dépense\(s\)/);
  assert.equal(contexte.alertes.length, 0);
});

test('rejette une enveloppe mal formée et restaure la sauvegarde précédente', () => {
  const stockage = new Map();
  const initial = application(stockage);
  initial.exec("depenses = [{id:'d1', date:'2026-03-01', montant:1250, categorieId:'c1'}]; sauvegarder()");
  const valide = stockage.get('pp_sauvegarde');
  initial.exec("depenses[0].montant = 2500; sauvegarder()");
  stockage.set('pp_sauvegarde', JSON.stringify({
    version: 1,
    donnees: { depenses: 'pas une liste' },
  }));
  const recharge = application(stockage);
  recharge.exec('chargerDepuisStockage()');
  assert.equal(recharge.exec('depenses[0].montant'), 1250);
  assert.equal(stockage.get('pp_sauvegarde_precedente'), valide);
});

test('échappe chaque cellule CSV et protège les formules sans altérer les champs', () => {
  const { exec } = application();
  exec(`
    categories = [{id:'c', nom:'=Catégorie; "test"'}];
    depenses = [{
      id:'d', date:'2026-03-01', montant:1234, categorieId:'c',
      note:'Lait; "bio"\\r\\nligne 2'
    }];
    revenus = [
      {id:'r1', date:'2026-03-02', montant:Number.MAX_SAFE_INTEGER, categorieId:'c', note:'+SUM(A1)'},
      {id:'r2', date:'2026-03-03', montant:200, categorieId:'c', note:'@cmd'},
      {id:'r3', date:'2026-03-04', montant:300, categorieId:'c', note:'\\tformula'}
    ];
    let contenuCSV = '';
    Blob = function (parties) { this.texte = parties.join(''); };
    telecharger = (blob) => { contenuCSV = blob.texte; };
    exporterCSV();
  `);
  const csv = exec('contenuCSV');
  assert.ok(csv.startsWith('\ufeff'));
  const lignes = lireCSV(csv.slice(1));
  assert.deepEqual(lignes[0], ['Type', 'Date', 'Montant (€)', 'Catégorie', 'Note']);
  assert.deepEqual(lignes[1], [
    'Dépense', '2026-03-01', "'-12,34", "'=Catégorie; \"test\"",
    'Lait; "bio"\r\nligne 2',
  ]);
  assert.equal(lignes[2][2], '90071992547409,91');
  assert.equal(lignes[2][4], "'+SUM(A1)");
  assert.equal(lignes[3][4], "'@cmd");
  assert.equal(lignes[4][4], "'\tformula");
});
