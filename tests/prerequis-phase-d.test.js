const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

// `maintenant` : [année, mois (0-11), jour] fixé pour rendre les calculs de dates déterministes.
function application(maintenant = [2026, 2, 31], stockage = new Map()) {
  class DateFixe extends Date {
    constructor(...args) {
      super(...(args.length ? args : [...maintenant, 12]));
    }
    static now() { return new Date(...maintenant, 12).getTime(); }
  }
  const alertes = [];
  const confirmations = [];
  const contexte = vm.createContext({
    Date: DateFixe,
    BigInt,
    console: { error() {}, warn() {} },
    alert: (message) => alertes.push(message),
    confirm: (message) => {
      confirmations.push(message);
      return true;
    },
    localStorage: {
      getItem: (cle) => stockage.get(cle) ?? null,
      setItem: (cle, valeur) => stockage.set(cle, String(valeur)),
      removeItem: (cle) => stockage.delete(cle),
    },
  });
  const script = fs.readFileSync('app.js', 'utf8').replace(/\ndemarrer\(\);\s*$/, '\n');
  vm.runInContext(script, contexte);
  const exec = (expression) => vm.runInContext(expression, contexte);
  return { exec, stockage, alertes, confirmations };
}

test('valide les dates locales : 29 février, fins de mois et saisie affichée', () => {
  const { exec } = application();
  assert.equal(exec("dateValide('2028-02-29')"), true);
  for (const date of ['2027-02-29', '2026-04-31', '2026-13-01', '2026-1-01', '2026-02-30']) {
    assert.equal(exec(`dateValide('${date}')`), false, date);
  }
  assert.equal(exec("dateDepuisAffichage('29/02/2028')"), '2028-02-29');
  assert.equal(exec("dateDepuisAffichage('29022028')"), '2028-02-29');
  assert.equal(exec("dateDepuisAffichage('29/02/2027')"), null);
  assert.equal(exec("datePourAffichage('2028-02-29')"), '29/02/2028');
});

test('ajoute des mois en bornant au dernier jour et en changeant d’année', () => {
  const { exec } = application();
  const cas = [
    ['2026-01-31', 1, '2026-02-28'],
    ['2028-01-31', 1, '2028-02-29'],
    ['2028-02-29', 12, '2029-02-28'],
    ['2026-12-15', 1, '2027-01-15'],
    ['2026-01-15', -2, '2025-11-15'],
    ['2026-03-31', -1, '2026-02-28'],
  ];
  for (const [date, nb, attendu] of cas) {
    assert.equal(exec(`ajouterMois('${date}', ${nb})`), attendu, `${date} + ${nb}`);
  }
});

test('borne les mois calendaires et glissants aux fins de mois, 29 février et changements d’année', () => {
  const calendaire = application();
  assert.equal(calendaire.exec("JSON.stringify(bornesMoisCalendaire('2028-02'))"),
    '{"debut":"2028-02-01","fin":"2028-02-29"}');
  assert.equal(calendaire.exec("bornesMoisCalendaire('2027-02').fin"), '2027-02-28');
  assert.equal(calendaire.exec("bornesMoisCalendaire('2026-12').fin"), '2026-12-31');

  const cas = [
    [[2026, 2, 31], '2026-02-28'],
    [[2028, 2, 29], '2028-02-29'],
    [[2028, 2, 30], '2028-02-29'],
    [[2027, 0, 1], '2026-12-01'],
    [[2026, 0, 31], '2025-12-31'],
  ];
  for (const [maintenant, debut] of cas) {
    const { exec } = application(maintenant);
    const fin = exec('dateLocale()');
    assert.equal(exec('JSON.stringify(bornesMoisGlissant())'),
      JSON.stringify({ debut, fin }), fin);
  }
});

test('liste les mois disponibles à travers un changement d’année', () => {
  const { exec } = application([2026, 1, 10]);
  exec("depenses = [{id:'d', date:'2025-11-20', montant:100, categorieId:'c'}];");
  assert.equal(exec("listeMoisDisponibles().join(',')"),
    '2025-11,2025-12,2026-01,2026-02');
});

