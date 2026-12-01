# Guide de lecture JavaScript pour `app.js`

Ce guide s'adresse à un développeur qui connaît la programmation mais pas
JavaScript. Chaque point renvoie à des exemples réels de `app.js` (numéros de
ligne indicatifs, ils évoluent avec le fichier).

## 1. Structure générale

- **Un seul fichier, aucun module** : toutes les fonctions et variables
  `let`/`const` du niveau supérieur partagent le même espace global du script.
  L'ordre compte pour les `const`/`let` (initialisés au moment où la ligne est
  exécutée), pas pour les `function` (remontées en haut du fichier : *hoisting*).
- **Point d'entrée** : `demarrer()` est appelé tout à la fin du fichier
  (`demarrer();`). Les tests retirent cette ligne pour charger le fichier sans
  lancer l'interface.
- **Pas de framework** : le HTML est lu et modifié directement via le DOM
  (`document.getElementById`, `createElement`, `addEventListener`).
  Le raccourci `const $ = (id) => document.getElementById(id);` (ligne 9) est
  utilisé partout : `$('champ-montant')` désigne l'élément ayant cet `id`.

## 2. Déclarations de variables

| Mot-clé | Sens |
| --- | --- |
| `const x = …` | Liaison non réassignable. **L'objet ou le tableau pointé reste modifiable** (`const t = []; t.push(1)` est valide). |
| `let x = …` | Variable réassignable, portée limitée au bloc `{ … }`. |
| `var` | Ancienne forme à portée de fonction ; non utilisée ici. |

## 3. Fonctions fléchées et closures

```js
const $ = (id) => document.getElementById(id);
.reduce((somme, d) => somme + d.montant, 0)
```

- `(a, b) => expression` est une fonction anonyme ; l'expression est renvoyée
  implicitement. Avec accolades `=> { … }`, il faut écrire `return`.
- Une fonction **capture les variables de son contexte** (*closure*) : un
  callback passé à `.map` ou `addEventListener` peut lire des variables
  locales de la fonction qui l'a créé, même après que celle-ci a terminé.
- L'application en compte environ 280 : surtout des callbacks de tableau et
  de gestionnaires d'événements.

## 4. Tableaux : méthodes fonctionnelles

Les tableaux n'ont pas de boucle d'indice explicite ici ; on utilise :

- `.map(f)` : transforme chaque élément et renvoie un **nouveau** tableau.
- `.filter(f)` : garde les éléments pour lesquels `f` renvoie une valeur vraie.
- `.find(f)` : premier élément correspondant, ou `undefined` (ligne 398).
- `.some(f)` : vrai si au moins un élément correspond.
- `.reduce((acc, x) => …, départ)` : agrège en une valeur (totaux, lignes 348
  et 354). Ne pas oublier la valeur de départ (`0`).
- `.sort(cmp)` : **trie en place** (modifie le tableau). On copie d'abord avec
  `[...tickets].sort(…)` (ligne 916) pour ne pas altérer l'original.
  Le comparateur renvoie un nombre négatif, nul ou positif.
- `.localeCompare()` compare des chaînes ; les dates `AAAA-MM-JJ` se trient
  correctement en tant que texte.

## 5. Spread `...` et copies

```js
...depenses.map((depense) => depense.date)   // ligne 408
[...tickets]                                  // copie superficielle
```

`...` déplie les éléments d'un tableau (ou les propriétés d'un objet) à cet
endroit. Les copies sont **superficielles** : les objets internes restent
partagés avec l'original.

## 6. Valeurs « vraies » et « fausses »

- Sont fausses : `false`, `0`, `''`, `null`, `undefined`, `NaN`.
  Tout le reste est vrai, y compris `'0'`, `[]` et `{}`.
- `a || b` renvoie `a` s'il est vrai, sinon `b`. Piège : `0` et `''` sont
  écartés.
- `a ?? b` ne remplace que `null`/`undefined` (ligne 1031 :
  `compteur.get(id) ?? 0` conserve un vrai `0`).
- `a?.b` (ligne 1295) évite une erreur si `a` est `null`/`undefined` : le
  résultat est alors `undefined`.
- `===` compare sans conversion de type ; `==` convertit et est évité.

## 7. Nombres, argent et dates

