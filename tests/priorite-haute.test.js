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

test('distingue tickets simulés des données de démonstration et protège les tickets anciens au nettoyage', () => {
  const { exec } = application();
  exec(`
    const champs = {
      'champ-simu-magasin': {value:'Magasin saisi'},
      'champ-simu-date': {value:'2026-03-20'}
    };
    globalThis.document = {getElementById: (id) => champs[id]};
    sauvegarder = () => true;
    rafraichirTout = () => {};
    afficherOnglet = () => {};
    depenses = [];
    revenus = [];
    abonnements = [];
    tickets = [];
    simuMode = 'creation';
    simuMagasin = 'Magasin fictif';
    simuDate = '2026-03-01';
    simuLignes = [{id:'l1', label:'Pain', cents:250, catId:'c1', labels:[]}];
    simuLabels = [];
    categories = [{id:'c1', nom:'Courses'}];
    validerTicketSimule();
  `);
  assert.equal(exec('tickets[0].source'), 'simulation');
  assert.equal(exec('tickets[0].magasin'), 'Magasin saisi');
  assert.equal(exec('tickets[0].date'), '2026-03-20');
  assert.equal(exec('depenses[0].source'), 'simulation');

  exec(`
    tickets = [
      {id:'demo', source:'demo', magasin:'Demo', date:'2026-03-01', lignes:[]},
      {id:'ancien', source:'test', magasin:'Ancien ticket', date:'2026-03-01', lignes:[]},
      {id:'simule', source:'simulation', magasin:'Simulé', date:'2026-03-01', lignes:[]}
    ];
    depenses = [
      {id:'demo-exp', source:'demo'},
      {id:'legacy-exp', source:'test', ticketId:'ancien'},
      {id:'legacy-loose', source:'test'}
    ];
    revenus = [{id:'demo-revenu', source:'demo'}];
    abonnements = [{id:'demo-recurrent', source:'demo'}];
    purgerDonneesTest();
  `);
  assert.equal(exec("tickets.map((ticket) => ticket.id).join(',')"), 'ancien,simule');
  assert.equal(exec("depenses.map((depense) => depense.id).join(',')"), 'legacy-exp');
  assert.equal(exec('revenus.length + abonnements.length'), 0);
});

test('modifier un ticket met à jour son magasin, sa date et ses dépenses liées sans le rendre purgeable', () => {
  const { exec } = application();
  exec(`
    const champs = {
      'champ-simu-magasin': {value:'Magasin corrigé'},
      'champ-simu-date': {value:'2026-03-21'}
    };
    globalThis.document = {body:{dataset:{ecran:'simulation'}}, getElementById: (id) => champs[id]};
    sauvegarder = () => true;
    rafraichirTout = () => {};
    afficherOnglet = () => {};
    categories = [{id:'c1', nom:'Courses'}];
    tickets = [{id:'t1', magasin:'Ancien magasin', date:'2026-03-01',
      lignes:[{id:'l1', label:'Pain', cents:250, catId:'c1', labels:[]}],
      labels:[], source:'demo', creeLe:'2026-03-01T12:00:00.000Z'}];
    depenses = [{id:'d1', date:'2026-03-01', montant:250, categorieId:'c1',
      note:'Ancien magasin', ticketId:'t1', source:'demo'}];
    simuMode = 'edition';
    simuTicketEnEdition = 't1';
    simuMagasin = 'Ancien magasin';
    simuDate = '2026-03-01';
    simuLignes = [{id:'l1', label:'Pain', cents:250, catId:'c1', labels:[]}];
    simuLabels = [];
    validerTicketSimule();
  `);
  assert.equal(exec('tickets[0].magasin'), 'Magasin corrigé');
  assert.equal(exec('tickets[0].date'), '2026-03-21');
  assert.equal(exec('tickets[0].source'), 'manuelle');
  assert.equal(exec('depenses[0].date'), '2026-03-21');
  assert.equal(exec('depenses[0].note'), 'Magasin corrigé');
  assert.equal(exec('depenses[0].source'), 'manuelle');
});

