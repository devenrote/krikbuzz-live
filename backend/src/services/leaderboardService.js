export function createLeaderboardService({ prisma }) {
  return {
    async getLeaderboard(matchId) {
      // Database-backed aggregation using Prisma groupBy + user lookup.
      const grouped = await prisma.prediction.groupBy({
        by: ['userId'],
        where: { matchId },
        _sum: { points: true },
        _count: { _all: true },
      });

      const correctGrouped = await prisma.prediction.groupBy({
        by: ['userId'],
        where: {
          matchId,
          status: 'CORRECT',
        },
        _count: { _all: true },
      });

      if (grouped.length === 0) {
        return [];
      }

      const correctMap = new Map(
        correctGrouped.map((row) => [row.userId, row._count._all])
      );

      const userIds = grouped.map((row) => row.userId);
      const users = await prisma.user.findMany({
        where: { id: { in: userIds } },
        select: { id: true, name: true },
      });
      const userMap = new Map(users.map((u) => [u.id, u.name]));

      const entries = grouped.map((row) => ({
        userId: row.userId,
        name: userMap.get(row.userId) || 'Unknown Fan',
        totalPoints: row._sum.points || 0,
        correctPredictions: correctMap.get(row.userId) || 0,
        totalPredictions: row._count._all || 0,
      }));

      entries.sort(
        (a, b) =>
          b.totalPoints - a.totalPoints ||
          b.correctPredictions - a.correctPredictions ||
          a.name.localeCompare(b.name)
      );

      return entries.map((entry, idx) => ({
        rank: idx + 1,
        ...entry,
      }));
    },
  };
}
