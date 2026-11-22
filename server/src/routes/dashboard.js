
import { Router } from 'express';
import { prisma } from '../db.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();

router.get('/', requireAuth, async (req, res, next) => {
  try {
    const userId = req.user.sub;
    const now = new Date();

    const activeStatuses = [
      'PENDING',
      'APPROVED',
      'RETURN_REQUESTED'
    ];

    const completedStatuses = [
      'RETURNED',
      'COMPLETED'
    ];

    const [
      totalListings,
      availableItems,
      myListings,
      pendingRequests,
      activeRequests,
      sentRequests,
      receivedRequests,
      completedTransactions,
      overdueBorrowings,
      byMode,
      recentRequests
    ] = await Promise.all([
      prisma.item.count(),

      prisma.item.count({
        where: { status: 'AVAILABLE' }
      }),

      prisma.item.count({
        where: { ownerId: userId }
      }),

      prisma.request.count({
        where: {
          OR: [
            { ownerId: userId },
            { requesterId: userId }
          ],
          status: 'PENDING'
        }
      }),

      prisma.request.count({
        where: {
          OR: [
            { ownerId: userId },
            { requesterId: userId }
          ],
          status: { in: activeStatuses }
        }
      }),

      prisma.request.count({
        where: { requesterId: userId }
      }),

      prisma.request.count({
        where: { ownerId: userId }
      }),

      prisma.request.count({
        where: {
          OR: [
            { ownerId: userId },
            { requesterId: userId }
          ],
          status: { in: completedStatuses }
        }
      }),

      prisma.request.count({
        where: {
          requesterId: userId,
          type: 'BORROW',
          status: {
            in: ['APPROVED', 'RETURN_REQUESTED']
          },
          dueDate: { lt: now }
        }
      }),

      prisma.item.groupBy({
        by: ['mode'],
        _count: { _all: true }
      }),

      prisma.request.findMany({
        where: {
          OR: [
            { ownerId: userId },
            { requesterId: userId }
          ]
        },
        include: {
          item: {
            select: {
              id: true,
              title: true,
              mode: true
            }
          },
          owner: {
            select: {
              id: true,
              name: true
            }
          },
          requester: {
            select: {
              id: true,
              name: true
            }
          }
        },
        orderBy: {
          createdAt: 'desc'
        },
        take: 6
      })
    ]);

    res.json({
      totalListings,
      availableItems,
      myListings,
      pendingRequests,
      activeRequests,
      sentRequests,
      receivedRequests,
      completedTransactions,
      overdueBorrowings,
      byMode: byMode.map(row => ({
        mode: row.mode,
        count: row._count._all
      })),
      recentRequests
    });

  } catch (error) {
    next(error);
  }
});

export default router;
