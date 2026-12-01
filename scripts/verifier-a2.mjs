/** Validation ciblée A2 : services neufs, contrôles fournis et vraie sortie JSON.
 * Depuis la racine : node scripts/verifier-a2.mjs (JAR déjà construits).
 * Ne démarre ni agent, ni Collector, ni Jaeger. N'arrête aucun service préexistant.
 */
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { closeSync, openSync } from 'node:fs';
import { mkdir, mkdtemp, readFile } from 'node:fs/promises';
import net from 'node:net';
import path from 'node:path';
import { setTimeout as pause } from 'node:timers/promises';

import { RACINE, argumentsJvm } from './lib.mjs';
import { ABONNE, SECRET, FRAGMENT_SECRET, CHAMPS_INTERDITS } from '../resources/lib.mjs';

// Vérifier par bind : un refus de permission ne doit pas passer pour un port libre.
async function exigerPortLibre(port) {
  const serveur = net.createServer();
  serveur.listen(port);
  await once(serveur, 'listening');
  await new Promise((resolve, reject) => serveur.close(e => e ? reject(e) : resolve()));
}

await exigerPortLibre(8081);
await exigerPortLibre(8080);
await mkdir(path.join(RACINE, 'captures', 'a2'), { recursive: true });
const dossier = await mkdtemp(path.join(RACINE, 'captures', 'a2', 'execution-'));
console.log(`Sorties de cette vérification : ${dossier}`);
const enfants = [];

async function demarrer(nom, port) {
  const fd = openSync(path.join(dossier, `${nom}.log`), 'wx');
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
    if (enfant.exitCode !== null) throw new Error(`Démarrage ${nom} échoué ; voir sa sortie.`);
    try {
      const reponse = await fetch(`http://127.0.0.1:${port}/stations`, {
        signal: AbortSignal.timeout(1000),
      });
      if (reponse.ok) return;
    } catch { /* Attente du serveur qui nous appartient. */ }
    await pause(500);
  }
  throw new Error(`Délai de démarrage dépassé : ${nom}`);
}

async function executer(script) {
  const enfant = spawn(process.execPath, [script], { cwd: RACINE, stdio: ['ignore', 'pipe', 'pipe'] });
  let sortie = '';
  for (const flux of [enfant.stdout, enfant.stderr]) {
    flux.on('data', morceau => { sortie += morceau; process.stdout.write(morceau); });
  }
  const [code] = await once(enfant, 'close');
  assert.equal(code, 0, `Échec de ${script}`);
  assert.ok(!sortie.includes('ECHEC'), `Contrôle en défaut dans ${script}`);
  return sortie;
}

// ECS peut présenter les clés pointées directement ou en objets imbriqués.
const champ = (ligne, cle) => ligne[cle] ?? cle.split('.').reduce((v, k) => v?.[k], ligne);

async function verifierJournaux(nombre) {
  const textes = await Promise.all(['locations', 'parc'].map(n =>
    readFile(path.join(dossier, `${n}.log`), 'utf8')));
  const journaux = textes.map(t => t.split(/\r?\n/).filter(l => l.startsWith('{')).map(l => JSON.parse(l)));
  const [locations, parc] = journaux;
  const ouvertes = locations.filter(l => l.message === 'location.ouverte');
  const cloturees = locations.filter(l => l.message === 'location.cloturee');
  assert.equal(ouvertes.length, nombre, 'Une seule émission par ouverture réussie');
  assert.equal(cloturees.length, nombre, 'Une seule émission par clôture réussie');
  for (const l of [...ouvertes, ...cloturees]) {
    assert.equal(champ(l, 'log.level'), 'INFO');
    assert.equal(champ(l, 'station.depart'), 'ST-COMEDIE');
  }
  for (const l of cloturees) {
    assert.equal(champ(l, 'location.duree_minutes'), 1);
    assert.equal(champ(l, 'location.montant_centimes'), 105);
  }
  const echecs = locations.filter(l => l.message === 'location.echec');
  assert.equal(echecs.length, nombre === 1 ? 5 : 8);
  assert.ok(echecs.every(l => champ(l, 'log.level') === 'ERROR'));
  assert.ok(echecs.some(l => champ(l, 'echec.categorie') === 'parc_indisponible'
    && champ(l, 'location.etape') === 'retrait_parc'));
  assert.ok(parc.some(l => l.message === 'parc.mouvement_refuse'
    && champ(l, 'echec.categorie') === 'station_hors_service'
    && champ(l, 'log.level') === 'ERROR'));
  assert.ok(parc.some(l => champ(l, 'echec.categorie') === 'aucun_velo_disponible'));
  for (const texte of textes) {
    for (const interdit of [ABONNE, SECRET, FRAGMENT_SECRET, ...CHAMPS_INTERDITS]) {
      assert.ok(!texte.includes(interdit), 'Une valeur sensible est présente dans la sortie');
    }
  }
  console.log(`OK A2 : ${nombre} ouverture(s), ${nombre} clôture(s), centimes numériques, erreurs sans faux succès.`);
  console.log(JSON.stringify({ exemple_cloture: cloturees[0] }));
}

try {
  await demarrer('parc', 8081);
  await demarrer('locations', 8080);
  await executer('resources/verifier-fonctionnel.mjs');
  await verifierJournaux(1);
  const scenarios = await executer('resources/scenarios.mjs');
  const statuts = [...scenarios.matchAll(/^\d\. .*?\s+(\d{3})\s+\d+ ms/gm)]
    .map(m => Number(m[1]));
  assert.deepEqual(statuts, [200, 201, 409, 503, 401, 200, 200]);
  await verifierJournaux(2);
} finally {
  for (const enfant of enfants.reverse()) {
    if (enfant.exitCode === null && enfant.pid) {
      const termine = once(enfant, 'close');
      enfant.kill('SIGTERM');
      const delai = setTimeout(() => enfant.kill('SIGKILL'), 5000);
      try { await termine; } finally { clearTimeout(delai); }
    }
  }
}
