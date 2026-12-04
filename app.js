/* =====================================================================
   Panier Pesé — prototype (phase C) : HTML + CSS + JS, sans dépendance.
   Chaque bloc correspond à une section du cahier des charges ; en phase D
   (Vue 3 + Dexie), chaque bloc deviendra un module. Les données vivent
   dans le localStorage du navigateur, préfixées "pp_".
   ===================================================================== */

// Raccourci : renvoie l'élément du document par son id.
const $ = (id) => document.getElementById(id);

/* ---------- 1. CONSTANTES ---------- */

const CLE_SAUVEGARDE     = 'pp_sauvegarde';
const CLE_SAUVEGARDE_PRECEDENTE = 'pp_sauvegarde_precedente';
const VERSION_SAUVEGARDE = 1;
const SOURCE_DEMO = 'demo';
const SOURCE_SIMULATION = 'simulation';
const SOURCE_MANUELLE = 'manuelle';
const SOURCE_BANCAIRE = 'import-bancaire';
const CLE_DERNIER_EXPORT = 'pp_dernier_export';
const CLE_PREF_MOIS      = 'pp_pref_mois';
const CLE_PREF_ACCUEIL   = 'pp_pref_accueil';
const CLE_AIDE_TICKET    = 'pp_aide_ticket_vue';
const CLE_ROTATION_LOGO = 'pp_rotation_logo';
const HORIZON_PAR_DEFAUT = 3;
const LOGOS_ACCUEIL = [
  { fichier: 'assets/panier-legumes.png', description: 'Panier de légumes' },
  { fichier: 'assets/panier-fruits.png', description: 'Panier de fruits' },
  { fichier: 'assets/panier-boulangerie.png', description: 'Panier de boulangerie' },
  { fichier: 'assets/panier-epicerie.png', description: 'Panier d’épicerie' },
];

const COULEURS_CHOIX = [
  { nom: 'Vert', valeur: '#2e7d32' },
  { nom: 'Vert clair', valeur: '#7cb342' },
  { nom: 'Jaune', valeur: '#f9a825' },
  { nom: 'Orange', valeur: '#ef6c00' },
  { nom: 'Rouge', valeur: '#c62828' },
  { nom: 'Rose', valeur: '#ad1457' },
  { nom: 'Violet', valeur: '#6a1b9a' },
  { nom: 'Indigo', valeur: '#3949ab' },
  { nom: 'Bleu', valeur: '#1565c0' },
  { nom: 'Cyan', valeur: '#00838f' },
  { nom: 'Turquoise', valeur: '#00897b' },
  { nom: 'Brun', valeur: '#6d4c41' },
];
const PALETTE_LABELS = COULEURS_CHOIX.map((c) => c.valeur);
const PALETTE_CATEGORIES = COULEURS_CHOIX.map((c) => c.valeur);
const LABELS_DEPART = ['Évitable', 'BIO'];
const COULEURS_LABELS_DEFAUT = {
  'Évitable': '#c62828',
  'BIO': '#2e7d32',
};
const COULEURS_CATEGORIES_DEFAUT = {
  'Produits bruts': '#2e7d32',
  'Ultra-transformés': '#e53935',
  'Restaurant': '#ef6c00',
  'Fast-food': '#c62828',
  'Café / bar': '#6d4c41',
  'Alcool': '#ad1457',
  'Tabac': '#c62828',
  'Carburant': '#f9a825',
  'Divers': '#3949ab',
};

// Catégories créées au premier lancement (section 3.2 du CDC).
const CATEGORIES_DEPART = [
  { nom: 'Produits bruts' },
  { nom: 'Ultra-transformés' },
  { nom: 'Restaurant' },
  { nom: 'Fast-food' },
  { nom: 'Café / bar' },
  { nom: 'Alcool' },
  { nom: 'Tabac' },
  { nom: 'Carburant' },
  { nom: 'Divers' },
];
const CATEGORIES_REVENUS_DEPART = ['Salaire', 'Prestations', 'Remboursements', 'Autres revenus'];

/* ---------- 2. ÉTAT (les "temp-tables" du prototype) ---------- */

// Convention importante : les montants sont stockés en CENTIMES (entiers),
// comme dans une vraie caisse — l'addition en entiers évite les erreurs
// d'arrondi des nombres à virgule flottante. On convertit à l'affichage.
let depenses   = [];  // { id, date 'AAAA-MM-JJ', montant, categorieId, note, source, creeLe }
let revenus = [];
let categories = [];  // { id, nom, couleur, archivee, suiviEvolution }
let categoriesRevenus = [];
let abonnements = [];
let soldeInitial = 0; // centimes
let dateSoldeInitial = dateLocale();
let soldeInitialVerrouille = false;
let horizonProjection = HORIZON_PAR_DEFAUT;
let categorieChoisie = null; // catégorie présélectionnée dans l'onglet Saisir
let editionEnCours  = null;  // id de l'opération en cours de modification (sinon null)
let editionType = 'depense';
let labelsOperation = [];   // labels choisis pendant la modification d'une dépense manuelle
let tickets = [];              // { id, magasin, date, lignes, source, creeLe }
let listeCourses = [];         // { id, libelle, quantite, achete }
let simuTicketEnEdition = null; // id du ticket affiché (null = nouveau)
let simuMode = 'creation';      // 'creation' | 'consultation' | 'edition'
let origineTicket = 'saisir';
let origineSaisieTicket = 'saisir';
let labels = [];       // { id, nom, couleur, archivee }
let sauvegardePrecedenteConnue = null;
let simuLabels = [];   // labels posés sur le ticket EN COURS de création/édition
let bilanDimension = 'categorie';
let simuEtatInitial = '';
let simuAideVisible = false;
let fermerPaletteCouleurActive = null;
let ongletAvantReglages = null;
let editionCategorieLabel = null;
let editionAbonnement = null;
let typeAbonnementEnCours = 'depense';

/* ---------- 3. OUTILS GÉNÉRAUX ---------- */

function nouvelId() {
  // Date.now() garantit l'ordre chronologique, le hasard évite les collisions.
  return Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 7);
}

// Préférence « mois calendaire / glissant ». Défaut : calendaire.
function prefMois() {
  return localStorage.getItem(CLE_PREF_MOIS) === 'glissant' ? 'glissant' : 'calendaire';
};

function prefAccueil() {
  const valeur = localStorage.getItem(CLE_PREF_ACCUEIL);
  return ['accueil', 'bilan', 'projection', 'historique'].includes(valeur) ? valeur : 'accueil';
}

// Ajoute un zéro devant si nécessaire : 7 → '07'. Les mois et jours
// doivent tenir sur 2 chiffres pour que les dates 'AAAA-MM-JJ' se
// comparent correctement comme du texte (octobre < novembre).
function pad2(n) { return String(n).padStart(2, '0'); }

// Date du jour au format AAAA-MM-JJ, en heure LOCALE.
function dateLocale(d = new Date()) {
  return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());
}

