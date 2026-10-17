import { readdirSync, writeFileSync, mkdirSync, existsSync, rmSync } from 'node:fs';
import { registry } from './route.ts';
import { FileRoute } from './config.ts';

const Folder = './src/Controllers';

// On supprime notres anciens de routes et on crée a nouveau notre dossier
if(existsSync(FileRoute)){
  rmSync(FileRoute, { force: true });
}


for (const file of readdirSync(Folder).filter(element => element.endsWith('.ts'))) {
  const before = Object.keys(registry);

  await import(`../Controllers/${file}`);

  for (const name of Object.keys(registry)) {
    if (!before.includes(name)) {
      for (const route of registry[name]) {
        route.file = file.replace(/\.ts$/, '');
      }
    }
  }
}

// Si les dossier var/cache n'existe pas on les crée
mkdirSync('./var/cache', { recursive: true }); 

// On ajoute nos routes à notre fichier routes.json
writeFileSync('./var/cache/routes.json', JSON.stringify(registry, null, 2));

// messages pour nos routes
const total = Object.values(registry).reduce((somme, routes) => somme + routes.length, 0);
console.log('Routes enregistrées :', total);