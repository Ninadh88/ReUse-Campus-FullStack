
import jwt from 'jsonwebtoken';
import { prisma } from '../db.js';

export async function requireAuth(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ')
    ? header.slice(7)
    : null;

  if (!token) {
    return res.status(401).json({
      error: 'Authentication required.'
    });
  }

  // Verify the JWT first.
  try {
    req.user = jwt.verify(token, process.env.JWT_SECRET);
  } catch {
    return res.status(401).json({
      error: 'Invalid or expired session. Please log in again.'
    });
  }

  // Check the user's current account status in the database.
  try {
    const authDbStart = performance.now();

    const user = await prisma.user.findUnique({
      where: {
        id: req.user.sub
      },
      select: {
        id: true,
        isSuspended: true
      }
    });

    console.log(
      `[AUTH DB] ${req.method} ${req.originalUrl}: ${
        (performance.now() - authDbStart).toFixed(2)
      } ms`
    );

    if (!user) {
      return res.status(401).json({
        error: 'User account not found.'
      });
    }

    if (user.isSuspended) {
      return res.status(403).json({
        error: 'Your account has been suspended. Please contact an administrator.'
      });
    }

    next();
  } catch (error) {
    next(error);
  }
}