function dateValide(date) {
  if (typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return false;
  const parsed = new Date(date + 'T12:00:00');
  return !Number.isNaN(parsed.getTime()) && dateLocale(parsed) === date;
}

function dateDepuisAffichage(date) {
  const saisie = date.trim();
  const correspondance =
    /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(saisie) ||
    /^(\d{2})(\d{2})(\d{4})$/.exec(saisie);
  if (!correspondance) return null;
  const iso = correspondance[3] + '-' + correspondance[2] + '-' + correspondance[1];
  return dateValide(iso) ? iso : null;
}

function datePourAffichage(date) {
  if (!dateValide(date)) return '';
  return date.slice(8, 10) + '/' + date.slice(5, 7) + '/' + date.slice(0, 4);
}

// Mise en forme « à la volée » d'un champ de date pendant la frappe : ne garde
// que les chiffres (8 au maximum) et insère les « / » tout seul, donc taper
// 12032026 affiche 12/03/2026. Le curseur est replacé juste après le dernier
// chiffre tapé, pour ne pas sauter en fin de champ quand on corrige au milieu.
function formaterDateEnCours(champ) {
  const position = champ.selectionStart === null ? champ.value.length : champ.selectionStart;
  const chiffresAvant = champ.value.slice(0, position).replace(/\D/g, '').length;
  const chiffres = champ.value.replace(/\D/g, '').slice(0, 8);
  let valeur = chiffres.slice(0, 2);
  if (chiffres.length >= 2) valeur += '/';
  if (chiffres.length > 2) valeur += chiffres.slice(2, 4);
  if (chiffres.length >= 4) valeur += '/';
  if (chiffres.length > 4) valeur += chiffres.slice(4);
  champ.value = valeur;
  const nouvellePosition = chiffresAvant +
    (chiffresAvant >= 2 ? 1 : 0) + (chiffresAvant >= 4 ? 1 : 0);
  champ.setSelectionRange(
    Math.min(nouvellePosition, valeur.length),
    Math.min(nouvellePosition, valeur.length)
  );
}

function fermerCalendriersDate() {
  for (const calendrier of document.querySelectorAll('.calendrier-personnalise')) {
    calendrier.hidden = true;
  }
  for (const bouton of document.querySelectorAll('.bouton-calendrier')) {
    bouton.setAttribute('aria-expanded', 'false');
  }
}

function ouvrirCalendrierDate(champ, calendrier, bouton, dateMin, dateMax) {
  fermerCalendriersDate();
  const dateChoisie = dateDepuisAffichage(champ.value) || dateLocale();
  const dateInitiale = new Date(dateChoisie + 'T12:00:00');
  let annee = dateInitiale.getFullYear();
  let mois = dateInitiale.getMonth();
  const minimum = dateMin();
  const maximum = dateMax();
  calendrier.hidden = false;
  bouton.setAttribute('aria-expanded', 'true');

  const afficher = () => {
    calendrier.replaceChildren();
    const entete = document.createElement('div');
    entete.className = 'calendrier-entete';
    const titre = document.createElement('span');
    titre.className = 'calendrier-mois';
    titre.textContent = new Date(annee, mois, 1)
      .toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' });
    const precedent = document.createElement('button');
    precedent.type = 'button';
    precedent.className = 'calendrier-navigation';
    precedent.textContent = '‹';
    precedent.setAttribute('aria-label', 'Mois précédent');
    precedent.disabled = Boolean(minimum &&
      dateLocale(new Date(annee, mois, 0)) < minimum);
    precedent.addEventListener('click', () => {
      if (mois === 0) { annee--; mois = 11; } else mois--;
      afficher();
    });
    const suivant = document.createElement('button');
    suivant.type = 'button';
    suivant.className = 'calendrier-navigation';
    suivant.textContent = '›';
    suivant.setAttribute('aria-label', 'Mois suivant');
    suivant.disabled = Boolean(maximum &&
      dateLocale(new Date(annee, mois + 1, 1)) > maximum);
    suivant.addEventListener('click', () => {
      if (mois === 11) { annee++; mois = 0; } else mois++;
      afficher();
    });
    entete.append(precedent, titre, suivant);
    calendrier.appendChild(entete);

    const grille = document.createElement('div');
    grille.className = 'calendrier-grille';
    for (const jourSemaine of ['Lu', 'Ma', 'Me', 'Je', 'Ve', 'Sa', 'Di']) {
      const cellule = document.createElement('span');
      cellule.className = 'calendrier-semaine';
      cellule.textContent = jourSemaine;
      grille.appendChild(cellule);
    }
    const premierJour = new Date(annee, mois, 1);
    const decalage = (premierJour.getDay() + 6) % 7;
    for (let i = 0; i < decalage; i++) {
      const vide = document.createElement('span');
      vide.className = 'calendrier-vide';
      grille.appendChild(vide);
    }
    const nombreJours = new Date(annee, mois + 1, 0).getDate();
    const aujourdHui = dateLocale();
    for (let jour = 1; jour <= nombreJours; jour++) {
      const date = dateLocale(new Date(annee, mois, jour));
      const choix = document.createElement('button');
      choix.type = 'button';
      choix.className = 'calendrier-jour';
      choix.textContent = String(jour);
      choix.disabled = Boolean((minimum && date < minimum) ||
        (maximum && date > maximum));
      choix.classList.toggle('aujourdhui', date === aujourdHui);
      choix.classList.toggle('selectionne', date === dateChoisie);
      choix.addEventListener('click', () => {
        champ.value = datePourAffichage(date);
        fermerCalendriersDate();
        champ.focus();
      });
      grille.appendChild(choix);
    }
    calendrier.appendChild(grille);
  };
  afficher();
}

function abonnementValide(a) {
  return a && typeof a.id === 'string' && typeof a.nom === 'string' &&
    (a.type === 'depense' || a.type === 'revenu') &&
    montantCentimesValide(a.montant) &&
    typeof a.categorieId === 'string' && dateValide(a.prochaineDate) &&
    ['hebdomadaire', 'mensuelle', 'annuelle'].includes(a.frequence);
}

// '2026-11' → 'novembre 2026' (le T12:00 évite un décalage de fuseau).
function libelleMois(mois) {
  return new Date(mois + '-01T12:00:00')
    .toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' });
}

/* ----- Périodes : bornes en chaînes AAAA-MM-JJ, comparées comme du texte ----- */

// Bornes d'un mois calendaire 'AAAA-MM' (le jour 0 d'un mois = son dernier jour).
function bornesMoisCalendaire(mois) {
  const [annee, moisNum] = mois.split('-').map(Number);
  const dernierJour = new Date(annee, moisNum, 0).getDate();
  return { debut: mois + '-01', fin: mois + '-' + pad2(dernierJour) };
}

// Mois glissant : du même jour du mois précédent (inclus) à aujourd'hui.
// Si le mois précédent est plus court (31 → 28/30), on borne à son dernier jour.
function bornesMoisGlissant() {
  const auj = new Date();
  const debut = new Date(auj.getFullYear(), auj.getMonth() - 1, auj.getDate());
  if (debut.getDate() !== auj.getDate()) debut.setDate(0);
  return { debut: dateLocale(debut), fin: dateLocale(auj) };
}

// Bornes du « mois en cours », selon la préférence des Réglages.
function bornesMoisCourant() {
  return prefMois() === 'glissant'
    ? bornesMoisGlissant()
    : bornesMoisCalendaire(dateLocale().slice(0, 7));
}

// Somme des dépenses d'une période.
function totalSurPeriode(bornes) {
  return depenses
    .filter((d) => d.date >= bornes.debut && d.date <= bornes.fin && d.date <= dateLocale())
    .reduce((somme, d) => somme + d.montant, 0);
}

function revenuSurPeriode(bornes) {
  return revenus
    .filter((r) => r.date >= bornes.debut && r.date <= bornes.fin && r.date <= dateLocale())
    .reduce((somme, r) => somme + r.montant, 0);
}

function formaterSolde(centimes) {
  return (centimes > 0 ? '+' : '') + formaterEuros(centimes);
}

function ajouterMois(date, nbMois) {
  const [annee, mois, jour] = date.split('-').map(Number);
  const indexMois = annee * 12 + mois - 1 + nbMois;
  const anneeCible = Math.floor(indexMois / 12);
  const moisCible = indexMois % 12;
  const dernierJour = new Date(anneeCible, moisCible + 1, 0).getDate();
  return dateLocale(new Date(anneeCible, moisCible, Math.min(jour, dernierJour)));
}

function dateMaxProjection() {
  return ajouterMois(dateLocale(), horizonProjection);
}

function soldeActuel() {
  // Le solde initial est pris en fin de date : seules les opérations des jours
  // strictement suivants, jusqu'à aujourd'hui inclus, modifient ce montant.
  const aujourdHui = dateLocale();
  let solde = soldeInitial;
  for (const depense of depenses) {
    if (depense.date > dateSoldeInitial && depense.date <= aujourdHui) {
      solde -= depense.montant;
    }
  }
  for (const revenu of revenus) {
    if (revenu.date > dateSoldeInitial && revenu.date <= aujourdHui) {
      solde += revenu.montant;
    }
  }
  return solde;
}

function normaliserHorizonProjection(valeur) {
  if (Number.isInteger(valeur) && valeur >= 1 && valeur <= 12) return valeur;
  return valeur === 0 ? 1 : HORIZON_PAR_DEFAUT;
}

function categorieOperation(type, id) {
  return (type === 'revenu' ? categoriesRevenus : categories).find((c) => c.id === id);
}

function categoriesActives(type) {
  return (type === 'revenu' ? categoriesRevenus : categories).filter((c) => !c.archivee);
}

function dateDebutHistorique() {
  const datesImportees = depenses.concat(revenus)
    .filter((operation) => operation.source === SOURCE_BANCAIRE &&
      dateValide(operation.date) && operation.date <= dateLocale())
    .map((operation) => operation.date);
  if (soldeInitialVerrouille) return [dateSoldeInitial, ...datesImportees].sort()[0];
  const dates = [
    ...depenses.map((depense) => depense.date),
    ...revenus.map((revenu) => revenu.date),
    ...tickets.map((ticket) => ticket.date),
  ].filter((date) => dateValide(date) && date <= dateLocale());
  return dates.length ? dates.sort()[0] : dateLocale();
}

// Tous les mois du début de l'historique au mois courant (celui-ci toujours inclus).
function listeMoisDisponibles() {
  const courant = dateLocale().slice(0, 7);
  const liste = [];
  let [y, m] = dateDebutHistorique().slice(0, 7).split('-').map(Number);
  const [cy, cm] = courant.split('-').map(Number);
  while (y < cy || (y === cy && m <= cm)) {
    liste.push(y + '-' + pad2(m));
    m++; if (m > 12) { m = 1; y++; }
  }
  return liste;
}

// '6 nov. 2026' — l'année n'apparaît que si différente de l'année courante.
function dateCourte(jour) {
  const d = new Date(jour + 'T12:00:00');
  const texte = d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' });
  return d.getFullYear() === new Date().getFullYear() ? texte : texte + ' ' + d.getFullYear();
}

// Libellé lisible et transparent : 'du 26 oct. au 26 nov. — 32 j'.
function libellePeriode(b) {
  const nbJours = Math.round(
    (new Date(b.fin + 'T12:00:00') - new Date(b.debut + 'T12:00:00')) / 86400000
  ) + 1;
  return 'du ' + dateCourte(b.debut) + ' au ' + dateCourte(b.fin) + ' — ' + nbJours + ' j';
}

function formaterEuros(centimes) {
  return (centimes / 100).toLocaleString('fr-FR', { style: 'currency', currency: 'EUR' });
}

function montantCentimesValide(montant, autoriserZero = false) {
  return Number.isSafeInteger(montant) && (autoriserZero ? montant >= 0 : montant > 0);
}

// Convertit une saisie décimale en centimes sans passer par des flottants.
function parseMontant(brut) {
  const saisie = String(brut).trim();
  const correspondance = /^(\d+)(?:[,.](\d{1,2}))?$/.exec(saisie);
  if (!correspondance) return null;
  const centimes = BigInt(correspondance[1]) * 100n +
    BigInt((correspondance[2] || '').padEnd(2, '0') || '0');
  if (centimes <= 0n || centimes > BigInt(Number.MAX_SAFE_INTEGER)) return null;
  return Number(centimes);
}

// Minuscules, sans accents : rend la recherche tolérante ('intermarche' trouve 'Intermarché').
function normaliser(texte) {
  return texte.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
}

function categorieParId(id) {
  return categories.find((c) => c.id === id);
}

function labelParId(id) { return labels.find((x) => x.id === id); }

function couleurCategorie(c) {
  return c && c.couleur ? c.couleur : '#9e9e9e';
}

function couleurCategorieParDefaut(nom, index) {
  return COULEURS_CATEGORIES_DEFAUT[nom] ||
    PALETTE_CATEGORIES[index % PALETTE_CATEGORIES.length];
}

function couleurLabelParDefaut(nom, index) {
  return COULEURS_LABELS_DEFAUT[nom] ||
    PALETTE_LABELS[index % PALETTE_LABELS.length];
}

function creerSelecteurCouleur(couleurInitiale, onChange, nom, compact = false) {
  let couleur = couleurInitiale || COULEURS_CHOIX[0].valeur;
  const selecteur = document.createElement('div');
  selecteur.className = 'selecteur-couleur' + (compact ? ' compact' : '');

  const choix = document.createElement('div');
  choix.className = 'palette-couleurs';
  choix.setAttribute('role', 'group');
  choix.setAttribute('aria-label', 'Couleurs pour ' + nom);
  choix.hidden = true;

  const boutonActuel = document.createElement('button');
  boutonActuel.type = 'button';
  boutonActuel.className = 'couleur-actuelle';
  boutonActuel.setAttribute('aria-label', 'Choisir une couleur pour ' + nom);
  boutonActuel.title = 'Changer la couleur';
  boutonActuel.style.backgroundColor = couleur;
  boutonActuel.setAttribute('aria-expanded', 'false');

  function actualiserSelection() {
    boutonActuel.style.backgroundColor = couleur;
    champAvance.value = couleur;
    for (const bouton of choix.querySelectorAll('button[data-couleur]')) {
      bouton.setAttribute('aria-pressed', String(bouton.dataset.couleur === couleur));
    }
  }

  for (const option of COULEURS_CHOIX) {
    const bouton = document.createElement('button');
    bouton.type = 'button';
    bouton.className = 'pastille-couleur';
    bouton.dataset.couleur = option.valeur;
    bouton.style.backgroundColor = option.valeur;
    bouton.title = option.nom;
    bouton.setAttribute('aria-label', option.nom);
    bouton.setAttribute('aria-pressed', String(option.valeur === couleur));
    bouton.addEventListener('click', () => {
      couleur = option.valeur;
      actualiserSelection();
      fermerCettePalette();
      onChange(couleur);
    });
    choix.appendChild(bouton);
  }

  const avancee = document.createElement('div');
  avancee.className = 'couleur-avancee';
  const boutonAvance = document.createElement('button');
  boutonAvance.type = 'button';
  boutonAvance.className = 'bouton-avance';
  boutonAvance.textContent = 'Mode avancé';
  const champAvance = document.createElement('input');
  champAvance.type = 'color';
  champAvance.value = couleur;
  champAvance.setAttribute('aria-label', 'Couleur personnalisée pour ' + nom);
  champAvance.hidden = true;
  boutonAvance.addEventListener('click', () => {
    champAvance.hidden = !champAvance.hidden;
    boutonAvance.textContent = champAvance.hidden ? 'Mode avancé' : 'Masquer le mode avancé';
    if (!champAvance.hidden) champAvance.focus();
  });
  champAvance.addEventListener('change', () => {
    couleur = champAvance.value;
    actualiserSelection();
    boutonActuel.style.backgroundColor = couleur;
    fermerCettePalette();
    onChange(couleur);
  });
  avancee.appendChild(boutonAvance);
  avancee.appendChild(champAvance);
  choix.appendChild(avancee);

  let fermerCettePalette;
  fermerCettePalette = () => {
    choix.hidden = true;
    boutonActuel.setAttribute('aria-expanded', 'false');
    if (fermerPaletteCouleurActive === fermerCettePalette) fermerPaletteCouleurActive = null;
  };
  boutonActuel.addEventListener('click', () => {
    if (!choix.hidden) {
      fermerCettePalette();
      return;
    }
    if (fermerPaletteCouleurActive) fermerPaletteCouleurActive();
    choix.hidden = false;
    boutonActuel.setAttribute('aria-expanded', 'true');
    fermerPaletteCouleurActive = fermerCettePalette;
  });
  selecteur.appendChild(boutonActuel);
  selecteur.appendChild(choix);
  actualiserSelection();
  return selecteur;
}

// État des labels pour un ticket : plein (sur le ticket) ou partiel (≥ 1 ligne).
// On parcoure TOUS les labels (archivés compris) : une référence passée doit
// continuer à s'afficher.
function etatLabelsTicket(labelsTicket, lignes) {
  const resultats = [];
  for (const lb of labels) {
    const complet = (labelsTicket || []).includes(lb.id);
    const partiel = !complet && lignes.some((l) => (l.labels || []).includes(lb.id));
    if (!complet && !partiel) continue;
    resultats.push({ nom: lb.nom, couleur: lb.couleur || '#9e9e9e', complet });
  }
  return resultats;
}

// Fabrique un badge (span) dans l'etat voulu.
function creerBadge(texteCouleur, e) {
  const b = document.createElement('span');
  b.className = 'badge ' + (e.complet ? 'plein' : 'partiel');
  if (e.complet) { b.style.background = e.couleur; b.style.borderColor = e.couleur; }
  else { b.style.color = e.couleur; b.style.borderColor = e.couleur; }
  b.textContent = e.nom;
  return b;
}

/* ---------- 4. PERSISTANCE (localStorage) ---------- */

function donneesSauvegardeCourante() {
  return {
    depenses, revenus, categories, categoriesRevenus, abonnements,
    soldeInitial, dateSoldeInitial, soldeInitialVerrouille,
    horizonProjection, tickets, listeCourses, labels,
  };
}

function categorieStockeeValide(categorie) {
  return categorie && typeof categorie.id === 'string' && categorie.id.trim().length > 0 &&
    typeof categorie.nom === 'string' &&
    (categorie.archivee === undefined || typeof categorie.archivee === 'boolean');
}

function operationStockeeValide(operation) {
  return operation && typeof operation.id === 'string' && operation.id.trim().length > 0 &&
    dateValide(operation.date) && montantCentimesValide(operation.montant) &&
    typeof operation.categorieId === 'string' &&
    operation.categorieId.trim().length > 0 &&
    (operation.note === undefined || typeof operation.note === 'string') &&
    (operation.alerteImport === undefined || typeof operation.alerteImport === 'string') &&
    (operation.labels === undefined ||
      (Array.isArray(operation.labels) &&
        operation.labels.every((id) => typeof id === 'string' && id.trim().length > 0)));
}

function ticketStockeValide(ticket) {
  return ticket && typeof ticket.id === 'string' && ticket.id.trim().length > 0 &&
    typeof ticket.magasin === 'string' && dateValide(ticket.date) &&
    Array.isArray(ticket.lignes) && ticket.lignes.every((ligne) =>
      ligne && typeof ligne === 'object' && !Array.isArray(ligne) &&
      typeof ligne.id === 'string' && ligne.id.trim().length > 0 &&
      typeof ligne.label === 'string' &&
      montantCentimesValide(ligne.cents));
}

function produitStockeValide(produit) {
  return produit && typeof produit.id === 'string' && produit.id.trim().length > 0 &&
    typeof produit.libelle === 'string' && typeof produit.quantite === 'string' &&
    typeof produit.achete === 'boolean';
}

function donneesSauvegardeValides(donnees) {
  const estObjet = (valeur) => valeur && typeof valeur === 'object' && !Array.isArray(valeur);
  const collectionValide = (valeur, valider) =>
    Array.isArray(valeur) && valeur.every((element) => estObjet(element) && valider(element));

  return estObjet(donnees) &&
    collectionValide(donnees.depenses, operationStockeeValide) &&
    collectionValide(donnees.revenus, operationStockeeValide) &&
    collectionValide(donnees.categories, categorieStockeeValide) &&
    collectionValide(donnees.categoriesRevenus, categorieStockeeValide) &&
    collectionValide(donnees.abonnements, abonnementValide) &&
    montantCentimesValide(donnees.soldeInitial, !donnees.soldeInitialVerrouille) &&
    dateValide(donnees.dateSoldeInitial) &&
    typeof donnees.soldeInitialVerrouille === 'boolean' &&
    Number.isInteger(donnees.horizonProjection) &&
    donnees.horizonProjection >= 1 && donnees.horizonProjection <= 12 &&
    collectionValide(donnees.tickets, ticketStockeValide) &&
    collectionValide(donnees.listeCourses, produitStockeValide) &&
    collectionValide(donnees.labels, categorieStockeeValide);
}

function lireEnveloppeSauvegarde(texte) {
  if (texte === null) return null;
  try {
    const enveloppe = JSON.parse(texte);
    return enveloppe && enveloppe.version === VERSION_SAUVEGARDE &&
      donneesSauvegardeValides(enveloppe.donnees) ? enveloppe : null;
  } catch {
    return null;
  }
}

function appliquerDonneesSauvegarde(donnees) {
  ({
    depenses, revenus, categories, categoriesRevenus, abonnements,
    soldeInitial, dateSoldeInitial, soldeInitialVerrouille,
    horizonProjection, tickets, listeCourses, labels,
  } = donnees);
}

function afficherErreurSauvegarde(erreur) {
  console.error('Échec de la sauvegarde locale.', erreur);
  alert('La sauvegarde locale a échoué. Les modifications ne sont pas enregistrées. ' +
    'Vérifie l’espace disponible dans le navigateur et exporte tes données.');
}

function retirerAlerteDebitDiffere(operation) {
  if (operation.source !== SOURCE_BANCAIRE || !operation.alerteImport) return false;
  const alertes = operation.alerteImport.split(' · ');
  const restantes = alertes.filter((alerte) => alerte !== 'Débit différé à vérifier');
  if (restantes.length === alertes.length) return false;
  if (restantes.length) operation.alerteImport = restantes.join(' · ');
  else delete operation.alerteImport;
  return true;
}

function chargerDepuisStockage() {
  // La sauvegarde en enveloppe est la seule source ; sans sauvegarde valide,
  // l'application repart d'un état vide (catégories de départ recréées plus bas).
  const texteSauvegarde = localStorage.getItem(CLE_SAUVEGARDE);
  const enveloppe = lireEnveloppeSauvegarde(texteSauvegarde);
  const textePrecedent = localStorage.getItem(CLE_SAUVEGARDE_PRECEDENTE);
  const enveloppePrecedente = lireEnveloppeSauvegarde(textePrecedent);
  if (enveloppe) {
    appliquerDonneesSauvegarde(enveloppe.donnees);
    sauvegardePrecedenteConnue = texteSauvegarde;
  } else if (enveloppePrecedente) {
    appliquerDonneesSauvegarde(enveloppePrecedente.donnees);
    sauvegardePrecedenteConnue = textePrecedent;
    console.warn('Sauvegarde principale invalide : restauration de la version précédente.');
  } else {
    appliquerDonneesSauvegarde({
      depenses: [], revenus: [], categories: [], categoriesRevenus: [],
      abonnements: [], tickets: [], listeCourses: [], labels: [],
      soldeInitial: 0, dateSoldeInitial: dateLocale(), soldeInitialVerrouille: false,
      horizonProjection: HORIZON_PAR_DEFAUT,
    });
    sauvegardePrecedenteConnue = texteSauvegarde;
  }

  let modifie = false;
  for (const operation of depenses.concat(revenus)) {
    if (retirerAlerteDebitDiffere(operation)) modifie = true;
  }
  if (labels.length === 0) {
    labels = LABELS_DEPART.map((nom, i) => ({
      id: nouvelId(), nom, couleur: couleurLabelParDefaut(nom, i), archivee: false,
    }));
    modifie = true;
  }
  labels.forEach((label, i) => {
    if (!label.couleur) {
      label.couleur = couleurLabelParDefaut(label.nom, i);
      modifie = true;
    }
  });

  // Premier lancement : on sème les catégories de départ.
  if (categories.length === 0) {
    categories = CATEGORIES_DEPART.map((c) => ({
      id: nouvelId(), nom: c.nom, archivee: false,
    }));
    modifie = true;
  }
  if (categoriesRevenus.length === 0) {
    categoriesRevenus = CATEGORIES_REVENUS_DEPART.map((nom) => ({
      id: nouvelId(), nom, archivee: false,
    }));
    modifie = true;
  }
  categories.forEach((c, i) => {
    if (!c.couleur) {
      c.couleur = couleurCategorieParDefaut(c.nom, i);
      modifie = true;
    }
  });
  if (modifie) sauvegarder();
}

function sauvegarder() {
  try {
    // Une seule clé contient tout l'état : localStorage remplace cette valeur
    // d'un bloc, ce qui évite de mélanger des versions de collections différentes.
    const enveloppe = JSON.stringify({
      version: VERSION_SAUVEGARDE,
      donnees: donneesSauvegardeCourante(),
    });
    if (sauvegardePrecedenteConnue !== null) {
      localStorage.setItem(CLE_SAUVEGARDE_PRECEDENTE, sauvegardePrecedenteConnue);
    }
    localStorage.setItem(CLE_SAUVEGARDE, enveloppe);
    sauvegardePrecedenteConnue = enveloppe;
    return true;
  } catch (erreur) {
    afficherErreurSauvegarde(erreur);
    return false;
  }
}

function mettreAJourFormulaireSoldeInitial() {
  $('champ-solde-initial').value = (soldeInitial / 100).toFixed(2);
  $('champ-date-solde-initial').value = datePourAffichage(dateSoldeInitial);
  $('champ-solde-initial').disabled = soldeInitialVerrouille;
  $('champ-date-solde-initial').disabled = soldeInitialVerrouille;
  $('bouton-calendrier-solde').disabled = soldeInitialVerrouille;
  $('bouton-enregistrer-solde').hidden = soldeInitialVerrouille;
  $('bouton-modifier-solde').hidden = !soldeInitialVerrouille;
  $('info-solde-initial').textContent = soldeInitialVerrouille
    ? 'Verrouillé : solde enregistré au ' + dateCourte(dateSoldeInitial) + ', en fin de journée.'
    : 'Le montant et la date seront verrouillés après enregistrement.';
}

/* ---------- 6. NAVIGATION PAR ONGLETS ---------- */

// Chaque écran appartient à un mode ; l'accueil et les réglages n'en ont pas.
const MODE_PAR_ONGLET = {
  'liste-courses': 'courses', saisir: 'courses',
  bilan: 'budget', projection: 'budget', historique: 'budget',
};
const ONGLET_REGLAGES = new Set([
  'reglages',
  'reglages-categories', 'reglages-labels', 'reglages-categories-revenus',
  'reglages-initialisation', 'edition-categorie-label',
]);
let dernierOngletBudget = null;
let dernierOngletCourses = 'liste-courses';

function afficherOnglet(nom) {
  // Garder le dernier sous-onglet de chaque mode permet de quitter puis
  // reprendre Courses ou Budget sans imposer un écran de départ fixe.
  if (!ONGLET_REGLAGES.has(nom)) ongletAvantReglages = nom;
  const mode = MODE_PAR_ONGLET[nom] || null;
  if (mode === 'budget') dernierOngletBudget = nom;
  if (mode === 'courses') dernierOngletCourses = nom;
  document.body.dataset.ecran = nom;
  $('barre-mode').hidden = nom === 'saisir' || !mode;
  $('titre-mode').textContent = mode === 'budget' ? '📊 Suivre mon budget' : '🛒 Faire mes courses';
  $('bouton-changer-mode').textContent = mode === 'budget' ? '⇄ Courses' : '⇄ Budget';
  $('bouton-changer-mode').dataset.cible = mode === 'budget' ? 'courses' : 'budget';
  document.querySelector('nav').hidden = mode !== 'budget';
  $('total-mois').hidden = true;
  const reglagesOuverts = ONGLET_REGLAGES.has(nom);
  const boutonReglages = $('bouton-reglages');
  boutonReglages.hidden = nom === 'accueil';
  boutonReglages.setAttribute('aria-expanded', String(reglagesOuverts));
  boutonReglages.setAttribute('aria-label',
    reglagesOuverts ? 'Fermer les réglages' : 'Ouvrir les réglages');
  boutonReglages.title = reglagesOuverts ? 'Fermer les réglages' : 'Réglages';

  // Marque le bouton actif, montre la section correspondante.
  for (const bouton of document.querySelectorAll('nav button')) {
    bouton.hidden = bouton.dataset.modeNavigation !== mode;
    bouton.classList.toggle('actif', bouton.dataset.onglet === nom);
  }
  $('bouton-saisir').hidden =
    !['liste-courses', 'bilan', 'projection', 'historique'].includes(nom);
  $('bouton-abandonner-saisie').hidden =
    !(nom === 'saisir' && origineSaisieTicket !== 'saisir' && $('bouton-annuler').hidden);
  for (const section of document.querySelectorAll('main > section')) {
    section.hidden = section.id !== 'onglet-' + nom;
  }
  // Chaque onglet recharge son contenu à l'entrée (donc toujours à jour).
  if (nom === 'accueil')    rendreAccueil();
  if (nom === 'liste-courses') rendreListeCourses();
  if (nom === 'historique') rendreHistorique();
  if (nom === 'bilan')      rendreBilan();
  if (nom === 'projection') rendreProjection();
  if (ONGLET_REGLAGES.has(nom)) rendreReglages();
}

// Passe à un mode : le budget rouvre le dernier sous-onglet consulté.
function afficherMode(mode) {
  if (mode === 'budget') {
    const pref = prefAccueil();
    afficherOnglet(dernierOngletBudget || (pref === 'accueil' ? 'bilan' : pref));
  } else {
    origineSaisieTicket = 'saisir';
    afficherOnglet(dernierOngletCourses);
  }
}

/* ---------- 7-bis. ONGLET LISTE DE COURSES ---------- */

function rendreListeCourses() {
  const suggestions = $('suggestions-produits');
  suggestions.innerHTML = '';
  const libellesVus = new Set();
  const ticketsRecents = [...tickets].sort((a, b) => b.date.localeCompare(a.date));
  for (const ticket of ticketsRecents) {
    for (const ligne of ticket.lignes || []) {
      const libelle = ligne.label.trim();
      const cle = normaliser(libelle);
      if (!libelle || libellesVus.has(cle)) continue;
      libellesVus.add(cle);
      const option = document.createElement('option');
      option.value = libelle;
      suggestions.appendChild(option);
    }
  }

  const conteneur = $('liste-courses');
  conteneur.innerHTML = '';
  if (listeCourses.length === 0) {
    const vide = document.createElement('p');
    vide.className = 'vide';
    vide.textContent = 'Ta liste de courses est vide.';
    conteneur.appendChild(vide);
    return;
  }

  const restants = listeCourses.filter((produit) => !produit.achete).length;
  const achetes = listeCourses.length - restants;
  const titre = document.createElement('h2');
  titre.className = 'titre-liste-courses';
  titre.textContent = 'À acheter (' + restants + ')';
  conteneur.appendChild(titre);

  const tries = [...listeCourses].sort((a, b) => Number(a.achete) - Number(b.achete));
  for (const produit of tries) {
    const ligne = document.createElement('div');
    ligne.className = 'course-ligne' + (produit.achete ? ' course-achetee' : '');

    const details = document.createElement('div');
    details.className = 'course-details';
    const libelle = document.createElement('strong');
    libelle.textContent = produit.libelle;
    details.appendChild(libelle);
    if (produit.quantite) {
      const quantite = document.createElement('small');
      quantite.textContent = produit.quantite;
      details.appendChild(quantite);
    }

    const valider = document.createElement('button');
    valider.type = 'button';
    valider.className = 'course-validation';
    valider.textContent = produit.achete ? 'Rétablir' : 'Marquer comme pris';
    valider.setAttribute('aria-label',
      (produit.achete ? 'Rétablir ' : 'Marquer comme pris : ') + produit.libelle);
    valider.addEventListener('click', () => {
      if (!produit.achete &&
          !confirm('Marquer « ' + produit.libelle + ' » comme pris ?')) return;
      produit.achete = !produit.achete;
      sauvegarder();
      rendreListeCourses();
    });

    ligne.appendChild(details);
    ligne.appendChild(valider);
    conteneur.appendChild(ligne);
  }

  const vider = document.createElement('button');
  vider.type = 'button';
  vider.className = 'bouton danger bouton-vider-courses';
  vider.textContent = 'Retirer les produits achetés';
  vider.disabled = achetes === 0;
  vider.addEventListener('click', () => {
    if (!confirm('Retirer ' + achetes + ' produit(s) acheté(s) de la liste ?')) return;
    listeCourses = listeCourses.filter((produit) => !produit.achete);
    sauvegarder();
    rendreListeCourses();
  });
  conteneur.appendChild(vider);
}

// Balance du mois (revenus − dépenses) affichée sur le bouton Budget de l'accueil.
function rendreAccueil() {
  const bornes = bornesMoisCourant();
  const revenusMois = revenuSurPeriode(bornes);
  const depensesMois = totalSurPeriode(bornes);
  const balanceMois = revenusMois - depensesMois;
  $('accueil-budget-mois').textContent = prefMois() === 'glissant'
    ? 'Balance ' + libellePeriode(bornes)
    : 'Balance de ' + libelleMois(dateLocale().slice(0, 7));
  const elementBalance = $('accueil-budget-solde');
  elementBalance.textContent = formaterSolde(balanceMois);
  elementBalance.classList.toggle('positif', balanceMois > 0);
  elementBalance.classList.toggle('negatif', balanceMois < 0);
  $('accueil-budget-revenus').textContent = 'Revenus : ' + formaterEuros(revenusMois);
  $('accueil-budget-depenses').textContent = 'Dépenses : ' + formaterEuros(depensesMois);

  const aAcheter = listeCourses.filter((produit) => !produit.achete);
  $('accueil-courses-compte').textContent = aAcheter.length === 0
    ? 'Liste à jour'
    : aAcheter.length + ' produit' + (aAcheter.length > 1 ? 's à acheter' : ' à acheter');
  const apercu = aAcheter.slice(0, 3).map((produit) => produit.libelle).join(', ');
  $('accueil-courses-apercu').textContent = aAcheter.length
    ? apercu + (aAcheter.length > 3 ? '…' : '')
    : 'Aucun produit à prévoir';
}

/* ---------- 7. ONGLET SAISIR ---------- */

// Les catégories les plus utilisées ces 2 derniers mois → les chips express.
function categoriesTrieesUtilisation() {
  const borne = new Date();
  borne.setMonth(borne.getMonth() - 2);
  const borneStr = dateLocale(borne);
  const compteur = new Map();
  for (const d of depenses) {
    if (d.date >= borneStr && d.date <= dateLocale()) {
      compteur.set(d.categorieId, (compteur.get(d.categorieId) ?? 0) + 1);
    }
  }
  const actives = categories.filter((c) => !c.archivee);
  actives.sort((a, b) => (compteur.get(b.id) ?? 0) - (compteur.get(a.id) ?? 0));
  return actives;
}

function rendreChips() {
  const conteneur = $('chips-categories');
  conteneur.innerHTML = '';
  for (const cat of categoriesTrieesUtilisation().slice(0, 5)) {
    const bouton = document.createElement('button');
    bouton.type = 'button';
    bouton.className = 'chip' + (categorieChoisie === cat.id ? ' choisie' : '');
    bouton.textContent = cat.nom;
    bouton.style.borderColor = couleurCategorie(cat);
    bouton.addEventListener('click', () => {
      categorieChoisie = cat.id;
      $('champ-categorie').value = cat.id;
      rendreChips();
    });
    conteneur.appendChild(bouton);
  }
}

// Remplit le sélecteur avec les catégories actives.
function peuplerSelectCategories() {
  const select = $('champ-categorie');
  select.innerHTML = '';
  select.appendChild(new Option('— choisir une catégorie —', ''));
  const actives = categories.filter((c) => !c.archivee);
  for (const c of actives) select.appendChild(new Option(c.nom, c.id));
  // Cas rare : on modifie une dépense pointant vers une catégorie archivée.
  if (categorieChoisie && !actives.some((c) => c.id === categorieChoisie)) {
    const c = categorieParId(categorieChoisie);
    if (c) select.appendChild(new Option(c.nom + ' (archivée)', c.id));
  }
  if (categorieChoisie) select.value = categorieChoisie;
}

function mettreAJourFormulaireType(type, categorieId) {
  const revenu = type === 'revenu';
  const select = $('champ-categorie');
  $('chips-categories').hidden = revenu;
  $('labels-operation').hidden = revenu || !editionEnCours;
  if (!revenu && editionEnCours) rendreChipsLabelsOperation();
  $('libelle-categorie-form').textContent = revenu ? 'Catégorie de revenu' : 'Catégorie de dépense';
  if (revenu) {
    select.innerHTML = '';
    select.appendChild(new Option('— choisir une catégorie —', ''));
    for (const cat of categoriesActives('revenu')) select.appendChild(new Option(cat.nom, cat.id));
    if (categorieId) {
      const cat = categorieOperation('revenu', categorieId);
      if (cat && cat.archivee) select.appendChild(new Option(cat.nom + ' (archivée)', cat.id));
      select.value = categorieId;
    }
    $('bouton-valider').textContent = editionEnCours ? 'Enregistrer la modification' : 'Ajouter le revenu';
  } else {
    if (categorieId !== undefined) categorieChoisie = categorieId;
    peuplerSelectCategories();
    $('bouton-valider').textContent = editionEnCours ? 'Enregistrer la modification' : 'Ajouter la dépense';
  }
  $('bouton-simu-ticket').hidden = revenu || Boolean(editionEnCours);
}

function rendreChipsLabelsOperation() {
  const conteneur = $('chips-labels-operation');
  conteneur.innerHTML = '';
  const disponibles = labels.filter((label) =>
    !label.archivee || labelsOperation.includes(label.id));
  for (const label of disponibles) {
    const choisie = labelsOperation.includes(label.id);
    const bouton = document.createElement('button');
    bouton.type = 'button';
    bouton.className = 'chip' + (choisie ? ' choisie' : '');
    bouton.textContent = label.nom + (label.archivee ? ' (archivé)' : '');
    bouton.setAttribute('aria-pressed', String(choisie));
    bouton.style.borderColor = label.couleur || '#9e9e9e';
    if (choisie) bouton.style.background = label.couleur || '#2e7d32';
    bouton.addEventListener('click', () => {
      labelsOperation = choisie
        ? labelsOperation.filter((id) => id !== label.id)
        : [...labelsOperation, label.id];
      rendreChipsLabelsOperation();
    });
    conteneur.appendChild(bouton);
  }
  conteneur.hidden = disponibles.length === 0;
}

// Remet le formulaire "neuf" (sans toucher à la catégorie choisie :
// on enchaîne souvent plusieurs achats de la même catégorie).
function terminerEdition(avecFocus) {
  editionEnCours = null;
  editionType = 'depense';
  labelsOperation = [];
  $('champ-id').value = '';
  $('champ-montant').value = '';
  $('champ-note').value = '';
  $('champ-date').value = datePourAffichage(dateLocale());
  $('select-type-operation').disabled = false;
  $('select-type-operation').value = 'depense';
  mettreAJourFormulaireType('depense', categorieChoisie);
  $('bouton-annuler').hidden = true;
  if (avecFocus) $('champ-montant').focus();
}

// terminerEdition restaure d'abord le formulaire ; rouvrir ensuite la fiche
// relit l'objet original, car les champs de modification sont une copie.
function annulerModificationOperation() {
  const id = editionEnCours;
  const type = editionType;
  terminerEdition(false);
  if (id) ouvrirFicheOperation(id, type);
  else afficherOnglet('historique');
}

let ficheOperation = null;

function ouvrirFicheOperation(id, type) {
  const operation = (type === 'revenu' ? revenus : depenses).find((x) => x.id === id);
  if (!operation) return;
  ficheOperation = { id, type };
  const cat = categorieOperation(type, operation.categorieId);
  $('operation-titre').textContent = (type === 'revenu' ? 'Revenu : ' : 'Dépense : ') +
    (cat ? cat.nom : '(catégorie supprimée)');
  $('operation-montant').textContent = (type === 'revenu' ? '+' : '−') + formaterEuros(operation.montant);
  $('operation-date').textContent = new Date(operation.date + 'T12:00:00').toLocaleDateString(
    'fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }) +
    (operation.date > dateLocale() ? ' · À venir' : '');
  const noteOperation = [operation.note, operation.alerteImport].filter(Boolean).join(' · ');
  $('operation-note').textContent = noteOperation;
  $('operation-note').hidden = !noteOperation;
  const noms = (operation.labels || []).map((l) => labelParId(l)).filter(Boolean).map((l) => l.nom);
  $('operation-labels').textContent = noms.length ? 'Labels : ' + noms.join(', ') : '';
  $('operation-labels').hidden = noms.length === 0;
  afficherOnglet('operation');
}

function modifierOperation(id, type) {
  const collection = type === 'revenu' ? revenus : depenses;
  const operation = collection.find((x) => x.id === id);
  if (!operation) return;
  editionEnCours = id;
  editionType = type;
  labelsOperation = type === 'depense' && !operation.ticketId
    ? [...new Set(operation.labels || [])]
    : [];
  $('select-type-operation').value = type;
  $('select-type-operation').disabled = true;
  mettreAJourFormulaireType(type, operation.categorieId);
  $('champ-id').value = id;
  $('champ-montant').value = (operation.montant / 100).toFixed(2);
  $('champ-date').value = datePourAffichage(operation.date);
  $('champ-note').value = operation.note || '';
  $('champ-categorie').value = operation.categorieId;
  $('bouton-annuler').hidden = false;
  afficherOnglet('saisir');
}

// Total affiché sous le titre : suit la préférence calendaire / glissant.
function afficherTotalMois() {
  let label = 'Ce mois-ci';
  if (prefMois() === 'glissant') {
    label += ' (' + libellePeriode(bornesMoisCourant()) + ')';
  } else {
    const l = libelleMois(dateLocale().slice(0, 7));
    label += ' — ' + l.charAt(0).toUpperCase() + l.slice(1);
  }
  const bornes = bornesMoisCourant();
  const depensesMois = totalSurPeriode(bornes);
  const revenusMois = revenuSurPeriode(bornes);
  $('total-mois').textContent = label + ' — Revenus ' + formaterEuros(revenusMois) +
    ' · Dépenses ' + formaterEuros(depensesMois) + ' · Balance ' +
    formaterSolde(revenusMois - depensesMois);
  rendreAccueil();
}

/* ---------- 8. ONGLET HISTORIQUE ---------- */

// On assemble chaque ligne par createElement + textContent — jamais
// innerHTML avec des données utilisateur (règle de sécurité).
function construireLigneOperation(d, type) {
  const cat = categorieOperation(type, d.categorieId);
  const nomCat = cat ? cat.nom : '(catégorie supprimée)';
  const couleur = type === 'revenu' ? '#00897b' : cat ? couleurCategorie(cat) : '#9e9e9e';

  const ligne = document.createElement('div');
  ligne.className = 'ligne-depense' + (d.date > dateLocale() ? ' operation-future' : '');

  const point = document.createElement('span');
  point.className = 'point';
  point.style.background = couleur;

  const quoi = document.createElement('div');
  quoi.className = 'quoi';
  const nom = document.createElement('span');
  nom.textContent = nomCat;
  const jour = new Date(d.date + 'T12:00:00')
    .toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric' });
  const info = document.createElement('small');
  info.textContent = jour + (d.date > dateLocale() ? ' · À venir' : '') +
    (d.note ? ' · ' + d.note : '') + (d.alerteImport ? ' · ' + d.alerteImport : '');
  quoi.appendChild(nom);
  quoi.appendChild(info);

  const montant = document.createElement('span');
  montant.className = 'montant';
  montant.textContent = (type === 'revenu' ? '+' : '−') + formaterEuros(d.montant);

  ligne.appendChild(point);
  ligne.appendChild(quoi);
  ligne.appendChild(montant);
  ligne.addEventListener('click', () => ouvrirFicheOperation(d.id, type));
  return ligne;
}

function rendreHistorique() {
  const recherche = normaliser($('champ-recherche').value);
  const conteneur = $('liste-depenses');
  conteneur.innerHTML = '';

  // Fusion des opérations manuelles, des tickets et des revenus.
  const entrees = [];
  for (const d of depenses) if (!d.ticketId) entrees.push({ type: 'depense', objet: d });
  for (const r of revenus) entrees.push({ type: 'revenu', objet: r });
  for (const t of tickets)     entrees.push({ type: 'ticket',  objet: t });
  entrees.sort((a, b) => {
    const da = a.objet.date, db = b.objet.date;
    const ca = a.objet.creeLe || '', cb = b.objet.creeLe || '';
    return db.localeCompare(da) || cb.localeCompare(ca);
  });

  let moisCourant = null;
  let trouvees = 0;
  for (const e of entrees) {
    if (e.type === 'depense' || e.type === 'revenu') {
      if (recherche &&
          !normaliser(texteRechercheOperation(e.type, e.objet)).includes(recherche)) continue;
    } else {
      if (recherche && !normaliser(texteRechercheTicket(e.objet)).includes(recherche)) continue;
    }
    trouvees++;
    const mois = e.objet.date.slice(0, 7);
    if (mois !== moisCourant) {
      moisCourant = mois;
      const titre = document.createElement('h3');
      titre.className = 'titre-mois';
      titre.textContent = libelleMois(mois);
      conteneur.appendChild(titre);
    }
    conteneur.appendChild(e.type === 'ticket'
      ? construireLigneTicket(e.objet)
      : construireLigneOperation(e.objet, e.type));
  }
  if (trouvees === 0) {
    conteneur.innerHTML = '<p class="vide">Aucune saisie' +
      (recherche ? ' pour cette recherche' : '') + '.</p>';
  }
}

function texteRechercheOperation(type, operation) {
  const categorie = categorieOperation(type, operation.categorieId);
  const nomsLabels = (operation.labels || [])
    .map((id) => labelParId(id)?.nom || '').join(' ');
  return [categorie ? categorie.nom : '', nomsLabels, operation.note || ''].join(' ');
}

function texteRechercheTicket(ticket) {
  const morceaux = [ticket.magasin, ticket.note || '', ...((ticket.labels || [])
    .map((id) => labelParId(id)?.nom || ''))];
  for (const ligne of ticket.lignes || []) {
    morceaux.push(ligne.label, categorieParId(ligne.catId)?.nom || '');
    for (const id of ligne.labels || []) morceaux.push(labelParId(id)?.nom || '');
  }
  return morceaux.join(' ');
}

// Une saisie ticket = UNE ligne récapitulative, cliquable vers la fiche.
function construireLigneTicket(t) {
  const total = t.lignes.reduce((s, l) => s + l.cents, 0);
  const ligne = document.createElement('div');
  ligne.className = 'ligne-depense';

  const nok = document.createElement('span');
  nok.className = 'point';
  nok.style.background = '#8d6e63';

  const quoi = document.createElement('div');
  quoi.className = 'quoi';
  for (const e of etatLabelsTicket(t.labels, t.lignes)) {
    quoi.appendChild(creerBadge(t.nom, e));
  }
  const nom = document.createElement('span');
  nom.textContent = '🧾 ' + t.magasin;
  const jour = new Date(t.date + 'T12:00:00')
    .toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric' });
  const info = document.createElement('small');
  info.textContent = (t.date > dateLocale() ? 'À venir · ' : '') +
    jour + ' · ' + t.lignes.length + ' lignes · toucher pour le détail';
  quoi.appendChild(nom);
  quoi.appendChild(info);

  const montant = document.createElement('span');
  montant.className = 'montant';
  montant.textContent = formaterEuros(total);

  ligne.appendChild(nok);
  ligne.appendChild(quoi);
  ligne.appendChild(montant);
  ligne.addEventListener('click', () => ouvrirFicheTicket(t.id));
  return ligne;
}

function supprimerOperation(id, type) {
  const collection = type === 'revenu' ? revenus : depenses;
  const nom = type === 'revenu' ? 'revenu' : 'dépense';
  if (!confirm('Supprimer cette ' + nom + ' ?')) return;
  if (type === 'revenu') revenus = collection.filter((d) => d.id !== id);
  else depenses = collection.filter((d) => d.id !== id);
  sauvegarder();
  afficherTotalMois();
  rendreHistorique();
  rendreBilan();
}

// Supprime un ticket et ses dépenses agrégées ; renvoie false si rien n'a été supprimé.
function supprimerTicket(id) {
  const ticket = tickets.find((x) => x.id === id);
  if (!ticket || !confirm('Supprimer « ' + ticket.magasin + ' » et les dépenses qui en découlent ?')) {
    return false;
  }
  tickets = tickets.filter((x) => x.id !== id);
  depenses = depenses.filter((d) => d.ticketId !== id);
  sauvegarder();
  rafraichirTout();
  afficherOnglet('historique');
  return true;
}

/* ---------- 9. ONGLET BILAN ---------- */

// Une carte = titre + barres horizontales (CSS pur, pas de bibliothèque).
function construireCarteBarres(titre, lignes) {
  const carte = document.createElement('div');
  carte.className = 'carte';
  if (titre) {
    const h2 = document.createElement('h2');
    h2.textContent = titre;
    carte.appendChild(h2);
  }

  const maxi = Math.max(...lignes.map((l) => l.cents), 1);
  for (const l of lignes) {
    const bloc = document.createElement('div');
    bloc.className = 'bilan-ligne';

    const li = document.createElement('div');
    li.className = 'bilan-libelle';
    const gauche = document.createElement('span');
    if (l.point && l.couleur) {
      const point = document.createElement('span');
      point.textContent = '● ';
      point.style.color = l.couleur;
      gauche.appendChild(point);
    }
    gauche.appendChild(document.createTextNode(l.libelle));
    const droit = document.createElement('span');
    droit.textContent = l.complement || formaterEuros(l.cents);
    li.appendChild(gauche);
    li.appendChild(droit);

    const barre = document.createElement('div');
    barre.className = 'barre';
    const remplie = document.createElement('div');
    remplie.className = 'barre-remplie';
    remplie.style.width = Math.max(Math.round((l.cents / maxi) * 100), 2) + '%';
    if (l.couleur) remplie.style.background = l.couleur;
    barre.appendChild(remplie);

    bloc.appendChild(li);
    bloc.appendChild(barre);
    carte.appendChild(bloc);
  }
  return carte;
}

function construireCarteEvolution(lignes) {
  const carte = document.createElement('div');
  carte.className = 'carte';
  const titre = document.createElement('h2');
  titre.textContent = 'Évolution';
  carte.appendChild(titre);

  const libelleDuree = document.createElement('label');
  libelleDuree.htmlFor = 'select-evolution-duree';
  libelleDuree.textContent = 'Sur';
  const selectDuree = document.createElement('select');
  selectDuree.id = 'select-evolution-duree';
  selectDuree.setAttribute('aria-label', 'Durée de l’évolution');
  for (const valeur of ['3', '6', '12', 'tout']) {
    selectDuree.appendChild(new Option(
      valeur === 'tout' ? 'Depuis le début' : valeur + ' mois',
      valeur
    ));
  }
  selectDuree.value = bilanEvolutionDuree;
  carte.append(libelleDuree, selectDuree);

  const libellePerimetre = document.createElement('label');
  libellePerimetre.htmlFor = 'select-evolution-perimetre';
  libellePerimetre.textContent = 'Voir l’évolution pour';
  const selectPerimetre = document.createElement('select');
  selectPerimetre.id = 'select-evolution-perimetre';
  selectPerimetre.setAttribute('aria-label', 'Périmètre de l’évolution');
  const parLabel = bilanDimension === 'label';
  for (const option of optionsPerimetreEvolution(parLabel)) {
    selectPerimetre.appendChild(new Option(option.nom, option.valeur));
  }
  if (![...selectPerimetre.options].some((option) => option.value === bilanPerimetre)) {
    bilanPerimetre = parLabel
      ? (labelsSuivis.length ? 'label:' + labelsSuivis[0].id : 'non-suivies')
      : 'non-suivies';
  }
  selectPerimetre.value = bilanPerimetre;
  carte.appendChild(libellePerimetre);
  carte.appendChild(selectPerimetre);

  const largeur = 360, hauteur = 150, marge = 28;
  const maxi = Math.max(...lignes.map((l) => l.cents), 1);
  const points = lignes.map((l, i) => ({
    x: marge + i * (largeur - 2 * marge) / Math.max(lignes.length - 1, 1),
    y: hauteur - marge - (l.cents / maxi) * (hauteur - 2 * marge),
  }));
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 ' + largeur + ' ' + hauteur);
  svg.setAttribute('role', 'img');
  svg.setAttribute('aria-label', 'Évolution des dépenses par mois');
  const [typePerimetre, idPerimetre] = bilanPerimetre.split(':');
  const categoriePerimetre = typePerimetre === 'categorie'
    ? categorieParId(idPerimetre) : null;
  const labelPerimetre = typePerimetre === 'label'
    ? labelParId(idPerimetre) : null;
  const couleurPerimetre = bilanPerimetre === 'non-suivies'
    ? '#9e9e9e'
    : categoriePerimetre
      ? couleurCategorie(categoriePerimetre)
      : labelPerimetre ? labelPerimetre.couleur || '#9e9e9e' : '#2e7d32';
  const path = document.createElementNS(svg.namespaceURI, 'polyline');
  path.setAttribute('points', points.map((p) => p.x + ',' + p.y).join(' '));
  path.setAttribute('fill', 'none');
  path.setAttribute('stroke', couleurPerimetre);
  path.setAttribute('stroke-width', '3');
  path.setAttribute('stroke-linecap', 'round');
  path.setAttribute('stroke-linejoin', 'round');
  svg.appendChild(path);
  if (bilanEvolutionDuree !== 'tout') {
    points.forEach((p, i) => {
      const cercle = document.createElementNS(svg.namespaceURI, 'circle');
      cercle.setAttribute('cx', p.x);
      cercle.setAttribute('cy', p.y);
      cercle.setAttribute('r', '4');
      cercle.setAttribute('fill', bilanPerimetre === 'tout'
        ? lignes[i].couleur || '#2e7d32' : couleurPerimetre);
      svg.appendChild(cercle);
    });
  }
  carte.appendChild(svg);
  const labelsMois = document.createElement('div');
  labelsMois.className = 'evolution-mois';
  labelsMois.style.gridTemplateColumns =
    'repeat(' + lignes.length + ', minmax(0, 1fr))';
  lignes.forEach((l) => {
    const item = document.createElement('span');
    item.className = 'evolution-legende-item';
    if (l.afficherLegende !== false) {
      const mois = document.createElement('span');
      mois.textContent = l.libelle;
      item.appendChild(mois);
      if (l.annee) {
        const annee = document.createElement('small');
        annee.textContent = l.annee;
        item.appendChild(annee);
      }
    }
    labelsMois.appendChild(item);
  });
  carte.appendChild(labelsMois);
  const montants = document.createElement('div');
  montants.className = 'evolution-montants';
  montants.style.gridTemplateColumns =
    'repeat(' + lignes.length + ', minmax(0, 1fr))';
  if (bilanEvolutionDuree !== 'tout') {
    lignes.forEach((l) => {
      const item = document.createElement('span');
      item.textContent = formaterEuros(l.cents);
      montants.appendChild(item);
    });
    carte.appendChild(montants);
  }
  return carte;
}

// Le filtre de suivi ne concerne que l'évolution ; les répartitions restent
// exhaustives. Les options restent stables quelle que soit la période choisie.
function optionsPerimetreEvolution(parLabel) {
  if (parLabel) {
    return labels.map((label) => ({
      nom: label.nom + (label.archivee ? ' (archivé)' : ''),
      valeur: 'label:' + label.id,
    }));
  }
  return [
    ...categories
      .filter((categorie) => categorie.suiviEvolution !== false)
      .map((categorie) => ({
        nom: categorie.nom + (categorie.archivee ? ' (archivée)' : ''),
        valeur: 'categorie:' + categorie.id,
      })),
    { nom: 'Catégories non suivies', valeur: 'non-suivies' },
  ];
}

/* ----- État de la vue Bilan (non persisté : « Ce mois-ci » par défaut) ----- */
let bilanMode    = 'mois-courant';             // 'mois-courant' | 'un-mois' | 'plage' | 'tout'
let bilanMois    = dateLocale().slice(0, 7);   // sélecteur « un mois »
let bilanMoisDeb = dateLocale().slice(0, 7);   // sélecteur « plage » début
let bilanMoisFin = dateLocale().slice(0, 7);   // sélecteur « plage » fin
let bilanPerimetre = 'non-suivies';
let bilanEvolutionDuree = '6';

// Les mois choisis sont calendaires ; seul « Ce mois-ci » suit le réglage
// calendaire/glissant. Une plage inclut ses deux bornes.
function bornesBilan() {
  switch (bilanMode) {
    case 'un-mois': return bornesMoisCalendaire(bilanMois); // un mois précis = TOUJOURS calendaire
    case 'plage':   return { debut: bilanMoisDeb + '-01', fin: bornesMoisCalendaire(bilanMoisFin).fin };
    case 'tout':    return { debut: dateDebutHistorique(), fin: dateLocale() };
    default:        return bornesMoisCourant(); // « Ce mois-ci » suit la préférence
  }
}

function totalMoisEvolution(mois) {
  // Le graphique s'arrête à aujourd'hui et exclut les dépenses agrégées
  // d'un ticket pour ne pas compter ses lignes une seconde fois.
  if (bilanPerimetre === 'tout') {
    return depenses
      .filter((d) => d.date.slice(0, 7) === mois && d.date <= dateLocale())
      .reduce((somme, d) => somme + d.montant, 0);
  }
  if (bilanPerimetre === 'non-suivies') {
    return depenses
      .filter((d) => {
        const categorie = categorieParId(d.categorieId);
        return d.date.slice(0, 7) === mois && d.date <= dateLocale() &&
          categorie && categorie.suiviEvolution === false;
      })
      .reduce((somme, d) => somme + d.montant, 0);
  }

  const [type, id] = bilanPerimetre.split(':');
  if (type === 'categorie') {
    return depenses
      .filter((d) => d.categorieId === id && d.date.slice(0, 7) === mois && d.date <= dateLocale())
      .reduce((somme, d) => somme + d.montant, 0);
  }

  if (type === 'label') {
    let total = 0;
    for (const depense of depenses) {
      if (depense.ticketId || depense.date.slice(0, 7) !== mois ||
          depense.date > dateLocale()) continue;
      if (new Set(depense.labels || []).has(id)) total += depense.montant;
    }
    for (const ticket of tickets) {
      if (ticket.date.slice(0, 7) !== mois || ticket.date > dateLocale()) continue;
      for (const ligne of ticket.lignes || []) {
        if ((ticket.labels || []).includes(id) || (ligne.labels || []).includes(id)) {
          total += ligne.cents;
        }
      }
    }
    return total;
  }

  return 0;
}

// Remplit les trois <select> de mois ; le mois courant y figure toujours.
function peuplerSelectsBilan() {
  const mois = listeMoisDisponibles();
  const normaliserMois = (valeur) => mois.includes(valeur) ? valeur : mois[0];
  bilanMois = normaliserMois(bilanMois);
  bilanMoisDeb = normaliserMois(bilanMoisDeb);
  bilanMoisFin = normaliserMois(bilanMoisFin);
  if (bilanMoisDeb > bilanMoisFin) bilanMoisFin = bilanMoisDeb;
  const remplir = (select, valeur) => {
    select.innerHTML = '';
    for (const m of mois) {
      const l = libelleMois(m);
      select.appendChild(new Option(l.charAt(0).toUpperCase() + l.slice(1), m));
    }
    select.value = valeur;
  };
  remplir($('select-bilan-mois'),  bilanMois);
  remplir($('select-bilan-debut'), bilanMoisDeb);
  remplir($('select-bilan-fin'),   bilanMoisFin);
}

function rendreBilan() {
  peuplerSelectsBilan();

  // Affiche le sous-formulaire du mode actif seulement.
  $('choix-un-mois').hidden = bilanMode !== 'un-mois';
  $('choix-plage').hidden   = bilanMode !== 'plage';
  $('alerte-initialisation').hidden = soldeInitialVerrouille;

  const b = bornesBilan();
  $('libelle-periode').textContent = libellePeriode(b);

  const conteneurDepenses = $('bilan-depenses');
  const conteneurRevenus = $('bilan-revenus');
  conteneurDepenses.innerHTML = '';
  conteneurRevenus.innerHTML = '';
  const resume = $('bilan-resume');
  resume.replaceChildren();
  $('select-bilan-dimension').value = bilanDimension;
  const total = totalSurPeriode(b);
  const totalRevenus = revenuSurPeriode(b);

  // — Totaux directement sous la période sélectionnée.
  for (const [libelle, montant] of [
    ['Revenus', formaterEuros(totalRevenus)],
    ['Dépenses', formaterEuros(total)],
    ['Balance', formaterSolde(totalRevenus - total)],
  ]) {
    const ligne = document.createElement('p');
    ligne.className = 'bilan-resume-ligne';
    const nom = document.createElement('span');
    nom.textContent = libelle;
    const valeur = document.createElement('strong');
    valeur.textContent = montant;
    ligne.append(nom, valeur);
    resume.appendChild(ligne);
  }

  if (total === 0 && totalRevenus === 0) {
    const vide = document.createElement('div');
    vide.className = 'carte';
    const message = document.createElement('p');
    message.className = 'vide';
    message.textContent = 'Aucune opération réelle sur cette période.';
    vide.appendChild(message);
    conteneurDepenses.appendChild(vide);
  }

  if (total > 0 && bilanDimension === 'label') {
    const parLabel = new Map();
    for (const depense of depenses) {
      if (depense.ticketId || depense.date < b.debut || depense.date > b.fin ||
          depense.date > dateLocale()) continue;
      for (const id of new Set(depense.labels || [])) {
        const label = labelParId(id);
        const nom = label ? label.nom : '(label supprimé)';
        const actuel = parLabel.get(nom) || {
          cents: 0, couleur: label ? label.couleur : '#9e9e9e',
        };
        actuel.cents += depense.montant;
        parLabel.set(nom, actuel);
      }
    }
    for (const t of tickets) {
      if (t.date < b.debut || t.date > b.fin || t.date > dateLocale()) continue;
      for (const ligne of t.lignes || []) {
        const ids = [...new Set([...(t.labels || []), ...(ligne.labels || [])])];
        for (const id of ids) {
          const label = labelParId(id);
          const nom = label ? label.nom : '(label supprimé)';
          const actuel = parLabel.get(nom) || { cents: 0, couleur: label ? label.couleur : '#9e9e9e' };
          actuel.cents += ligne.cents;
          parLabel.set(nom, actuel);
        }
      }
    }
    const lignesLabels = [...parLabel.entries()].map(([libelle, valeur]) => ({
      libelle, cents: valeur.cents, couleur: valeur.couleur,
      complement: formaterEuros(valeur.cents) + ' (' + Math.round((valeur.cents / total) * 100) + '%)',
    })).sort((a, x) => x.cents - a.cents);
    if (lignesLabels.length) {
      const carte = construireCarteBarres('Répartition', lignesLabels);
      const note = document.createElement('p');
      note.className = 'info';
      note.textContent = 'Un montant peut compter dans plusieurs labels lorsqu’ils sont cumulés.';
      carte.appendChild(note);
      conteneurDepenses.appendChild(carte);
    } else {
      const carte = construireCarteBarres('Répartition', []);
      const vide = document.createElement('p');
      vide.className = 'vide';
      vide.textContent = 'Aucun label sur cette période.';
      const note = document.createElement('p');
      note.className = 'info';
      note.textContent = 'Un montant peut compter dans plusieurs labels lorsqu’ils sont cumulés.';
      carte.append(vide, note);
      conteneurDepenses.appendChild(carte);
    }
  } else if (total > 0 && bilanDimension === 'categorie') {
    // — Répartition par catégorie sur la période choisie.
    const parCategorie = new Map();
    for (const d of depenses) {
      if (d.date >= b.debut && d.date <= b.fin && d.date <= dateLocale()) {
        parCategorie.set(d.categorieId, (parCategorie.get(d.categorieId) ?? 0) + d.montant);
      }
    }
    const lignes = [];
    for (const [id, cents] of parCategorie) {
      const cat = categorieParId(id);
      lignes.push({
        libelle: cat ? cat.nom : '(catégorie supprimée)',
        couleur: cat ? couleurCategorie(cat) : '#9e9e9e',
        cents,
        complement: formaterEuros(cents) + ' (' + Math.round((cents / total) * 100) + '%)',
      });
    }
    lignes.sort((a, x) => x.cents - a.cents);
    conteneurDepenses.appendChild(construireCarteBarres('Répartition', lignes));
  }

  // — Évolution : vue de tendance, toujours en MOIS CALENDARIRES,
  //   ancrée sur aujourd'hui (indépendante de la période sélectionnée).
  if (bilanDimension === 'label' && !bilanPerimetre.startsWith('label:')) {
    const premier = labels.find((label) => label.id);
    bilanPerimetre = premier ? 'label:' + premier.id : 'tout';
  } else if (bilanDimension === 'categorie' &&
      (bilanPerimetre === 'tout' || bilanPerimetre.startsWith('label:'))) {
    bilanPerimetre = 'non-suivies';
  }
  const [typePerimetre, idPerimetre] = bilanPerimetre.split(':');
  if (!['non-suivies', 'tout'].includes(bilanPerimetre)) {
    const element = typePerimetre === 'categorie' ? categorieParId(idPerimetre)
      : typePerimetre === 'label' ? labelParId(idPerimetre) : null;
    if (!element || element.suiviEvolution === false) {
      const premier = bilanDimension === 'label' ? labels[0] : null;
      bilanPerimetre = premier ? 'label:' + premier.id : 'tout';
    }
  }
  const moisCalendaire = dateLocale().slice(0, 7);
  const moisEvolution = [];
  const aujourdhui = new Date();
  const debutMoisHistorique = dateDebutHistorique().slice(0, 7);
  let nombreMois = bilanEvolutionDuree === 'tout'
    ? ((aujourdhui.getFullYear() * 12 + aujourdhui.getMonth()) -
       (Number(debutMoisHistorique.slice(0, 4)) * 12 +
        Number(debutMoisHistorique.slice(5, 7)) - 1) + 1)
    : Number(bilanEvolutionDuree);
  nombreMois = Math.max(nombreMois, 1);
  for (let i = nombreMois - 1; i >= 0; i--) {
    const d = new Date(aujourdhui.getFullYear(), aujourdhui.getMonth() - i, 1);
    moisEvolution.push(dateLocale(d).slice(0, 7));
  }
  const anneeCourante = aujourdhui.getFullYear();
  const lignesMois = moisEvolution.map((m) => {
    const date = new Date(m + '-01T12:00:00');
    const moisNumero = Number(m.slice(5, 7));
    const annee = date.getFullYear();
    const afficherDepuisDebut = bilanEvolutionDuree === 'tout' && moisNumero === 1;
    return {
      libelle: afficherDepuisDebut
        ? 'janv.'
        : date.toLocaleDateString('fr-FR', { month: 'short' }),
      annee: annee !== anneeCourante || afficherDepuisDebut ? String(annee) : '',
      afficherLegende: bilanEvolutionDuree !== 'tout' || afficherDepuisDebut,
      couleur: m === moisCalendaire ? '#2e7d32' : '#a5c8a7',
      cents: totalMoisEvolution(m),
    };
  });
  conteneurDepenses.appendChild(construireCarteEvolution(lignesMois));

  if (totalRevenus > 0) {
    const parCategorieRevenu = new Map();
    for (const r of revenus) {
      if (r.date >= b.debut && r.date <= b.fin && r.date <= dateLocale()) {
        parCategorieRevenu.set(r.categorieId,
          (parCategorieRevenu.get(r.categorieId) ?? 0) + r.montant);
      }
    }
    const lignesRevenus = [...parCategorieRevenu.entries()].map(([id, cents]) => {
      const cat = categorieOperation('revenu', id);
      return {
        libelle: cat ? cat.nom : '(catégorie supprimée)',
        couleur: '#00897b',
        cents,
        complement: formaterEuros(cents) + ' (' + Math.round((cents / totalRevenus) * 100) + '%)',
      };
    }).sort((a, x) => x.cents - a.cents);
    if (lignesRevenus.length) {
      conteneurRevenus.appendChild(construireCarteBarres('Répartition', lignesRevenus));
    }
  } else {
    const vide = document.createElement('p');
    vide.className = 'vide';
    vide.textContent = 'Aucun revenu sur cette période.';
    conteneurRevenus.appendChild(vide);
  }
}

function dateSuivanteAbonnement(abonnement, dateCourante) {
  if (abonnement.frequence === 'hebdomadaire') {
    const date = new Date(dateCourante + 'T12:00:00');
    date.setDate(date.getDate() + 7);
    return dateLocale(date);
  }
  const [annee, mois] = dateCourante.split('-').map(Number);
  if (abonnement.frequence === 'annuelle') {
    const moisCible = abonnement.moisAnnee;
    return dateLocale(new Date(annee + 1, moisCible,
      Math.min(abonnement.jourMois, new Date(annee + 1, moisCible + 1, 0).getDate())));
  }
  const moisCible = mois;
  const dernierJour = new Date(annee, moisCible + 1, 0).getDate();
  const jourCible = abonnement.jourFinMois !== undefined
    ? dernierJour - abonnement.jourFinMois
    : abonnement.jourMois;
  return dateLocale(new Date(annee, moisCible,
    Math.min(jourCible, dernierJour)));
}

function prochaineDateAbonnement(regle, debut = dateLocale()) {
  const [annee, mois] = debut.split('-').map(Number);
  if (regle.frequence === 'hebdomadaire') {
    const date = new Date(debut + 'T12:00:00');
    date.setDate(date.getDate() + (regle.jourSemaine - date.getDay() + 7) % 7);
    return dateLocale(date);
  }
  const datePourMois = (a, m) => {
    const dernierJour = new Date(a, m + 1, 0).getDate();
    const jour = regle.jourFinMois !== undefined
      ? dernierJour - regle.jourFinMois : Math.min(regle.jourMois, dernierJour);
    return dateLocale(new Date(a, m, jour));
  };
  if (regle.frequence === 'annuelle') {
    const date = datePourMois(annee, regle.moisAnnee);
    return date >= debut ? date : datePourMois(annee + 1, regle.moisAnnee);
  }
  const date = datePourMois(annee, mois - 1);
  return date >= debut ? date : datePourMois(annee, mois);
}

function enregistrerEcheancesArrivees() {
  // La date déjà présente est la clé d'idempotence : une réouverture ne doit
  // jamais dupliquer une échéance, mais doit quand même avancer son calendrier.
  const aujourdHui = dateLocale();
  let modifie = false;
  for (const abonnement of abonnements) {
    if (abonnement.archivee) continue;
    const collection = abonnement.type === 'revenu' ? revenus : depenses;
    const datesEnregistrees = new Set(collection
      .filter((operation) => operation.abonnementId === abonnement.id)
      .map((operation) => operation.date));
    while (abonnement.prochaineDate <= aujourdHui) {
      const date = abonnement.prochaineDate;
      if (!datesEnregistrees.has(date)) {
        collection.push({
          id: nouvelId(), date, montant: abonnement.montant,
          categorieId: abonnement.categorieId, note: abonnement.nom,
          source: abonnement.source === SOURCE_DEMO ? SOURCE_DEMO : 'abonnement',
          abonnementId: abonnement.id, creeLe: new Date().toISOString(),
        });
      }
      abonnement.prochaineDate = dateSuivanteAbonnement(abonnement, date);
      modifie = true;
    }
  }
  if (modifie) sauvegarder();
  return modifie;
}

function evenementsProjection() {
  const aujourdHui = dateLocale();
  const fin = dateMaxProjection();
  const evenements = [];
  for (const operation of depenses.concat(revenus)) {
    if (operation.source !== 'manuelle' || operation.ticketId ||
        operation.date <= aujourdHui || operation.date > fin) continue;
    const type = revenus.includes(operation) ? 'revenu' : 'depense';
    const categorie = categorieOperation(type, operation.categorieId);
    evenements.push({
      date: operation.date, type, montant: operation.montant,
      nom: operation.note || (categorie ? categorie.nom : 'Opération prévue'),
      source: 'manuelle',
    });
  }
  for (const abonnement of abonnements) {
    if (abonnement.archivee || !abonnement.prochaineDate) continue;
    let date = abonnement.prochaineDate;
    let garde = 0;
    while (date <= fin && garde < 60) {
      evenements.push({
        date, type: abonnement.type, montant: abonnement.montant,
        nom: abonnement.nom, abonnementId: abonnement.id,
      });
      date = dateSuivanteAbonnement(abonnement, date);
      garde++;
    }
  }
  return evenements.sort((a, b) => a.date.localeCompare(b.date) || a.nom.localeCompare(b.nom));
}

function construireCarteProjection() {
  const carte = document.createElement('div');
  carte.className = 'carte';
  const titre = document.createElement('h2');
  titre.textContent = 'Projection du solde (' + horizonProjection + ' mois)';
  carte.appendChild(titre);
  const description = document.createElement('p');
  description.className = 'info';
  description.textContent = 'Solde de départ au ' + dateCourte(dateSoldeInitial) +
    ', en fin de journée. Les opérations postérieures actualisent le solde courant ; les opérations à venir restent prévisionnelles.';
  carte.appendChild(description);

  const evenements = evenementsProjection();
  const fluxFuturs = evenements;
  // Chaque événement n'impacte le solde qu'au premier point mensuel qui
  // l'atteint ; il reste ensuite inclus dans tous les points suivants.
  const soldeDuJour = soldeActuel();
  const points = [{ date: dateLocale(), label: 'Aujourd’hui', montant: soldeDuJour }];
  let solde = soldeDuJour;
  for (let i = 1; i <= horizonProjection; i++) {
    const date = ajouterMois(dateLocale(), i);
    for (const evenement of fluxFuturs) {
      if (!evenement.inclus && evenement.date <= date) {
        solde += evenement.type === 'revenu' ? evenement.montant : -evenement.montant;
        evenement.inclus = true;
      }
    }
    points.push({
      date,
      label: new Date(date + 'T12:00:00').toLocaleDateString('fr-FR', { month: 'short' }),
      montant: solde,
    });
  }
  const soldeFinal = points[points.length - 1].montant;
  const resume = document.createElement('p');
  resume.className = 'projection-solde';
  resume.textContent = 'Solde estimé à l’horizon : ' + formaterSolde(soldeFinal);
  carte.appendChild(resume);
  carte.appendChild(construireCourbeProjection(points));

  const recurrents = evenements.filter((e) => e.abonnementId);
  const operationsManuelles = evenements.filter((e) => e.source === 'manuelle');
  let nombreLignes = 0;
  const ajouterLigne = (libelleTexte, type, montantCentimes, detail) => {
    const ligne = document.createElement('div');
    ligne.className = 'projection-evenement';
    const libelle = document.createElement('span');
    libelle.textContent = libelleTexte;
    const montant = document.createElement('strong');
    montant.textContent = (type === 'revenu' ? '+' : '−') + formaterEuros(montantCentimes);
    ligne.append(libelle, montant);
    if (detail) {
      const sousTitre = document.createElement('small');
      sousTitre.textContent = detail;
      ligne.appendChild(sousTitre);
    }
    carte.appendChild(ligne);
    nombreLignes++;
  };

  if (recurrents.length) {
    const titreRecurrents = document.createElement('h3');
    titreRecurrents.textContent = 'Récurrents sur la période';
    carte.appendChild(titreRecurrents);
  }
  const revenusRecurrents = recurrents.filter((e) => e.type === 'revenu');
  if (revenusRecurrents.length) {
    ajouterLigne(
      'Salaires et revenus récurrents',
      'revenu',
      revenusRecurrents.reduce((total, e) => total + e.montant, 0),
      revenusRecurrents.length + ' échéance(s) sur la période'
    );
  }
  const depensesRecurrentes = recurrents.filter((e) => e.type === 'depense');
  if (depensesRecurrentes.length) {
    ajouterLigne(
      'Récurrents',
      'depense',
      depensesRecurrentes.reduce((total, e) => total + e.montant, 0),
      depensesRecurrentes.length + ' échéance(s) sur la période'
    );
  }

  if (operationsManuelles.length) {
    const titreManuelles = document.createElement('h3');
    titreManuelles.textContent = 'Opérations futures saisies à la main';
    carte.appendChild(titreManuelles);
    for (const operation of operationsManuelles) {
      ajouterLigne(
        dateCourte(operation.date) + ' · ' + operation.nom,
        operation.type,
        operation.montant
      );
    }
  }

  if (!nombreLignes) {
    const vide = document.createElement('p');
    vide.className = 'vide';
    vide.textContent = 'Aucune opération manuelle ou échéance prévue dans cette période.';
    carte.appendChild(vide);
  }
  return carte;
}

function rendreProjection() {
  $('select-horizon-projection').value = String(horizonProjection);
  const conteneur = $('projection-contenu');
  conteneur.replaceChildren(construireCarteProjection());
}

function construireCourbeProjection(points) {
  const hauteur = 150, largeur = 360, marge = 20;
  const valeurs = points.map((p) => p.montant);
  const mini = Math.min(0, ...valeurs);
  const maxi = Math.max(0, ...valeurs);
  const amplitude = maxi - mini || 1;
  const coordonnees = points.map((p, index) => ({
    x: marge + index * (largeur - 2 * marge) / Math.max(points.length - 1, 1),
    y: hauteur - marge - ((p.montant - mini) / amplitude) * (hauteur - 2 * marge),
  }));
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 ' + largeur + ' ' + hauteur);
  svg.setAttribute('role', 'img');
  svg.setAttribute('aria-label', 'Projection du solde sur ' + horizonProjection + ' mois');
  const zero = document.createElementNS(svg.namespaceURI, 'line');
  const zeroY = hauteur - marge - ((0 - mini) / amplitude) * (hauteur - 2 * marge);
  zero.setAttribute('x1', marge);
  zero.setAttribute('x2', largeur - marge);
  zero.setAttribute('y1', zeroY);
  zero.setAttribute('y2', zeroY);
  zero.setAttribute('stroke', '#b0b8b0');
  zero.setAttribute('stroke-dasharray', '4 4');
  svg.appendChild(zero);
  const ligne = document.createElementNS(svg.namespaceURI, 'polyline');
  ligne.setAttribute('points', coordonnees.map((p) => p.x + ',' + p.y).join(' '));
  ligne.setAttribute('fill', 'none');
  ligne.setAttribute('stroke', '#00897b');
  ligne.setAttribute('stroke-width', '3');
  ligne.setAttribute('stroke-linecap', 'round');
  ligne.setAttribute('stroke-linejoin', 'round');
  svg.appendChild(ligne);
  coordonnees.forEach((p) => {
    const point = document.createElementNS(svg.namespaceURI, 'circle');
    point.setAttribute('cx', p.x);
    point.setAttribute('cy', p.y);
    point.setAttribute('r', '3');
    point.setAttribute('fill', '#00897b');
    svg.appendChild(point);
  });
  const labelsDates = document.createElement('div');
  labelsDates.className = 'projection-mois';
  labelsDates.style.gridTemplateColumns = 'repeat(' + points.length + ', minmax(0, 1fr))';
  points.forEach((p) => {
    const label = document.createElement('span');
    label.textContent = p.label;
    labelsDates.appendChild(label);
  });
  const conteneur = document.createElement('div');
  conteneur.appendChild(svg);
  conteneur.appendChild(labelsDates);
  return conteneur;
}

/* ---------- 10. ONGLET RÉGLAGES : CATÉGORIES ---------- */

function ouvrirEditionCategorieLabel(type, objet) {
  editionCategorieLabel = { type, objet, couleur: type === 'categorie' ? couleurCategorie(objet) : objet.couleur || '#9e9e9e' };
  $('titre-edition-categorie-label').textContent = type === 'categorie'
    ? 'Modifier la catégorie' : 'Modifier le label';
  const nom = $('champ-edition-nom');
  nom.value = objet.nom;
  nom.maxLength = type === 'categorie' ? 40 : 30;
  $('option-edition-suivi').hidden = type === 'label';
  $('champ-edition-suivi').checked = objet.suiviEvolution !== false;
  $('selecteur-edition-couleur').replaceChildren(creerSelecteurCouleur(
    editionCategorieLabel.couleur,
    (couleur) => { editionCategorieLabel.couleur = couleur; },
    type === 'categorie' ? 'la catégorie' : 'le label'
  ));
  afficherOnglet('edition-categorie-label');
  nom.focus();
}

function construireLigneCategorie(c) {
  const ligne = document.createElement('div');
  ligne.className = 'categorie-ligne' + (c.archivee ? ' archivee' : '');

  const point = document.createElement('span');
  point.className = 'point';
  point.style.background = couleurCategorie(c);

  const etiquette = document.createElement('span');
  etiquette.textContent = c.nom;

  ligne.appendChild(point);
  ligne.appendChild(etiquette);

  if (c.archivee) {
    const tag = document.createElement('span');
    tag.className = 'tag';
    tag.textContent = 'archivée';
    ligne.appendChild(tag);
  }

  const boutons = document.createElement('div');
  boutons.className = 'boutons';

  const boutonModif = document.createElement('button');
  boutonModif.type = 'button';
  boutonModif.textContent = '✏️';
  boutonModif.title = 'Modifier la catégorie ' + c.nom;
  boutonModif.setAttribute('aria-label', boutonModif.title);
  boutonModif.addEventListener('click', () => ouvrirEditionCategorieLabel('categorie', c));
  boutons.appendChild(boutonModif);

  // Archiver plutôt que supprimer : l'historique reste cohérent.
  const boutonArchive = document.createElement('button');
  boutonArchive.textContent = c.archivee ? '↩️' : '📦';
  boutonArchive.title = c.archivee ? 'Désarchiver' : 'Archiver';
  boutonArchive.addEventListener('click', () => {
    c.archivee = !c.archivee;
    sauvegarder();
    peuplerSelectCategories();
    rendreChips();
    rendreReglages();
  });
  boutons.appendChild(boutonArchive);

  // Suppression réservée aux catégories jamais utilisées.
  const boutonSuppr = document.createElement('button');
  boutonSuppr.textContent = '🗑️';
  boutonSuppr.title = 'Supprimer définitivement';
  boutonSuppr.addEventListener('click', () => {
    const utilisee = depenses.filter((d) => d.categorieId === c.id).length;
    const abonnementUtilise = abonnements.some((a) =>
      a.type === 'depense' && a.categorieId === c.id);
    if (utilisee > 0 || abonnementUtilise) {
      alert('Cette catégorie est utilisée. Archive-la plutôt.');
      return;
    }
    if (!confirm('Supprimer définitivement « ' + c.nom + ' » ?')) return;
    categories = categories.filter((x) => x.id !== c.id);
    if (categorieChoisie === c.id) categorieChoisie = null;
    sauvegarder();
    peuplerSelectCategories();
    rendreChips();
    rendreReglages();
  });
  boutons.appendChild(boutonSuppr);

  ligne.appendChild(boutons);
  return ligne;
}

function rendreListeLabels() {
  const conteneur = $('liste-labels');
  conteneur.innerHTML = '';
  for (const lb of labels) {
    const ligne = document.createElement('div');
    ligne.className = 'categorie-ligne' + (lb.archivee ? ' archivee' : '');

    const point = document.createElement('span');
    point.className = 'point';
    point.style.background = lb.couleur || '#9e9e9e';

    const nom = document.createElement('span');
    nom.textContent = lb.nom;

    const boutons = document.createElement('div');
    boutons.className = 'boutons';

    const renommer = document.createElement('button');
    renommer.type = 'button';
    renommer.textContent = '✏️';
    renommer.title = 'Modifier le label ' + lb.nom;
    renommer.setAttribute('aria-label', renommer.title);
    renommer.addEventListener('click', () => ouvrirEditionCategorieLabel('label', lb));
    const archiver = document.createElement('button');
    archiver.textContent = lb.archivee ? '↩️' : '📦';
    archiver.addEventListener('click', () => {
      lb.archivee = !lb.archivee;
      sauvegarder();
      rendreListeLabels();
    });
    boutons.appendChild(renommer);
    boutons.appendChild(archiver);

    ligne.appendChild(point);
    ligne.appendChild(nom);
    ligne.appendChild(boutons);
    conteneur.appendChild(ligne);
  }
}

function rendreReglages() {
  const conteneur = $('liste-categories');
  conteneur.innerHTML = '';
  for (const groupe of [
    { titre: 'Suivies', categories: categories.filter((c) => c.suiviEvolution !== false) },
    { titre: 'Non suivies', categories: categories.filter((c) => c.suiviEvolution === false) },
  ]) {
    if (!groupe.categories.length) continue;
    const titre = document.createElement('h3');
    titre.className = 'titre-groupe-categories';
    titre.textContent = groupe.titre;
    conteneur.appendChild(titre);
    for (const categorie of groupe.categories) {
      conteneur.appendChild(construireLigneCategorie(categorie));
    }
  }
  remplirCategoriesAbonnement(typeAbonnementEnCours);
  rendreCategoriesRevenus();
  rendreAbonnements();
  rendreListeLabels();
  rendreInfoExport();
}

function rendreCategoriesRevenus() {
  const conteneur = $('liste-categories-revenus');
  conteneur.innerHTML = '';
  for (const categorie of categoriesRevenus) {
    const ligne = document.createElement('div');
    ligne.className = 'categorie-ligne' + (categorie.archivee ? ' archivee' : '');
    const point = document.createElement('span');
    point.className = 'point';
    point.style.background = '#00897b';
    const nom = document.createElement('span');
    nom.textContent = categorie.nom;
    ligne.appendChild(point);
    ligne.appendChild(nom);
    if (categorie.archivee) {
      const archive = document.createElement('span');
      archive.className = 'tag';
      archive.textContent = 'archivée';
      ligne.appendChild(archive);
    }
    const boutons = document.createElement('div');
    boutons.className = 'boutons';
    const renommer = document.createElement('button');
    renommer.type = 'button';
    renommer.textContent = '✏️';
    renommer.title = 'Renommer';
    renommer.addEventListener('click', () => {
      const nouveau = (prompt('Nouveau nom :', categorie.nom) || '').trim();
      if (!nouveau) return;
      if (categoriesRevenus.some((c) => c.id !== categorie.id &&
          normaliser(c.nom) === normaliser(nouveau))) {
        alert('Une catégorie de revenu porte déjà ce nom.');
        return;
      }
      categorie.nom = nouveau;
      sauvegarder();
      rafraichirTout();
    });
    const archiver = document.createElement('button');
    archiver.type = 'button';
    archiver.textContent = categorie.archivee ? '↩️' : '📦';
    archiver.title = categorie.archivee ? 'Désarchiver' : 'Archiver';
    archiver.addEventListener('click', () => {
      categorie.archivee = !categorie.archivee;
      sauvegarder();
      rafraichirTout();
    });
    const supprimer = document.createElement('button');
    supprimer.type = 'button';
    supprimer.textContent = '🗑️';
    supprimer.title = 'Supprimer définitivement';
    supprimer.addEventListener('click', () => {
      const utilisee = revenus.some((r) => r.categorieId === categorie.id) ||
        abonnements.some((a) => a.type === 'revenu' && a.categorieId === categorie.id);
      if (utilisee) {
        alert('Cette catégorie est utilisée. Archive-la plutôt.');
        return;
      }
      if (!confirm('Supprimer définitivement « ' + categorie.nom + ' » ?')) return;
      categoriesRevenus = categoriesRevenus.filter((c) => c.id !== categorie.id);
      sauvegarder();
      rafraichirTout();
    });
    boutons.append(renommer, archiver, supprimer);
    ligne.appendChild(boutons);
    conteneur.appendChild(ligne);
  }
}

function remplirCategoriesAbonnement(type) {
  const select = $('select-categorie-abonnement');
  const selection = select.value;
  select.innerHTML = '';
  select.appendChild(new Option('— choisir une catégorie —', ''));
  for (const categorie of categoriesActives(type)) {
    select.appendChild(new Option(categorie.nom, categorie.id));
  }
  const abonnement = abonnements.find((a) => a.id === editionAbonnement && a.type === type);
  const categorieArchivee = abonnement && categorieOperation(type, abonnement.categorieId);
  if (categorieArchivee && categorieArchivee.archivee) {
    select.appendChild(new Option(categorieArchivee.nom + ' (archivée)', categorieArchivee.id));
  }
  select.value = selection;
}

function mettreAJourChoixFrequence() {
  const frequence = $('select-frequence-abonnement').value;
  $('choix-jour-semaine').hidden = frequence !== 'hebdomadaire';
  $('choix-jour-mois').hidden = frequence !== 'mensuelle';
  $('choix-date-annuelle').hidden = frequence !== 'annuelle';
  const autreJour = frequence === 'mensuelle' && $('select-jour-mois').value === 'autre';
  $('choix-autre-jour-mois').hidden = !autreJour;
  $('champ-autre-jour-mois').disabled = !autreJour;
  $('champ-jour-annee').disabled = frequence !== 'annuelle';
}

function mettreAJourJourAnnuel() {
  const mois = Number($('select-mois-annee').value);
  $('champ-jour-annee').max = String(new Date(2024, mois + 1, 0).getDate());
}

function regleAbonnement(abonnement) {
  if (abonnement.frequence === 'hebdomadaire') {
    return { frequence: 'hebdomadaire',
      jourSemaine: new Date(abonnement.prochaineDate + 'T12:00:00').getDay() };
  }
  if (abonnement.frequence === 'annuelle') {
    return { frequence: 'annuelle', jourMois: abonnement.jourMois,
      moisAnnee: abonnement.moisAnnee };
  }
  return abonnement.jourFinMois !== undefined
    ? { frequence: 'mensuelle', jourFinMois: abonnement.jourFinMois }
    : { frequence: 'mensuelle', jourMois: abonnement.jourMois };
}

function regleFormulaireAbonnement() {
  const frequence = $('select-frequence-abonnement').value;
  if (frequence === 'hebdomadaire') {
    return { frequence, jourSemaine: Number($('select-jour-semaine').value) };
  }
  if (frequence === 'annuelle') {
    return { frequence, jourMois: Number($('champ-jour-annee').value),
      moisAnnee: Number($('select-mois-annee').value) };
  }
  const choix = $('select-jour-mois').value;
  return choix === 'dernier' || choix === 'avant-dernier'
    ? { frequence, jourFinMois: choix === 'dernier' ? 0 : 1 }
    : { frequence, jourMois: Number(choix === 'autre' ? $('champ-autre-jour-mois').value : choix) };
}

function preparerChoixAbonnement(abonnement) {
  const selectMois = $('select-jour-mois');
  selectMois.replaceChildren();
  const joursCourants = [1, 5, 10, 15, 20, 25];
  for (const jour of joursCourants) selectMois.appendChild(new Option(String(jour), String(jour)));
  const regle = abonnement ? regleAbonnement(abonnement) : null;
  if (regle && regle.frequence === 'mensuelle' && regle.jourMois > 28) {
    selectMois.appendChild(new Option(regle.jourMois + ' (récurrent existant)', String(regle.jourMois)));
  }
  selectMois.appendChild(new Option('Autre jour', 'autre'));
  selectMois.appendChild(new Option('Avant-dernier jour du mois', 'avant-dernier'));
  selectMois.appendChild(new Option('Dernier jour du mois', 'dernier'));
  if (regle) {
    $('select-frequence-abonnement').value = regle.frequence;
    if (regle.frequence === 'hebdomadaire') $('select-jour-semaine').value = String(regle.jourSemaine);
    if (regle.frequence === 'mensuelle') {
      selectMois.value = regle.jourFinMois === 0 ? 'dernier' :
        regle.jourFinMois === 1 ? 'avant-dernier' :
        joursCourants.includes(regle.jourMois) || regle.jourMois > 28 ? String(regle.jourMois) : 'autre';
      if (selectMois.value === 'autre') $('champ-autre-jour-mois').value = String(regle.jourMois);
    }
    if (regle.frequence === 'annuelle') {
      $('select-mois-annee').value = String(regle.moisAnnee);
      $('champ-jour-annee').value = String(regle.jourMois);
    }
  }
  mettreAJourJourAnnuel();
  mettreAJourChoixFrequence();
}

function rendreAbonnements() {
  for (const type of ['depense', 'revenu']) $('liste-abonnements-' + type).innerHTML = '';
  for (const abonnement of abonnements) {
    const conteneur = $('liste-abonnements-' + abonnement.type);
    const ligne = document.createElement('div');
    ligne.className = 'abonnement-ligne' + (abonnement.archivee ? ' archivee' : '');
    const detail = document.createElement('div');
    detail.className = 'quoi';
    const nom = document.createElement('strong');
    nom.textContent = abonnement.nom + (abonnement.archivee ? ' · suspendu' : '');
    const info = document.createElement('small');
    const frequence = abonnement.frequence === 'hebdomadaire' ? 'chaque semaine' :
      abonnement.frequence === 'annuelle' ? 'chaque année' : 'chaque mois';
    const resume = formaterEuros(abonnement.montant) + ' · ' + frequence;
    info.textContent = resume + ' · ' + dateCourte(abonnement.prochaineDate);
    info.setAttribute('aria-label', resume + ' · prochaine échéance ' + dateCourte(abonnement.prochaineDate));
    detail.append(nom, info);
    const boutons = document.createElement('div');
    boutons.className = 'boutons';
    const suspendre = document.createElement('button');
    suspendre.type = 'button';
    suspendre.textContent = abonnement.archivee ? '▶️' : '⏸️';
    suspendre.title = abonnement.archivee ? 'Reprendre' : 'Suspendre';
    suspendre.setAttribute('aria-label', suspendre.title + ' ' + abonnement.nom);
    suspendre.addEventListener('click', () => {
      abonnement.archivee = !abonnement.archivee;
      if (!abonnement.archivee && abonnement.prochaineDate < dateLocale()) {
        abonnement.prochaineDate = prochaineDateAbonnement(regleAbonnement(abonnement));
      }
      sauvegarder();
      rafraichirTout();
    });
    const modifier = document.createElement('button');
    modifier.type = 'button';
    modifier.textContent = '✏️';
    modifier.title = 'Modifier le récurrent ' + abonnement.nom;
    modifier.setAttribute('aria-label', modifier.title);
    modifier.addEventListener('click', () => ouvrirEditionAbonnement(abonnement));
    const supprimer = document.createElement('button');
    supprimer.type = 'button';
    supprimer.textContent = '🗑️';
    supprimer.title = 'Supprimer le récurrent';
    supprimer.setAttribute('aria-label', supprimer.title + ' ' + abonnement.nom);
    supprimer.addEventListener('click', () => {
      if (!confirm('Supprimer le récurrent « ' + abonnement.nom + ' » ?')) return;
      abonnements = abonnements.filter((a) => a.id !== abonnement.id);
      if (editionAbonnement === abonnement.id) annulerEditionAbonnement();
      sauvegarder();
      rafraichirTout();
    });
    boutons.append(modifier, suspendre, supprimer);
    ligne.append(detail, boutons);
    conteneur.appendChild(ligne);
  }
  for (const type of ['depense', 'revenu']) {
    if (!abonnements.some((abonnement) => abonnement.type === type)) {
      const vide = document.createElement('p');
      vide.className = 'vide';
      vide.textContent = 'Aucun récurrent enregistré.';
      $('liste-abonnements-' + type).appendChild(vide);
    }
  }
}

function ouvrirFormulaireAbonnement(type, abonnement = null) {
  annulerEditionAbonnement();
  typeAbonnementEnCours = type;
  editionAbonnement = abonnement ? abonnement.id : null;
  $('emplacement-abonnement-' + type).appendChild($('form-abonnement'));
  $('form-abonnement').hidden = false;
  $('titre-form-abonnement').textContent = abonnement ? 'Modifier un récurrent' : 'Ajouter un récurrent';
  remplirCategoriesAbonnement(type);
  preparerChoixAbonnement(abonnement);
  if (abonnement) {
    $('champ-nom-abonnement').value = abonnement.nom;
    $('select-categorie-abonnement').value = abonnement.categorieId;
    $('champ-montant-abonnement').value = (abonnement.montant / 100).toFixed(2);
  }
  $('bouton-valider-abonnement').textContent = abonnement ? 'Enregistrer les modifications' : 'Créer le récurrent';
  $('champ-nom-abonnement').focus();
}

function ouvrirEditionAbonnement(abonnement) {
  ouvrirFormulaireAbonnement(abonnement.type, abonnement);
}

function annulerEditionAbonnement() {
  editionAbonnement = null;
  $('form-abonnement').reset();
  $('form-abonnement').hidden = true;
  fermerCalendriersDate();
}

/* ---------- 11. SAUVEGARDE / RESTAURATION (export · import) ---------- */

// Crée un lien de téléchargement en mémoire, clique dessus,然后 le libère.
function telecharger(blob, nomFichier) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = nomFichier;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 500);
}

