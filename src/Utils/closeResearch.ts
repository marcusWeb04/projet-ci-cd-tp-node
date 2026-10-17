import { FileRoute } from "./scanController.ts";
import { readFileSync } from "node:fs";

const listRoute = JSON.parse(readFileSync(FileRoute, 'utf8'));

function levenshtein(mot1: string, mot2: string): number {
    // tableau à deux dimentions
    const tableau: number[][] = Array.from( { length: mot1.length + 1 },(_, ligne) => [ligne]);

  for (let column = 1; column <= mot2.length; column++) {
    tableau[0][column] = column;
  }

 //   comparaison
  for (let line = 1; line <= mot1.length; line++) {
    for (let column = 1; column <= mot2.length; column++) {
      const memeLettre = mot1[line - 1] === mot2[column - 1];
      const cout = memeLettre ? 0 : 1;

      const supprimer = tableau[line - 1][column] + 1;
      const ajouter = tableau[line][column - 1] + 1;
      const remplacer = tableau[line - 1][column - 1] + cout;

      tableau[line][column] = Math.min(supprimer, ajouter, remplacer);
    }
  }

  return tableau[mot1.length][mot2.length];
}


export default function closeResearch(value: string): string | null {
    // nettoyage de la valeurs
    const word = value.toLowerCase().replace(/^\//, '').split('/')[0].replace(/controller$/, '');  

  let best: string | null = null;
  let bestDistance = Infinity;

  for (const controller of Object.keys(listRoute)) {
    const name = controller.replace(/Controller$/, '').toLowerCase();
    const start = name.slice(0, word.length);

    const distance = Math.min(levenshtein(word, name), levenshtein(word, start));

    if (distance < bestDistance) {
      bestDistance = distance;
      best = controller;
    }
  }

  return best;
}