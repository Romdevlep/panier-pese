# Todo-list de fin de prototypage

Dernière relecture : 1er décembre 2026.

## Verdict

Le prototype est cohérent visuellement et les principaux parcours fonctionnent.
Avant de considérer l’étape C comme terminée, il reste des points à sécuriser
autour de la persistance, des montants, des imports/exports et des données de
test.

## Priorité haute

### Persistance

- [x] Remplacer les écritures `localStorage` successives par un stockage atomique.
- [x] Gérer les erreurs de quota ou d'écriture sans laisser des données
      partiellement enregistrées.
- [x] Conserver une sauvegarde précédente ou afficher clairement l'échec.
- [x] Prévoir une enveloppe de données versionnée pour les migrations.
- [x] Valider la forme des données chargées, pas seulement la syntaxe JSON.

Point concerné : `sauvegarder()` et `chargerDepuisStockage()` dans `app.js`.

### Montants

- [x] Exiger un montant strictement positif.
- [x] Centraliser la conversion en centimes entiers.
- [x] Refuser les valeurs trop grandes et les nombres non sûrs.
- [x] Appliquer la même validation aux dépenses, revenus, récurrents, solde
      initial et imports.
- [x] Ajouter des tests sur les montants limites et les décimales.

Point concerné : `parseMontant()` dans `app.js`.

### Export CSV

- [x] Échapper correctement les guillemets et retours à la ligne.
- [x] Échapper les séparateurs présents dans toutes les colonnes.
- [x] Protéger les cellules contre les formules Excel commençant par
      `=`, `+`, `-`, `@` ou une tabulation.
- [x] Tester un round-trip avec accents, point-virgules, guillemets et notes
      multilignes.

Point concerné : `exporterCSV()` dans `app.js`.

## Priorité importante

### Données simulées et données de test

- [x] Ne plus marquer automatiquement un ticket simulé manuellement avec
      `source: 'test'`.
- [x] Distinguer « simulation », « donnée de démonstration » et « vraie donnée ».
- [x] Éviter qu'un ticket créé par l'utilisateur soit supprimé par « Retirer les
      données de test ».

Point concerné : `validerTicketSimule()` dans `app.js`.
Les nouveaux tickets simulés utilisent `source: 'simulation'`, les données
générées utilisent `source: 'demo'`, et les tickets modifiés deviennent
`source: 'manuelle'`. Les anciens tickets `source: 'test'` sont conservés au
nettoyage, car l'ancien code attribuait cette provenance aux tickets simulés
par l'utilisateur aussi bien qu'aux tickets de démonstration.

### Import JSON

- [x] Valider les références entre dépenses, tickets, catégories et labels.
- [x] Vérifier que le total d'un ticket correspond à ses lignes catégorisées.
- [x] Détecter les tickets sans dépenses associées et les dépenses orphelines.
- [x] Produire un rapport clair des éléments rejetés ou incohérents.
- [x] Garantir un round-trip fidèle : export, effacement, import.

Point concerné : `importerJSON()` dans `app.js`.

### Tickets

- [x] Afficher la date et le montant total dans la fiche ticket.
- [x] Afficher le total catégorisé et le total non catégorisé.
- [x] Permettre de modifier le magasin et la date d'un ticket.
- [ ] Permettre plusieurs photos rapprochées à l'avenir.
- [ ] Détecter les lignes qui se chevauchent entre deux photos.
- [x] Ne pas supprimer automatiquement les doublons ambigus.

Points concernés : `ouvrirFicheTicket()`, `rendreSimulation()` et
`validerTicketSimule()` dans `app.js`.
Les photos et leur détection de chevauchement restent en attente de la
fonctionnalité de capture/OCR ; le modèle courant ne contient pas de photos.

### Historique

- [x] Rechercher également dans les lignes des tickets.
- [x] Inclure les catégories, labels et notes dans cette recherche.
- [x] Ajouter une indication « À venir » aux tickets futurs.

Point concerné : `rendreHistorique()` dans `app.js`.

### Évolution et répartition

- [x] Décider définitivement si le filtre des catégories non suivies doit
      concerner uniquement l'évolution ou également la répartition.
- [x] Conserver une définition unique, documentée, de l'option « Catégories non
      suivies ».
- [x] Vérifier que le choix d'une période n'altère pas les options d'évolution
      disponibles.
