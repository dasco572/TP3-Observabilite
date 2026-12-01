/** A3 : preuves réelles, sans agent ni changement du comportement métier.
 * Usage : node scripts/verifier-a3.mjs [dossier-des-preuves]
 * JAR construits au préalable. Refuse les ports occupés et n'arrête que ses JVM.
 */
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { closeSync, openSync } from 'node:fs';
import { copyFile, mkdir, mkdtemp, readFile } from 'node:fs/promises';
import net from 'node:net';
import path from 'node:path';
import { setTimeout as pause } from 'node:timers/promises';
import { RACINE, argumentsJvm } from './lib.mjs';
import { ABONNE, SECRET, FRAGMENT_SECRET, CHAMPS_INTERDITS } from '../resources/lib.mjs';

const preuves = path.resolve(process.argv[2] ?? path.join(RACINE, 'preuves', 'a3',
  `execution-${new Date().toISOString().replaceAll(':', '-')}`));
const champ = (ligne, cle) => ligne[cle] ?? cle.split('.').reduce((v, k) => v?.[k], ligne);
const enfants = [];

async function portLibre(port) {
  const serveur = net.createServer();
  serveur.listen(port);
  await once(serveur, 'listening');
  await new Promise((resolve, reject) => serveur.close(e => e ? reject(e) : resolve()));
}

await portLibre(8081);
await portLibre(8080);
await mkdir(preuves, { recursive: true });
await mkdir(path.join(RACINE, 'journaux'), { recursive: true });
const journaux = await mkdtemp(path.join(RACINE, 'journaux', 'a3-'));
console.log(`Début : ${new Date().toISOString()}`);
console.log(`Journaux : ${path.relative(RACINE, journaux)}`);
console.log(`Preuves : ${path.relative(RACINE, preuves)}`);

async function demarrer(nom, port) {
  await portLibre(port);
  const fd = openSync(path.join(journaux, `${nom}.log`), 'a');
  let enfant;
  try {
    enfant = spawn('java', await argumentsJvm(nom), { cwd: RACINE, stdio: ['ignore', fd, fd] });
  } finally {
    closeSync(fd);
  }
  enfants.push(enfant);
  let erreur;
  enfant.on('error', e => { erreur = e; });
  for (let i = 0; i < 120; i++) {
    if (erreur) throw erreur;
    if (enfant.exitCode !== null) throw new Error(`Démarrage ${nom} échoué : consulter son journal.`);
    try {
      const r = await fetch(`http://127.0.0.1:${port}/stations`, { signal: AbortSignal.timeout(1000) });
      if (r.ok) {
        console.log(`${nom} prêt, PID ${enfant.pid}`);
        return;
      }
    } catch { /* Attente bornée de notre propre processus. */ }
    await pause(500);
  }
  throw new Error(`Démarrage ${nom} non confirmé dans le délai ; aucune relance automatique.`);
}

async function arreter() {
  for (const enfant of enfants.splice(0).reverse()) {
    if (enfant.pid && enfant.exitCode === null && enfant.signalCode === null) {
      const termine = once(enfant, 'close');
      enfant.kill('SIGTERM');
      const limite = setTimeout(() => enfant.kill('SIGKILL'), 5000);
      try { await termine; } finally { clearTimeout(limite); }
    }
  }
}

async function executer(script, nom) {
  const fd = openSync(path.join(preuves, nom), 'wx');
  const enfant = spawn(process.execPath, [script], { cwd: RACINE, stdio: ['ignore', 'pipe', 'pipe'] });
  const { writeSync } = await import('node:fs');
  let sortie = '';
  for (const flux of [enfant.stdout, enfant.stderr]) {
    flux.on('data', morceau => {
      sortie += morceau;
      writeSync(fd, morceau);
      process.stdout.write(morceau);
    });
  }
  try {
    const [code] = await once(enfant, 'close');
    assert.equal(code, 0, `Échec de ${script}`);
    assert.ok(!sortie.includes('ECHEC'), `Contrôle en défaut : ${script}`);
  } finally {
    closeSync(fd);
  }
  return sortie;
}

function cles(objet, prefixe = '') {
  return Object.entries(objet).flatMap(([k, v]) => {
    const nom = prefixe ? `${prefixe}.${k}` : k;
    return v && typeof v === 'object' && !Array.isArray(v) ? cles(v, nom) : [nom];
  });
}

