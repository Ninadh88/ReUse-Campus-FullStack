
import { Router } from 'express';
import { prisma } from '../db.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();

router.use(requireAuth);

// Get the signed-in user's notification preferences
router.get('/preferences', async (req, res, next) => {
  try {
    const preferences = await prisma.user.findUnique({
      where: { id: req.user.sub },
      select: {
        receiveRequestNotifications: true,
        receivePickupNotifications: true,
        receiveSavedSearchNotifications: true,
      },
    });

    if (!preferences) {
      return res.status(404).json({ error: 'User not found.' });
    }

    res.json(preferences);
  } catch (error) {
    next(error);
  }
});

// Update the signed-in user's notification preferences
router.patch('/preferences', async (req, res, next) => {
  try {
    const allowedFields = [
      'receiveRequestNotifications',
      'receivePickupNotifications',
      'receiveSavedSearchNotifications',
    ];

    const updates = {};

    for (const field of allowedFields) {
      if (Object.prototype.hasOwnProperty.call(req.body, field)) {
        if (typeof req.body[field] !== 'boolean') {
          return res.status(400).json({
            error: `${field} must be a boolean.`,
          });
        }

        updates[field] = req.body[field];
      }
    }

    if (Object.keys(updates).length === 0) {
      return res.status(400).json({
        error: 'At least one valid preference is required.',
      });
    }

    const preferences = await prisma.user.update({
      where: { id: req.user.sub },
      data: updates,
      select: {
        receiveRequestNotifications: true,
        receivePickupNotifications: true,
        receiveSavedSearchNotifications: true,
      },
    });

    res.json({
      message: 'Notification preferences updated.',
      preferences,
    });
  } catch (error) {
    next(error);
  }
});


// Get the signed-in user's notifications
router.get('/', async (req, res, next) => {
    try {
      const [notifications, unreadCount] = await Promise.all([
    prisma.notification.findMany({
      where: { userId: req.user.sub },
      orderBy: { createdAt: 'desc' },
      take: 50
    }),

    prisma.notification.count({
      where: {
        userId: req.user.sub,
        isRead: false
      }
    })
  ]);

    res.json({ notifications, unreadCount });
  } catch (error) {
    next(error);
  }
});

// Mark one notification as read
router.patch('/:id/read', async (req, res, next) => {
  try {
    const result = await prisma.notification.updateMany({
      where: {
        id: req.params.id,
        userId: req.user.sub
      },
      data: { isRead: true }
    });

    if (result.count === 0) {
      return res.status(404).json({ error: 'Notification not found.' });
    }

    res.json({ message: 'Notification marked as read.' });
  } catch (error) {
    next(error);
  }
});

// Mark all notifications as read
router.patch('/read-all', async (req, res, next) => {
  try {
    await prisma.notification.updateMany({
      where: {
        userId: req.user.sub,
        isRead: false
      },
      data: { isRead: true }
    });

    res.json({ message: 'All notifications marked as read.' });
  } catch (error) {
    next(error);
  }
});

export default router;
