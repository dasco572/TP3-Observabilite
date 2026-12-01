# A3 — Captures manuelles et rejeu

Ces captures sont **à prendre par le binôme** : aucun fichier image n’a été fabriqué. Elles illustreront les preuves textuelles déjà conservées. Enregistrer les images réelles dans [preuves/a3/captures-manuelles/](../preuves/a3/captures-manuelles/). Les numéros ci-dessous renvoient aux rubriques du compte-rendu prescrites par le § 6.1 du [sujet officiel](../../documents/HAI913I_TP3_Observabilite_2026-2027.pdf).

Toutes les commandes partent de la racine du dépôt :

```bash
cd /home/dangue/Documents/TP3-Evolution/velos-tp3
```

## 1. Captures recommandées pour l’exécution déjà conservée

Ouvrir un terminal, éventuellement celui de VS Code. Montrer la commande et sa sortie, avec une taille de texte lisible. Ne pas retoucher les valeurs. Une capture d’un fichier conservé est une **lecture d’une exécution passée**, pas une nouvelle exécution.

| Fichier image proposé | Interface et commande / manipulation | Ce que cela démontre | Rubrique du rapport |
| --- | --- | --- | --- |
| `a3-01-sentinelle-deux-journaux-ok.png` | Terminal : `node resources/verifier-confidentialite.mjs --journaux journaux` ; cadrer les deux fichiers, leurs compteurs, OK et la limite Jaeger | La sentinelle vérifie réellement les deux journaux ; ne pas masquer l’absence de contrôle des spans | 4 — A3 ; 7 — Minimisation ; 8 — Preuves |
| `a3-02-sept-scenarios-http.png` | Terminal : `cat preuves/a3/execution-2026-12-01-minimisee/scenarios.log` | Les sept statuts et les durées mesurées lors de cette exécution | 4 — A3 ; 8 — Preuves |
| `a3-03-controles-fonctionnels-ok.png` | Terminal : `cat preuves/a3/execution-2026-12-01-minimisee/fonctionnel.log` ; réduire raisonnablement la taille du texte ou prendre deux images suffixées `-1`, `-2` | Absence de régression observée ; conserver la mention « 21 contrôles » et expliquer les 24 lignes OK dans la légende | 4 — A3 ; 8 — Preuves |
| `a3-04-journal-cloture-structure.png` | VS Code : ouvrir la copie du journal Locations, chercher `location.cloturee`, activer le retour à la ligne (`Alt+Z`) ; ou utiliser la commande JSON ci-dessous | Timestamp réel, événement constant, station, durée et centimes numériques ; pas de donnée d’abonné | 6 — Instrumentation ; 7 — Minimisation ; 8 — Preuves |
| `a3-05-refus-sans-cause-inventee.png` | VS Code : afficher côte à côte les copies Locations et Parc ; chercher `parc_indisponible` et `station_hors_service` | Le parc connaît sa décision ; Locations garde une catégorie plus générale, sans prétendre une panne réseau | 4 — A3 ; 6 — Instrumentation ; 8 — Preuves |
| `a3-06-tests-52-reussis.png` | Terminal : exécuter les deux commandes de résumé ci-dessous | 24 + 10 + 18 tests réussis ; conserver également les sorties intégrales | 4 — A3 ; 8 — Preuves |
| `a3-07-diff-minimisation-demarrage.png` | Terminal : `git diff -- locations/src/main/resources/application.properties parc/src/main/resources/application.properties` | Correction limitée à l’information de démarrage ; aucune modification des règles métier | 4 — A3 ; 7 — Minimisation ; 10 — Difficultés |

Les fichiers à ouvrir dans VS Code sont les copies [Locations](../preuves/a3/execution-2026-12-01-minimisee/locations.log) et [Parc](../preuves/a3/execution-2026-12-01-minimisee/parc.log). Sans identifiant de trace, la juxtaposition ne prouve pas à elle seule une causalité entre requêtes concurrentes : elle illustre ici les scénarios séquentiels connus.

Afficher une clôture en JSON indenté, sans modifier le fichier original :

```bash
node --input-type=module -e 'import fs from "node:fs"; const lignes = fs.readFileSync("preuves/a3/execution-2026-12-01-minimisee/locations.log", "utf8").trim().split("\n").map(JSON.parse); console.log(JSON.stringify(lignes.find(l => l.message === "location.cloturee"), null, 2));'
```

Afficher les résultats des tests conservés :

```bash
grep -E 'Tests run:|BUILD SUCCESS' preuves/a3/execution-2026-12-01-minimisee/tests-locations.log preuves/a3/execution-2026-12-01-minimisee/tests-parc.log
grep -E 'Test Files|Tests.*passed' preuves/a3/execution-2026-12-01-minimisee/tests-frontend.log
```