function rendreInfoExport() {
  const dernier = localStorage.getItem(CLE_DERNIER_EXPORT);
  $('info-export').textContent =
    (dernier ? 'Dernière sauvegarde : ' + dernier + '. ' : 'Aucune sauvegarde effectuée. ') +
    'Les données vivent uniquement dans CE navigateur : pense à exporter régulièrement.';
}

function exporterJSON() {
  const contenu = {
    application: 'Panier Pesé',
    version: 1,
    exporteLe: new Date().toISOString(),
    categories,
    depenses,
    categoriesRevenus,
    revenus,
    abonnements,
    soldeInitialCentimes: soldeInitial,
    dateSoldeInitial,
    soldeInitialVerrouille,
    horizonProjection,
    tickets,
    listeCourses,
    labels,
  };
  telecharger(
    new Blob([JSON.stringify(contenu, null, 2)], { type: 'application/json' }),
    'panier-pese-' + dateLocale() + '.json'
  );
  localStorage.setItem(CLE_DERNIER_EXPORT, dateLocale());
  rendreInfoExport();
}

function exporterCSV() {
  // Sémicolons + virgule décimale + BOM UTF-8 : c'est la combinaison que
  // Excel FR ouvre proprement en double-cliquant le fichier.
  const encoderCellule = (valeur) => {
    const texte = String(valeur);
    const protege = /^[=+\-@\t]/.test(texte) ? "'" + texte : texte;
    return '"' + protege.replaceAll('"', '""') + '"';
  };
  const lignes = [[
    'Type', 'Date', 'Montant (€)', 'Catégorie', 'Note',
  ].map(encoderCellule).join(';')];
  const trie = [
    ...depenses.map((d) => ({ ...d, type: 'depense' })),
    ...revenus.map((r) => ({ ...r, type: 'revenu' })),
  ].sort((a, b) => a.date.localeCompare(b.date));
  for (const operation of trie) {
    const cat = categorieOperation(operation.type, operation.categorieId);
    const montant = String(operation.montant).padStart(3, '0');
    lignes.push([
      operation.type === 'revenu' ? 'Revenu' : 'Dépense',
      operation.date,
      (operation.type === 'revenu' ? '' : '-') +
        montant.slice(0, -2) + ',' + montant.slice(-2),
      cat ? cat.nom : '(supprimée)',
      operation.note || '',
    ].map(encoderCellule).join(';'));
  }
  telecharger(
    new Blob(['\ufeff' + lignes.join('\r\n')], { type: 'text/csv;charset=utf-8' }),
    'panier-pese-' + dateLocale() + '.csv'
  );
}

