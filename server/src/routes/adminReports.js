import { Router } from 'express';
import { prisma } from '../db.js';
import { requireAuth } from '../middleware/auth.js';
import { requireAdmin } from '../middleware/admin.js';

const router = Router();

router.use(requireAuth, requireAdmin);

// GET /api/admin/reports
// List reports with filters and pagination.
router.get('/', async (req, res, next) => {
  try {
    const status = String(req.query.status || '').toUpperCase();
    const target = String(req.query.target || '').toUpperCase();

    const page = Math.max(
      1,
      Number.parseInt(req.query.page, 10) || 1
    );

    const limit = Math.min(
      50,
      Math.max(1, Number.parseInt(req.query.limit, 10) || 20)
    );

    const validStatuses = [
      'PENDING',
      'REVIEWED',
      'RESOLVED',
      'DISMISSED'
    ];

    if (status && !validStatuses.includes(status)) {
      return res.status(400).json({
        error: 'Invalid report status filter.'
      });
    }

    if (target && !['LISTING', 'USER'].includes(target)) {
      return res.status(400).json({
        error: 'Invalid report target filter.'
      });
    }

    const where = {
      ...(status ? { status } : {}),
      ...(target ? { target } : {})
    };

    const [reports, totalReports] = await Promise.all([
      prisma.report.findMany({
        where,
        include: {
          reporter: {
            select: {
              id: true,
              name: true,
              email: true
            }
          },
          reportedUser: {
            select: {
              id: true,
              name: true,
              email: true,
              isSuspended: true
            }
          },
          item: {
            select: {
              id: true,
              title: true,
              description: true,
              category: true,
              mode: true,
              price: true,
              condition: true,
              imageUrl: true,
              imageUrls: true,
              status: true,
              owner: {
                select: {
                  id: true,
                  name: true,
                  email: true
                }
              }
            }
          }
        },
        orderBy: {
          createdAt: 'desc'
        },
        skip: (page - 1) * limit,
        take: limit
      }),

      prisma.report.count({ where })
    ]);

    res.json({
      reports,
      pagination: {
        page,
        limit,
        totalReports,
        totalPages: Math.ceil(totalReports / limit)
      }
    });
  } catch (error) {
    next(error);
  }
});

// GET /api/admin/reports/:id
// Get complete details of one report.
router.get('/:id', async (req, res, next) => {
  try {
    const report = await prisma.report.findUnique({
      where: {
        id: req.params.id
      },
      include: {
        reporter: {
          select: {
            id: true,
            name: true,
            email: true
          }
        },
        reportedUser: {
          select: {
            id: true,
            name: true,
            email: true,
            isSuspended: true
          }
        },
        item: {
          include: {
            owner: {
              select: {
                id: true,
                name: true,
                email: true
              }
            }
          }
        }
      }
    });

    if (!report) {
      return res.status(404).json({
        error: 'Report not found.'
      });
    }

    res.json({ report });
  } catch (error) {
    next(error);
  }
});


// GET /api/admin/reports/:id/history
// Retrieve the administrator action history for a report.
router.get('/:id/history', async (req, res, next) => {
  try {
    const report = await prisma.report.findUnique({
      where: { id: req.params.id },
      select: { id: true }
    });

    if (!report) {
      return res.status(404).json({
        error: 'Report not found.'
      });
    }

    const actions = await prisma.reportAction.findMany({
      where: {
        reportId: req.params.id
      },
      include: {
        admin: {
          select: {
            id: true,
            name: true,
            email: true
          }
        }
      },
      orderBy: {
        createdAt: 'desc'
      }
    });

    res.json({ actions });
  } catch (error) {
    next(error);
  }
});


// PATCH /api/admin/reports/:id/status
// Update report status and administrator note.

router.patch('/:id/status', async (req, res, next) => {
  try {
    const { status, adminNote } = req.body;

    const validStatuses = [
      'PENDING',
      'REVIEWED',
      'RESOLVED',
      'DISMISSED'
    ];

    if (!validStatuses.includes(status)) {
      return res.status(400).json({
        error: 'Invalid report status.'
      });
    }

    if (
      adminNote !== undefined &&
      (typeof adminNote !== 'string' ||
        adminNote.trim().length > 500)
    ) {
      return res.status(400).json({
        error: 'Admin note must be 500 characters or fewer.'
      });
    }

    const result = await prisma.$transaction(async (tx) => {
      const existingReport = await tx.report.findUnique({
        where: { id: req.params.id }
      });

      if (!existingReport) {
        const error = new Error('Report not found.');
        error.status = 404;
        throw error;
      }

      const updatedReport = await tx.report.update({
        where: { id: req.params.id },
        data: {
          status,
          ...(adminNote !== undefined
            ? { adminNote: adminNote.trim() || null }
            : {}),
          reviewedAt: status === 'PENDING' ? null : new Date()
        }
      });

      // Record this administrator action.
      const action = await tx.reportAction.create({
        data: {
          reportId: existingReport.id,
          adminId: req.user.sub,
          previousStatus: existingReport.status,
          newStatus: status,
          adminNote: updatedReport.adminNote
        }
      });

      return { updatedReport, action };
    }, {
      isolationLevel: 'Serializable'
    });

    res.json({
      message: 'Report updated successfully.',
      report: result.updatedReport,
      action: result.action
    });
  } catch (error) {
    if (error.code === 'P2034') {
      return res.status(409).json({
        error: 'Another report update happened at the same time. Please try again.'
      });
    }

    if (error.status) {
      return res.status(error.status).json({
        error: error.message
      });
    }

    next(error);
  }
});


export default router;
