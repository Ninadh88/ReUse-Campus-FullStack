
import { Router } from 'express';
import { prisma } from '../db.js';
import { requireAuth } from '../middleware/auth.js';
import { requireAdmin } from '../middleware/admin.js';

const router = Router();

router.use(requireAuth, requireAdmin);

const allowedStatuses = ['AVAILABLE', 'RESERVED', 'COMPLETED'];

// GET /api/admin/items
// Browse all listings, including listings removed by admins.
router.get('/', async (req, res, next) => {
  try {
    const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
    const limit = Math.min(
      50,
      Math.max(1, Number.parseInt(req.query.limit, 10) || 10)
    );

    const { q, category, status, moderation } = req.query;

    const where = {};

    if (q?.trim()) {
      where.OR = [
        { title: { contains: q.trim(), mode: 'insensitive' } },
        { description: { contains: q.trim(), mode: 'insensitive' } },
        {
          owner: {
            name: { contains: q.trim(), mode: 'insensitive' }
          }
        },
        {
          owner: {
            email: { contains: q.trim(), mode: 'insensitive' }
          }
        }
      ];
    }

    if (category?.trim()) {
      where.category = category.trim();
    }

    if (status && allowedStatuses.includes(status)) {
      where.status = status;
    }

    if (moderation === 'removed') {
      where.isRemoved = true;
    } else if (moderation === 'active') {
      where.isRemoved = false;
    }

    const [items, total] = await Promise.all([
      prisma.item.findMany({
        where,
        include: {
          owner: {
            select: {
              id: true,
              name: true,
              email: true,
              phone: true
            }
          },
          _count: {
            select: {
              requests: true,
              favorites: true,
              reports: true
            }
          }
        },
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit
      }),
      prisma.item.count({ where })
    ]);

    res.json({
      items,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit)
      }
    });
  } catch (error) {
    next(error);
  }
});

// GET /api/admin/items/:id
// Inspect one listing, including its moderation history.
router.get('/:id', async (req, res, next) => {
  try {
    const item = await prisma.item.findUnique({
      where: { id: req.params.id },
      include: {
        owner: {
          select: {
            id: true,
            name: true,
            email: true,
            phone: true,
            department: true,
            studyYear: true
          }
        },
        _count: {
          select: {
            requests: true,
            favorites: true,
            reports: true
          }
        },
        reports: {
          orderBy: { createdAt: 'desc' },
          include: {
            reporter: {
              select: { id: true, name: true, email: true }
            }
          }
        },
        moderationActions: {
          orderBy: { createdAt: 'desc' },
          include: {
            admin: {
              select: { id: true, name: true, email: true }
            }
          }
        }
      }
    });

    if (!item) {
      return res.status(404).json({ error: 'Listing not found.' });
    }

    res.json({ item });
  } catch (error) {
    next(error);
  }
});

// PATCH /api/admin/items/:id/removal
// Remove or restore a listing without permanently deleting it.
router.patch('/:id/removal', async (req, res, next) => {
  try {
    const { action, reason } = req.body;

    if (!['REMOVED', 'RESTORED'].includes(action)) {
      return res.status(400).json({
        error: 'Action must be REMOVED or RESTORED.'
      });
    }

    if (
      action === 'REMOVED' &&
      (typeof reason !== 'string' || !reason.trim())
    ) {
      return res.status(400).json({
        error: 'A reason is required when removing a listing.'
      });
    }

    if (reason !== undefined && (
      typeof reason !== 'string' || reason.trim().length > 500
    )) {
      return res.status(400).json({
        error: 'Reason must be 500 characters or fewer.'
      });
    }

    const cleanReason = reason?.trim() || null;

    const result = await prisma.$transaction(
      async (tx) => {
        const existing = await tx.item.findUnique({
          where: { id: req.params.id },
          select: {
            id: true,
            isRemoved: true
          }
        });

        if (!existing) {
          const error = new Error('Listing not found.');
          error.status = 404;
          throw error;
        }

        if (action === 'REMOVED' && existing.isRemoved) {
          const error = new Error('This listing is already removed.');
          error.status = 409;
          throw error;
        }

        if (action === 'RESTORED' && !existing.isRemoved) {
          const error = new Error('This listing is not removed.');
          error.status = 409;
          throw error;
        }

        const updatedItem = await tx.item.update({
          where: { id: existing.id },
          data: action === 'REMOVED'
            ? {
                isRemoved: true,
                removedAt: new Date(),
                removalReason: cleanReason,
                removedBy: req.user.sub
              }
            : {
                isRemoved: false,
                removedAt: null,
                removalReason: null,
                removedBy: null
              },
          include: {
            owner: {
              select: {
                id: true,
                name: true,
                email: true
              }
            }
          }
        });

        await tx.listingModerationAction.create({
          data: {
            itemId: existing.id,
            adminId: req.user.sub,
            action,
            reason: cleanReason
          }
        });

        return updatedItem;
      },
      {
        isolationLevel: 'Serializable'
      }
    );

    res.json({
      message: action === 'REMOVED'
        ? 'Listing removed successfully.'
        : 'Listing restored successfully.',
      item: result
    });
  } catch (error) {
    if (error.code === 'P2034') {
      return res.status(409).json({
        error: 'Another moderation action occurred. Please try again.'
      });
    }

    if (error.status) {
      return res.status(error.status).json({ error: error.message });
    }

    next(error);
  }
});

export default router;