function lireCSVPointVirgule(texte) {
  const lignes = [];
  let ligne = [];
  let cellule = '';
  let entreGuillemets = false;
  let guillemetFerme = false;
  for (let i = 0; i < texte.length; i++) {
    const caractere = texte[i];
    if (entreGuillemets) {
      if (caractere === '"' && texte[i + 1] === '"') {
        cellule += '"';
        i++;
      } else if (caractere === '"') {
        entreGuillemets = false;
        guillemetFerme = true;
      } else {
        cellule += caractere;
      }
    } else if (caractere === '"' && cellule === '' && !guillemetFerme) {
      entreGuillemets = true;
    } else if (caractere === ';' || caractere === '\n' || caractere === '\r') {
      ligne.push(cellule);
      cellule = '';
      guillemetFerme = false;
      if (caractere !== ';') {
        lignes.push(ligne);
        ligne = [];
        if (caractere === '\r' && texte[i + 1] === '\n') i++;
      }
    } else if (caractere === '"' || guillemetFerme) {
      throw new Error('CSV mal formé.');
    } else {
      cellule += caractere;
    }
  }
  if (entreGuillemets) throw new Error('CSV mal formé.');
  if (cellule !== '' || ligne.length || guillemetFerme) {
    ligne.push(cellule);
    lignes.push(ligne);
  }
  return lignes;
}

