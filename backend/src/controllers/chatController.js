import { z } from 'zod';
import { asyncHandler } from '../middleware/errorHandler.js';

export const chatSchema = z.object({
  text: z
    .string({ required_error: 'Message text is required.' })
    .trim()
    .min(1, 'Message cannot be empty.')
    .max(500, 'Message cannot exceed 500 characters.'),
});

export function createChatController({ chatService }) {
  return {
    postMessage: asyncHandler(async (req, res) => {
      const message = await chatService.postMessage({
        matchId: req.params.id,
        userId: req.user.id,
        userName: req.user.name,
        text: req.validatedBody.text,
      });
      res.status(201).json({ message });
    }),

    getMessages: asyncHandler(async (req, res) => {
      const limit = req.query.limit ? Number(req.query.limit) : 100;
      const messages = await chatService.getMessages(req.params.id, limit);
      res.status(200).json({ matchId: req.params.id, messages });
    }),
  };
}