- Tous les nombres sont des flottants 64 bits : `0.1 + 0.2 !== 0.3`. L'application
  stocke donc les montants en **centimes entiers**, vérifiés par
  `Number.isSafeInteger` (ligne 448), et ne formate en euros qu'à l'affichage
  (`toLocaleString('fr-FR', …)`, ligne 444).
- `String(n).padStart(2, '0')` complète à gauche (`7` → `'07'`, ligne 167).
- Les dates sont des **chaînes `AAAA-MM-JJ`** et non des objets `Date`, pour
  éviter les décalages de fuseau horaire ; elles se comparent avec `<` et `>`.
- `Date` numérote les **mois de 0 à 11** et les jours de 1 à 31. `setDate(0)`
  recule au dernier jour du mois précédent (utilisé dans `bornesMoisGlissant`).

## 8. Collections `Map` et `Set`

- `new Set([...])` : valeurs uniques, test rapide avec `.has(x)` (ligne 848).
- `new Map()` : dictionnaire clé → valeur avec `.get`, `.set`, `.has`
  (ligne 1028). `get` d'une clé absente renvoie `undefined`, d'où `?? 0`.

## 9. Objets, classes et boucles

- Objet littéral : `{ id, nom: 'x', archivee: false }`. L'écriture courte
  `{ id }` équivaut à `{ id: id }`.
- Pas de classes dans l'application : des objets simples et des fonctions.
- `for (const x of tableau)` parcourt les **valeurs** (à ne pas confondre avec
  `for…in`, qui parcourt les clés).

## 10. Navigateur : DOM, événements, stockage

- `element.hidden`, `element.dataset.xxx` (attribut `data-xxx`) et
  `setAttribute('aria-pressed', …)` pilotent l'affichage et l'accessibilité.
- `addEventListener('click', fonction)` enregistre un gestionnaire ; il n'est
  appelé qu'au moment de l'événement, pas à l'enregistrement.
- `innerHTML = ''` sert uniquement à vider un conteneur. On n'y injecte jamais
  de texte utilisateur : on crée les éléments (`createElement`) et on affecte `textContent`, qui
  échappe le contenu.
- `localStorage` ne stocke que des **chaînes** : on sérialise avec
  `JSON.stringify` et on relit avec `JSON.parse`, qui **lève une exception** si
  le texte est invalide (d'où les `try … catch`). L'écriture peut aussi échouer
  quand le quota est atteint.

## 11. Asynchrone

Une seule fonction est asynchrone : l'import JSON (`importerJSON`, ligne 2579).

```js
const donnees = JSON.parse(await fichier.text());
```

`async function` renvoie une promesse ; `await` suspend la fonction jusqu'à la
lecture du fichier sans bloquer l'interface. `await` n'est possible que dans
une fonction `async`. Les erreurs se capturent avec `try … catch`.

## 12. Texte, normalisation et CSV

- `texte.normalize('NFD')` sépare lettres et accents, puis
  `.replace(/[\u0300-\u036f]/g, '')` retire les accents (ligne 464) : la
  recherche ignore ainsi accents et casse. Un littéral `/…/g` est une
  expression régulière ; `g` remplace toutes les occurrences.
- À l'export CSV, une cellule commençant par `=`, `+`, `-` ou `@` est préfixée
  d'une apostrophe (ligne 2549) pour ne pas être interprétée comme formule par un tableur.

## 13. Tests

Les tests utilisent le module intégré `node:test` et exécutent `app.js` dans
un `vm` (bac à sable) avec de faux `document` et `localStorage`. Lancer :

```sh
node --test
```

Un test vérifie aussi que `index.html` référence `app.js?v=<12 premiers
caractères du SHA-256>` pour contourner le cache du navigateur.

## 14. Pièges à connaître en relisant

1. `.sort()` modifie le tableau d'origine.
2. `const` n'empêche pas de modifier un objet ou un tableau.
3. `||` traite `0` et `''` comme absents ; préférer `??` pour les nombres.
4. `JSON.parse` et `localStorage.setItem` peuvent lever une exception.
5. Les mois de `Date` commencent à 0.
6. Les copies avec `...` sont superficielles.
7. Les `function` sont remontées, pas les `const`/`let` (zone morte temporelle).