test('export JSON puis import préserve les relations, provenances et métadonnées', async () => {
  const { exec, execAsync } = application();
  exec(`
    categories = [{id:'c1', nom:'Épicerie', couleur:'#123456', archivee:false, suiviEvolution:false}];
    categoriesRevenus = [{id:'r1', nom:'Salaire', archivee:true}];
    labels = [{id:'lb1', nom:'BIO', couleur:'#654321', archivee:false}];
    depenses = [{id:'d1', date:'2026-03-20', montant:500, categorieId:'c1',
      note:'Lait bio', source:'simulation', ticketId:'t1', labels:['lb1']}];
    revenus = [{id:'r2', date:'2026-03-19', montant:500, categorieId:'r1',
      note:'Paie', source:'manuelle'}];
    abonnements = [];
    soldeInitial = 0;
    soldeInitialVerrouille = false;
    dateSoldeInitial = '2026-03-01';
    horizonProjection = 4;
    tickets = [{id:'t1', magasin:'Épicerie; "Centre"', date:'2026-03-20',
      lignes:[
        {id:'l1', label:'Lait', cents:250, catId:'c1', labels:['lb1']},
        {id:'l2', label:'Lait', cents:250, catId:'c1', labels:['lb1']}
      ],
      labels:['lb1'], source:'manuelle', creeLe:'2026-03-20T12:00:00.000Z'}];
    listeCourses = [{id:'p1', libelle:'Pommes', quantite:'2 kg', achete:false}];
    rendreInfoExport = () => {};
    let exportJSON;
    Blob = function (parties) { this.texte = parties.join(''); };
    telecharger = (blob) => { exportJSON = blob.texte; };
    globalThis.exportJSON = () => exportJSON;
    exporterJSON();
    globalThis.donneesExportees = exportJSON;
    categories = []; categoriesRevenus = []; labels = [];
    depenses = []; revenus = []; abonnements = [];
    tickets = []; listeCourses = [];
    sauvegarder = () => true;
    rafraichirTout = () => {};
  `);
  await execAsync('importerJSON({text: async () => donneesExportees})');
  assert.equal(exec('depenses[0].id'), 'd1');
  assert.equal(exec('depenses[0].source'), 'simulation');
  assert.equal(exec("depenses[0].labels[0]"), 'lb1');
  assert.equal(exec('revenus[0].categorieId'), 'r1');
  assert.equal(exec('tickets[0].date'), '2026-03-20');
  assert.equal(exec('tickets[0].magasin'), 'Épicerie; "Centre"');
  assert.equal(exec('tickets[0].lignes.length'), 2);
  assert.equal(exec('listeCourses[0].quantite'), '2 kg');
  assert.equal(exec('horizonProjection'), 4);
});

test('rejette les références invalides et les tickets dont les dépenses ne correspondent pas', async () => {
  const { exec, execAsync, confirmations } = application();
  exec('sauvegarder = () => true; rafraichirTout = () => {};');
  const donnees = {
    categories: [{id:'c1', nom:'Épicerie'}],
    categoriesRevenus: [{id:'r1', nom:'Salaire'}],
    labels: [{id:'lb1', nom:'BIO'}],
    depenses: [
      {id:'orphan-category', date:'2026-03-01', montant:100, categorieId:'absent'},
      {id:'wrong-total', date:'2026-03-02', montant:200, categorieId:'c1',
        ticketId:'t1', labels:['lb1']},
    ],
    tickets: [{
      id:'t1', magasin:'Magasin', date:'2026-03-02', source:'manuelle',
      lignes:[{id:'l1', label:'Produit', cents:100, catId:'c1', labels:['lb1']}],
    }],
  };
  await execAsync(
    `importerJSON({text: async () => ${JSON.stringify(JSON.stringify(donnees))}})`
  );
  assert.equal(exec('depenses.length'), 0);
  assert.equal(exec('tickets.length'), 0);
  assert.match(confirmations[0], /1 référence\(s\) invalide\(s\)/);
  assert.match(confirmations[0], /1 ticket\(s\) incohérent\(s\)/);
});

test('annule en mémoire un import lorsque sa sauvegarde échoue', async () => {
  const { exec, execAsync, alertes } = application(new Map(), {
    echecCle: 'pp_sauvegarde',
  });
  const donnees = {
    categories: [{id:'c1', nom:'Épicerie'}],
    depenses: [{id:'d1', date:'2026-03-01', montant:100, categorieId:'c1'}],
  };
  await execAsync(
    `importerJSON({text: async () => ${JSON.stringify(JSON.stringify(donnees))}})`
  );
  assert.equal(exec('categories.length'), 0);
  assert.equal(exec('depenses.length'), 0);
  assert.equal(alertes.length, 1);
});

