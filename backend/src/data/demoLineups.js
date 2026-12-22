const INDIA_LINEUP = Object.freeze({
  shortCode: 'IND',
  batters: Object.freeze([
    'Rohit Sharma',
    'Yashasvi Jaiswal',
    'Virat Kohli',
    'Suryakumar Yadav',
    'Rishabh Pant',
    'Hardik Pandya',
    'Ravindra Jadeja',
    'Axar Patel',
    'Kuldeep Yadav',
    'Jasprit Bumrah',
    'Arshdeep Singh',
  ]),
  bowlers: Object.freeze([
    'Jasprit Bumrah',
    'Arshdeep Singh',
    'Hardik Pandya',
    'Kuldeep Yadav',
    'Ravindra Jadeja',
    'Axar Patel',
  ]),
});

const AUSTRALIA_LINEUP = Object.freeze({
  shortCode: 'AUS',
  batters: Object.freeze([
    'Travis Head',
    'Mitchell Marsh',
    'Steve Smith',
    'Glenn Maxwell',
    'Josh Inglis',
    'Marcus Stoinis',
    'Tim David',
    'Pat Cummins',
    'Mitchell Starc',
    'Adam Zampa',
    'Josh Hazlewood',
  ]),
  bowlers: Object.freeze([
    'Mitchell Starc',
    'Josh Hazlewood',
    'Pat Cummins',
    'Adam Zampa',
    'Glenn Maxwell',
    'Marcus Stoinis',
  ]),
});

const LINEUPS_BY_CODE = Object.freeze({
  IND: INDIA_LINEUP,
  AUS: AUSTRALIA_LINEUP,
});

export const getTeamLineup = (shortCode, teamName = shortCode) => {
  const normalized = typeof shortCode === 'string' ? shortCode.trim().toUpperCase() : '';
  const preset = LINEUPS_BY_CODE[normalized];
  if (preset) {
    return preset;
  }

  return {
    shortCode: normalized || 'TEAM',
    batters: Array.from({ length: 11 }, (_, idx) => `${teamName} Batter ${idx + 1}`),
    bowlers: Array.from({ length: 5 }, (_, idx) => `${teamName} Bowler ${idx + 1}`),
  };
};
