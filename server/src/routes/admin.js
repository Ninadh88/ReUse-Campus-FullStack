
import { Router } from 'express';
import { prisma } from '../db.js';
import { requireAuth } from '../middleware/auth.js';
import { requireAdmin } from '../middleware/admin.js';

const router = Router();

// Every endpoint in this file requires an authenticated admin.
router.use(requireAuth, requireAdmin);

// GET /api/admin/dashboard
router.get('/dashboard', async (req, res, next) => {
  try {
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
      totalUsers,
      studentUsers,
      totalListings,
      availableListings,
      totalRequests,
      activeRequests,
      completedTransactions,
      totalReports,
      pendingReports,
      resolvedReports,
      recentReports,
      recentRequests
    ] = await Promise.all([
      prisma.user.count(),

      prisma.user.count({
        where: { role: 'STUDENT' }
      }),

      prisma.item.count(),

      prisma.item.count({
        where: { status: 'AVAILABLE' }
      }),

      prisma.request.count(),

      prisma.request.count({
        where: {
          status: { in: activeStatuses }
        }
      }),

      prisma.request.count({
        where: {
          status: { in: completedStatuses }
        }
      }),

      prisma.report.count(),

      prisma.report.count({
        where: { status: 'PENDING' }
      }),

      prisma.report.count({
        where: {
          status: { in: ['RESOLVED', 'DISMISSED'] }
        }
      }),

      prisma.report.findMany({
        orderBy: { createdAt: 'desc' },
        take: 5,
        select: {
          id: true,
          target: true,
          reason: true,
          status: true,
          description: true,
          createdAt: true,
          reporter: {
            select: {
              id: true,
              name: true
            }
          },
          reportedUser: {
            select: {
              id: true,
              name: true
            }
          },
          item: {
            select: {
              id: true,
              title: true
            }
          }
        }
      }),

      prisma.request.findMany({
        orderBy: { createdAt: 'desc' },
        take: 5,
        select: {
          id: true,
          status: true,
          type: true,
          pickupStatus: true,
          createdAt: true,
          dueDate: true,
          item: {
            select: {
              id: true,
              title: true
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
        }
      })
    ]);

    res.json({
      statistics: {
        totalUsers,
        studentUsers,
        totalListings,
        availableListings,
        totalRequests,
        activeRequests,
        completedTransactions,
        totalReports,
        pendingReports,
        resolvedReports
      },
      recentReports,
      recentRequests
    });
  } catch (error) {
    next(error);
  }
});

export default router;
