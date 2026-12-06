
import { Router } from 'express';
import { prisma } from '../db.js';
import { requireAuth } from '../middleware/auth.js';
import { requireAdmin } from '../middleware/admin.js';

const router = Router();

router.use(requireAuth, requireAdmin);

// GET /api/admin/users
// List, search and filter users.
router.get('/', async (req, res, next) => {
  try {
    const search = String(req.query.search || '').trim();
    const role = String(req.query.role || '').toUpperCase();
    const status = String(req.query.status || '').toUpperCase();

    const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
    const limit = Math.min(
      50,
      Math.max(1, Number.parseInt(req.query.limit, 10) || 20)
    );

    if (role && !['STUDENT', 'ADMIN'].includes(role)) {
      return res.status(400).json({ error: 'Invalid role filter.' });
    }

    if (status && !['ACTIVE', 'SUSPENDED'].includes(status)) {
      return res.status(400).json({ error: 'Invalid status filter.' });
    }

    const where = {
      ...(role ? { role } : {}),
      ...(status === 'ACTIVE' ? { isSuspended: false } : {}),
      ...(status === 'SUSPENDED' ? { isSuspended: true } : {}),
      ...(search
        ? {
            OR: [
              { name: { contains: search, mode: 'insensitive' } },
              { email: { contains: search, mode: 'insensitive' } }
            ]
          }
        : {})
    };

    const [users, totalUsers] = await Promise.all([
      prisma.user.findMany({
        where,
        select: {
          id: true,
          name: true,
          email: true,
          role: true,
          phone: true,
          department: true,
          studyYear: true,
          avatarUrl: true,
          isSuspended: true,
          suspendedAt: true,
          suspensionReason: true,
          createdAt: true,
          _count: {
            select: {
              items: true,
              sentRequests: true,
              ownedRequests: true,
              reviewsGiven: true,
              reviewsReceived: true
            }
          }
        },
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit
      }),
      prisma.user.count({ where })
    ]);

    res.json({
      users,
      pagination: {
        page,
        limit,
        totalUsers,
        totalPages: Math.ceil(totalUsers / limit)
      }
    });
  } catch (error) {
    next(error);
  }
});

// GET /api/admin/users/:id
// View an individual user's details.
router.get('/:id', async (req, res, next) => {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.params.id },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        phone: true,
        department: true,
        studyYear: true,
        bio: true,
        avatarUrl: true,
        isSuspended: true,
        suspendedAt: true,
        suspensionReason: true,
        createdAt: true,
        updatedAt: true,
        _count: {
          select: {
            items: true,
            sentRequests: true,
            ownedRequests: true,
            reviewsGiven: true,
            reviewsReceived: true,
            reportsMade: true,
            reportsAgainst: true
          }
        }
      }
    });

    if (!user) {
      return res.status(404).json({ error: 'User not found.' });
    }

    res.json({ user });
  } catch (error) {
    next(error);
  }
});

// PATCH /api/admin/users/:id/suspension
// Suspend or reactivate an account.

