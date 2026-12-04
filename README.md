# Panier Pesé

Application web locale pour suivre son budget global — dépenses, revenus et
échéances récurrentes — tout en catégorisant les achats ligne par ligne depuis
les tickets de caisse.

## Le problème

Les applications bancaires catégorisent paiement par paiement : un passage au
supermarché devient « courses » sans détail. Impossible de savoir combien
représentent l'alcool, les produits bruts, les produits ultra-transformés, les
restaurants par opposition aux fast-foods… Et la seule alternative qui existe
aujourd'hui, c'est de tout ressaisir à la main ligne par ligne dans un tableur
— un travail long et fastidieux, fait chaque jour par ceux qui tiennent à ce
niveau de détail.

## La solution

- 📷 Photo du ticket de caisse, lecture **ligne à ligne** (V2)
- 🏷️ Catégorisation fine des articles : produits bruts, ultra-transformés,
  alcool, vices…
- 🧾 **Tickets** : chaque saisie est atomique — une ligne dans l'historique,
  un détail consultable (les lignes du ticket) derrière un simple tap
- 🛒 **Liste de courses** : produits et quantités libres, suggestions issues
  des tickets précédents, validation des articles pris et retrait groupé des
  seuls articles déjà validés
- 💶 **Budget global** : saisie des dépenses et des revenus, avec des
  catégories distinctes
- 🔁 **Récurrents** : échéances hebdomadaires, mensuelles ou annuelles
  projetées à l’avance et enregistrées automatiquement à leur date, avec
  rattrapage des échéances passées à l’ouverture de l’application ; les échéances
  pendant une suspension ne sont pas enregistrées lors de la reprise. Le choix
  mensuel propose des jours courants, un autre jour entre 1 et 28 et les deux
  derniers jours du mois ; le jour annuel est saisi selon le mois choisi
- 📈 **Projection du solde** : solde de départ daté et verrouillé après
  enregistrement, modifiable après déverrouillage explicite ; les opérations
  postérieures à cette date actualisent le solde courant ; horizon de +1 à +12
  mois choisi sur la page Projection
- 🏅 **Labels** : une dimension transversale aux catégories (BIO, Évitable…),
  posables sur tout le ticket ou sur une ligne — badge plein = label du ticket,
  badge contour = label présent sur au moins une ligne. Tous les labels sont
  suivis dans le bilan ; l'option « Suivie » existe uniquement pour les
  catégories
- 🎨 **Catégories et labels personnalisables** : choix parmi 12 couleurs,
  avec un mode avancé pour choisir une couleur précise dans leur écran de
  modification ; les catégories s'affichent sans groupes
- 📊 **Bilan** par période : revenus, dépenses et balance réalisés ; mois
  courant (= mois calendaire ou mois glissant, au choix), mois précis, plage
  de mois, ou depuis le début de l'historique (date du solde initial
  verrouillé, éventuellement avancée à la première opération bancaire importée,
  ou première opération si l'initialisation n'est pas faite) ;
  le bilan est structuré en deux tuiles Dépenses et Revenus. La répartition des
  dépenses se fait par catégorie ou par label, avec les catégories non suivies
  regroupées ; la courbe d'évolution se règle sur 3, 6 ou 12 mois, ou depuis
  le début
- 🧭 **Navigation et préférences** : écran d'accueil à deux gros boutons
  (« Suivre mon budget » avec la balance, les revenus et les dépenses, « Faire
  mes courses » avec le nombre de produits à acheter et un aperçu de la liste),
  signature « Achetez mieux. Suivez simplement. » et logo panier rotatif.
  Le bouton ⇄ passe d'un mode à l'autre. Le mode courses affiche uniquement la
  liste ; le mode budget propose Bilan, Projection et Historique ;
  bouton **＋ Saisir** accessible depuis les deux modes. Après validation, la
  saisie revient automatiquement à l'écran d'origine, et la barre de changement
  de mode est masquée pendant la saisie. Les
  Réglages via la roue dentée : préférences, dépenses, revenus, sauvegarde et
  zone de danger accessibles directement ; les récurrents sont séparés entre
  dépenses et revenus, et leur type est fixé par le bloc choisi. Les catégories,
  labels, catégories de revenus et l'initialisation ont des écrans séparés ;
  choix de la page d'ouverture (accueil par défaut, ou Bilan, Projection,
  Historique). Le ticket est un écran indépendant : son bouton de retour
  retrouve le parcours d'origine ; abandonner une modification revient à la
  fiche sans enregistrer. Une alerte mène vers l'initialisation lorsque le solde
  de départ n'est pas encore configuré
