import { Router } from 'express';
import { authenticate } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import { loginSchema, signupSchema } from '../controllers/authController.js';

export function createAuthRouter({ authController }) {
  const router = Router();
  router.post('/signup', validateBody(signupSchema), authController.signup);
  router.post('/login', validateBody(loginSchema), authController.login);
  router.get('/me', authenticate, authController.me);
  return router;
}