async function verifier(phase, nombre, nbEchecs, nbRefus) {
  const textes = await Promise.all(['locations', 'parc'].map(n =>
    readFile(path.join(journaux, `${n}.log`), 'utf8')));
  const [locations, parc] = textes.map(t => t.trim().split(/\r?\n/).map(l => JSON.parse(l)));
  const ouvertes = locations.filter(l => l.message === 'location.ouverte');
  const cloturees = locations.filter(l => l.message === 'location.cloturee');
  const echecs = locations.filter(l => l.message === 'location.echec');
  const refus = parc.filter(l => l.message === 'parc.mouvement_refuse');
  assert.equal(ouvertes.length, nombre);
  assert.equal(cloturees.length, nombre);
  assert.equal(echecs.length, nbEchecs);
  assert.equal(refus.length, nbRefus);
  const autorisees = {
    'location.ouverte': ['station.depart'],
    'location.cloturee': ['station.depart', 'location.duree_minutes', 'location.montant_centimes'],
    'location.echec': ['location.operation', 'location.etape', 'echec.categorie'],
    'parc.mouvement_refuse': ['parc.operation', 'echec.categorie'],
  };
  const metadata = new Set(['@timestamp', 'log.level', 'process.pid', 'process.thread.name',
    'service.name', 'service.version', 'service.node.name', 'log.logger', 'message', 'ecs.version']);
  for (const l of [...ouvertes, ...cloturees, ...echecs, ...refus]) {
    assert.deepEqual(cles(l).filter(k => !metadata.has(k)).sort(), [...autorisees[l.message]].sort());
  }
  for (const l of [...ouvertes, ...cloturees]) {
    assert.equal(champ(l, 'log.level'), 'INFO');
    assert.equal(champ(l, 'station.depart'), 'ST-COMEDIE');
  }
  for (const l of cloturees) {
    assert.equal(champ(l, 'location.duree_minutes'), 1);
    assert.equal(champ(l, 'location.montant_centimes'), 105);
  }
  assert.ok([...echecs, ...refus].every(l => champ(l, 'log.level') === 'ERROR'));
  assert.ok(echecs.some(l => champ(l, 'echec.categorie') === 'parc_indisponible'
    && champ(l, 'location.etape') === 'retrait_parc'));
  assert.ok(refus.some(l => champ(l, 'echec.categorie') === 'station_hors_service'));
  for (const texte of textes) {
    assert.ok(!texte.includes('started by ') && !texte.includes(RACINE),
      'Le démarrage expose encore le compte local ou le chemin du projet.');
    for (const interdit of [ABONNE, SECRET, FRAGMENT_SECRET, ...CHAMPS_INTERDITS]) {
      assert.ok(!texte.includes(interdit), 'Valeur sensible détectée ; consulter localement le journal.');
    }
    assert.ok(!/[\w.+%-]+@[\w.-]+\.[A-Za-z]{2,}/.test(texte), 'Adresse complète détectée.');
    assert.ok(!/authorization|bearer\s+|"(?:token|access_token|refresh_token|api[_-]?key)"/i.test(texte),
      'En-tête ou champ sensible détecté.');
  }
  console.log(`OK ${phase} : ${nombre} ouverture(s), ${nombre} clôture(s), ${nbEchecs} échec(s) Locations, ${nbRefus} refus Parc.`);
  console.log('OK : JSON réel, champs métier limités, durée et centimes numériques ; recherche complémentaire sans alerte.');
  console.log('OK : aucun compte local ni chemin de projet dans les messages de démarrage.');
  console.log(`Extrait réel complet : ${JSON.stringify(cloturees.at(-1))}`);
}

try {
  await demarrer('parc', 8081);
  await demarrer('locations', 8080);
  const scenarios = await executer('resources/scenarios.mjs', 'scenarios.log');
  const statuts = [...scenarios.matchAll(/^\d\. .*?\s+(\d{3})\s+\d+ ms/gm)].map(m => Number(m[1]));
  assert.deepEqual(statuts, [200, 201, 409, 503, 401, 200, 200]);
  await arreter();
  await verifier('scénarios seuls', 1, 3, 2);

  console.log('Redémarrage volontaire sur bases en mémoire neuves avant les contrôles fonctionnels.');
  await demarrer('parc', 8081);
  await demarrer('locations', 8080);
  const fonctionnel = await executer('resources/verifier-fonctionnel.mjs', 'fonctionnel.log');
  assert.ok(fonctionnel.includes('socle fonctionnel est conforme (21 contrôles)'));
  console.log(`Lignes individuelles OK réellement comptées : ${(fonctionnel.match(/^  OK\s/gm) ?? []).length}`);
  await arreter();
  await verifier('cumul des deux passages', 2, 8, 5);
} finally {
  await arreter();
  for (const nom of ['locations', 'parc']) {
    try {
      await copyFile(path.join(journaux, `${nom}.log`), path.join(preuves, `${nom}.log`), 1);
    } catch (e) {
      if (e.code !== 'ENOENT') throw e;
    }
  }
}
console.log(`Fin : ${new Date().toISOString()}`);
console.log('Services arrêtés. Exécuter ensuite : node resources/verifier-confidentialite.mjs --journaux journaux');