- [x] Documenter les comportements attendus pour les catégories archivées.

Décision : « Catégories non suivies » filtre uniquement la courbe d'évolution ;
la répartition détaille toujours toutes les catégories. Les options de la courbe
dépendent du catalogue et du réglage « Suivie », jamais de la période affichée.
Une catégorie archivée reste dans l'historique et les répartitions ; elle reste
également disponible dans l'évolution si elle est suivie, avec la mention
« archivée », mais n'est plus proposée pour une nouvelle saisie.

## Nettoyage du code

- [x] Supprimer ou remplacer la fonction `montrerToast()` devenue volontairement
      inactive.
- [x] Supprimer les appels inutiles laissés depuis l'ancien système de toasts.
- [x] Revoir les noms de variables mélangeant `solde`, `balance`, `revenu` et
      `rentrée`.
- [x] Garder le terme `abonnement` uniquement dans le modèle interne si
      l'interface continue d'afficher « Récurrent ».
- [x] Vérifier que les constantes et textes liés aux tests sont clairement
      isolés du fonctionnement utilisateur.

## Stratégie de réorganisation

### Avant de terminer la phase C

- [x] Réaliser une relecture légère sans grande refactorisation.
- [x] Renommer les variables ou fonctions dont le rôle est ambigu.
- [x] Supprimer le code mort et les branches temporaires devenues inutiles.
- [x] Extraire seulement les petits calculs et helpers vraiment réutilisés.
- [x] Ajouter des commentaires pédagogiques sur les notions déjà stabilisées.
- [x] Éviter de déplacer massivement du code tant que le stockage et les tickets
      évoluent encore.
- [x] Faire accompagner chaque nettoyage important par un test de non-régression.

Relecture effectuée sans déplacement de modules. Les wrappers non utilisés ont
été supprimés, `bornesMoisGlissant()` corrige un nom ambigu/mal orthographié,
et les calculs stables de solde, périodes, évolution, récurrences, projection,
navigation, import et tickets reçoivent des commentaires d'intention. Aucun
nouveau helper de calcul n'était justifié par un usage réellement partagé.

### Pendant la phase D

- [ ] Réorganiser en profondeur après stabilisation du schéma de données.
- [ ] Séparer les modèles métier, le stockage, les calculs, la navigation et
      l'interface.
- [ ] Transformer les calculs indépendants du DOM en fonctions pures testables.
- [ ] Regrouper les règles liées aux tickets, opérations, récurrents et
      projections dans des modules distincts.
- [ ] Commenter en détail les interfaces et responsabilités stabilisées.

### Ordre recommandé

1. Stabiliser les comportements de l'étape C.
2. Ajouter les tests indispensables.
3. Effectuer la relecture pédagogique et les petits nettoyages.
4. Migrer vers la structure modulaire de la phase D.
5. Commenter en détail les contrats et flux devenus stables.

## Accessibilité

- [ ] Remplacer les `div` cliquables par de vrais boutons ou les rendre
      actionnables au clavier.
- [ ] Permettre Enter et Espace sur les lignes interactives.
- [ ] Ajouter des libellés accessibles à toutes les actions représentées par une
      icône.
- [ ] Exposer les états actifs avec `aria-pressed` ou `aria-selected`.
- [ ] Déplacer le focus vers le titre ou la première action après navigation.
- [ ] Vérifier les contrastes de couleurs des catégories et labels.
- [ ] Augmenter les petites zones tactiles vers 44 × 44 px.
- [ ] Ajouter la prise en charge de `prefers-reduced-motion`.
- [ ] Vérifier la lisibilité des graphiques sur les longues périodes.

## Harmonisation du vocabulaire

Termes retenus :

- **Revenus** : argent reçu.
- **Dépenses** : argent dépensé.
- **Balance** : revenus moins dépenses sur une période.
- **Solde** : montant cumulé disponible à une date donnée.
- **Récurrent** : libellé utilisateur pour un abonnement.
- **Suivie** : catégorie proposée dans l'évolution.

Décisions retenues :

- [x] Remplacer « Acheter » par « Pris » ou « Marquer comme pris » dans la liste
      de courses, puisqu'aucune dépense n'est créée par cette action.
- [x] Mettre `README.md` et `CAHIER-DES-CHARGES.md` en accord avec le fait que les
      labels sont désormais toujours suivis.