test('le bilan calendaire, glissant et en plage utilise les bonnes bornes', () => {
  const { exec } = application();
  const bornes = (mode) => exec(`bilanMode = '${mode}'; JSON.stringify(bornesBilan())`);

  assert.equal(bornes('mois-courant'), '{"debut":"2026-03-01","fin":"2026-03-31"}');
  exec('localStorage.setItem(CLE_PREF_MOIS, "glissant")');
  assert.equal(bornes('mois-courant'), '{"debut":"2026-02-28","fin":"2026-03-31"}');

  // Un mois précis reste toujours calendaire, même avec le réglage glissant.
  exec("bilanMois = '2026-02'");
  assert.equal(bornes('un-mois'), '{"debut":"2026-02-01","fin":"2026-02-28"}');

  exec("bilanMoisDeb = '2027-12'; bilanMoisFin = '2028-02'");
  assert.equal(bornes('plage'), '{"debut":"2027-12-01","fin":"2028-02-29"}');
});

test('une plage inversée est normalisée automatiquement', () => {
  const { exec } = application();
  exec(`
    depenses = [{id:'d', date:'2026-01-10', montant:100, categorieId:'c'}];
    Option = function (texte, valeur) { this.texte = texte; this.value = valeur; };
    const selects = {};
    globalThis.document = {getElementById: (id) => selects[id] ||= {appendChild() {}}};
    bilanMoisDeb = '2026-03';
    bilanMoisFin = '2026-01';
    peuplerSelectsBilan();
    bilanMode = 'plage';
  `);
  assert.equal(exec('bilanMoisDeb'), '2026-03');
  assert.equal(exec('bilanMoisFin'), '2026-03');
  assert.equal(exec('JSON.stringify(bornesBilan())'), '{"debut":"2026-03-01","fin":"2026-03-31"}');
});

test('« Depuis le début » dépend du solde initial verrouillé et ignore le futur', () => {
  const { exec } = application();
  exec(`
    bilanMode = 'tout';
    dateSoldeInitial = '2026-02-10';
    depenses = [{id:'d', date:'2026-01-05', montant:100, categorieId:'c'}];
    tickets = [{id:'t', date:'2027-01-01', lignes:[]}];
  `);
  exec('soldeInitialVerrouille = true');
  assert.equal(exec('JSON.stringify(bornesBilan())'), '{"debut":"2026-02-10","fin":"2026-03-31"}');
  exec('soldeInitialVerrouille = false');
  assert.equal(exec('JSON.stringify(bornesBilan())'), '{"debut":"2026-01-05","fin":"2026-03-31"}');
  exec('depenses = []; tickets = []');
  assert.equal(exec('JSON.stringify(bornesBilan())'), '{"debut":"2026-03-31","fin":"2026-03-31"}');
});

test('une opération future est exclue du réalisé et comptée une seule fois en projection', () => {
  const { exec } = application();
  exec(`
    categories = [{id:'c', nom:'Courses'}];
    categoriesRevenus = [{id:'r', nom:'Salaire'}];
    soldeInitial = 100000;
    dateSoldeInitial = '2026-03-01';
    horizonProjection = 3;
    depenses = [
      {id:'passee', date:'2026-03-10', montant:1000, categorieId:'c', source:'manuelle'},
      {id:'future', date:'2026-04-15', montant:5000, categorieId:'c', source:'manuelle'},
      {id:'ticket', date:'2026-04-20', montant:700, categorieId:'c', source:'manuelle', ticketId:'t'},
      {id:'demo', date:'2026-04-21', montant:800, categorieId:'c', source:'demo'},
      {id:'hors-horizon', date:'2027-01-01', montant:900, categorieId:'c', source:'manuelle'},
    ];
    revenus = [{id:'revenu', date:'2026-05-10', montant:2000, categorieId:'r', source:'manuelle'}];
    abonnements = [];
  `);
  assert.equal(exec('soldeActuel()'), 99000);
  assert.equal(exec("totalSurPeriode(bornesMoisCalendaire('2026-04'))"), 0);
  assert.equal(exec("evenementsProjection().map((e) => e.date + ':' + e.type).join(',')"),
    '2026-04-15:depense,2026-05-10:revenu');

  exec(`
    globalThis.pointsProjection = null;
    const element = () => ({appendChild() {}, append() {}});
    globalThis.document = {createElement: element};
    construireCourbeProjection = (points) => { pointsProjection = points; return element(); };
    construireCarteProjection();
  `);
  assert.equal(exec("pointsProjection.map((p) => p.date + '=' + p.montant).join(',')"),
    '2026-03-31=99000,2026-04-30=94000,2026-05-31=96000,2026-06-30=96000');
});

