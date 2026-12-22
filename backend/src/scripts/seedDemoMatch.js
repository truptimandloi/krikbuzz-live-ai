import { connectDatabase, disconnectDatabase } from '../config/database.js';
import { env } from '../config/env.js';
import { Match } from '../models/Match.js';

const DEMO_MATCH = Object.freeze({
  matchId: 'demo',
  teamA: {
    name: 'India',
    shortCode: 'IND',
  },
  teamB: {
    name: 'Australia',
    shortCode: 'AUS',
  },
  venue: 'Wankhede Stadium, Mumbai',
  status: 'upcoming',
  currentInnings: 1,
  battingTeam: 'IND',
  bowlingTeam: 'AUS',
  totalRuns: 0,
  wickets: 0,
  overs: 0,
  target: null,
});

const seedDemoMatch = async () => {
  if (!env.mongodbUri) {
    throw new Error('MONGODB_URI is required to run the demo match seed script.');
  }

  await connectDatabase();

  try {
    const existingMatch = await Match.findOne({ matchId: DEMO_MATCH.matchId }).select(
      'matchId status'
    );

    if (existingMatch) {
      console.log(
        `[seed] Demo match "${existingMatch.matchId}" already exists (status: ${existingMatch.status}). No changes made.`
      );
      return;
    }

    const match = await Match.create(DEMO_MATCH);
    console.log(
      `[seed] Demo match created successfully: matchId="${match.matchId}" (id: ${match._id})`
    );
  } finally {
    await disconnectDatabase();
  }
};

seedDemoMatch().catch((error) => {
  console.error('[seed] Failed to seed demo match:', error.message);
  process.exit(1);
});
