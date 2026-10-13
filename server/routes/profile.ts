import { Router } from 'express';
import type { ProfileResponse } from '../../shared/types.ts';
import { currentStreak, longestStreak } from '../../shared/stats.ts';
import { listSummaries, readProfile, updateProfile } from '../storage.ts';
import { validateSettings } from '../validate.ts';

export const profileRouter = Router();

profileRouter.get('/', async (_req, res) => {
  const profile = await readProfile();
  const projects = await listSummaries();
  const totalCards = projects.reduce((n, p) => n + p.cardCount, 0);
  const totalCorrect = projects.reduce((n, p) => n + p.correctCount, 0);
  const totalSessions = Object.values(profile.dayLog).reduce((n, v) => n + v, 0);
  const out: ProfileResponse = {
    settings: profile.settings,
    dayLog: profile.dayLog,
    stats: {
      streak: currentStreak(profile.dayLog),
      longestStreak: longestStreak(profile.dayLog),
      daysStudied: Object.keys(profile.dayLog).filter((k) => profile.dayLog[k]).sort(),
      totalSessions,
      totalCards,
      totalCorrect,
      overallProgress: totalCards ? totalCorrect / totalCards : 0,
      projects,
    },
  };
  res.json(out);
});

profileRouter.get('/settings', async (_req, res) => {
  res.json((await readProfile()).settings);
});

profileRouter.put('/settings', async (req, res) => {
  const next = await updateProfile((p) => {
    p.settings = validateSettings(req.body, p.settings);
    return p;
  });
  res.json(next.settings);
});