test('modifier un ticket remplace ses dépenses sans doublon ni dépense orpheline', () => {
  const { exec } = application();
  exec(`
    const champs = {
      'champ-simu-magasin': {value:'Magasin'},
      'champ-simu-date': {value:'2026-03-20'}
    };
    globalThis.document = {getElementById: (id) => champs[id]};
    sauvegarder = () => true;
    rafraichirTout = () => {};
    afficherOnglet = () => {};
    categories = [{id:'c1', nom:'Courses'}, {id:'c2', nom:'Maison'}];
    tickets = [{id:'t1', magasin:'Magasin', date:'2026-03-20', source:'manuelle', labels:[],
      lignes:[
        {id:'l1', label:'Pain', cents:250, catId:'c1', labels:[]},
        {id:'l2', label:'Savon', cents:100, catId:'c2', labels:[]}
      ]}];
    depenses = [
      {id:'autre', date:'2026-03-05', montant:900, categorieId:'c1', source:'manuelle'},
      {id:'d1', date:'2026-03-20', montant:250, categorieId:'c1', ticketId:'t1'},
      {id:'d2', date:'2026-03-20', montant:100, categorieId:'c2', ticketId:'t1'}
    ];
    simuMode = 'edition';
    simuTicketEnEdition = 't1';
    simuLabels = [];
    simuLignes = [
      {id:'l1', label:'Pain', cents:250, catId:'c1', labels:[]},
      {id:'l3', label:'Lait', cents:50, catId:'c1', labels:[]},
      {id:'l4', label:'Inconnu', cents:70, catId:null, labels:[]}
    ];
    validerTicketSimule();
    validerTicketSimule();
  `);
  assert.equal(exec('tickets.length'), 1);
  assert.equal(exec("depenses.filter((d) => d.ticketId === 't1').length"), 1);
  assert.equal(exec("depenses.find((d) => d.ticketId === 't1').montant"), 300);
  assert.equal(exec("depenses.filter((d) => d.categorieId === 'c2').length"), 0);
  assert.equal(exec("depenses.some((d) => d.id === 'autre')"), true);
  assert.equal(exec("depenses.every((d) => !d.ticketId || tickets.some((t) => t.id === d.ticketId))"), true);
});

test('supprimer un ticket retire ses dépenses sans toucher aux autres, et respecte l’annulation', () => {
  const { exec } = application();
  exec(`
    sauvegarder = () => true;
    rafraichirTout = () => {};
    afficherOnglet = () => {};
    tickets = [
      {id:'t1', magasin:'Magasin', lignes:[]},
      {id:'t2', magasin:'Autre', lignes:[]}
    ];
    depenses = [
      {id:'d1', montant:100, ticketId:'t1'},
      {id:'d2', montant:200, ticketId:'t1'},
      {id:'d3', montant:300, ticketId:'t2'},
      {id:'d4', montant:400}
    ];
  `);
  assert.equal(exec("supprimerTicket('absent')"), false);
  exec('confirm = () => false');
  assert.equal(exec("supprimerTicket('t1')"), false);
  assert.equal(exec('tickets.length + depenses.length'), 6);
  exec('confirm = () => true');
  assert.equal(exec("supprimerTicket('t1')"), true);
  assert.equal(exec("tickets.map((t) => t.id).join(',')"), 't2');
  assert.equal(exec("depenses.map((d) => d.id).join(',')"), 'd3,d4');
});

test('« Catégories non suivies » regroupe seulement les catégories désactivées du mois', () => {
  const { exec } = application();
  exec(`
    categories = [
      {id:'suivie', nom:'Suivie'},
      {id:'masquee', nom:'Masquée', suiviEvolution:false},
      {id:'archivee', nom:'Archivée', archivee:true, suiviEvolution:false}
    ];
    depenses = [
      {id:'1', date:'2026-03-01', montant:100, categorieId:'suivie'},
      {id:'2', date:'2026-03-02', montant:200, categorieId:'masquee'},
      {id:'3', date:'2026-03-03', montant:50, categorieId:'archivee'},
      {id:'4', date:'2026-02-03', montant:400, categorieId:'masquee'},
      {id:'5', date:'2026-04-03', montant:800, categorieId:'masquee'}
    ];
    bilanPerimetre = 'non-suivies';
  `);
  assert.equal(exec("totalMoisEvolution('2026-03')"), 250);
  exec("bilanPerimetre = 'tout'");
  assert.equal(exec("totalMoisEvolution('2026-03')"), 350);
});

test('un import sans catégories de revenus conserve celles de l’application', async () => {
  const { exec } = application();
  exec(`
    sauvegarder = () => true; rafraichirTout = () => {};
    categoriesRevenus = [{id:'r1', nom:'Salaire', archivee:false}];
  `);
  exec(`globalThis.fichier = ${JSON.stringify(JSON.stringify({ categories: [], depenses: [] }))}`);
  await exec('importerJSON({text: async () => fichier})');
  assert.equal(exec("categoriesRevenus.map((c) => c.id).join(',')"), 'r1');
});

