import { CHAT_RATE_LIMIT } from '../config/constants.js';
import { AppError } from './errorHandler.js';

/**
 * Sliding-window per-user rate limiter.
 * Keeps timestamps per user key in memory for single-instance speed.
 * For multi-instance deployments, back this with Redis sorted sets.
 */
export function createUserRateLimiter({
  maxMessages = CHAT_RATE_LIMIT.maxMessages,
  windowMs = CHAT_RATE_LIMIT.windowMs,
  message = `Rate limit exceeded. Maximum ${CHAT_RATE_LIMIT.maxMessages} messages per ${CHAT_RATE_LIMIT.windowMs / 1000} seconds.`,
} = {}) {
  const buckets = new Map();

  const middleware = (req, res, next) => {
    const userId = req.user?.id || req.ip;
    const now = Date.now();
    const cutoff = now - windowMs;

    const history = (buckets.get(userId) || []).filter((ts) => ts > cutoff);
    if (history.length >= maxMessages) {
      const oldestInWindow = history[0];
      const retryAfterSec = Math.max(1, Math.ceil((oldestInWindow + windowMs - now) / 1000));
      res.set('Retry-After', String(retryAfterSec));
      return next(
        new AppError(message, 429, 'RATE_LIMIT_EXCEEDED', { retryAfterSeconds: retryAfterSec })
      );
    }

    history.push(now);
    buckets.set(userId, history);

    // Periodic lazy pruning when map grows large
    if (buckets.size > 5000) {
      for (const [key, list] of buckets.entries()) {
        const fresh = list.filter((ts) => ts > cutoff);
        if (fresh.length === 0) buckets.delete(key);
        else buckets.set(key, fresh);
      }
    }

    return next();
  };

  middleware.reset = () => buckets.clear();
  return middleware;
}
