import { z } from 'zod';
import { asyncHandler } from '../middleware/errorHandler.js';

export const signupSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters.').max(80),
  email: z.string().trim().email('Please provide a valid email address.'),
  password: z
    .string()
    .min(6, 'Password must be at least 6 characters.')
    .max(128, 'Password is too long.'),
});

export const loginSchema = z.object({
  email: z.string().trim().email('Please provide a valid email address.'),
  password: z.string().min(1, 'Password is required.'),
});

export function createAuthController({ authService }) {
  return {
    signup: asyncHandler(async (req, res) => {
      const result = await authService.signup(req.validatedBody);
      res.status(201).json(result);
    }),

    login: asyncHandler(async (req, res) => {
      const result = await authService.login(req.validatedBody);
      res.status(200).json(result);
    }),

    me: asyncHandler(async (req, res) => {
      const user = await authService.getMe(req.user.id);
      res.status(200).json({ user });
    }),
  };
}