- [x] Vérifier que la notion de « revenus » remplace partout l'ancienne notion
      de « rentrées ».

## Tests à conserver pour la phase D

- [x] Montants positifs, décimales, centimes et entiers sûrs.
- [x] Dates locales, fin de mois, 29 février, changement d'année.
- [x] Bilan calendaire, glissant et plage personnalisée.
- [x] Plage inversée normalisée automatiquement.
- [x] « Depuis le début » avec et sans solde initial verrouillé.
- [x] Opération future exclue du réalisé et incluse une seule fois en projection.
- [x] Récurrent rattrapé une seule fois et règles mensuelles/hebdomadaires.
- [ ] Modification et suppression de ticket sans doublon ni dépense orpheline.
- [x] Catégorie désactivée regroupée dans « Catégories non suivies ».
- [x] Label toujours suivi.
- [x] Export/import JSON à l'identique.
- [x] CSV avec caractères spéciaux et protection contre les formules.
- [x] Import corrompu, incomplet ou contenant des références invalides.
- [x] Navigation : saisie, abandon, retour à l'écran précédent.
- [ ] Parcours clavier complet.

La modification de ticket est testée ; sa suppression ne l'est pas encore, car
son code vit dans un gestionnaire d'événement de `demarrer()`. Elle deviendra
testable lorsqu'elle sera extraite en fonction pendant la phase D. Le parcours
clavier dépend des travaux d'accessibilité, non réalisés.

## Préparation de la phase D

- [ ] Centraliser le schéma des données et ses migrations.
- [ ] Séparer les calculs purs du rendu DOM pour les rendre facilement testables.
- [ ] Passer à IndexedDB/Dexie avec transactions.
- [ ] Modéliser clairement les invariants entre ticket, lignes et dépenses.
- [x] Ajouter une convention de versionnement des sauvegardes.
- [ ] Prévoir la gestion des imports interrompus et des fichiers volumineux.
- [ ] Prévoir la conservation d'une sauvegarde antérieure avant toute migration.
- [x] Éviter de mélanger provenance technique, données de test et données simulées.

## Zones à commenter pour apprendre le code

Le commentaire exhaustif ne sera pas fait dès maintenant : plusieurs flux,
notamment la persistance et les tickets, vont encore changer pendant la
transition vers la phase D. Les explications seront ajoutées progressivement
aux concepts stabilisés afin d'éviter d'entretenir des commentaires obsolètes.

Ces fonctions mériteront des commentaires pédagogiques détaillés :

1. `chargerDepuisStockage()` : chargement, validation et migration.
2. `sauvegarder()` : persistance et atomicité.
3. `soldeActuel()` : calcul du solde depuis une date de référence.
4. `bornesBilan()` : définition des périodes.
5. `totalMoisEvolution()` : logique d'agrégation par catégorie ou label.
6. `validerTicketSimule()` : transformation d'un ticket détaillé en dépenses.
7. `enregistrerEcheancesArrivees()` : rattrapage idempotent des récurrents.
8. `construireCarteProjection()` : frontière entre réalisé et prévisionnel.
9. `importerJSON()` : validation structurelle puis référentielle.
10. `afficherOnglet()` : navigation et écran d'origine.
11. `retourTicket()` : retour depuis consultation ou modification.
12. `annulerModificationOperation()` : annulation sans altérer les données.

## État de la dernière vérification

- La persistance, la validation des montants et l'export CSV de priorité haute
  ainsi que les éléments applicables de priorité importante sont implémentés et
  couverts par des tests ciblés.
- Le nettoyage ciblé a retiré le toast inactif et ses appels, harmonisé les
  libellés de courses/récurrents et couvert le parcours de liste de courses.
- Les tests de montants, de récurrence, de labels suivis, d'export CSV et de
  versionnement des sauvegardes sont présents dans la suite.
- La gestion des photos et du chevauchement de lignes reste reportée jusqu'à
  l'arrivée de la capture/OCR.
- Les tests des dates, périodes du bilan, projection, import/export JSON,
  imports corrompus et navigation sont dans `tests/prerequis-phase-d.test.js`.
- Vérifications : 43 tests Node.js, syntaxe JavaScript et hash de cache `app.js`
  dans `index.html`. Sous Windows avec `core.autocrlf`, le test du hash ne passe
  que si `app.js` est lu avec des fins de ligne LF.
