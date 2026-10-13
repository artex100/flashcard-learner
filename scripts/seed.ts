/**
 * Generates demo data for scale testing: `npm run seed -- [projects] [cardsPerProject]`
 * Writes directly through the storage layer (server must NOT be running, or restart it after).
 */
import { nanoid } from 'nanoid';
import type { Card, Project } from '../shared/types.ts';
import { initStorage, writeProject } from '../server/storage.ts';

const projects = Number(process.argv[2]) || 200;
const perProject = Number(process.argv[3]) || 100;

await initStorage();
const t0 = performance.now();
for (let p = 0; p < projects; p++) {
  const cards: Card[] = [];
  for (let c = 0; c < perProject; c++) {
    const id = `c${c + 1}`;
    switch (c % 4) {
      case 0:
        cards.push({ id, type: 'flip', title: `Word ${c + 1} of set ${p + 1}`, answer: `Answer ${c + 1}` });
        break;
      case 1:
        cards.push({ id, type: 'typed', title: `Type word ${c + 1}`, acceptedAnswers: [`answer${c + 1}`] });
        break;
      case 2:
        cards.push({
          id,
          type: 'multi',
          title: `Pick the even numbers (${c + 1})`,
          options: [1, 2, 3, 4].map((n) => ({ id: `o${n}`, text: String(n), correct: n % 2 === 0 })),
        });
        break;
      default:
        cards.push({
          id,
          type: 'single',
          title: `Statement ${c + 1} is true`,
          options: [
            { id: 'o1', text: 'True', correct: true },
            { id: 'o2', text: 'False', correct: false },
          ],
        });
    }
  }
  const now = new Date().toISOString();
  const project: Project = {
    id: nanoid(12),
    title: `Seed project ${p + 1}`,
    description: `${perProject} generated cards`,
    createdAt: now,
    updatedAt: now,
    cards,
    cardResults: {},
  };
  await writeProject(project);
}
console.log(`Seeded ${projects} projects × ${perProject} cards in ${Math.round(performance.now() - t0)} ms`);
