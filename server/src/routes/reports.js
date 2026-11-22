
import { Router } from 'express';
import { PrismaClient } from '@prisma/client';
import { requireAuth } from '../middleware/auth.js';

const router = Router();
const prisma = new PrismaClient();

router.use(requireAuth);

// Allowed report reasons
const allowedReasons = [
  'SPAM',
  'SCAM',
  'INAPPROPRIATE_CONTENT',
  'PROHIBITED_ITEM',
  'MISLEADING_INFORMATION',
  'HARASSMENT',
  'FAKE_PROFILE',
  'OTHER'
];

// Create a report
router.post('/', async (req, res, next) => {
  try {
    const { target, reason, description, itemId, reportedUserId } = req.body;

    if (!['LISTING', 'USER'].includes(target)) {
      return res.status(400).json({ error: 'Invalid report target.' });
    }

    if (!allowedReasons.includes(reason)) {
      return res.status(400).json({ error: 'Invalid report reason.' });
    }

    if (
      description !== undefined &&
      (typeof description !== 'string' || description.length > 500)
    ) {
      return res.status(400).json({
        error: 'Description must be 500 characters or fewer.'
      });
    }

    if (target === 'LISTING' && (!itemId || reportedUserId)) {
      return res.status(400).json({ error: 'Invalid listing report data.' });
    }

    if (target === 'USER' && (!reportedUserId || itemId)) {
      return res.status(400).json({ error: 'Invalid user report data.' });
    }

    if (
      (target === 'USER' && reportedUserId === req.user.sub)
    ) {
      return res.status(400).json({ error: 'You cannot report yourself.' });
    }

    if (target === 'LISTING') {
      const item = await prisma.item.findUnique({
        where: { id: itemId },
        select: { id: true, ownerId: true }
      });

      if (!item) {
        return res.status(404).json({ error: 'Listing not found.' });
      }

      if (item.ownerId === req.user.sub) {
        return res.status(400).json({ error: 'You cannot report your own listing.' });
      }
    }

    if (target === 'USER') {
      const user = await prisma.user.findUnique({
        where: { id: reportedUserId },
        select: { id: true }
      });

      if (!user) {
        return res.status(404).json({ error: 'User not found.' });
      }
    }

    const report = await prisma.report.create({
      data: {
        target,
        reason,
        description: description?.trim() || null,
        reporterId: req.user.sub,
        itemId: target === 'LISTING' ? itemId : null,
        reportedUserId:
          target === 'USER' ? reportedUserId : null
      }
    });

    res.status(201).json({
      message: 'Report submitted successfully.',
      report
    });
  } catch (error) {
    if (error.code === 'P2002') {
      return res.status(409).json({
        error: 'You have already reported this.'
      });
    }

    next(error);
  }
});

export default router;