function analyserCSVBanque(texte) {
  const lignes = lireCSVPointVirgule(texte.replace(/^\uFEFF/, ''));
  const colonnes = [
    'Date de comptabilisation', 'Libelle simplifie', 'Libelle operation', 'Reference',
    'Informations complementaires', 'Type operation', 'Categorie', 'Sous categorie',
    'Debit', 'Credit', 'Date operation', 'Date de valeur', 'Pointage operation',
  ];
  const entete = lignes.shift();
  if (!entete || entete.length !== colonnes.length ||
      entete.some((valeur, i) => normaliser(valeur.trim()) !== normaliser(colonnes[i]))) {
    throw new Error('Format bancaire non reconnu : les colonnes attendues sont absentes ou déplacées.');
  }
  const operations = [];
  for (let i = 0; i < lignes.length; i++) {
    const ligne = lignes[i];
    if (ligne.length === 1 && !ligne[0].trim()) continue;
    if (ligne.length !== colonnes.length) throw new Error('Nombre de colonnes invalide à la ligne ' + (i + 2) + '.');
    const date = dateDepuisAffichage(ligne[0]);
    const debit = ligne[8].trim();
    const credit = ligne[9].trim();
    const type = debit ? 'depense' : 'revenu';
    const montantTexte = debit || credit;
    if (!date || date > dateLocale() || Boolean(debit) === Boolean(credit) ||
        !(type === 'depense' ? /^-\d+,\d{2}$/ : /^\+\d+,\d{2}$/).test(montantTexte)) {
      throw new Error('Date ou montant invalide à la ligne ' + (i + 2) + '.');
    }
    const montant = parseMontant(montantTexte.slice(1));
    if (montant === null) throw new Error('Montant invalide à la ligne ' + (i + 2) + '.');
    const note = ligne[2].trim() || ligne[1].trim();
    if (!note) throw new Error('Libellé manquant à la ligne ' + (i + 2) + '.');
    operations.push({ date, type, montant, note });
  }
  if (!operations.length) throw new Error('Le fichier ne contient aucune opération.');
  return operations;
}

function categorieImportBancaire(type) {
  const collection = type === 'revenu' ? categoriesRevenus : categories;
  let categorie = collection.find((c) => !c.archivee && c.nom === 'Import bancaire');
  if (!categorie) {
    let nom = 'Import bancaire';
    let suffixe = 2;
    while (collection.some((c) => normaliser(c.nom) === normaliser(nom))) {
      nom = 'Import bancaire ' + suffixe++;
    }
    categorie = { id: nouvelId(), nom, archivee: false };
    if (type === 'depense') categorie.couleur = couleurCategorieParDefaut(nom, collection.length);
    collection.push(categorie);
  }
  return categorie.id;
}