- 🔒 **100 % local** : les données ne quittent jamais l'appareil
- 📥 Export / import JSON complet (opérations, catégories, liste de courses,
  récurrents et réglages budgétaires) et export CSV signé pour Excel
- 🏦 Import initial d'un historique bancaire dans **Réglages → Initialisation** :
  fichier CSV à 13 colonnes, séparées par des points-virgules, avec colonnes
  « Date de comptabilisation », « Debit » et « Credit » ; encodage Windows-1252
  ou UTF-8. Le fichier est lu localement et toutes les lignes valides sont
  ajoutées dans les catégories « Import bancaire », à recatégoriser ensuite.
  Une confirmation signale les doublons potentiels et les débits différés :
  ils restent importés et marqués dans l'historique, sans garantie de détecter
  tous les doublons. Les dates futures ou lignes invalides bloquent l'import
  entier. Un nouvel import ajoute les opérations, y compris les doublons.
  Le solde de départ n'est pas modifié ; seules les opérations postérieures à
  sa date modifient le solde calculé. Choisir un solde en fin de journée
  cohérent avec cette date pour éviter de compter des opérations deux fois.

## État du projet

 🚧 Prototype en phase C — voir le [cahier des charges](CAHIER-DES-CHARGES.md)

| Phase | Contenu | Statut |
|---|---|---|
| A | Mise en place du dépôt + Pages | ✅ |
| B | Cahier des charges V1 | ✅ |
| C | Prototype (HTML/CSS/JS) : courses, dépenses, revenus, tickets simulés, récurrents, bilan et projection du solde | ✅ — relecture de fin en cours |
| D | Application complète (Vue 3 + Dexie, champ `modifieLe`) | ⏳ |
| E | Version installable (PWA) + test terrain 4 semaines | ⏳ |
| V2 | Photo + OCR du ticket, moteur de catégorisation | ⏳ |

## Questions / décisions structurantes

- **Pourquoi 100 % local ?** Simplicité d'hébergement, vie privée, et un
  argument produit : *vos données ne quittent jamais votre appareil*. Une
  sauvegarde optionnelle vers un drive personnel (WebDAV/kDrive) est prévue
  en fin de feuille de route.
- **Pourquoi un prototype avant le framework ?** Valider le modèle de données
  et l'ergonomie (écran de validation de ticket, drag & drop, picker) avant
  d'écrire le gros œuvre. Presque tout le prototype survit en phase D.
- **Comment tester ?** Ouvrir `index.html` dans un navigateur. Un jeu de test
  reproductible (2 dépenses unitaires, 18 tickets répartis sur 6 mois, revenus
  et récurrents) est disponible dans **Réglages → Zone de danger** ; les salaires
  fictifs et le récurrent associé sont fixés à 2 000 € par mois.   Pour essayer la simulation
  d'un ticket, ouvrir **＋ Saisir**, rester sur une dépense, puis cliquer sur
  **Simuler un ticket (V2)**.
  La simulation de ticket concerne les dépenses ; le bouton n’apparaît pas pour
  la saisie des revenus ni pendant la modification d’une opération.
  Pour essayer le budget global, saisir un revenu, régler le solde de départ
  dans **Réglages → Initialisation** et l’horizon dans **Projection**, puis
  ajouter un récurrent en choisissant son jour et sa fréquence. Ses prochaines
  échéances apparaissent dans **Projection** et deviennent automatiquement des
  opérations dans l’historique le jour venu. La saisie d’opérations futures
  n’est pas limitée par l’horizon de projection.

Après toute modification de `app.js`, mettre à jour le paramètre `v` de son
URL dans `index.html` avec les 12 premiers caractères de `sha256sum app.js`.
Cela évite de charger un ancien script depuis le cache. Vérifier avec
`node --test tests/ressources.test.js`.