function donneesCompletes() {
  return {
    categories: [{ id: 'c1', nom: 'Épicerie', couleur: '#123456', archivee: false, suiviEvolution: false }],
    categoriesRevenus: [{ id: 'r1', nom: 'Salaire', archivee: true }],
    labels: [{ id: 'lb1', nom: 'BIO', couleur: '#654321', archivee: false }],
    depenses: [
      { id: 'd1', date: '2026-03-20', montant: 500, categorieId: 'c1', note: 'Lait; "bio"',
        source: 'simulation', ticketId: 't1', creeLe: '2026-03-20T12:00:00.000Z' },
      { id: 'd2', date: '2026-03-21', montant: 750, categorieId: 'c1', note: '',
        source: 'manuelle', creeLe: '', labels: ['lb1'] },
    ],
    revenus: [{ id: 'r2', date: '2026-03-19', montant: 123456, categorieId: 'r1',
      note: 'Paie', source: 'manuelle', creeLe: '' }],
    abonnements: [{ id: 'a1', nom: 'Loyer', type: 'depense', montant: 60000,
      categorieId: 'c1', frequence: 'mensuelle', jourMois: 30, moisAnnee: 3,
      prochaineDate: '2026-04-30', archivee: false, source: 'manuelle', creeLe: '' }],
    tickets: [{ id: 't1', magasin: 'Épicerie\nCentre', date: '2026-03-20', labels: ['lb1'],
      source: 'simulation', creeLe: '2026-03-20T12:00:00.000Z',
      lignes: [
        { id: 'l1', label: 'Lait', cents: 250, catId: 'c1', labels: ['lb1'] },
        { id: 'l2', label: 'Lait', cents: 250, catId: 'c1', labels: [] },
        { id: 'l3', label: 'À classer', cents: 99, catId: null, labels: [] },
      ] }],
    listeCourses: [{ id: 'p1', libelle: 'Pommes', quantite: '2 kg', achete: true }],
    soldeInitialCentimes: 50000,
    dateSoldeInitial: '2026-03-01',
    soldeInitialVerrouille: true,
    horizonProjection: 6,
  };
}

function exporter(exec) {
  exec(`
    globalThis.Blob = function (parties) { this.texte = parties.join(''); };
    telecharger = (blob) => { globalThis.dernierExport = blob.texte; };
    rendreInfoExport = () => {};
    exporterJSON();
  `);
  const exporte = JSON.parse(exec('dernierExport'));
  delete exporte.exporteLe;
  return exporte;
}

test('export JSON → import → export redonne exactement les mêmes données', async () => {
  const { exec } = application();
  exec('sauvegarder = () => true; rafraichirTout = () => {};');
  const source = donneesCompletes();
  exec(`globalThis.sourceJSON = ${JSON.stringify(JSON.stringify(source))}`);
  await exec('importerJSON({text: async () => sourceJSON})');
  const premier = exporter(exec);
  assert.deepEqual(premier, { application: 'Panier Pesé', version: 1, ...source });

  exec(`
    categories = []; categoriesRevenus = []; labels = []; depenses = []; revenus = [];
    abonnements = []; tickets = []; listeCourses = [];
    soldeInitial = 0; soldeInitialVerrouille = false;
    globalThis.exportPrecedent = dernierExport;
  `);
  await exec('importerJSON({text: async () => exportPrecedent})');
  assert.deepEqual(exporter(exec), premier);
});

test('un import corrompu ou incomplet n’altère jamais les données courantes', async () => {
  const { exec, alertes, confirmations } = application();
  exec(`
    sauvegarder = () => true; rafraichirTout = () => {};
    categories = [{id:'garde', nom:'Garde'}];
    depenses = [{id:'dg', date:'2026-03-01', montant:100, categorieId:'garde'}];
  `);
  const fichiers = [
    '{pas du json',
    'null',
    '[]',
    '{"depenses": []}',
    '{"categories": [], "depenses": "texte"}',
    '{"categories": [], "depenses": [], "tickets": {}}',
  ];
  for (const fichier of fichiers) {
    exec(`globalThis.fichier = ${JSON.stringify(fichier)}`);
    await exec('importerJSON({text: async () => fichier})');
  }
  assert.equal(alertes.length, fichiers.length);
  assert.equal(confirmations.length, 0);
  assert.equal(exec("categories.map((c) => c.id).join(',')"), 'garde');
  assert.equal(exec("depenses.map((d) => d.id).join(',')"), 'dg');
});

