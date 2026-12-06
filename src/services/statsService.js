const STATS_KEY_PREFIX = 'eleanordle:stats';
const MODE_DAILY = 'daily';
const MODE_LADDER = 'ladder';
const MODE_DAILY_LADDER = 'daily-ladder';
const MODE_SPEEDLE = 'speedle';

const isDailyScopedMode = (mode) => mode === MODE_DAILY || mode === MODE_DAILY_LADDER;

const isLadderStatsMode = (mode) => mode === MODE_LADDER || mode === MODE_DAILY_LADDER;

const buildDistribution = (start, end) => {
  const distribution = {};
  for (let guess = start; guess <= end; guess++) {
    distribution[guess] = 0;
  }
  return distribution;
};

const getStatsKey = (mode = MODE_DAILY) => `${STATS_KEY_PREFIX}:${mode}`;

const defaultStats = (mode = MODE_DAILY) => {
  if (mode === MODE_SPEEDLE) {
    return {
      played: 0,
      highScore: 0,
      totalWordsSolved: 0,
      lastScore: 0,
    };
  }
  return {
    played: 0,
    won: 0,
    currentStreak: 0,
    maxStreak: 0,
    guessDistribution: isLadderStatsMode(mode) ? buildDistribution(3, 18) : buildDistribution(1, 6),
    totalGuessesOnWins: 0,
    lastDailyCompleted: null,
  };
};

export const loadStats = (mode = MODE_DAILY) => {
  try {
    const raw = localStorage.getItem(getStatsKey(mode));
    if (!raw) return defaultStats(mode);
    const parsed = JSON.parse(raw);
    const defaults = defaultStats(mode);
    return {
      ...defaults,
      ...parsed,
      guessDistribution: { ...defaults.guessDistribution, ...parsed.guessDistribution },
    };
  } catch {
    return defaultStats(mode);
  }
};

/**
 * Record the result of a completed game and persist to localStorage.
 * For daily-scoped games pass the dailyDateKey so a reload does not double-count.
 * Returns the updated stats object.
 */
export const recordGameResult = ({ isSuccess, guessCount, dailyDateKey = null, mode = MODE_DAILY }) => {
  const stats = loadStats(mode);

  // Avoid double-counting if the daily-scoped game was already recorded.
  if (isDailyScopedMode(mode) && dailyDateKey && stats.lastDailyCompleted === dailyDateKey) {
    return stats;
  }
  if (isDailyScopedMode(mode) && dailyDateKey) {
    stats.lastDailyCompleted = dailyDateKey;
  }

  stats.played += 1;

  if (isSuccess) {
    stats.won += 1;
    stats.currentStreak += 1;
    if (stats.currentStreak > stats.maxStreak) {
      stats.maxStreak = stats.currentStreak;
    }
    const key = String(guessCount);
    stats.guessDistribution[key] = (stats.guessDistribution[key] || 0) + 1;
    stats.totalGuessesOnWins = (stats.totalGuessesOnWins || 0) + guessCount;
  } else {
    stats.currentStreak = 0;
  }

  try {
    localStorage.setItem(getStatsKey(mode), JSON.stringify(stats));
  } catch {
    // ignore storage errors
  }

  return stats;
};

/**
 * Record the result of a completed Speedle (Time Attack) run.
 * Returns { stats, isNewHighScore }.
 */
export const recordSpeedleResult = ({ wordsSolved = 0 }) => {
  const stats = loadStats(MODE_SPEEDLE);
  const previousHigh = stats.highScore || 0;
  const isNewHighScore = wordsSolved > previousHigh;

  stats.played += 1;
  stats.totalWordsSolved = (stats.totalWordsSolved || 0) + wordsSolved;
  stats.lastScore = wordsSolved;
  stats.highScore = Math.max(previousHigh, wordsSolved);

  try {
    localStorage.setItem(getStatsKey(MODE_SPEEDLE), JSON.stringify(stats));
  } catch {
    // ignore storage errors
  }

  return { stats, isNewHighScore };
};
