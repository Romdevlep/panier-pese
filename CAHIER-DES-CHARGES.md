# Cahier des charges — Panier Pesé

_Dernière mise à jour : 2026-12-01_

## 1. Objectif

Suivre le budget global (dépenses, revenus et solde prévisionnel) tout en
catégorisant finement les achats, avec un niveau de détail que les applications
bancaires ne fournissent pas : non pas « Supermarché X : 84 € », mais alcool /
produits bruts / ultra-transformés / restaurants / fast-foods / vices… Les
cumuls servent à piloter le budget et à objectiver les habitudes, y compris
les jugements a posteriori (dépenses « évitables »).

## 2. Utilisateurs cibles (V1)

- Moi (budget).
- Ma sœur (saisie quotidienne de ses tickets, remplace aujourd'hui un suivi
  Excel manuel).

## 3. Périmètre V1

### 3.1 Saisie des opérations
Une opération est une dépense ou un revenu : montant positif,
catégorie du type correspondant, date (aujourd'hui par défaut), note
optionnelle. Une date future peut être saisie au-delà de l'horizon de projection.
Les opérations futures restent prévisionnelles et ne sont pas incluses dans
les totaux réalisés. La saisie de dépense conserve les chips des 5 catégories
les plus utilisées (fenêtre de 2 mois, tri par fréquence).

### 3.2 Catégories
Les catégories de dépenses et de revenus sont séparées. Elles peuvent être
créées, renommées, archivées et, si inutilisées, supprimées. Les catégories de
catégories de dépenses ont une couleur choisie parmi une palette de douze couleurs, ou
personnalisée via le mode avancé dans leur écran de modification. La case
« Suivie » indique si une catégorie est proposée individuellement dans
l'évolution ; les catégories non suivies sont regroupées. L'écran de
paramétrage sépare les catégories suivies et non suivies. Une opération
possède une seule catégorie.

### 3.3 Abonnements et projection
Un abonnement définit un nom, un montant, un type (dépense ou revenu), une
catégorie et une fréquence (hebdomadaire, mensuelle ou annuelle). Le jour est
choisi dans la semaine, entre le 1 et le 28 ou en fin de mois, ou avec un mois
pour une fréquence annuelle. Le 29 février est reporté au 28 les années non
bissextiles. Ses occurrences futures sont des prévisions. Le jour de l'échéance,
elle est ajoutée automatiquement à l'historique ; les échéances passées sont
rattrapées à l'ouverture de l'application. Un abonnement peut être suspendu,
repris ou supprimé ; les échéances pendant la suspension ne sont pas rattrapées.

L'horizon de projection se sélectionne sur la page Projection, de +1 à +12
mois. Il limite uniquement la projection du solde. Le solde de
départ est saisi avec sa date de référence, en fin de journée. Les opérations
enregistrées après cette date actualisent le solde courant ; le graphique part
de ce solde calculé et ajoute les revenus prévus, puis retranche les dépenses
prévues. Après enregistrement, le solde de départ et sa date sont verrouillés ;
une modification ultérieure exige un déverrouillage explicite et une nouvelle
sauvegarde les verrouille à nouveau. Les prévisions restent séparées du bilan
des opérations réalisées.

### 3.4 Tickets (saisies atomiques)
Un ticket = une saisie complète : magasin, date, et la liste des lignes
{libellé, montant, catégorie, labels}. L'historique affiche UNE ligne par
ticket (total, nombre de lignes, badges) ; un tap ouvre la fiche en lecture
seule, avec bouton « Modifier » (l'édition ne doit pas être un accident) et
bouton « Supprimer » (le ticket ET ses dépenses dérivées partent ensemble).
La validation d'un ticket produit des dépenses agrégées par catégorie
(l'entréer comptable lue par le Bilan), liées au ticket par `ticketId`.

> En V2, ce ticket sera créé par la photo + OCR : l'écran de validation
> (poignée ⠿ pour glisser une ligne, tap pour le picker) est déjà validé en
> phase C.

### 3.5 Labels
Dimension transversale aux catégories : ils répondent à « comment c'est fait ?
» et se cumulent (BIO, Évitable…). Liste FERMÉE mais modifiable comme les
catégories (ajouter, renommer, archiver — pas de suppression : les tickets y
référencent), avec le même écran de modification pour la couleur. Tous les
labels sont suivis : il n'existe pas de réglage de suivi individuel. Pose :
- sur le TICKET entier (ça vaut pour tout), ou
- sur une LIGNE du ticket (ex. le ticket n'est pas évitable, la ligne
  « paquet de chips » l'est), ou
- sur une dépense manuelle (via « Modifier »).

Représentation : badge PLEIN (blanc sur fond couleur) = posé sur tout le
ticket ; badge CONTOUR (couleur sur fond blanc) = au moins une ligne. Les
labels ne touchent JAMAIS la saisie express : ils se posent au picker du
ticket ou via « Modifier ». La mention BIO d'un libellé est détectable
automatiquement (répétition générale faite en phase C sur les tickets simulés).

### 3.6 Historique
Fusion chronologique des dépenses, revenus et tickets, un titre par mois,
recherche insensible aux accents (catégorie, note, magasin), opérations
futures signalées comme « À venir ». Toucher une dépense ou un revenu ouvre sa fiche (Modifier,
Supprimer, Retour), comme pour un ticket ; abandonner une modification
ramène à la fiche.

### 3.7 Bilan par période
Quatre modes : mois courant (défaut à l'ouverture de l'écran), un mois précis,
plage de deux mois, depuis le début. Règles :
- un mois PRÉCIS est toujours un mois calendaire ;
- le sélecteur propose toujours le mois courant ;
- « Depuis le début » commence à la date du solde de départ lorsqu'il est
  verrouillé, sinon à la première opération enregistrée ;
- les sélecteurs « un mois précis » et « entre deux mois » couvrent tous les
  mois depuis ce même début ;
- la préférence Réglages décide ce que désigne « ce mois-ci » : mois
  calendaire (défaut) ou mois glissant (même jour du mois dernier →
  aujourd'hui) ;
- cette préférence agit sur la LECTURE (total du titre + Bilan), jamais sur
  le stockage : les dépenses gardent leur date exacte ;
- l'état du sélecteur n'est pas mémorisé (retour « mois courant » à chaque
  ouverture) ;
- le libellé visible reste « Ce mois-ci » ; les dates exactes de la période
  sont affichées au-dessus du bilan ;
- répartition consultable par catégorie ou par label (les montants de labels
  peuvent se cumuler ; les dépenses sans label ne sont pas listées) ;
- total des revenus, dépenses et balance réalisés sur la période ; les
  revenus sont répartis selon leurs catégories ;
- la répartition des dépenses par catégorie regroupe les catégories non
  suivies dans une ligne unique afin de conserver 100 % du total ;
- vue de tendance en courbe sur 3, 6 ou 12 mois, ou depuis le début, toujours
  en mois calendaires et ancrée sur aujourd'hui ; filtre sur une catégorie
  suivie, sur le groupe « Catégories non suivies », ou sur un label. Le
  sélecteur suit l'ordre de la répartition ; les graphiques « depuis le début »
  n'affichent que les changements d'année dans la légende et pas de points ;
- graphique distinct de projection du solde sur l'horizon sélectionné.

### 3.8 Sauvegarde
Export/import JSON complet (catégories, dépenses, revenus, abonnements,
tickets, labels, solde de départ, date de référence, état du verrouillage et
horizon), export CSV signé (sémicolons,
virgule décimale, BOM UTF-8 — Excel FR en un double-clic), rappel de la date
de dernière sauvegarde. Rotation conseillée : garder les 5 derniers exports
datés.

### 3.9 Navigation et réglages
L'application s'ouvre par défaut sur un écran d'accueil à deux gros boutons de
même taille : « Suivre mon budget » (balance, revenus et dépenses de la période)
et « Faire mes courses » (nombre restant et aperçu des produits). L'accueil
affiche une signature et fait tourner plusieurs logos paniers entre les
chargements. Le mode courses propose une seule liste : ajout d'articles avec
quantité libre, suggestions issues des tickets précédents, validation puis
retrait groupé des seuls produits déjà validés. Un bouton ⇄ permet de passer
d'un mode à l'autre. Le mode budget propose les sous-onglets Bilan,
Projection et Historique. Les deux modes disposent du bouton « ＋ Saisir » ;
la saisie masque le changement de mode et revient à l'écran d'origine après
validation. Une alerte est affichée dans le bilan tant que le solde initial
n'est pas configuré ; les
Réglages sont accessibles depuis la roue dentée de l'en-tête. La page
d'ouverture peut être choisie parmi l'écran d'accueil, Bilan, Projection et
Historique. Les préférences comprennent
également le mois calendaire/glissant et le solde de départ daté, verrouillé
après enregistrement avec une option de déverrouillage exceptionnel. L'horizon
se sélectionne dans Projection, de +1 à +12 mois. Zone de danger : effacement
avec double confirmation.

## 4. Modèle de données

Principe structurant : **le ticket est la saisie atomique ; les dépenses
agrégées en sont la projection comptable. Les échéances d'abonnement sont des
prévisions et deviennent automatiquement des opérations à leur date.**

| Entité | Champs |
|---|---|
| Dépense / Revenu | id, date (AAAA-MM-JJ), montant positif (CENTIMES, entier), categorieId → catégorie du type correspondant, note, source, ticketId? → Ticket pour les dépenses de ticket, abonnementId? → Abonnement, creeLe |
| Catégorie de dépense | id, nom, couleur, archivée, suiviEvolution |
| Catégorie de revenu | id, nom, archivée |
| Ticket | id, magasin, date, lignes[] {id, libellé, montants (centimes), categorieId?, labels[]}, labels[], source, creeLe |
| Article de liste de courses | id, libellé, quantité (texte libre), acheté |
| Label | id, nom, couleur, archivé |
| Abonnement | id, nom, type, montant (centimes), categorieId, fréquence, prochaineDate, jourMois ou jourFinMois, moisAnnee, archivé |
| Préférences budgétaires | solde actuel de départ (centimes), horizon (1–12 mois) |

Invariants :
- montants positifs en centimes entiers (jamais de flottant en base) ; le
  signe est déterminé par le type d'opération ;
- dates en chaînes AAAA-MM-JJ (comparables comme du texte — c'est ce qui
  fait fonctionner tous les filtres de période), affichées JJ/MM/AAAA dans
  les champs de saisie ;
- les opérations futures et échéances projetées n'entrent pas dans les totaux
  réalisés ;
- pas de clé étrangère bloquante : une référence orpheline s'affiche
  « (catégorie supprimée) », sans crash ;
- `source` distingue l'origine (`manuelle`, `abonnement`, `simulation` ou
  `demo`) ; `test` est conservé pour les anciens enregistrements,
  `ticketId` distingue l'entrée dans un ticket et `abonnementId` rattache une
  échéance enregistrée à son abonnement.

Clés isolées : préférence de mois, page d'accueil, aide ticket déjà affichée,
revenus, catégories de revenus, abonnements, solde de départ et sa date,
verrouillage du solde, horizon de projection, liste de courses et date du dernier export.

## 5. Non-objectifs V1 (écrits noir sur blanc)

- ❌ Photo de ticket et OCR — en V2, c'est le mode d'entrée PRINCIPAL ; la
  saisie manuelle devient l'écran de correction et le repli (ticket illisible,
  achat en ligne, médecin…). Les 4 semaines de test terrain se feront sur la
  version photo-first.
- ❌ Scan de code-barres, catalogue produits, Open Food Facts, classification NOVA
- ❌ Connexion bancaire ou import de relevés
- ❌ Comptes utilisateurs, synchronisation serveur, multi-appareil
- ❌ Budgets par catégorie avec alertes

## 6. Feuille de route V2+

1. **Photo du ticket + OCR ligne à ligne** (Tesseract.js local), branché sur
   l'écran de validation déjà construit ; détection auto du label BIO dans
   les libellés.
2. **Moteur de catégorisation** : catalogue local appris des corrections
   (libellé nettoyé → catégorie), règles de mots-clés FR pour le vrac,
   Open Food Facts + NOVA pour les produits avec EAN. Chaque correction
   manuelle devient une règle permanente.
3. **Cumuls par label** au Bilan (« combien d'Évitable ce mois ? », « part du
   BIO sur 6 mois »).
4. Import de relevés bancaires (CSV déposé volontairement) pour la vue
   « marchands » (restaurants vs fast-foods se joue sur le nom du commerçant).
5. Budgets par catégorie avec alertes.
6. PWA installable, partage de photo depuis la galerie Android.
7. **Sauvegarde vers un drive personnel** (indépendante du drive) : sur PC,
   écriture directe dans un dossier dédié surveillé par le client du drive
   (kDrive, Drive, Nextcloud…), mise à jour au démarrage et à chaque
   modification ; sur Android (source principale des données, le PC n'est
   qu'une console de lecture), écriture directe via WebDAV si le test
   CORS le permet, sinon partage manuel avec rappel. Prérequis déjà écrit :
   le champ `modifieLe` (phase D) pour la fusion « la plus récente gagne ».

## 7. Critères de succès V1

- Ma sœur tient 4 semaines de saisie photo-first sans abandonner son Excel.
- Une saisie complète en moins de 5 secondes.
- Export → effacement → réimport sans perte d'aucune ligne (dépenses,
  revenus, abonnements, tickets, labels et réglages budgétaires).

## 8. Journal des décisions (pour ne pas re-décider)

- 2026-11 : séparation ticket / dépenses agrégées (l'historique montre la
  saisie, le Bilan lit la comptabilité).
- 2026-11 : labels multi-valués à liste fermée, badge plein/contour selon
  l'implantation (ticket entier vs ≥ 1 ligne).
- 2026-11 : un mois précis = toujours calendaire ; « ce mois-ci » configurable
  calendaire/glissant, préférence de lecture uniquement.
- 2026-11 : une catégorie/label manquante se crée dans Réglages, pas à la
  volée sur l'écran de validation (geste rare, écran allégé).
- 2026-11 : les catégories n'ont plus de groupes visibles ; couleurs des
  catégories et labels réglables via une palette de douze couleurs et un mode
  avancé, et le bilan peut répartir par label.
- 2026-12 : le bilan distingue les catégories suivies des catégories non
  suivies et regroupe ces dernières ; les labels sont toujours suivis.
- 2026-12 : la navigation courses se réduit à la liste ; la saisie via « ＋ »
  revient à l'écran précédent. L'évolution propose 3, 6, 12 mois ou depuis
  le début.
- 2026-11 : montants en centimes, dates en AAAA-MM-JJ, export JSON comme
  format pivot de sauvegarde.
- 2026-11 : budget global avec catégories de revenus distinctes, solde de
  départ configurable et projection sélectionnable de +1 à +12 mois.
- 2026-11 : abonnements hebdomadaires, mensuels ou annuels ; leurs échéances
  sont prévisionnelles puis comptabilisées automatiquement à leur date.
- 2026-11 : smartphone = source principale des données (la caméra y est) ;
  le PC = console de consultation.

---

_Cadrage : application offline-first, aucune donnée transmise à un serveur ;
dépôt public sans secret. Les outils de test intégrés au prototype (jeu de
données à graine fixe avec deux dépenses unitaires, trois tickets par mois sur
six mois, six revenus mensuels de 2 000 € et récurrents,
simulation de ticket, purge ciblée `source: 'test'`) sont des instruments de
développement, à retirer en version finale._
