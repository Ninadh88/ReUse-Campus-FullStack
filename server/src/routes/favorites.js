
import { Router } from 'express';
import { prisma } from '../db.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();

// Get the logged-in user's saved items
router.get('/', requireAuth, async (req, res, next) => {
  try {
    const favorites = await prisma.favorite.findMany({
      where: { userId: req.user.sub },
      include: {
        item: {
          include: {
            owner: {
              select: {
                id: true,
                name: true,
                phone: true
              }
            }
          }
        }
      },
      orderBy: { createdAt: 'desc' }
    });

    res.json({ favorites });
  } catch (error) {
    next(error);
  }
});

// Add an item to the wishlist
router.post('/:itemId', requireAuth, async (req, res, next) => {
  try {
    const { itemId } = req.params;

    const item = await prisma.item.findUnique({
      where: { id: itemId }
    });

    if (!item) {
      return res.status(404).json({ error: 'Item not found.' });
    }

    if (item.ownerId === req.user.sub) {
      return res.status(400).json({
        error: 'You cannot save your own listing.'
      });
    }

    const favorite = await prisma.favorite.upsert({
      where: {
        userId_itemId: {
          userId: req.user.sub,
          itemId
        }
      },
      update: {},
      create: {
        userId: req.user.sub,
        itemId
      }
    });

    res.status(201).json({
      message: 'Item added to wishlist.',
      favorite
    });
  } catch (error) {
    next(error);
  }
});

// Remove an item from the wishlist
router.delete('/:itemId', requireAuth, async (req, res, next) => {
  try {
    const result = await prisma.favorite.deleteMany({
      where: {
        userId: req.user.sub,
        itemId: req.params.itemId
      }
    });

    if (result.count === 0) {
      return res.status(404).json({
        error: 'Item was not found in your wishlist.'
      });
    }

    res.json({ message: 'Item removed from wishlist.' });
  } catch (error) {
    next(error);
  }
});

export default router;