async function importerCSVBanque(fichier) {
  let texte;
  try {
    const octets = await fichier.arrayBuffer();
    try {
      texte = new TextDecoder('utf-8', { fatal: true }).decode(octets);
    } catch (erreur) {
      if (!(erreur instanceof TypeError)) throw erreur;
      texte = new TextDecoder('windows-1252').decode(octets);
    }
  } catch (erreur) {
    console.error('Échec de lecture du fichier bancaire.', erreur);
    alert('Impossible de lire le fichier bancaire.');
    return;
  }
  let operations;
  try {
    operations = analyserCSVBanque(texte);
  } catch (erreur) {
    alert('Import bancaire impossible : ' + erreur.message);
    return;
  }
  const cle = (operation, type) =>
    JSON.stringify([type, operation.date, operation.montant, operation.note || '']);
  const dejaVues = new Set([
    ...depenses.map((operation) => cle(operation, 'depense')),
    ...revenus.map((operation) => cle(operation, 'revenu')),
  ]);
  let doublons = 0;
  for (const operation of operations) {
    const identifiant = cle(operation, operation.type);
    operation.doublon = dejaVues.has(identifiant);
    if (operation.doublon) doublons++;
    dejaVues.add(identifiant);
  }
  if (!confirm('Importer ' + operations.length + ' opération(s) avec leur date de comptabilisation ?\n\n' +
      doublons + ' doublon(s) potentiel(s) ont été repérés. Toutes les lignes seront importées : ' +
      'd’autres doublons peuvent exister.\n\nLe solde de départ reste inchangé. Les opérations ' +
      'postérieures à sa date modifieront le solde calculé.')) return;

  const donneesAvantImport = donneesSauvegardeCourante();
  depenses = [...depenses];
  revenus = [...revenus];
  categories = [...categories];
  categoriesRevenus = [...categoriesRevenus];
  const ids = {};
  for (const operation of operations) {
    ids[operation.type] ||= categorieImportBancaire(operation.type);
    const entree = {
      id: nouvelId(), date: operation.date, montant: operation.montant,
      categorieId: ids[operation.type], note: operation.note,
      source: SOURCE_BANCAIRE, creeLe: new Date().toISOString(),
      ...(operation.doublon ? { alerteImport: 'Doublon possible' } : {}),
    };
    (operation.type === 'revenu' ? revenus : depenses).push(entree);
  }
  if (!sauvegarder()) {
    appliquerDonneesSauvegarde(donneesAvantImport);
    return;
  }
  rafraichirTout();
  alert(operations.length + ' opération(s) importée(s). Vérifie les alertes dans l’historique et catégorise les opérations.');
}

async function importerJSON(fichier) {
  try {
    const donnees = JSON.parse(await fichier.text());
    if (!donnees || typeof donnees !== 'object' || Array.isArray(donnees) ||
        !Array.isArray(donnees.categories) || !Array.isArray(donnees.depenses)) {
      throw new Error('format inattendu');
    }

    for (const cle of [
      'categoriesRevenus', 'revenus', 'abonnements', 'tickets', 'listeCourses', 'labels',
    ]) {
      if (donnees[cle] !== undefined && !Array.isArray(donnees[cle])) {
        throw new Error('format inattendu');
      }
    }

    const texteNonVide = (valeur) =>
      typeof valeur === 'string' && valeur.trim().length > 0;
    const couleurValide = (valeur) =>
      typeof valeur === 'string' && /^#[0-9a-f]{6}$/i.test(valeur);
    const optionTexteValide = (objet, cle) =>
      objet[cle] === undefined || typeof objet[cle] === 'string';
    const optionBoolValide = (objet, cle) =>
      objet[cle] === undefined || typeof objet[cle] === 'boolean';
    const listeIds = (valeur) =>
      Array.isArray(valeur) && valeur.every(texteNonVide);
    const rejetes = {
      categories: 0,
      categoriesRevenus: 0,
      depenses: 0,
      revenus: 0,
      tickets: 0,
      listeCourses: 0,
      labels: 0,
      abonnements: 0,
      references: 0,
      incoherences: 0,
    };

    function validerCollection(entrees, nom, valider) {
      const ids = new Set();
      const valides = [];
      for (const entree of entrees) {
        const valeur = valider(entree, valides.length);
        if (!valeur || ids.has(valeur.id)) {
          rejetes[nom]++;
          continue;
        }
        ids.add(valeur.id);
        valides.push(valeur);
      }
      return valides;
    }

    // Les collections validées restent temporaires jusqu'à la confirmation :
    // un import incohérent ne doit jamais remplacer les données courantes.
    const categoriesValides = validerCollection(donnees.categories, 'categories',
      (categorie, index) => {
        if (!categorie || typeof categorie !== 'object' || Array.isArray(categorie) ||
            !texteNonVide(categorie.id) || !texteNonVide(categorie.nom) ||
            !optionBoolValide(categorie, 'archivee') ||
            !optionBoolValide(categorie, 'suiviEvolution') ||
            (categorie.couleur !== undefined && !couleurValide(categorie.couleur))) return null;
        return {
          ...categorie,
          nom: categorie.nom.trim(),
          couleur: categorie.couleur ||
            couleurCategorieParDefaut(categorie.nom.trim(), index),
          archivee: categorie.archivee ?? false,
          suiviEvolution: categorie.suiviEvolution ?? true,
        };
      });

    const categoriesRevenusValides = donnees.categoriesRevenus === undefined
      ? categoriesRevenus
      : validerCollection(
          donnees.categoriesRevenus,
          'categoriesRevenus',
          (categorie) => {
            if (!categorie || typeof categorie !== 'object' || Array.isArray(categorie) ||
                !texteNonVide(categorie.id) || !texteNonVide(categorie.nom) ||
                !optionBoolValide(categorie, 'archivee')) return null;
            return { ...categorie, nom: categorie.nom.trim(), archivee: categorie.archivee ?? false };
          }
        );
    const idsCategories = new Set(categoriesValides.map((categorie) => categorie.id));
    const idsCategoriesRevenus = new Set(
      categoriesRevenusValides.map((categorie) => categorie.id)
    );

    function validerOperation(operation) {
      if (!operation || typeof operation !== 'object' || Array.isArray(operation) ||
          !texteNonVide(operation.id) || !dateValide(operation.date) ||
          !montantCentimesValide(operation.montant) ||
          !texteNonVide(operation.categorieId) ||
          !optionTexteValide(operation, 'note') ||
          !optionTexteValide(operation, 'alerteImport') ||
          !optionTexteValide(operation, 'source') ||
          !optionTexteValide(operation, 'creeLe') ||
          (operation.labels !== undefined && !listeIds(operation.labels)) ||
          (operation.ticketId !== undefined && !texteNonVide(operation.ticketId)) ||
          (operation.abonnementId !== undefined &&
            !texteNonVide(operation.abonnementId))) return null;
      const valide = {
        ...operation,
        note: operation.note ?? '',
        source: operation.source ?? 'manuelle',
        creeLe: operation.creeLe ?? '',
        ...(operation.labels === undefined
          ? {}
          : { labels: [...new Set(operation.labels)] }),
      };
      retirerAlerteDebitDiffere(valide);
      return valide;
    }

    const depensesCandidates = validerCollection(
      donnees.depenses, 'depenses', validerOperation
    );
    const revenusValides = validerCollection(
      donnees.revenus === undefined ? [] : donnees.revenus, 'revenus', validerOperation
    );

    const labelsValides = donnees.labels === undefined
      ? labels
      : validerCollection(donnees.labels, 'labels', (label, index) => {
          if (!label || typeof label !== 'object' || Array.isArray(label) ||
              !texteNonVide(label.id) || !texteNonVide(label.nom) ||
              !optionBoolValide(label, 'archivee') ||
              (label.couleur !== undefined && !couleurValide(label.couleur))) return null;
          return {
            ...label,
            nom: label.nom.trim(),
            couleur: label.couleur || couleurLabelParDefaut(label.nom.trim(), index),
            archivee: label.archivee ?? false,
          };
        });
    const idsLabels = new Set(labelsValides.map((label) => label.id));
    const depensesAvecReferences = depensesCandidates.filter((depense) => {
      if (!idsCategories.has(depense.categorieId) ||
          (depense.labels || []).some((id) => !idsLabels.has(id))) {
        rejetes.depenses++;
        rejetes.references++;
        return false;
      }
      return true;
    });
    const revenusAvecReferences = revenusValides.filter((revenu) => {
      if (!idsCategoriesRevenus.has(revenu.categorieId) ||
          (revenu.labels || []).some((id) => !idsLabels.has(id))) {
        rejetes.revenus++;
        rejetes.references++;
        return false;
      }
      return true;
    });

    const abonnementsValides = validerCollection(
      donnees.abonnements === undefined ? [] : donnees.abonnements,
      'abonnements',
      (abonnement) => {
        if (!abonnementValide(abonnement) ||
            !texteNonVide(abonnement.id) || !texteNonVide(abonnement.categorieId) ||
            !texteNonVide(abonnement.nom) ||
            !optionBoolValide(abonnement, 'archivee') ||
            !optionTexteValide(abonnement, 'source') ||
            !optionTexteValide(abonnement, 'creeLe') ||
            (abonnement.jourMois !== undefined &&
              (!Number.isInteger(abonnement.jourMois) ||
                abonnement.jourMois < 1 || abonnement.jourMois > 31)) ||
            (abonnement.moisAnnee !== undefined &&
              (!Number.isInteger(abonnement.moisAnnee) ||
                abonnement.moisAnnee < 0 || abonnement.moisAnnee > 11)) ||
            (abonnement.jourFinMois !== undefined &&
              (abonnement.frequence !== 'mensuelle' ||
                ![0, 1].includes(abonnement.jourFinMois))) ||
            (abonnement.frequence === 'annuelle' &&
              (abonnement.jourMois === undefined || abonnement.moisAnnee === undefined)) ||
            (abonnement.frequence === 'mensuelle' &&
              abonnement.jourMois === undefined && abonnement.jourFinMois === undefined)) {
          return null;
        }
        return {
          ...abonnement,
          nom: abonnement.nom.trim(),
          archivee: abonnement.archivee ?? false,
          creeLe: abonnement.creeLe ?? '',
        };
      }
    );
    const abonnementsAvecReferences = abonnementsValides.filter((abonnement) => {
      const categoriesDisponibles = abonnement.type === 'revenu'
        ? idsCategoriesRevenus : idsCategories;
      if (!categoriesDisponibles.has(abonnement.categorieId)) {
        rejetes.abonnements++;
        rejetes.references++;
        return false;
      }
      return true;
    });

    const ticketsCandidates = validerCollection(
      donnees.tickets === undefined ? [] : donnees.tickets, 'tickets',
      (ticket) => {
        if (!ticket || typeof ticket !== 'object' || Array.isArray(ticket) ||
            !texteNonVide(ticket.id) || !texteNonVide(ticket.magasin) ||
            !dateValide(ticket.date) || !Array.isArray(ticket.lignes) ||
            !ticket.lignes.length || (ticket.labels !== undefined && !listeIds(ticket.labels)) ||
            !optionTexteValide(ticket, 'note') ||
            !optionTexteValide(ticket, 'source') ||
            !optionTexteValide(ticket, 'creeLe')) return null;
        const idsLignes = new Set();
        const lignesValides = [];
        let total = 0;
        for (const ligne of ticket.lignes) {
          if (!ligne || typeof ligne !== 'object' || Array.isArray(ligne) ||
              !texteNonVide(ligne.id) || idsLignes.has(ligne.id) ||
              !texteNonVide(ligne.label) ||
              !montantCentimesValide(ligne.cents) ||
              (ligne.catId !== undefined && ligne.catId !== null &&
                !texteNonVide(ligne.catId)) ||
              (ligne.labels !== undefined && !listeIds(ligne.labels))) return null;
          total += ligne.cents;
          if (!Number.isSafeInteger(total)) return null;
          idsLignes.add(ligne.id);
          lignesValides.push({
            ...ligne,
            label: ligne.label.trim(),
            catId: ligne.catId ?? null,
            labels: [...new Set(ligne.labels ?? [])],
          });
        }
        return {
          ...ticket,
          magasin: ticket.magasin.trim(),
          lignes: lignesValides,
          labels: [...new Set(ticket.labels ?? [])],
          source: ticket.source ?? 'manuelle',
          creeLe: ticket.creeLe ?? '',
        };
      }
    );
    const ticketsAvecReferences = ticketsCandidates.filter((ticket) => {
      const referencesTicketValides = (ticket.labels || []).every((id) => idsLabels.has(id)) &&
        ticket.lignes.every((ligne) =>
          (ligne.catId === null || idsCategories.has(ligne.catId)) &&
          (ligne.labels || []).every((id) => idsLabels.has(id)));
      if (!referencesTicketValides) {
        rejetes.tickets++;
        rejetes.references++;
      }
      return referencesTicketValides;
    });

    const listeCoursesValide = validerCollection(
      donnees.listeCourses === undefined ? [] : donnees.listeCourses,
      'listeCourses',
      (produit) => {
        if (!produit || typeof produit !== 'object' || Array.isArray(produit) ||
            !texteNonVide(produit.id) || !texteNonVide(produit.libelle) ||
            !optionTexteValide(produit, 'quantite') ||
            !optionBoolValide(produit, 'achete')) return null;
        return {
          ...produit,
          libelle: produit.libelle.trim(),
          quantite: produit.quantite ?? '',
          achete: produit.achete ?? false,
        };
      }
    );

    // Le ticket est la source détaillée ; ses dépenses sont une projection
    // agrégée par catégorie. On exige leur égalité avant de garder les deux.
    const idsTickets = new Set(ticketsAvecReferences.map((ticket) => ticket.id));
    const depensesLieesCandidates = depensesAvecReferences.filter((depense) => {
      if (depense.ticketId && !idsTickets.has(depense.ticketId)) {
        rejetes.depenses++;
        rejetes.references++;
        return false;
      }
      return true;
    });
    const ticketsIncoherents = new Set();
    for (const ticket of ticketsAvecReferences) {
      const attendu = new Map();
      for (const ligne of ticket.lignes) {
        if (ligne.catId) attendu.set(ligne.catId, (attendu.get(ligne.catId) || 0) + ligne.cents);
      }
      const liees = depensesLieesCandidates.filter((depense) => depense.ticketId === ticket.id);
      const observe = new Map();
      let datesCoherentes = true;
      for (const depense of liees) {
        observe.set(depense.categorieId,
          (observe.get(depense.categorieId) || 0) + depense.montant);
        if (depense.date !== ticket.date) datesCoherentes = false;
      }
      const totauxCoherents = attendu.size === observe.size &&
        [...attendu].every(([id, montant]) => observe.get(id) === montant);
      if (!totauxCoherents || !datesCoherentes) ticketsIncoherents.add(ticket.id);
    }
    rejetes.incoherences = ticketsIncoherents.size;
    rejetes.tickets += ticketsIncoherents.size;
    const ticketsValides = ticketsAvecReferences.filter(
      (ticket) => !ticketsIncoherents.has(ticket.id)
    );
    const depensesValides = depensesLieesCandidates.filter((depense) => {
      if (depense.ticketId && ticketsIncoherents.has(depense.ticketId)) {
        rejetes.depenses++;
        return false;
      }
      return true;
    });

    if (!confirm('Remplacer les données actuelles par celles du fichier ?\n(' +
        categoriesValides.length + ' catégories, ' +
        categoriesRevenusValides.length + ' catégories de revenus, ' +
        depensesValides.length + ' dépenses, ' + revenusAvecReferences.length + ' revenus, ' +
        ticketsValides.length + ' tickets, ' + listeCoursesValide.length +
        ' produits dans la liste, ' + labelsValides.length + ' labels et ' +
        abonnementsAvecReferences.length + ' récurrents)\nRejetés : ' +
        rejetes.categories + ' catégorie(s), ' +
        rejetes.categoriesRevenus + ' catégorie(s) de revenus, ' +
        rejetes.depenses + ' dépense(s), ' + rejetes.revenus + ' revenu(s), ' +
        rejetes.tickets + ' ticket(s), ' + rejetes.listeCourses +
        ' produit(s) de liste, ' + rejetes.labels + ' label(s) et ' +
        rejetes.abonnements + ' récurrent(s), ' + rejetes.references +
        ' référence(s) invalide(s), ' + rejetes.incoherences +
        ' ticket(s) incohérent(s).')) return;

    const donneesAvantImport = donneesSauvegardeCourante();
    categories = categoriesValides;
    depenses = depensesValides;
    categoriesRevenus = categoriesRevenusValides;
    revenus = revenusAvecReferences;
    abonnements = abonnementsAvecReferences;
    const soldeImporteValide = montantCentimesValide(
      donnees.soldeInitialCentimes, donnees.soldeInitialVerrouille !== true
    );
    soldeInitial = soldeImporteValide
      ? donnees.soldeInitialCentimes : 0;
    dateSoldeInitial = dateValide(donnees.dateSoldeInitial) && donnees.dateSoldeInitial <= dateLocale()
      ? donnees.dateSoldeInitial : dateLocale();
    soldeInitialVerrouille = typeof donnees.soldeInitialVerrouille === 'boolean'
      ? donnees.soldeInitialVerrouille && soldeImporteValide
      : soldeImporteValide && donnees.soldeInitialCentimes > 0;
    horizonProjection = normaliserHorizonProjection(donnees.horizonProjection);
    tickets = ticketsValides;
    listeCourses = listeCoursesValide;
    labels = labelsValides;
    if (!sauvegarder()) {
      appliquerDonneesSauvegarde(donneesAvantImport);
      return;
    }
    rafraichirTout();
  } catch {
    alert('Fichier illisible ou format inattendu.');
  }
}

/* =====================================================================
   11-bis. JEU DE DONNÉES DE TEST
   Outils de développement — À RETIRER en version finale (ne pas porter
   cette section en phase D). Provenance dédiée : source "demo".
   ===================================================================== */

