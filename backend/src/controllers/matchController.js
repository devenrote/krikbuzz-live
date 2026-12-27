import { asyncHandler } from '../middleware/errorHandler.js';

export function createMatchController({ matchService }) {
  return {
    listMatches: asyncHandler(async (_req, res) => {
      const matches = await matchService.listMatches();
      res.status(200).json({ matches });
    }),

    getMatchDetail: asyncHandler(async (req, res) => {
      const match = await matchService.getMatchDetail(req.params.id);
      res.status(200).json({ match });
    }),

    getBalls: asyncHandler(async (req, res) => {
      const since = req.query.since !== undefined ? Number(req.query.since) : 0;
      const balls = await matchService.getBallsSince(req.params.id, since);
      res.status(200).json({ balls });
    }),
  };
}