test('les options d’évolution sont indépendantes de la période et la répartition garde toutes les catégories', () => {
  const { exec } = application();
  exec(`
    categories = [
      {id:'tracked', nom:'Suivie'},
      {id:'untracked', nom:'Masquée', suiviEvolution:false},
      {id:'archived', nom:'Archivée', archivee:true}
    ];
    labels = [{id:'label', nom:'BIO', archivee:true}];
  `);
  assert.equal(
    exec("optionsPerimetreEvolution(false).map((option) => option.valeur).join(',')"),
    'categorie:tracked,categorie:archived,non-suivies'
  );
  assert.equal(exec("optionsPerimetreEvolution(true)[0].nom"), 'BIO (archivé)');
  exec('bilanMoisDeb = "2026-01"; bilanMoisFin = "2026-03";');
  const avant = exec("JSON.stringify(optionsPerimetreEvolution(false))");
  exec('bilanMoisDeb = "2026-02"; bilanMoisFin = "2026-02";');
  assert.equal(exec("JSON.stringify(optionsPerimetreEvolution(false))"), avant);
});

test('la recherche de tickets inclut articles, catégories et labels', () => {
  const { exec } = application();
  exec(`
    categories = [{id:'c1', nom:'Produits bruts'}];
    labels = [{id:'lb1', nom:'Évitable'}];
    tickets = [{id:'t1', magasin:'Marché', labels:[],
      lignes:[{label:'Tomates', catId:'c1', labels:['lb1']}]}];
  `);
  assert.match(exec("normaliser(texteRechercheTicket(tickets[0]))"), /tomates produits bruts evitable/);
});

test('la recherche d’opérations inclut la catégorie, le label et la note', () => {
  const { exec } = application();
  exec(`
    categories = [{id:'c1', nom:'Produits bruts'}];
    labels = [{id:'lb1', nom:'Évitable'}];
    operationRecherche = {categorieId:'c1', labels:['lb1'], note:'Marché du samedi'};
  `);
  assert.match(exec("normaliser(texteRechercheOperation('depense', operationRecherche))"),
    /produits bruts evitable marche du samedi/);
});

test('conserve les tickets futurs avec une indication À venir dans l’historique', () => {
  const { exec } = application();
  exec(`
    const creerElement = () => ({
      children: [], style: {},
      appendChild(element) { this.children.push(element); },
      addEventListener() {}
    });
    globalThis.document = {createElement: creerElement};
    etatLabelsTicket = () => [];
    globalThis.ligneFutur = construireLigneTicket({
      id:'future', magasin:'Marché', date:'2099-01-02',
      lignes:[{id:'l1', label:'Pain', cents:100}]
    });
  `);
  assert.match(exec('ligneFutur.children[1].children[1].textContent'), /^À venir · /);
});

test('la liste de courses indique Marquer comme pris sans créer de dépense', () => {
  const { exec } = application();
  exec(`
    const creerElement = () => ({
      children: [], style: {}, handlers: {},
      appendChild(element) { this.children.push(element); },
      setAttribute() {},
      addEventListener(type, callback) { this.handlers[type] = callback; },
      classList: {toggle() {}}
    });
    const conteneur = creerElement();
    globalThis.document = {
      getElementById: (id) => id === 'liste-courses' ? conteneur : creerElement(),
      createElement: creerElement
    };
    globalThis.confirm = () => true;
    sauvegarder = () => true;
    listeCourses = [{id:'p1', libelle:'Pommes', quantite:'', achete:false}];
    depenses = [];
    rendreListeCourses();
  `);
  assert.equal(exec('conteneur.children[1].children[1].textContent'), 'Marquer comme pris');
  exec("conteneur.children[1].children[1].handlers.click()");
  assert.equal(exec('listeCourses[0].achete'), true);
  assert.equal(exec('depenses.length'), 0);
  assert.equal(exec("typeof montrerToast"), 'undefined');
});
