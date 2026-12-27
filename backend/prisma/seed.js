import 'dotenv/config';
import bcrypt from 'bcryptjs';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

export async function seedDatabase(client = prisma) {
  const adminEmail = (process.env.ADMIN_EMAIL || 'admin@krikbuzz.live').toLowerCase();
  const adminPassword = process.env.ADMIN_PASSWORD || 'AdminPassword@123';
  const adminName = process.env.ADMIN_NAME || 'Match Admin';

  const adminHash = await bcrypt.hash(adminPassword, 10);
  await client.user.upsert({
    where: { email: adminEmail },
    update: { role: 'ADMIN' },
    create: {
      name: adminName,
      email: adminEmail,
      passwordHash: adminHash,
      role: 'ADMIN',
    },
  });

  const existingDemo = await client.match.findUnique({ where: { id: 'demo' } });
  if (!existingDemo) {
    await client.match.create({
      data: {
        id: 'demo',
        title: 'India vs Australia — T20 Championship',
        venue: 'Wankhede Stadium, Mumbai',
        format: 'T20',
        status: 'LIVE',
        teamAName: 'India',
        teamAShort: 'IND',
        teamAColor: '#2563EB',
        teamBName: 'Australia',
        teamBShort: 'AUS',
        teamBColor: '#EAB308',
        totalOvers: 20,
        currentSeries: 1,
        currentInningsNumber: 1,
        lastSeq: 0,
        simulatorRunning: false,
      },
    });
  }

  const existingInnings = await client.innings.findUnique({
    where: {
      matchId_seriesNumber_inningsNumber: {
        matchId: 'demo',
        seriesNumber: 1,
        inningsNumber: 1,
      },
    },
  });

  if (!existingInnings) {
    await client.innings.create({
      data: {
        matchId: 'demo',
        seriesNumber: 1,
        inningsNumber: 1,
        battingTeam: 'India',
        battingShort: 'IND',
        bowlingTeam: 'Australia',
        bowlingShort: 'AUS',
        runs: 0,
        wickets: 0,
        legalBalls: 0,
        extras: 0,
        isCompleted: false,
      },
    });
  }

  console.log(`Seed complete: admin (${adminEmail}) and demo match ready.`);
}

// Run when executed directly via `node prisma/seed.js`
if (process.argv[1] && process.argv[1].endsWith('seed.js')) {
  seedDatabase()
    .catch((err) => {
      console.error('Seed failed:', err);
      process.exit(1);
    })
    .finally(async () => {
      await prisma.$disconnect();
    });
}
