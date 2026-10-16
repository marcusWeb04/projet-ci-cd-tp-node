import { readdirSync, writeFileSync } from 'node:fs';
import { registry } from './route.ts';

const dossier = './src/Controllers';

for (const fichier of readdirSync(dossier)) {
  await import(`../Controllers/${fichier}`);
}



writeFileSync('./routes.json', JSON.stringify(registry, null, 2));
console.log('Routes enregistrées :', registry.length);