router.patch('/:id/suspension', async (req, res, next) => {
  try {
    const { isSuspended, reason } = req.body;

    if (typeof isSuspended !== 'boolean') {
      return res.status(400).json({
        error: 'isSuspended must be true or false.'
      });
    }

    if (isSuspended && req.params.id === req.user.sub) {
      return res.status(400).json({
        error: 'You cannot suspend your own account.'
      });
    }

    if (
      reason !== undefined &&
      (typeof reason !== 'string' || reason.trim().length > 500)
    ) {
      return res.status(400).json({
        error: 'Suspension reason must be 500 characters or fewer.'
      });
    }

    const user = await prisma.$transaction(async (tx) => {
      const target = await tx.user.findUnique({
        where: { id: req.params.id },
        select: {
          id: true,
          isSuspended: true,
          role: true
        }
      });

      if (!target) {
        const error = new Error('User not found.');
        error.status = 404;
        throw error;
      }

      // Protect the last active administrator.
      if (
        isSuspended &&
        target.role === 'ADMIN' &&
        !target.isSuspended
      ) {
        const activeAdminCount = await tx.user.count({
          where: {
            role: 'ADMIN',
            isSuspended: false
          }
        });

        if (activeAdminCount <= 1) {
          const error = new Error(
            'You cannot suspend the last active administrator.'
          );
          error.status = 400;
          throw error;
        }
      }

      return tx.user.update({
        where: { id: target.id },
        data: isSuspended
          ? {
              isSuspended: true,
              suspendedAt: new Date(),
              suspensionReason: reason?.trim() || null
            }
          : {
              isSuspended: false,
              suspendedAt: null,
              suspensionReason: null
            },
        select: {
          id: true,
          name: true,
          email: true,
          role: true,
          isSuspended: true,
          suspendedAt: true,
          suspensionReason: true
        }
      });
    }, {
      isolationLevel: 'Serializable'
    });

    res.json({
      message: isSuspended
        ? 'Account suspended successfully.'
        : 'Account reactivated successfully.',
      user
    });
  } catch (error) {
    if (error.code === 'P2034') {
      return res.status(409).json({
        error: 'Another account change happened at the same time. Please try again.'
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


// PATCH /api/admin/users/:id/role
// Promote a student or demote an admin.


router.patch('/:id/role', async (req, res, next) => {
  try {
    const { role } = req.body;

    if (!['STUDENT', 'ADMIN'].includes(role)) {
      return res.status(400).json({
        error: 'Role must be STUDENT or ADMIN.'
      });
    }

    if (req.params.id === req.user.sub && role !== 'ADMIN') {
      return res.status(400).json({
        error: 'You cannot demote your own admin account.'
      });
    }

    const user = await prisma.$transaction(async (tx) => {
      const target = await tx.user.findUnique({
        where: { id: req.params.id },
        select: {
          id: true,
          role: true,
          isSuspended: true
        }
      });

      if (!target) {
        const error = new Error('User not found.');
        error.status = 404;
        throw error;
      }

      // Protect the last active administrator.
      if (
        target.role === 'ADMIN' &&
        role === 'STUDENT' &&
        !target.isSuspended
      ) {
        const activeAdminCount = await tx.user.count({
          where: {
            role: 'ADMIN',
            isSuspended: false
          }
        });

        if (activeAdminCount <= 1) {
          const error = new Error(
            'You cannot demote the last active administrator.'
          );
          error.status = 400;
          throw error;
        }
      }

      return tx.user.update({
        where: { id: target.id },
        data: { role },
        select: {
          id: true,
          name: true,
          email: true,
          role: true
        }
      });
    }, {
      isolationLevel: 'Serializable'
    });

    res.json({
      message: `User role updated to ${role}.`,
      user
    });
  } catch (error) {
    if (error.code === 'P2034') {
      return res.status(409).json({
        error: 'Another account change happened at the same time. Please try again.'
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
// DELETE /api/admin/users/:id — permanently delete another user's account.
router.delete('/:id', async (req, res, next) => {
  try {
    if (req.params.id === req.user.sub) {
      return res.status(400).json({ error: 'You cannot delete your own account from admin user management.' });
    }

    await prisma.$transaction(async (tx) => {
      const target = await tx.user.findUnique({
        where: { id: req.params.id },
        select: { id: true, role: true, isSuspended: true }
      });

      if (!target) {
        const error = new Error('User not found.');
        error.status = 404;
        throw error;
      }

      if (target.role === 'ADMIN' && !target.isSuspended) {
        const activeAdmins = await tx.user.count({
          where: { role: 'ADMIN', isSuspended: false }
        });
        if (activeAdmins <= 1) {
          const error = new Error('You cannot delete the last active administrator.');
          error.status = 400;
          throw error;
        }
      }

      await tx.user.delete({ where: { id: target.id } });
    }, { isolationLevel: 'Serializable' });

    return res.json({ message: 'User account deleted successfully.' });
  } catch (error) {
    if (error.code === 'P2034') {
      return res.status(409).json({ error: 'Another account change happened at the same time. Please try again.' });
    }
    if (error.status) return res.status(error.status).json({ error: error.message });
    next(error);
  }
});



export default router;