La sentinelle peut être relancée sur les fichiers sans redémarrer les services. Ne pas ouvrir Jaeger pour cette preuve A3 : sa vérification attend B. Si de nouveaux journaux sont ajoutés, le nombre de sources peut augmenter ; ne pas modifier la sortie pour retrouver artificiellement « 2 ».

## 2. Capture du frontal à réaliser manuellement

Fichier proposé : `a3-08-console-frontal-erreur-minimale.png` ; rubriques 4 — A3, 7 — Minimisation, 8 — Preuves.

Cette manipulation complète les tests automatisés ; elle n’a pas encore été effectuée pendant cette intervention.

1. Vérifier que les services de test sont arrêtés. Le script A3 les arrête lui-même. Ne pas arrêter un processus appartenant à quelqu’un d’autre.
2. Dans un terminal, démarrer uniquement le frontal :

```bash
npm --prefix frontend start -- --host localhost --port 4200
```

3. Ouvrir `http://localhost:4200` dans un navigateur. Ouvrir les outils de développement (`F12`), onglet **Console**. Filtrer sur `interface.action_echouee`.
4. Cliquer sur **Rafraîchir**. Avec le service Locations arrêté, le geste échoue réellement. Cadrer la ligne JSON émise, avec le message, le niveau et les champs d’action, d’étape et de catégorie. Conserver ce qui est réellement affiché ; ne pas saisir un faux JSON dans la console.
5. Cette capture démontre la forme minimale d’une erreur de rafraîchissement. Elle ne démontre ni le parcours nominal complet, ni l’absence universelle de fuite, ni un diagnostic réseau précis. Le scénario contrôlé est « service non démarré » ; la catégorie seule reste `injoignable`.
6. Dans la console, utiliser **Save as… / Enregistrer sous…** si disponible pour conserver la sortie réelle sous `preuves/a3/captures-manuelles/a3-08-console-frontal.log`. Relire l’export avant diffusion et conserver seulement une session de test dédiée. Arrêter ensuite le frontal par `Ctrl+C` dans son terminal.

Ne pas capturer ni exporter l’onglet Network avec les corps de connexion, les en-têtes ou un HAR : l’application envoie volontairement les identifiants de démonstration. Ne pas afficher les constantes d’authentification dans une capture.

## 3. Rejouer entièrement A3 sans écraser les preuves

Les services 8080 et 8081 doivent être libres. Exécuter dans un terminal Bash ; l’option `pipefail` permet de voir un échec même avec `tee`.

```bash
set -euo pipefail
preuves_run="preuves/a3/rejeu-$(date +%Y%m%d-%H%M%S)"
mkdir -p "$preuves_run"
mvn -B -f locations/pom.xml package 2>&1 | tee "$preuves_run/tests-locations.log"
mvn -B -f parc/pom.xml package 2>&1 | tee "$preuves_run/tests-parc.log"
npm --prefix frontend run build 2>&1 | tee "$preuves_run/build-frontend.log"
npm --prefix frontend test -- --watch=false 2>&1 | tee "$preuves_run/tests-frontend.log"
node scripts/verifier-a3.mjs "$preuves_run" 2>&1 | tee "$preuves_run/execution.log"
node resources/verifier-confidentialite.mjs --journaux journaux 2>&1 | tee "$preuves_run/sentinelle.log"
git diff --check
```

Le script rejoue les ressources officielles et redémarre les services entre les scénarios et les contrôles. Il copie les deux journaux dans le nouveau dossier de preuves. Il ne lance pas le frontal, l’agent ni Jaeger. Il ne relance pas automatiquement une JVM dont le démarrage échoue. En cas d’échec, lire la sortie et résoudre la cause avant de recommencer avec un nouveau dossier.

Les nouveaux fichiers `.log` restent ignorés par défaut : les conserver localement et sélectionner explicitement les preuves utiles au prochain rendu, après relecture. L’exception actuelle de [.gitignore](../.gitignore) ne vise que l’exécution finale déjà validée. Ne jamais ajouter les caches ou les dépendances pour conserver des preuves.

## 4. Méthode à reprendre pour les prochaines étapes

Pour chaque étape autorisée, créer une note dans [docs/](./) : consigne et source, décisions et raisons, extraits courts, commandes, difficultés, résultats réels, limites, tâches assistées par IA et vérifications humaines/automatisées. Conserver les sorties dans un sous-dossier daté de [preuves/](../preuves/), puis donner une liste de captures à réaliser avec nom, manipulation, démonstration et rubrique du § 6.1.

Après B seulement : conserver aussi les exports réels de traces, leurs identifiants et les contrôles de confidentialité correspondants. Ne créer aucun export vide ou identifiant d’exemple pour faire croire à une preuve. Le PDF final sera rédigé après la validation de C3, pas maintenant.
