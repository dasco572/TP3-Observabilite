# Preuves A3

## Exécution finale à utiliser

[execution-2026-12-01-minimisee/](execution-2026-12-01-minimisee/) contient les sorties réelles du 1er décembre 2026 après minimisation des messages de démarrage.

| Fichiers | Rôle |
| --- | --- |
| [tests-locations.log](execution-2026-12-01-minimisee/tests-locations.log), [tests-parc.log](execution-2026-12-01-minimisee/tests-parc.log) | Builds et résultats des 24 et 10 tests Java |
| [build-frontend.log](execution-2026-12-01-minimisee/build-frontend.log), [tests-frontend.log](execution-2026-12-01-minimisee/tests-frontend.log) | Construction Angular et 18 tests |
| [scenarios.log](execution-2026-12-01-minimisee/scenarios.log) | Sept scénarios officiels, statuts et durées |
| [fonctionnel.log](execution-2026-12-01-minimisee/fonctionnel.log) | Contrôles fonctionnels, tous OK |
| [execution.log](execution-2026-12-01-minimisee/execution.log) | Chronologie, PID, assertions sur les journaux et extraits complets |
| [locations.log](execution-2026-12-01-minimisee/locations.log), [parc.log](execution-2026-12-01-minimisee/parc.log) | Copies exactes des deux journaux applicatifs finaux, 12 et 5 lignes |
| [sentinelle.log](execution-2026-12-01-minimisee/sentinelle.log) | Commande officielle : OK sur deux fichiers ; Jaeger non vérifié |
| [environnement.log](execution-2026-12-01-minimisee/environnement.log) | Versions, commit de départ et empreintes des scripts officiels |
| [inventaire-journalisation.log](execution-2026-12-01-minimisee/inventaire-journalisation.log) | Emplacements des émissions et configurations relus |
| [empreintes.sha256](execution-2026-12-01-minimisee/empreintes.sha256) | Empreintes des preuves finales, vérifiables depuis la racine du dépôt |

```bash
sha256sum -c preuves/a3/execution-2026-12-01-minimisee/empreintes.sha256
```

Les deux journaux sont aussi conservés sous [journaux/a3-a9rrCj/](../../journaux/a3-a9rrCj/) pour la commande officielle. Si seules les copies versionnables sont disponibles sur une autre machine, copier ces deux fichiers dans un nouveau sous-dossier de `journaux/`, puis relancer la sentinelle. Ce sera un contrôle des mêmes preuves, pas un nouveau parcours applicatif.

## Essais initiaux, conservés localement

[execution-2026-12-01/](execution-2026-12-01/) conserve les premiers tests, les refus du bac à sable et la première capture. Les messages Spring y montrent encore des informations locales inutiles. Le dossier [journaux-originaux/](execution-2026-12-01/journaux-originaux/) provient d’un déplacement sans suppression des originaux ; les copies initiales ont été conservées. Ne pas présenter ces fichiers comme l’état corrigé ni les diffuser sans relecture. Les `.log` de ces essais restent ignorés par Git.

## Images et traces

[captures-manuelles/](captures-manuelles/) est réservé aux captures que le binôme prendra selon le [guide](../../docs/a3-captures.md). Aucune capture d’écran n’a encore été créée. Aucun export de trace ni identifiant Jaeger n’existe pour A3 : ce contrôle attend B. Ne pas ajouter de fausses preuves pour remplir le dossier.

Voir [la documentation A3](../../docs/a3.md) pour les décisions, limites, commandes et assistance IA. Les preuves textuelles et les images servent à préparer le rapport final après C3 ; aucun PDF final n’a été généré.
