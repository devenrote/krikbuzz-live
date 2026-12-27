import { AppError } from '../middleware/errorHandler.js';

export function createChatService({ prisma, aiService, realtimeService }) {
  return {
    async postMessage({ matchId, userId, userName, text }) {
      const match = await prisma.match.findUnique({ where: { id: matchId } });
      if (!match) {
        throw new AppError(`Match '${matchId}' not found.`, 404, 'MATCH_NOT_FOUND');
      }

      const trimmed = String(text || '').trim();
      if (!trimmed) {
        throw new AppError('Message text cannot be empty.', 400, 'EMPTY_MESSAGE');
      }
      if (trimmed.length > 500) {
        throw new AppError('Message text must be 500 characters or fewer.', 400, 'MESSAGE_TOO_LONG');
      }

      // Server-side moderation (cannot be bypassed by frontend)
      const moderation = await aiService.moderateChatMessage(trimmed);
      if (moderation.isAbusive) {
        throw new AppError(
          moderation.reason || 'Message violates community guidelines and was blocked.',
          422,
          'ABUSIVE_CONTENT',
          { moderationSource: moderation.source }
        );
      }

      const saved = await prisma.chatMessage.create({
        data: {
          matchId,
          userId,
          text: trimmed,
          isFlagged: false,
        },
      });

      const payload = {
        id: saved.id,
        matchId: saved.matchId,
        userId: saved.userId,
        userName,
        text: saved.text,
        createdAt: saved.createdAt,
      };

      if (realtimeService) {
        realtimeService.broadcastEvent(matchId, 'chat', {
          type: 'chat',
          ...payload,
        });
      }

      return payload;
    },

    async getMessages(matchId, limit = 100) {
      const match = await prisma.match.findUnique({ where: { id: matchId } });
      if (!match) {
        throw new AppError(`Match '${matchId}' not found.`, 404, 'MATCH_NOT_FOUND');
      }

      const messages = await prisma.chatMessage.findMany({
        where: { matchId, isFlagged: false },
        orderBy: { createdAt: 'asc' },
        take: Math.min(200, Math.max(1, limit)),
        include: {
          user: {
            select: { id: true, name: true },
          },
        },
      });

      return messages.map((m) => ({
        id: m.id,
        matchId: m.matchId,
        userId: m.userId,
        userName: m.user?.name || 'Fan',
        text: m.text,
        createdAt: m.createdAt,
      }));
    },
  };
}
