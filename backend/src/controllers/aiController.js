import { z } from 'zod';
import { asyncHandler } from '../middleware/errorHandler.js';

export const askSchema = z.object({
  question: z
    .string({ required_error: 'Question is required.' })
    .trim()
    .min(2, 'Please ask a slightly longer question.')
    .max(400, 'Question must be 400 characters or fewer.'),
});

export function createAIController({ matchService, aiService }) {
  return {
    askMatch: asyncHandler(async (req, res) => {
      const facts = await matchService.buildMatchFacts(req.params.id);
      const { answer, source } = await aiService.answerMatchQuestion(
        req.validatedBody.question,
        facts
      );
      res.status(200).json({
        answer,
        source,
        matchId: req.params.id,
      });
    }),
  };
}
