
import { prisma } from '../db.js';

export async function requireAdmin(req, res, next) {
  try {
    // Get the currently authenticated user from the database.
    const user = await prisma.user.findUnique({
      where: {
        id: req.user.sub
      },
      select: {
        role: true
      }
    });

    if (!user) {
      return res.status(401).json({
        error: 'User account not found.'
      });
    }

    if (user.role !== 'ADMIN') {
      return res.status(403).json({
        error: 'Admin access required.'
      });
    }

    next();
  } catch (error) {
    next(error);
  }
}