// Générateur pseudo-aléatoire à graine : chaque installation produit
// EXACTEMENT le même jeu de données (utile pour comparer deux exports).
// Change 20261126 → tu obtiens un autre jeu, également reproductible.
function rngDepuisGraine(entier) {
  let etat = entier;
  return function () {
    etat |= 0;
    etat = (etat + 0x6D2B79F5) | 0;
    let t = Math.imul(etat ^ (etat >>> 15), 1 | etat);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Profils d'achat : poids (fréquence), fourchette de prix (€), notes
// plausibles — avec accents, pour tester la recherche insensible
// aux accents ('intermarche' doit trouver 'Intermarché').
const PROFILS_TEST = [
  { nom: 'Produits bruts',    poids: 26, min: 2,   max: 15, notes: ['Marché du samedi', 'Primeur', 'Boucherie du centre'] },
  { nom: 'Ultra-transformés', poids: 22, min: 1.5, max: 12, notes: ['Intermarché', 'Carrefour City', 'Lidl'] },
  { nom: 'Épicerie',          poids: 16, min: 5,   max: 40, notes: ['Courses du mois', 'Grand Frais', 'Super U'] },
  { nom: 'Restaurant',        poids: 7,  min: 15,  max: 60, notes: ['Le Comptoir', 'Pizzeria du coin', 'Brasserie du théâtre'] },
  { nom: 'Fast-food',         poids: 5,  min: 6,   max: 18, notes: ['McDonald’s', 'Burger King', 'O’Tacos'] },
  { nom: 'Café / bar',        poids: 4,  min: 2,   max: 9,  notes: ['Café de la place', 'Bar de la gare'] },
  { nom: 'Alcool',            poids: 4,  min: 3,   max: 25, notes: ['Caves du centre', 'Brasserie locale'] },
  { nom: 'Tabac',             poids: 7,  min: 7,   max: 12, notes: ['Bureau de tabac', 'Tabac presse de la mairie'] },
  { nom: 'Carburant',         poids: 4,  min: 30,  max: 90, notes: ['Total Énergies', 'Avia'] },
  { nom: 'Transports en commun', poids: 5, min: 2, max: 15, notes: ['Réseau urbain', 'SNCF'] },
  { nom: 'Pharmacie',         poids: 3,  min: 4,   max: 45, notes: ['Pharmacie Centrale'] },
  { nom: 'Loisirs',           poids: 3,  min: 5,   max: 30, notes: ['Cinéma Le Palace', 'Médiathèque'] },
  { nom: 'Maison',            poids: 2,  min: 8,   max: 70, notes: ['Bricolage', 'Jardinerie'] },
  { nom: 'Divers',            poids: 2,  min: 3,   max: 50, notes: [] },
];

const MOIS_HISTORIQUE_TEST = 6;
const TICKETS_PAR_MOIS_TEST = 3;
const SALAIRE_TEST_CENTIMES = 200000;

function installerJeuDeTest() {
  if (!confirm('Installer le jeu de test ?\n\nEfface toutes les données actuelles, puis crée deux dépenses unitaires, ' +
      (MOIS_HISTORIQUE_TEST * TICKETS_PAR_MOIS_TEST) + ' tickets (' + TICKETS_PAR_MOIS_TEST +
      ' par mois sur ' + MOIS_HISTORIQUE_TEST + ' mois), six revenus mensuels et des récurrents fictifs.\nSalaire de test : ' +
      formaterEuros(SALAIRE_TEST_CENTIMES) + '.')) return;

  // 1. Efface les données budgétaires.
  localStorage.removeItem(CLE_SAUVEGARDE);
  localStorage.removeItem(CLE_SAUVEGARDE_PRECEDENTE);
  localStorage.removeItem(CLE_DERNIER_EXPORT);
  sauvegardePrecedenteConnue = null;
   
  chargerDepuisStockage();      // recrée les catégories de départ
  categorieChoisie = null;

  const rng = rngDepuisGraine(20261126);
  const totalPoids = PROFILS_TEST.reduce((s, p) => s + p.poids, 0);

  const idCategorieParNom = (type, nom) => {
    const categorie = categoriesActives(type).find((c) => normaliser(c.nom) === normaliser(nom))
      || categoriesActives(type)[0];
    return categorie ? categorie.id : null;
  };

  // Choix pondéré d'un profil : le tirage respecte les poids.
  const piocherProfil = () => {
    let r = rng() * totalPoids;
    for (const p of PROFILS_TEST) { r -= p.poids; if (r < 0) return p; }
    return PROFILS_TEST[0];
  };
  // Résolution : nom de profil → id de catégorie réelle.
  // (Si la catégorie a été renommée ou supprimée : repli sur une catégorie active.)
  const idCategorie = () => {
    const p = piocherProfil();
    const c = categories.find((x) => x.nom === p.nom && !x.archivee)
           || categories.find((x) => !x.archivee);
    return { profil: p, categorieId: c ? c.id : null };
  };

  // Une dépense fait au plus 4 chiffres : montants en centimes, comme en vrai.
  const centimes = (p) => Math.round((p.min + rng() * (p.max - p.min)) * 100);
  const creer = (quand, heure, minute) => {
    const { profil, categorieId } = idCategorie();
    const notes = profil.notes;
    return {
      id: nouvelId(),
      date: dateLocale(quand),
      montant: centimes(profil),
      categorieId,
      // 15 % sans note : ce cas doit exister dans les données aussi.
      note: (notes.length && rng() > 0.15) ? notes[Math.floor(rng() * notes.length)] : '',
      source: SOURCE_DEMO,
      creeLe: new Date(quand.getFullYear(), quand.getMonth(), quand.getDate(), heure, minute).toISOString(),
    };
  };

  // 2. Deux dépenses unitaires à 4 minutes d'écart pour vérifier le tri intra-journée.
  const AUJOURDHUI = new Date();
  const hier = new Date(AUJOURDHUI); hier.setDate(hier.getDate() - 1);
  depenses.push(creer(hier, 12, 3));
  depenses.push(creer(hier, 12, 7));

  // 3. Un revenu par mois.
  const categorieSalaire = idCategorieParNom('revenu', 'Salaire');
  for (let i = 0; i < MOIS_HISTORIQUE_TEST; i++) {
    const paiement = new Date(AUJOURDHUI.getFullYear(), AUJOURDHUI.getMonth() - i, 1);
    revenus.push({
      id: nouvelId(), date: dateLocale(paiement), montant: SALAIRE_TEST_CENTIMES,
      categorieId: categorieSalaire, note: 'Salaire mensuel', source: SOURCE_DEMO,
      creeLe: new Date(paiement.getFullYear(), paiement.getMonth(), 1, 9).toISOString(),
    });
  }

  // 4. Des abonnements actifs pour alimenter la projection et ses échéances.
  const prochainMois = new Date(AUJOURDHUI.getFullYear(), AUJOURDHUI.getMonth() + 1, 1);
  const dateAbonnement = (jour) =>
    dateLocale(new Date(prochainMois.getFullYear(), prochainMois.getMonth(), jour));
  const creerAbonnementTest = (nom, type, montant, categorieId, frequence, prochaineDate) => {
    const [annee, mois, jourMois] = prochaineDate.split('-').map(Number);
    abonnements.push({
      id: nouvelId(), nom, type, montant, categorieId, frequence, prochaineDate,
      jourMois, moisAnnee: mois - 1, archivee: false, source: SOURCE_DEMO,
      creeLe: new Date().toISOString(),
    });
  };
  const categorieDivers = idCategorieParNom('depense', 'Divers');
  creerAbonnementTest('Salaire', 'revenu', SALAIRE_TEST_CENTIMES, categorieSalaire,
    'mensuelle', dateAbonnement(1));
  creerAbonnementTest('Internet', 'depense', 3999, categorieDivers,
    'mensuelle', dateAbonnement(5));
  creerAbonnementTest('Forfait téléphonique', 'depense', 1999, categorieDivers,
    'mensuelle', dateAbonnement(10));
  creerAbonnementTest('Presse numérique', 'depense', 499, categorieDivers,
    'hebdomadaire', dateAbonnement(15));
  creerAbonnementTest('Assurance habitation', 'depense', 14500, categorieDivers,
    'annuelle', dateAbonnement(20));

  // 5. Trois tickets par mois, avec leurs dépenses agrégées liées.
  const labelBio = labels.find((label) => /bio/i.test(label.nom));
  const labelEvitable = labels.find((label) => /évitable/i.test(label.nom));
  for (let i = 0; i < MOIS_HISTORIQUE_TEST; i++) {
    const premier = new Date(AUJOURDHUI.getFullYear(), AUJOURDHUI.getMonth() - i, 1);
    const dernierJour = i === 0
      ? AUJOURDHUI.getDate()
      : new Date(premier.getFullYear(), premier.getMonth() + 1, 0).getDate();
    for (let n = 0; n < TICKETS_PAR_MOIS_TEST; n++) {
      const jour = 1 + Math.floor(rng() * dernierJour);
      const dateTicket = new Date(premier.getFullYear(), premier.getMonth(), jour);
      const modele = TICKETS_SIMU[Math.floor(rng() * TICKETS_SIMU.length)];
      const lignes = modele.lignes.map(([libelle, cents]) => {
        const regle = REGLES_SIMU.find((r) =>
          new RegExp(r.mot).test(libelle) && categories.some((c) => c.nom === r.cat));
        const categorie = regle ? categories.find((c) => c.nom === regle.cat) : null;
        const ligneLabels = [];
        if (labelBio && /POMMES|TOMATES/.test(libelle) && rng() < 0.6) {
          ligneLabels.push(labelBio.id);
        }
        if (labelEvitable && /CIGARETTES|VIN/.test(libelle)) {
          ligneLabels.push(labelEvitable.id);
        }
        return { id: nouvelId(), label: libelle, cents, catId: categorie ? categorie.id : null, labels: ligneLabels };
      });
      const ticket = {
        id: nouvelId(), magasin: modele.magasin, date: dateLocale(dateTicket),
        lignes, labels: [], source: SOURCE_DEMO,
        creeLe: new Date(dateTicket.getFullYear(), dateTicket.getMonth(), dateTicket.getDate(), 12).toISOString(),
      };
      tickets.push(ticket);
      const totaux = new Map();
      for (const ligne of lignes) {
        if (ligne.catId) totaux.set(ligne.catId, (totaux.get(ligne.catId) || 0) + ligne.cents);
      }
      for (const [categorieId, montant] of totaux) {
        depenses.push({
          id: nouvelId(), date: ticket.date, montant, categorieId,
          note: ticket.magasin, source: SOURCE_DEMO, ticketId: ticket.id,
          creeLe: ticket.creeLe,
        });
      }
    }
  }

  sauvegarder();
  rafraichirTout();
  afficherOnglet('historique');
}

function purgerDonneesTest() {
  const avantDepenses = depenses.length;
  const avantRevenus = revenus.length;
  const avantTickets = tickets.length;
  const avantAbonnements = abonnements.length;
  depenses = depenses.filter((d) => d.source !== SOURCE_DEMO);
  revenus = revenus.filter((r) => r.source !== SOURCE_DEMO);
  tickets = tickets.filter((t) => t.source !== SOURCE_DEMO);
  abonnements = abonnements.filter((a) => a.source !== SOURCE_DEMO);
  const retirees = avantDepenses !== depenses.length || avantRevenus !== revenus.length ||
    avantTickets !== tickets.length || avantAbonnements !== abonnements.length;
  if (!retirees) return;
  sauvegarder();
  rafraichirTout();
}

/* ====== fin outils de test — À RETIRER ====== */

/* =====================================================================
   11-ter. SIMULATION TICKET (V2) — À ADAPTER en V2, pas à retirer :
   l'écran de validation ci-dessous est celui qui recevra les lignes OCR.
   Le générateur de fausses lignes + le faux moteur disparaîtront alors,
   remplacés par l'OCR réel.
   ===================================================================== */

// Tickets fantômes : des libellés FORMAT TICKET (majuscules, troncatures,
// unités collées) pour se rapprocher de ce que_cracha l'OCR.
const TICKETS_SIMU = [
  { magasin: 'INTERMARCHE', lignes: [
    ['POMMES GALA 1,5KG', 320], ['RADIS X1 BOTTE', 115], ['CAROTTES 1KG', 140],
    ['RAVIOLIS BOL 400G', 245], ['CHOCOLAT NOIR 100G', 180], ['EAU 6X1,5L', 290],
    ['VIN ROUGE BORDEAUX', 560], ['SAC PLASTIQUE', 5],
  ]},
  { magasin: 'MARCHE DU SAMEDI', lignes: [
    ['TOMATES GRAPPE 1KG', 340], ['FROMAGE CHEVRE X1', 420],
    ['BOEUF BOURGUIGNON 2', 840], ['PAIN CAMPAGNE', 210],
  ]},
  { magasin: 'BUREAU DE TABAC', lignes: [
    ['CIGARETTES ROUGES X20', 1160], ['BRIQUET X1', 130], ['JOURNAL', 220],
  ]},
];

// Faux moteur : règles mot→catégorie (ce sera le vrai moteur par mots-clés
// en V2 — même structure). Deux pièges VOLONTAIRES pour tester le
// glisser-déposer et l'ajout de catégorie : VIN chez les ultra-transformés,
// CIGARETTES chez Divers, et SAC sans aucune règle.
const REGLES_SIMU = [
  { mot: 'POMMES|TOMATES|CAROTTES|RADIS|PAIN|BOEUF|CHEVRE', cat: 'Produits bruts' },
  { mot: 'RAVIOLIS|CHOCOLAT|EAU',                           cat: 'Ultra-transformés' },
  { mot: 'VIN',                                             cat: 'Ultra-transformés' }, // piège n°1
  { mot: 'CIGARETTES',                                      cat: 'Divers' },           // piège n°2
];

let simuLignes = [];   // { id, label, cents, catId | null }
let simuMagasin = '';
let simuDate = dateLocale();

// Choisit un ticket au hasard et le "passe au moteur" : règles puis rien.
function genererTicketSimule() {
  const t = TICKETS_SIMU[Math.floor(Math.random() * TICKETS_SIMU.length)];
  simuMagasin = t.magasin;
  simuDate = dateLocale();
  simuLignes = t.lignes.map(([label, cents]) => {
    let catId = null;
    const regle = REGLES_SIMU.find((r) =>
      new RegExp(r.mot).test(label) && categories.some((c) => c.nom === r.cat));
    if (regle) {
      const c = categories.find((x) => x.nom === regle.cat);
      if (c) catId = c.id;
    }
    const l = { id: nouvelId(), label, cents, catId, labels: [] };
    const bio = labels.find((x) => /bio/i.test(x.nom));
    if (bio && /\bBIO\b/i.test(label)) l.labels.push(bio.id);
    return l;
  });
  simuLabels = [];
}

// Construit tous les groupes de dépôt (dont le bac « Non catégorisé »),
// puis rend leur contenu. Chaque zone porte data-cat-id ('' = le bac).
function rendreSimulation() {
  const titre = simuMode === 'edition' ? 'Ticket : ' + simuMagasin + ' (modification)'
              : simuMode === 'consultation' ? 'Ticket : ' + simuMagasin
              : 'Nouveau ticket : ' + simuMagasin;
  $('simu-titre').textContent = titre;
  const totalTicket = simuLignes.reduce((somme, ligne) => somme + ligne.cents, 0);
  const totalCategorise = simuLignes
    .filter((ligne) => ligne.catId)
    .reduce((somme, ligne) => somme + ligne.cents, 0);
  const totalNonCategorise = totalTicket - totalCategorise;
  const dateLisible = dateValide(simuDate)
    ? new Date(simuDate + 'T12:00:00').toLocaleDateString('fr-FR')
    : 'Date invalide';
  $('simu-info').textContent = dateLisible + ' · Total ' + formaterEuros(totalTicket) +
    ' · Catégorisé ' + formaterEuros(totalCategorise) +
    ' · Non catégorisé ' + formaterEuros(totalNonCategorise);
  const champMagasin = $('champ-simu-magasin');
  const champDate = $('champ-simu-date');
  champMagasin.value = simuMagasin;
  champMagasin.disabled = simuMode === 'consultation';
  champDate.value = simuDate;
  champDate.disabled = simuMode === 'consultation';
  $('simu-aide').hidden = !simuAideVisible;
  const etatCourant = JSON.stringify({
    lignes: simuLignes, labels: simuLabels, magasin: simuMagasin, date: simuDate,
  });
  $('bouton-simu-valider').hidden = simuMode === 'consultation' ||
    (simuMode === 'edition' && etatCourant === simuEtatInitial);
  $('bouton-simu-valider').textContent = simuMode === 'edition'
    ? 'Enregistrer les modifications' : 'Valider le ticket';
  $('bouton-simu-modifier').hidden = (simuMode !== 'consultation');
  $('bouton-simu-supprimer').hidden = (simuMode !== 'consultation');
  $('bouton-simu-abandonner').textContent = simuMode === 'consultation' ? 'Retour' : 'Abandonner';

     // — Badges d'état dans le titre (visu permanente demandée)
  const badges = etatLabelsTicket(simuLabels, simuLignes);
  const zoneBadge = $('simu-badges');
  zoneBadge.innerHTML = '';
  zoneBadge.hidden = badges.length === 0;
  for (const e of badges) zoneBadge.appendChild(creerBadge(null, e));

  // — Rangée des labels du ticket (création/édition seulement)
  const rangée = $('simu-labels-ticket');
  rangée.innerHTML = '';
  const labelsActifs = labels.filter((x) => !x.archivee);
  rangée.hidden = simuMode === 'consultation' || labelsActifs.length === 0;
  $('simu-labels-info').hidden = rangée.hidden;
  if (!rangée.hidden) {
    for (const lb of labelsActifs) {
      const chip = document.createElement('button');
      chip.type = 'button';
      chip.className = 'chip' + (simuLabels.includes(lb.id) ? ' choisie' : '');
      chip.textContent = lb.nom;
      chip.style.borderColor = lb.couleur || '#9e9e9e';
      if (simuLabels.includes(lb.id)) chip.style.background = lb.couleur;
      chip.addEventListener('click', () => {
        simuLabels = simuLabels.includes(lb.id)
          ? simuLabels.filter((x) => x !== lb.id)
          : [...simuLabels, lb.id];
        rendreSimulation();
      });
      rangée.appendChild(chip);
    }
  }

  const conteneur = $('simu-groupes');
  conteneur.innerHTML = '';

  const zones = [];
  const categoriesDuTicket = new Set(simuLignes.map((l) => l.catId));
  zones.push({ id: '', nom: '❓ Non catégorisé' });
  for (const cat of categories.filter((c) => !c.archivee || categoriesDuTicket.has(c.id))) {
    zones.push({
      id: cat.id,
      nom: cat.nom + (cat.archivee ? ' (archivée)' : ''),
      couleur: couleurCategorie(cat),
      archivee: Boolean(cat.archivee),
    });
  }

  for (const zone of zones) {
    const lignesZone = simuLignes.filter((l) => (l.catId ?? '') === zone.id);
    if (lignesZone.length === 0) continue;

    const groupe = document.createElement('div');
    groupe.className = 'simu-groupe' + (zone.archivee ? ' archivee' : '');
    groupe.dataset.catId = zone.id;

    const titre = document.createElement('h3');
    titre.textContent = zone.nom +
      ' — ' + formaterEuros(lignesZone.reduce((s, l) => s + l.cents, 0));
    if (zone.couleur) {
      const dot = document.createElement('span');
      dot.style.color = zone.couleur;
      dot.textContent = '● ';
      titre.prepend(dot);
    }
    groupe.appendChild(titre);

    for (const l of lignesZone) {
      groupe.appendChild(construireLigneSimu(l));
    }
    conteneur.appendChild(groupe);
  }
}

let simuLigneChoisie = null; // la ligne en cours d'affectation via le picker

// Construit une ligne : poignée (drag) + libellé (tap → picker) + prix.
function construireLigneSimu(l) {
  const ligne = document.createElement('div');
  ligne.className = 'simu-ligne';
  if (simuMode === 'consultation') ligne.classList.add('lecture-seule');

  const poignee = document.createElement('span');
  poignee.className = 'simu-poignee';
  poignee.textContent = '⠿';
  poignee.title = simuMode === 'consultation' ? 'Lecture seule' : 'Glisser vers une catégorie';
  // Lecture seule (consultation) : ligne inerte — pas de drag, pas de picker.
  if (simuMode !== 'consultation') {
    brancherDeplacement(l, poignee);
    poignee.addEventListener('click', (e) => e.stopPropagation());
  }

  const label = document.createElement('span');
  label.textContent = l.label;

  const prix = document.createElement('span');
  prix.className = 'prix';
  prix.textContent = formaterEuros(l.cents);

  ligne.appendChild(poignee);

  // Mini-étiquettes à droite de la poignée, pour ne pas déplacer son alignement.
  for (const idLbl of (l.labels || [])) {
    const lb = labelParId(idLbl);
    if (!lb) continue;
    const mini = document.createElement('span');
    mini.className = 'mini-label';
    mini.style.background = lb.couleur || '#9e9e9e';
    mini.textContent = lb.nom;
    ligne.appendChild(mini);
  }

  ligne.appendChild(label);
  ligne.appendChild(prix);

  // Lecture seule (consultation) : ligne inerte — pas de drag, pas de picker.
  if (simuMode !== 'consultation') {
    ligne.addEventListener('click', () => ouvrirPicker(l));
  }

  return ligne;
}

// Glisser-déposer aux Pointer Events, démarré UNIQUEMENT depuis la poignée
// (le scroll du ticket n'est jamais intercepté ailleurs sur la ligne).
function brancherDeplacement(l, poignee) {
  poignee.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    const departX = e.clientX, departY = e.clientY;
    let dest = null;
    const ligne = poignee.parentElement;

    // La ligne suivie ne doit pas « manger » le point :
    // sinon elementFromPoint la renvoie elle-même, jamais la zone.
    ligne.style.pointerEvents = 'none';
    ligne.classList.add('drag');
    poignee.setPointerCapture(e.pointerId);

    const bouger = (ev) => {
      ligne.style.transform =
        'translate(' + (ev.clientX - departX) + 'px,' + (ev.clientY - departY) + 'px)';
      const cible = document.elementFromPoint(ev.clientX, ev.clientY);
      const groupe = cible ? cible.closest('.simu-groupe') : null;
      dest = groupe && !groupe.classList.contains('archivee') ? groupe : null;
      document.querySelectorAll('.simu-groupe')
        .forEach((z) => z.classList.toggle('survol', z === dest));
    };
    const finir = () => {
      poignee.removeEventListener('pointermove', bouger);
      poignee.removeEventListener('pointerup', finir);
      poignee.removeEventListener('pointercancel', finir);
      ligne.style.pointerEvents = '';
      ligne.classList.remove('drag');
      ligne.style.transform = '';
      document.querySelectorAll('.simu-groupe').forEach((z) => z.classList.remove('survol'));
      if (dest && dest.dataset) {
        l.catId = dest.dataset.catId === '' ? null : dest.dataset.catId;
        rendreSimulation();
      }
    };
    poignee.addEventListener('pointermove', bouger);
    poignee.addEventListener('pointerup', finir);
    poignee.addEventListener('pointercancel', finir);
  });
}

