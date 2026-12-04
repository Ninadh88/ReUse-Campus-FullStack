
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

    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

    const [
      totalUsers,
      studentUsers,
      activeUsers,
      suspendedUsers,
      newUsersLast30Days,

      totalListings,
      activeListings,
      removedListings,
      availableListings,
      reservedListings,
      completedListings,
      categoryDistribution,

      totalRequests,
      activeRequests,
      completedTransactions,
      transactionActivityRequests,

      totalReports,
      pendingReports,
      resolvedReports,

      recentReports,
      recentRequests
    ] = await Promise.all([
      // User analytics
      prisma.user.count(),

      prisma.user.count({
        where: { role: 'STUDENT' }
      }),

      prisma.user.count({
        where: { isSuspended: false }
      }),

      prisma.user.count({
        where: { isSuspended: true }
      }),

      prisma.user.count({
        where: {
          createdAt: { gte: thirtyDaysAgo }
        }
      }),

      // Listing analytics
      prisma.item.count(),

      prisma.item.count({
        where: { isRemoved: false }
      }),

      prisma.item.count({
        where: { isRemoved: true }
      }),

      prisma.item.count({
        where: {
          status: 'AVAILABLE',
          isRemoved: false
        }
      }),

      prisma.item.count({
        where: {
          status: 'RESERVED',
          isRemoved: false
        }
      }),

      prisma.item.count({
        where: {
          status: 'COMPLETED',
          isRemoved: false
        }
      }),

      prisma.item.groupBy({
        by: ['category'],
        where: { isRemoved: false },
        _count: { id: true },
        orderBy: {
          _count: { id: 'desc' }
        }
      }),

      // Transaction analytics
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
      prisma.request.findMany({
        where: {
          createdAt: {
            gte: thirtyDaysAgo
          }
        },
        select: {
          createdAt: true
        }
      }),

      // Report analytics
      prisma.report.count(),

      prisma.report.count({
        where: { status: 'PENDING' }
      }),

      prisma.report.count({
        where: {
          status: { in: ['RESOLVED', 'DISMISSED'] }
        }
      }),

      // Recent reports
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

      // Recent transactions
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

    const activityMap = {};

    transactionActivityRequests.forEach((request) => {
      const dateKey = request.createdAt.toISOString().slice(0, 10);

      activityMap[dateKey] = (activityMap[dateKey] || 0) + 1;
    });

    const transactionActivity = Array.from(
      { length: 30 },
      (_, index) => {
        const date = new Date();
        date.setUTCHours(0, 0, 0, 0);
        date.setUTCDate(date.getUTCDate() - (29 - index));

        const dateKey = date.toISOString().slice(0, 10);

        return {
          date: dateKey,
          count: activityMap[dateKey] || 0
        };
      }
    );


    res.json({
      statistics: {
        totalUsers,
        studentUsers,
        activeUsers,
        suspendedUsers,
        newUsersLast30Days,

        totalListings,
        activeListings,
        removedListings,
        availableListings,
        reservedListings,
        completedListings,

        totalRequests,
        activeRequests,
        completedTransactions,

        totalReports,
        pendingReports,
        resolvedReports
      },

      categoryDistribution: categoryDistribution.map((entry) => ({
        category: entry.category,
        count: entry._count.id
      })),

      transactionActivity,
      recentReports,
      recentRequests
    });
  } catch (error) {
    next(error);
  }
});
// GET /api/admin/settings
router.get('/settings', async (req, res, next) => {
  try {
    const settings = await prisma.platformSettings.upsert({
      where: { id: 'global' },
      update: {},
      create: {
        id: 'global'
      }
    });

    res.json({ settings });
  } catch (error) {
    next(error);
  }
});
// PUT /api/admin/settings
router.put('/settings', async (req, res, next) => {
  try {
    const {
      platformName,
      platformDescription,
      contactEmail,
      allowNewListings,
      allowNewRequests,
      allowRegistration
    } = req.body;

    const updates = {};

    // Validate text settings
    if (platformName !== undefined) {
      if (
        typeof platformName !== 'string' ||
        !platformName.trim() ||
        platformName.trim().length > 100
      ) {
        return res.status(400).json({
          message: 'Platform name must be between 1 and 100 characters.'
        });
      }

      updates.platformName = platformName.trim();
    }

    if (platformDescription !== undefined) {
      if (
        typeof platformDescription !== 'string' ||
        platformDescription.length > 500
      ) {
        return res.status(400).json({
          message: 'Platform description cannot exceed 500 characters.'
        });
      }

      updates.platformDescription = platformDescription.trim();
    }

    if (contactEmail !== undefined) {
      if (
        typeof contactEmail !== 'string' ||
        (contactEmail.trim() &&
          !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contactEmail.trim()))
      ) {
        return res.status(400).json({
          message: 'Please provide a valid contact email.'
        });
      }

      updates.contactEmail = contactEmail.trim();
    }

    // Validate marketplace toggles
    const booleanFields = [
      'allowNewListings',
      'allowNewRequests',
      'allowRegistration'
    ];

    for (const field of booleanFields) {
      if (req.body[field] !== undefined) {
        if (typeof req.body[field] !== 'boolean') {
          return res.status(400).json({
            message: `${field} must be a boolean value.`
          });
        }

        updates[field] = req.body[field];
      }
    }

    if (Object.keys(updates).length === 0) {
      return res.status(400).json({
        message: 'No valid settings provided.'
      });
    }

    const settings = await prisma.platformSettings.upsert({
      where: { id: 'global' },
      update: updates,
      create: {
        id: 'global',
        ...updates
      }
    });

    res.json({
      message: 'Platform settings updated successfully.',
      settings
    });
  } catch (error) {
    next(error);
  }
});


export default router;
