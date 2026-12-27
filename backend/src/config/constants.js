export const TEAM_SQUADS = {
  IND: {
    name: 'India',
    short: 'IND',
    color: '#2563EB',
    batsmen: [
      'Rohit Sharma',
      'Shubman Gill',
      'Virat Kohli',
      'Suryakumar Yadav',
      'Rishabh Pant',
      'Hardik Pandya',
      'Ravindra Jadeja',
      'Axar Patel',
      'Jasprit Bumrah',
      'Mohammed Siraj',
      'Arshdeep Singh',
    ],
    bowlers: [
      'Jasprit Bumrah',
      'Arshdeep Singh',
      'Mohammed Siraj',
      'Hardik Pandya',
      'Axar Patel',
      'Ravindra Jadeja',
    ],
  },
  AUS: {
    name: 'Australia',
    short: 'AUS',
    color: '#EAB308',
    batsmen: [
      'Travis Head',
      'Mitchell Marsh',
      'David Warner',
      'Glenn Maxwell',
      'Marcus Stoinis',
      'Tim David',
      'Josh Inglis',
      'Pat Cummins',
      'Mitchell Starc',
      'Adam Zampa',
      'Josh Hazlewood',
    ],
    bowlers: [
      'Mitchell Starc',
      'Pat Cummins',
      'Josh Hazlewood',
      'Adam Zampa',
      'Marcus Stoinis',
      'Glenn Maxwell',
    ],
  },
};

export const DISMISSAL_TYPES = ['Caught', 'Bowled', 'LBW', 'Stumped', 'Run Out'];

export const PREDICTION_BUCKETS = {
  BUCKET_0_5: { key: 'BUCKET_0_5', label: '0-5', index: 0, min: 0, max: 5 },
  BUCKET_6_10: { key: 'BUCKET_6_10', label: '6-10', index: 1, min: 6, max: 10 },
  BUCKET_11_PLUS: { key: 'BUCKET_11_PLUS', label: '11+', index: 2, min: 11, max: Infinity },
};

export const BUCKET_ORDER = ['BUCKET_0_5', 'BUCKET_6_10', 'BUCKET_11_PLUS'];

export const CHAT_RATE_LIMIT = {
  maxMessages: 5,
  windowMs: 10_000,
};

export const DEMO_SERIES_COOLDOWN_MS = 12_000;
