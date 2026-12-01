import { authService } from '../services/authService.js';

export const authController = {
  async register(req, res) {
    const result = await authService.register(req.valid.body);
    res.status(201).json(result);
  },

  async login(req, res) {
    res.json(await authService.login(req.valid.body));
  },

  me(req, res) {
    res.json({ user: req.user });
  },
};
