import type { Language } from '@shared/types';

/** Encouraging one-liners shown after each card and on the profile. */
export type CheerKind = 'correct' | 'wrong' | 'skipped' | 'neutral';

const cheers: Record<Language, Record<CheerKind, string[]>> = {
  en: {
    correct: [
      'Nailed it! 🎯',
      'Brilliant — that one is yours now.',
      'Yes! Your memory is getting sharper.',
      'Spot on. Keep that momentum going!',
      'Great recall — you clearly put in the work.',
      'Correct! Small wins add up.',
      'That is how it is done. 👏',
      'Excellent — one step closer to mastery.',
    ],
    wrong: [
      'Close! Mistakes are how memory gets built.',
      'No worries — now it will stick even better.',
      'Good try. Next time this one is yours.',
      'Every miss teaches something. Keep going!',
      'Not this time — but you are learning fast.',
      'That was a tricky one. You have got this.',
      'Take a breath; you are further along than you think.',
    ],
    skipped: [
      'Skipping is fine — you will circle back stronger.',
      'Saved for later. Keep the rhythm going!',
      'No pressure. Every card counts as practice.',
      'Onwards! You can revisit this one any time.',
    ],
    neutral: [
      'Nice — keep the streak of focus going!',
      'Another one done. You are building real progress.',
      'Great pace! Stay curious.',
      'Every card you answer makes the next one easier.',
      'You are doing great — keep at it!',
      'Focused and steady. That is the way.',
      'One more down. Your future self says thanks.',
    ],
  },
  fi: {
    correct: [
      'Nappiin meni! 🎯',
      'Loistavaa — tämä on nyt hallussa.',
      'Kyllä! Muistisi terävöityy.',
      'Täsmälleen oikein. Pidä vauhti yllä!',
      'Hieno muistisuoritus — työ näkyy.',
      'Oikein! Pienet voitot kasaantuvat.',
      'Näin se tehdään. 👏',
      'Erinomaista — askel lähempänä mestaruutta.',
    ],
    wrong: [
      'Lähellä! Virheistä muisti rakentuu.',
      'Ei hätää — nyt tämä jää paremmin mieleen.',
      'Hyvä yritys. Ensi kerralla tämä on sinun.',
      'Jokainen huti opettaa jotain. Jatka!',
      'Ei tällä kertaa — mutta opit nopeasti.',
      'Tuo oli hankala. Kyllä sinä pystyt.',
      'Hengitä syvään; olet pidemmällä kuin luulet.',
    ],
    skipped: [
      'Ohittaminen on ok — palaat tähän vahvempana.',
      'Tallessa myöhemmäksi. Pidä rytmi yllä!',
      'Ei paineita. Jokainen kortti on harjoitusta.',
      'Eteenpäin! Voit palata tähän milloin vain.',
    ],
    neutral: [
      'Hienoa — keskittyminen pitää!',
      'Taas yksi tehty. Edistyt oikeasti.',
      'Hyvä tahti! Pysy uteliaana.',
      'Jokainen vastaus tekee seuraavasta helpomman.',
      'Menee hyvin — jatka samaan malliin!',
      'Keskittynyt ja tasainen. Näin se käy.',
      'Yksi lisää. Tuleva minäsi kiittää.',
    ],
  },
};

/** Deterministic pick so re-renders don't reshuffle the sentence. */
export function pickCheer(lang: Language, kind: CheerKind, seed: string): string {
  const list = cheers[lang][kind];
  let h = 0;
  for (let i = 0; i < seed.length; i++) h = (h * 31 + seed.charCodeAt(i)) >>> 0;
  return list[h % list.length];
}

/** Profile headline chosen from the user's streak and overall progress. */
export function profileCheer(lang: Language, streak: number, progress: number, sessions: number): string {
  const en = [
    sessions === 0 && 'Every expert was once a beginner. Your first session is waiting!',
    streak >= 7 && `${streak} days in a row — that is real dedication. 🔥`,
    streak >= 3 && `${streak}-day streak! Consistency is your superpower.`,
    streak >= 1 && 'You showed up today. That is what matters most.',
    progress >= 0.8 && 'Almost everything mastered — you are on fire!',
    'A fresh day is a fresh chance. Pick a project and go!',
  ];
  const fi = [
    sessions === 0 && 'Jokainen mestari oli joskus aloittelija. Ensimmäinen harjoitus odottaa!',
    streak >= 7 && `${streak} päivää putkeen — tämä on aitoa sitoutumista. 🔥`,
    streak >= 3 && `${streak} päivän putki! Säännöllisyys on supervoimasi.`,
    streak >= 1 && 'Tulit paikalle tänään. Se merkitsee eniten.',
    progress >= 0.8 && 'Melkein kaikki hallussa — olet tulessa!',
    'Uusi päivä on uusi mahdollisuus. Valitse projekti ja aloita!',
  ];
  const list = lang === 'fi' ? fi : en;
  return list.find((s): s is string => typeof s === 'string')!;
}