// ---- Le picker : la liste des catégories EXISTANTES, en chips ----
function ouvrirPicker(l) {
  if (simuMode === 'consultation') return; // imperméable en lecture seule
  simuLigneChoisie = l;
  $('simu-picker-label').textContent = l.label;
  const liste = $('simu-picker-liste');
  liste.innerHTML = '';
  for (const c of categories.filter((x) => !x.archivee)) {
    const bouton = document.createElement('button');
    bouton.type = 'button';
    bouton.className = 'chip' + (l.catId === c.id ? ' choisie' : '');
    bouton.textContent = c.nom;
    bouton.style.borderColor = couleurCategorie(c);
    bouton.addEventListener('click', () => {
      l.catId = c.id;           // re-taper la chip choisie = retirer la ligne ? non :
      fermerPicker();
      rendreSimulation();
    });
    liste.appendChild(bouton);
  }
  // Une chip « retirer la catégorie » si la ligne en a déjà une.
  if (l.catId) {
    const retirer = document.createElement('button');
    retirer.type = 'button';
    retirer.className = 'chip';
    retirer.textContent = '✕ non catégorisée';
    retirer.addEventListener('click', () => { l.catId = null; fermerPicker(); rendreSimulation(); });
    liste.appendChild(retirer);
  }
  const rangéeLabels = $('simu-picker-labels');
  const infoLabels = $('simu-picker-labels-info');
  rangéeLabels.innerHTML = '';
  const labelsActifs = labels.filter((x) => !x.archivee);
  rangéeLabels.hidden = labelsActifs.length === 0;
  infoLabels.hidden = rangéeLabels.hidden;
  for (const lb of labelsActifs) {
    const chip = document.createElement('button');
    chip.type = 'button';
    // ^ opérateur : la ternaire s'applique au className — garde-le comme ci-dessous
    chip.className = 'chip' + ((l.labels || []).includes(lb.id) ? ' choisie' : '');
    chip.textContent = lb.nom;
    chip.style.borderColor = lb.couleur || '#9e9e9e';
    if ((l.labels || []).includes(lb.id)) chip.style.background = lb.couleur || '#9e9e9e';
    chip.addEventListener('click', () => {
      l.labels = (l.labels || []).includes(lb.id)
        ? l.labels.filter((x) => x !== lb.id)
        : [...(l.labels || []), lb.id];
      rendreSimulation();
      ouvrirPicker(l); // reste ouvert : plusieurs labels possibles
    });
    rangéeLabels.appendChild(chip);
  }
  $('simu-picker').hidden = false;
  $('simu-picker').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

function fermerPicker() {
  simuLigneChoisie = null;
  $('simu-picker').hidden = true;
}

// Validation : conserve le ticket entier, puis agrège uniquement les lignes
// catégorisées en dépenses (une par catégorie). Les lignes non catégorisées
// restent dans le ticket ; ticketId permet de ne montrer qu'une saisie et de
// reconstruire les agrégats sans créer de doublons lors d'une modification.
function validerTicketSimule() {
  const magasinSaisi = $('champ-simu-magasin').value.trim();
  const dateSaisie = $('champ-simu-date').value;
  if (!magasinSaisi || !dateValide(dateSaisie)) {
    alert('Saisis un magasin et une date de ticket valides.');
    return;
  }
  simuMagasin = magasinSaisi;
  simuDate = dateSaisie;
  const restantes = simuLignes.filter((l) => l.catId === null).length;
  if (restantes > 0 &&
      !confirm(restantes + ' ligne(s) non catégorisée(s) ne compteront pas dans le total. Continuer ?')) return;

  const totaux = new Map();
  for (const l of simuLignes) {
    if (l.catId) totaux.set(l.catId, (totaux.get(l.catId) ?? 0) + l.cents);
  }

  let ticket;
  if (simuMode === 'edition') {
    // Réédition : on remplace lignes du ticket + dépenses agrégées.
    ticket = tickets.find((x) => x.id === simuTicketEnEdition);
    if (!ticket) {
      alert('Ticket introuvable.');
      return;
    }
    depenses = depenses.filter((d) => d.ticketId !== simuTicketEnEdition);
    ticket.magasin = simuMagasin;
    ticket.date = simuDate;
    ticket.lignes = simuLignes;
    ticket.labels = simuLabels;
    ticket.source = SOURCE_MANUELLE;
  } else {
    ticket = { id: nouvelId(), magasin: simuMagasin, date: simuDate,
               lignes: simuLignes, labels: simuLabels,
               source: SOURCE_SIMULATION, creeLe: new Date().toISOString() };
    tickets.push(ticket);
    simuTicketEnEdition = ticket.id;
  }

  for (const [categorieId, cents] of totaux) {
    depenses.push({
      id: nouvelId(), date: ticket.date, montant: cents, categorieId,
      note: simuMagasin, source: ticket.source, ticketId: simuTicketEnEdition,
      creeLe: ticket.creeLe,
    });
  }
  sauvegarder();
  rafraichirTout();
  afficherOnglet('historique');
}

// Consultation (lecture seule) ou édition : prélève une COPIE des lignes —
// « Retour » depuis la consultation ou l'édition ne dégrade jamais le ticket.
function ouvrirFicheTicket(id, mode = 'consultation') {
  const t = tickets.find((x) => x.id === id);
  if (!t) return;
  if (document.body.dataset.ecran !== 'simulation') origineTicket = document.body.dataset.ecran;
  simuTicketEnEdition = id;
  simuMode = mode;
  simuMagasin = t.magasin;
  simuDate = t.date;
  simuLabels = (t.labels || []).slice();
  simuAideVisible = !localStorage.getItem(CLE_AIDE_TICKET);
  if (simuAideVisible) localStorage.setItem(CLE_AIDE_TICKET, '1');
  simuLignes = t.lignes.map((l) => ({
    id: l.id, label: l.label, cents: l.cents,
    catId: l.catId ?? null,
    labels: (l.labels || []).slice(),
  }));
  fermerPicker();
  rendreSimulation();
  afficherOnglet('simulation');
}

function ouvrirTicketSimule() {
  origineTicket = origineSaisieTicket;
  genererTicketSimule();
  simuDate = dateLocale();
  simuTicketEnEdition = null;
  simuMode = 'creation';
  simuAideVisible = !localStorage.getItem(CLE_AIDE_TICKET);
  if (simuAideVisible) localStorage.setItem(CLE_AIDE_TICKET, '1');
  fermerPicker();
  rendreSimulation();
  afficherOnglet('simulation');
}

function retourTicket() {
  fermerPicker();
  if (simuMode === 'edition') {
    // Rouvrir en consultation recharge les données persistées et abandonne
    // toutes les modifications locales non validées.
    ouvrirFicheTicket(simuTicketEnEdition);
  } else {
    simuLignes = [];
    afficherOnglet(origineTicket);
  }
}

/* ====== fin simulation ticket ====== */

/* ---------- 12. DÉMARRAGE : câblage des événements + premier rendu ---------- */

function rafraichirTout() {
  enregistrerEcheancesArrivees();
  mettreAJourFormulaireSoldeInitial();
  $('select-horizon-projection').value = String(horizonProjection);
  mettreAJourFormulaireType($('select-type-operation').value || 'depense',
    $('select-type-operation').value === 'revenu' ? $('champ-categorie').value : categorieChoisie);
  rendreChips();
  rendreListeCourses();
  afficherTotalMois();
  rendreHistorique();
  rendreBilan();
  rendreProjection();
  rendreReglages();
}

function demarrer() {
  const rotationEnregistree = Number(localStorage.getItem(CLE_ROTATION_LOGO));
  const rotation = Number.isSafeInteger(rotationEnregistree) && rotationEnregistree >= 0
    ? rotationEnregistree : 0;
  const logo = LOGOS_ACCUEIL[rotation % LOGOS_ACCUEIL.length];
  $('logo-accueil').src = logo.fichier;
  $('logo-accueil').alt = logo.description;
  $('logo-entete').src = logo.fichier;
  $('logo-entete').alt = '';
  localStorage.setItem(CLE_ROTATION_LOGO, String(rotation + 1));

  const champsCalendrier = [
    {
      champ: 'champ-date', calendrier: 'calendrier-date',
      bouton: 'bouton-calendrier-date', dateMin: () => null, dateMax: () => null,
    },
    {
      champ: 'champ-date-solde-initial', calendrier: 'calendrier-solde',
      bouton: 'bouton-calendrier-solde', dateMin: () => null, dateMax: dateLocale,
    },
  ];
  for (const elements of champsCalendrier) {
    const champ = $(elements.champ);
    const calendrier = $(elements.calendrier);
    const bouton = $(elements.bouton);
    champ.addEventListener('input', () => formaterDateEnCours(champ));
    bouton.addEventListener('click', () => {
      if (!calendrier.hidden) {
        fermerCalendriersDate();
        return;
      }
      ouvrirCalendrierDate(champ, calendrier, bouton, elements.dateMin, elements.dateMax);
    });
  }
  document.addEventListener('click', (event) => {
    const calendrierOuvert = document.querySelector('.calendrier-personnalise:not([hidden])');
    if (!(event.target instanceof Element) || !calendrierOuvert ||
        !calendrierOuvert.closest('.date-saisie').contains(event.target)) {
      fermerCalendriersDate();
    }
  });
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') fermerCalendriersDate();
  });

  // — Navigation
  for (const bouton of document.querySelectorAll('nav button')) {
    bouton.addEventListener('click', () => {
      if (bouton.dataset.onglet === 'saisir') origineSaisieTicket = 'saisir';
      afficherOnglet(bouton.dataset.onglet);
    });
  }
  $('bouton-saisir').addEventListener('click', () => {
    origineSaisieTicket = document.body.dataset.ecran;
    afficherOnglet('saisir');
  });
  $('bouton-changer-mode').addEventListener('click', (e) => afficherMode(e.currentTarget.dataset.cible));
  $('bouton-initialisation-bilan').addEventListener('click', () => {
    afficherOnglet('reglages-initialisation');
  });
  for (const bouton of document.querySelectorAll('.accueil [data-mode]')) {
    bouton.addEventListener('click', () => afficherMode(bouton.dataset.mode));
  }
  $('bouton-reglages').addEventListener('click', () => {
    const nom = ONGLET_REGLAGES.has(
      document.body.dataset.ecran.replace(/^onglet-/, '')
    ) ? (ongletAvantReglages || prefAccueil()) : 'reglages';
    afficherOnglet(nom);
  });
  for (const bouton of document.querySelectorAll('[data-ecran-reglages]')) {
    bouton.addEventListener('click', () => afficherOnglet(bouton.dataset.ecranReglages));
  }
  for (const bouton of document.querySelectorAll('[data-retour-reglages]')) {
    bouton.addEventListener('click', () => afficherOnglet('reglages'));
  }

  $('bouton-annuler-edition-categorie-label').addEventListener('click', () => {
    afficherOnglet(editionCategorieLabel && editionCategorieLabel.type === 'label'
      ? 'reglages-labels' : 'reglages-categories');
  });
  $('form-edition-categorie-label').addEventListener('submit', (e) => {
    e.preventDefault();
    if (!editionCategorieLabel) return;
    const { type, objet, couleur } = editionCategorieLabel;
    const nom = $('champ-edition-nom').value.trim();
    if (!nom) return;
    const collection = type === 'categorie' ? categories : categories.concat(labels);
    if (collection.some((x) => x !== objet && normaliser(x.nom) === normaliser(nom))) {
      alert(type === 'categorie' ? 'Une catégorie porte déjà ce nom.' : 'Ce nom est déjà utilisé.');
      return;
    }
    objet.nom = nom;
    objet.couleur = couleur;
    if (type === 'categorie') objet.suiviEvolution = $('champ-edition-suivi').checked;
    sauvegarder();
    peuplerSelectCategories();
    rendreChips();
    afficherOnglet(type === 'label' ? 'reglages-labels' : 'reglages-categories');
  });

  // — Saisie
  $('form-depense').addEventListener('submit', (e) => {
    e.preventDefault(); // on gère nous-mêmes l'envoi (pas de reload de page)
    const centimes = parseMontant($('champ-montant').value);
    if (centimes === null) { alert('Saisis un montant valide (ex. 12,50).'); return; }
    const type = editionEnCours ? editionType : $('select-type-operation').value;
    const categorieId = $('champ-categorie').value;
    if (!categorieId) { alert('Choisis une catégorie.'); return; }
    const date = dateDepuisAffichage($('champ-date').value);
    if (!date) {
      alert('Saisis une date valide au format JJ/MM/AAAA.');
      return;
    }
    const note = $('champ-note').value.trim();
    const collection = type === 'revenu' ? revenus : depenses;

    if (editionEnCours) {
      const operation = collection.find((x) => x.id === editionEnCours);
      if (operation) {
        operation.date = date;
        operation.montant = centimes;
        operation.categorieId = categorieId;
        operation.note = note;
        if (type === 'depense') operation.labels = [...new Set(labelsOperation)];
      }
      sauvegarder();
      afficherTotalMois();
      terminerEdition(false);
      afficherOnglet('historique');
    } else {
      collection.push({
        id: nouvelId(), date, montant: centimes,
        categorieId, note, source: 'manuelle', creeLe: new Date().toISOString(),
      });
      sauvegarder();
      if (type === 'depense') categorieChoisie = categorieId;
      afficherTotalMois();
      terminerEdition(false);
      rendreChips();
      afficherOnglet(origineSaisieTicket === 'saisir'
        ? 'historique'
        : origineSaisieTicket);
    }
  });
  $('select-type-operation').addEventListener('change', function () {
    mettreAJourFormulaireType(this.value);
  });
  $('bouton-annuler').addEventListener('click', annulerModificationOperation);
  $('bouton-operation-retour').addEventListener('click', () => afficherOnglet('historique'));
  $('bouton-operation-modifier').addEventListener('click', () => {
    modifierOperation(ficheOperation.id, ficheOperation.type);
  });
  $('bouton-operation-supprimer').addEventListener('click', () => {
    const { id, type } = ficheOperation;
    supprimerOperation(id, type);
    if (!(type === 'revenu' ? revenus : depenses).some((x) => x.id === id)) afficherOnglet('historique');
  });
  $('bouton-abandonner-saisie').addEventListener('click', () => afficherOnglet(origineSaisieTicket));

  // — Historique : la recherche refiltre à chaque frappe.
  $('champ-recherche').addEventListener('input', rendreHistorique);
  $('form-ajout-course').addEventListener('submit', (e) => {
    e.preventDefault();
    const libelle = $('champ-produit-course').value.trim();
    if (!libelle) return;
    listeCourses.push({
      id: nouvelId(),
      libelle,
      quantite: $('champ-quantite-course').value.trim(),
      achete: false,
    });
    sauvegarder();
    $('champ-produit-course').value = '';
    $('champ-quantite-course').value = '1';
    rendreListeCourses();
    $('champ-produit-course').focus();
  });

  // — Réglages : formulaire d'ajout de catégorie
  $('select-pref-accueil').value = prefAccueil();
  $('select-pref-accueil').addEventListener('change', function () {
    localStorage.setItem(CLE_PREF_ACCUEIL, this.value);
  });
  $('select-horizon-projection').value = String(horizonProjection);
  $('select-horizon-projection').addEventListener('change', function () {
    const valeur = Number(this.value);
    if (!Number.isInteger(valeur) || valeur < 1 || valeur > 12) {
      alert('L’horizon doit être compris entre 1 et 12 mois.');
      this.value = String(horizonProjection);
      return;
    }
    horizonProjection = valeur;
    sauvegarder();
    rendreProjection();
  });
  $('bouton-enregistrer-solde').addEventListener('click', () => {
    if (soldeInitialVerrouille) return;
    const montantCentimes = parseMontant($('champ-solde-initial').value);
    if (montantCentimes === null) {
      alert('Saisis un solde valide.');
      return;
    }
    const dateSaisie = dateDepuisAffichage($('champ-date-solde-initial').value);
    if (!dateSaisie || dateSaisie > dateLocale()) {
      alert('Saisis une date valide au format JJ/MM/AAAA, au plus tard aujourd’hui.');
      return;
    }
    soldeInitial = montantCentimes;
    dateSoldeInitial = dateSaisie;
    soldeInitialVerrouille = true;
    sauvegarder();
    mettreAJourFormulaireSoldeInitial();
    rendreProjection();
  });
  $('bouton-modifier-solde').addEventListener('click', () => {
    if (!soldeInitialVerrouille) return;
    if (!confirm('Le solde de départ est verrouillé. Veux-tu exceptionnellement le modifier ?')) return;
    soldeInitialVerrouille = false;
    sauvegarder();
    mettreAJourFormulaireSoldeInitial();
  });
  $('champ-import-bancaire').addEventListener('change', function () {
    const fichier = this.files[0];
    if (fichier) importerCSVBanque(fichier);
    this.value = '';
  });
  const couleursCreation = {};
  for (const type of ['categorie', 'label']) {
    const formulaire = $('form-' + type);
    const bouton = $('bouton-ajouter-' + type);
    bouton.addEventListener('click', () => {
      formulaire.reset();
      const collection = type === 'categorie' ? categories : labels;
      const palette = type === 'categorie' ? PALETTE_CATEGORIES : PALETTE_LABELS;
      couleursCreation[type] = palette[collection.length % palette.length];
      $('selecteur-couleur-' + type).replaceChildren(creerSelecteurCouleur(
        couleursCreation[type],
        (couleur) => { couleursCreation[type] = couleur; },
        type === 'categorie' ? 'la catégorie' : 'le label'
      ));
      formulaire.hidden = false;
      bouton.setAttribute('aria-expanded', 'true');
      $('champ-nom-' + type).focus();
    });
    $('bouton-annuler-' + type).addEventListener('click', () => {
      formulaire.reset();
      formulaire.hidden = true;
      bouton.setAttribute('aria-expanded', 'false');
    });
  }
  $('form-categorie').addEventListener('submit', (e) => {
    e.preventDefault();
    const nom = $('champ-nom-categorie').value.trim();
    if (!nom) return;
    const doublon = categories.some((c) => normaliser(c.nom) === normaliser(nom));
    if (doublon) { alert('Une catégorie porte déjà ce nom.'); return; }
    categories.push({
      id: nouvelId(),
      nom,
      couleur: couleursCreation.categorie,
      archivee: false,
      suiviEvolution: $('champ-suivi-categorie').checked,
    });

    sauvegarder();
    $('bouton-annuler-categorie').click();
    peuplerSelectCategories();
    rendreChips();
    rendreReglages();
  });

  $('form-categorie-revenu').addEventListener('submit', (e) => {
    e.preventDefault();
    const nom = $('champ-nom-categorie-revenu').value.trim();
    if (!nom) return;
    if (categoriesRevenus.some((c) => normaliser(c.nom) === normaliser(nom))) {
      alert('Une catégorie de revenu porte déjà ce nom.');
      return;
    }
    categoriesRevenus.push({ id: nouvelId(), nom, archivee: false });
    $('champ-nom-categorie-revenu').value = '';
    sauvegarder();
    rafraichirTout();
  });

  for (const bouton of document.querySelectorAll('[data-ajout-abonnement]')) {
    bouton.addEventListener('click', () => ouvrirFormulaireAbonnement(bouton.dataset.ajoutAbonnement));
  }
  $('select-frequence-abonnement').addEventListener('change', mettreAJourChoixFrequence);
  $('select-jour-mois').addEventListener('change', mettreAJourChoixFrequence);
  $('select-mois-annee').addEventListener('change', mettreAJourJourAnnuel);
  $('form-abonnement').addEventListener('submit', (e) => {
    e.preventDefault();
    const nom = $('champ-nom-abonnement').value.trim();
    const montant = parseMontant($('champ-montant-abonnement').value);
    const type = typeAbonnementEnCours;
    const categorieId = $('select-categorie-abonnement').value;
    if (!nom || montant === null || !categorieId) {
      alert('Complète tous les champs du récurrent.');
      return;
    }
    const recurrent = editionAbonnement
      ? abonnements.find((abonnement) => abonnement.id === editionAbonnement && abonnement.type === type)
      : null;
    if (editionAbonnement && !recurrent) {
      alert('Ce récurrent n’existe plus. Annule la modification et réessaie.');
      return;
    }
    const categorie = categorieOperation(type, categorieId);
    if (!categorie || (categorie.archivee && (!recurrent || recurrent.categorieId !== categorieId))) {
      alert('Choisis une catégorie disponible.');
      return;
    }
    const regle = regleFormulaireAbonnement();
    if (regle.frequence === 'annuelle' &&
        regle.jourMois > new Date(2024, regle.moisAnnee + 1, 0).getDate()) {
      alert('Choisis un jour valide pour ce mois.');
      return;
    }
    if (recurrent) {
      const regleModifiee = JSON.stringify(regle) !== JSON.stringify(regleAbonnement(recurrent));
      const prochaineDate = regleModifiee ? prochaineDateAbonnement(regle) : recurrent.prochaineDate;
      delete recurrent.jourMois;
      delete recurrent.moisAnnee;
      delete recurrent.jourFinMois;
      delete recurrent.jourSemaine;
      Object.assign(recurrent, {
        nom, montant, type, categorieId, ...regle, prochaineDate,
      });
    } else {
      abonnements.push({
        id: nouvelId(), nom, montant, type, categorieId, ...regle,
        prochaineDate: prochaineDateAbonnement(regle),
        archivee: false, creeLe: new Date().toISOString(),
      });
    }
    sauvegarder();
    annulerEditionAbonnement();
    rafraichirTout();
  });
  $('bouton-annuler-edition-abonnement').addEventListener('click', annulerEditionAbonnement);

  // — Labels
  $('form-label').addEventListener('submit', (e) => {
    e.preventDefault();
    const nom = $('champ-nom-label').value.trim();
    if (!nom) return;
    if (labels.concat(categories).some((x) => normaliser(x.nom) === normaliser(nom))) {
      alert('Une catégorie ou un label porte déjà ce nom.');
      return;
    }
    labels.push({
      id: nouvelId(), nom,
      couleur: couleursCreation.label,
      archivee: false,
    });
    sauvegarder();
    $('bouton-annuler-label').click();
    rendreListeLabels();
  });

  // — Sauvegarde / restauration
  $('bouton-export-json').addEventListener('click', exporterJSON);
  $('bouton-export-csv').addEventListener('click', exporterCSV);
  $('champ-import').addEventListener('change', function () {
    const fichier = this.files[0];
    if (fichier) importerJSON(fichier);
    this.value = ''; // permet de réimporter le même fichier ensuite
  });
  $('bouton-reinit').addEventListener('click', () => {
    if (!confirm('Effacer TOUTES les données de ce navigateur ?')) return;
    if (!confirm('Dernière confirmation : cette action est irréversible (sauf export préalable).')) return;
    localStorage.removeItem(CLE_SAUVEGARDE);
    localStorage.removeItem(CLE_SAUVEGARDE_PRECEDENTE);
    localStorage.removeItem(CLE_DERNIER_EXPORT);
    sauvegardePrecedenteConnue = null;
    chargerDepuisStockage();
    categorieChoisie = null;
    rafraichirTout();
    terminerEdition(false);
  });

  // — Bilan : sélecteur de période
  for (const bouton of document.querySelectorAll('#segmente-periode button')) {
    bouton.addEventListener('click', () => {
      bilanMode = bouton.dataset.mode;
      for (const autre of document.querySelectorAll('#segmente-periode button')) {
        autre.classList.toggle('actif', autre === bouton);
      }
      rendreBilan();
    });
  }
  $('select-bilan-mois').addEventListener('change', function () {
    bilanMois = this.value; rendreBilan();
  });
  $('select-bilan-dimension').addEventListener('change', function () {
    bilanDimension = this.value;
    rendreBilan();
  });
  $('bilan-contenu').addEventListener('change', (e) => {
    if (e.target.id === 'select-evolution-perimetre') {
      bilanPerimetre = e.target.value;
      rendreBilan();
    }
    if (e.target.id === 'select-evolution-duree') {
      bilanEvolutionDuree = e.target.value;
      rendreBilan();
    }
  });
  $('select-bilan-debut').addEventListener('change', function () {
    bilanMoisDeb = this.value;
    if (bilanMoisDeb > bilanMoisFin) bilanMoisFin = bilanMoisDeb; // jamais à l'envers
    rendreBilan();
  });
  $('select-bilan-fin').addEventListener('change', function () {
    bilanMoisFin = this.value;
    if (bilanMoisFin < bilanMoisDeb) bilanMoisDeb = bilanMoisFin;
    rendreBilan();
  });

  // — Préférences : mois calendaire / glissant
  $('select-pref-mois').value = prefMois();
  $('select-pref-mois').addEventListener('change', function () {
    localStorage.setItem(CLE_PREF_MOIS, this.value);
    afficherTotalMois();
    rendreBilan();
  });

  // — Outils de test (À RETIRER en version finale)
  $('bouton-jeu-test').addEventListener('click', installerJeuDeTest);
  $('bouton-purge-test').addEventListener('click', purgerDonneesTest);

  // — Simulation ticket (V2) : création, consultation, édition
  $('bouton-simu-ticket').addEventListener('click', ouvrirTicketSimule);
  $('bouton-simu-abandonner').addEventListener('click', retourTicket);
  $('simu-picker-fermer').addEventListener('click', fermerPicker);
  $('bouton-simu-valider').addEventListener('click', validerTicketSimule);
  $('bouton-simu-modifier').addEventListener('click', () => {
    simuMode = 'edition';
    simuEtatInitial = JSON.stringify({
      lignes: simuLignes, labels: simuLabels, magasin: simuMagasin, date: simuDate,
    });
    rendreSimulation();
  });
  $('champ-simu-magasin').addEventListener('change', function () {
    simuMagasin = this.value.trim();
    rendreSimulation();
  });
  $('champ-simu-date').addEventListener('change', function () {
    simuDate = this.value;
    rendreSimulation();
  });
  $('simu-aide-fermer').addEventListener('click', () => {
    localStorage.setItem(CLE_AIDE_TICKET, '1');
    simuAideVisible = false;
    $('simu-aide').hidden = true;
  });
  $('bouton-simu-supprimer').addEventListener('click', () => supprimerTicket(simuTicketEnEdition));

  // — Premier remplissage de l'écran
  chargerDepuisStockage();
  enregistrerEcheancesArrivees();
  mettreAJourFormulaireSoldeInitial();
  $('select-horizon-projection').value = String(horizonProjection);
  for (let mois = 0; mois < 12; mois++) {
    const nom = new Date(2024, mois, 1).toLocaleDateString('fr-FR', { month: 'long' });
    $('select-mois-annee').appendChild(new Option(nom, String(mois)));
  }
  remplirCategoriesAbonnement('depense');
  mettreAJourFormulaireType('depense', categorieChoisie);
  rendreChips();
  $('champ-date').value = datePourAffichage(dateLocale());
  afficherTotalMois();
  rendreHistorique();
  rendreBilan();
  rendreProjection();
  rendreReglages();
  rendreInfoExport();
  rendreListeLabels();
  afficherOnglet(prefAccueil());
  const actualiserJour = () => {
    if (enregistrerEcheancesArrivees()) rafraichirTout();
  };
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) actualiserJour();
  });
  const programmerActualisation = () => {
    const demain = new Date();
    demain.setHours(24, 0, 0, 100);
    setTimeout(() => {
      actualiserJour();
      programmerActualisation();
    }, demain.getTime() - Date.now());
  };
  programmerActualisation();
}

demarrer();