test('un import partiellement invalide ne garde que les éléments valides et rapporte les rejets', async () => {
  const { exec, confirmations, alertes } = application();
  exec('sauvegarder = () => true; rafraichirTout = () => {};');
  const donnees = {
    categories: [
      { id: 'c1', nom: 'Courses' },
      { id: 'c1', nom: 'Doublon' },
      { id: '', nom: 'Sans id' },
      { id: 'c2', nom: 'Couleur', couleur: 'rouge' },
    ],
    depenses: [
      { id: 'ok', date: '2026-03-01', montant: 100, categorieId: 'c1' },
      { id: 'ok', date: '2026-03-02', montant: 100, categorieId: 'c1' },
      { id: 'date', date: '2026-02-30', montant: 100, categorieId: 'c1' },
      { id: 'label', date: '2026-03-03', montant: 100, categorieId: 'c1', labels: ['absent'] },
      { id: 'orphelin', date: '2026-03-04', montant: 100, categorieId: 'c1', ticketId: 'nope' },
    ],
    tickets: [
      { id: 'vide', magasin: 'M', date: '2026-03-01', lignes: [] },
      { id: 'double', magasin: 'M', date: '2026-03-01', lignes: [
        { id: 'l', label: 'A', cents: 100, catId: 'c1' },
        { id: 'l', label: 'B', cents: 100, catId: 'c1' },
      ] },
    ],
  };
  exec(`globalThis.fichier = ${JSON.stringify(JSON.stringify(donnees))}`);
  await exec('importerJSON({text: async () => fichier})');
  assert.equal(alertes.length, 0);
  assert.match(confirmations[0], /3 catégorie\(s\), 0 catégorie\(s\) de revenus, 4 dépense\(s\)/);
  assert.match(confirmations[0], /0 revenu\(s\), 2 ticket\(s\)/);
  assert.match(confirmations[0], /2 référence\(s\) invalide\(s\)/);
  assert.equal(exec("categories.map((c) => c.id).join(',')"), 'c1');
  assert.equal(exec("depenses.map((d) => d.id).join(',')"), 'ok');
  assert.equal(exec('tickets.length'), 0);
});

test('sans sauvegarde valide, le chargement repart d’un état vide avec les catégories de départ', () => {
  const stockage = new Map([['pp_depenses', '[{"id":"ancien"}]']]);
  const { exec } = application([2026, 2, 31], stockage);
  exec(`
    depenses = [{id:'d', date:'2026-03-01', montant:100, categorieId:'c'}];
    soldeInitial = 5000; soldeInitialVerrouille = true; horizonProjection = 9;
    chargerDepuisStockage();
  `);
  assert.equal(exec('depenses.length + revenus.length + tickets.length'), 0);
  assert.equal(exec('soldeInitial'), 0);
  assert.equal(exec('soldeInitialVerrouille'), false);
  assert.equal(exec('horizonProjection'), 3);
  assert.equal(exec('categories.length > 0 && labels.length > 0 && categoriesRevenus.length > 0'), true);
  assert.equal(JSON.parse(stockage.get('pp_sauvegarde')).donnees.categories.length, exec('categories.length'));
});

test('la saisie propose l’abandon vers son origine, sauf pendant une modification', () => {
  const { exec } = application();
  exec(`
    const elements = {};
    const element = () => ({hidden: false, dataset: {}, classList: {toggle() {}},
      setAttribute() {}, textContent: ''});
    globalThis.document = {
      body: {dataset: {ecran: 'bilan'}},
      getElementById: (id) => elements[id] ||= element(),
      querySelector: () => element(),
      querySelectorAll: () => [],
    };
    rendreBilan = () => {};
    rendreReglages = () => {};
    elements['bouton-annuler'] = {hidden: true};
    origineSaisieTicket = 'bilan';
  `);
  exec("afficherOnglet('saisir')");
  assert.equal(exec("document.getElementById('bouton-abandonner-saisie').hidden"), false);
  exec("document.getElementById('bouton-annuler').hidden = false; afficherOnglet('saisir')");
  assert.equal(exec("document.getElementById('bouton-abandonner-saisie').hidden"), true);

  exec("document.getElementById('bouton-annuler').hidden = true; afficherOnglet(origineSaisieTicket)");
  assert.equal(exec('document.body.dataset.ecran'), 'bilan');
  exec("afficherOnglet('reglages')");
  assert.equal(exec('ongletAvantReglages'), 'bilan');
  exec("afficherMode('courses')");
  assert.equal(exec('origineSaisieTicket'), 'saisir');
});
