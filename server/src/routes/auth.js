
import { Router } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { z } from 'zod';
import { prisma } from '../db.js';
import { requireAuth } from '../middleware/auth.js';
import multer from 'multer';
import path from 'path';
import { fileURLToPath } from 'url';

const router = Router();
const here = path.dirname(fileURLToPath(import.meta.url));
const uploadDir = path.resolve(here, '../../uploads');

const avatarStorage = multer.diskStorage({
  destination: uploadDir,
  filename: (req, file, cb) => {
    const extension = path.extname(file.originalname).toLowerCase();
    cb(null, `avatar-${Date.now()}-${Math.round(Math.random() * 1e9)}${extension}`);
  }
});

const avatarUpload = multer({
  storage: avatarStorage,
  limits: { fileSize: 4 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    if (/^image\/(jpeg|png|webp|gif)$/.test(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('Only JPG, PNG, WEBP or GIF images are allowed.'));
    }
  }
});

const registerSchema = z.object({
  name: z.string().trim().min(2).max(60),
  email: z.string().trim().email().max(120),
  password: z.string().min(8).max(72)
});

const loginSchema = z.object({
  email: z.string().trim().email(),
  password: z.string().min(1).max(72)
});

// Convert empty optional fields into null.
const emptyToNull = (schema) =>
  z.preprocess(
    (value) => value === '' ? null : value,
    schema.nullable().optional()
  );

const profileSchema = z.object({
  name: z.string().trim().min(2).max(60),

  phone: emptyToNull(
    z.string().trim().max(20, 'Phone number is too long.')
  ),

  department: emptyToNull(
    z.string().trim().max(80, 'Department is too long.')
  ),
  branch: emptyToNull(
    z.string().trim().max(100, 'Branch is too long.')
  ),

  showPhone: z.preprocess(
    (value) => value === 'true' || value === true,
    z.boolean()
  ).optional(),

  studyYear: z.preprocess(
    (value) => value === '' || value === null ? null : value,
    z.coerce.number().int().min(1).max(4).nullable().optional()
  ),

  bio: emptyToNull(
    z.string().trim().max(300, 'Bio cannot exceed 300 characters.')
  ),

  avatarUrl: emptyToNull(
    z.string().trim().url('Enter a valid avatar URL.').max(500)
  )
});


const safeUser = ({
  id,
  name,
  email,
  role,
  phone,
  department,
  branch,
  showPhone,
  studyYear,
  bio,
  avatarUrl,
  createdAt
}) => ({
  id,
  name,
  email,
  role,
  phone,
  department,
  branch,
  showPhone,
  studyYear,
  bio,
  avatarUrl,
  createdAt
});


const issueToken = (user) =>
  jwt.sign(
    { sub: user.id, email: user.email },
    process.env.JWT_SECRET,
    { expiresIn: '7d' }
  );

router.post('/register', async (req, res, next) => {
  try {
    // Check whether new registrations are allowed.
    const settings = await prisma.platformSettings.upsert({
      where: { id: 'global' },
      update: {},
      create: { id: 'global' }
    });

    if (!settings.allowRegistration) {
      return res.status(403).json({
        error: 'New user registration is currently disabled by the platform administrator.'
      });
    }

    const parsed = registerSchema.safeParse(req.body);

    if (!parsed.success) {
      return res.status(400).json({
        error: parsed.error.issues[0].message
      });
    }

    const { name, password } = parsed.data;
    const email = parsed.data.email.toLowerCase();
    const passwordHash = await bcrypt.hash(password, 12);

    const user = await prisma.user.create({
      data: { name, email, passwordHash }
    });

    res.status(201).json({
      user: safeUser(user),
      token: issueToken(user)
    });
  } catch (error) {
    next(error);
  }
});


router.post('/login', async (req, res, next) => {
  try {
    const parsed = loginSchema.safeParse(req.body);

    if (!parsed.success) {
      return res.status(400).json({
        error: 'Enter a valid email and password.'
      });
    }

    const user = await prisma.user.findUnique({
      where: { email: parsed.data.email.toLowerCase() }
    });

    if (
      !user ||
      !(await bcrypt.compare(parsed.data.password, user.passwordHash))
    ) {
      return res.status(401).json({
        error: 'Incorrect email or password.'
      });
    }

    // Prevent suspended accounts from logging in.
    if (user.isSuspended) {
      return res.status(403).json({
        error: 'Your account has been suspended. Please contact an administrator.'
      });
    }

    res.json({
      user: safeUser(user),
      token: issueToken(user)
    });
  } catch (error) {
    next(error);
  }
});


router.get('/me', requireAuth, async (req, res, next) => {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.user.sub }
    });

    if (!user) {
      return res.status(401).json({
        error: 'Account not found.'
      });
    }

    res.json({ user: safeUser(user) });
  } catch (error) {
    next(error);
  }
});

router.patch('/profile', requireAuth, avatarUpload.single('avatar'), async (req, res, next) => {
  try {
      const parsed = profileSchema.safeParse(req.body);

      if (!parsed.success) {
        return res.status(400).json({
          error: parsed.error.issues[0].message
        });
      }

      const data = {
        ...parsed.data
      };

      if (req.file) {
        data.avatarUrl = `/uploads/${req.file.filename}`;
      }

      const user = await prisma.user.update({
        where: { id: req.user.sub },
        data
      });

      res.json({ user: safeUser(user) });
    } catch (error) {
      next(error);
    }
});

router.patch('/password', requireAuth, async (req, res, next) => {
  try {
    const parsed = z.object({
      currentPassword: z.string().min(1).max(72),
      newPassword: z.string().min(8).max(72)
    }).safeParse(req.body);

    if (!parsed.success) {
      return res.status(400).json({
        error: 'New password must contain at least 8 characters.'
      });
    }

    const user = await prisma.user.findUnique({
      where: { id: req.user.sub }
    });

    if (
      !user ||
      !(await bcrypt.compare(
        parsed.data.currentPassword,
        user.passwordHash
      ))
    ) {
      return res.status(400).json({
        error: 'Current password is incorrect.'
      });
    }

    const passwordHash = await bcrypt.hash(
      parsed.data.newPassword,
      12
    );

    await prisma.user.update({
      where: { id: req.user.sub },
      data: { passwordHash }
    });

    res.json({
      message: 'Password changed successfully.'
    });
  } catch (error) {
    next(error);
  }
});
// DELETE /api/auth/me — permanently delete the authenticated user's account.
router.delete('/me', requireAuth, async (req, res, next) => {
  try {
    const parsed = z.object({
      password: z.string().min(1).max(72)
    }).safeParse(req.body);

    if (!parsed.success) {
      return res.status(400).json({ error: 'Enter your current password to delete your account.' });
    }

    await prisma.$transaction(async (tx) => {
      const user = await tx.user.findUnique({
        where: { id: req.user.sub },
        select: { id: true, role: true, isSuspended: true, passwordHash: true }
      });

      if (!user || !(await bcrypt.compare(parsed.data.password, user.passwordHash))) {
        const error = new Error('Current password is incorrect.');
        error.status = 400;
        throw error;
      }

      if (user.role === 'ADMIN' && !user.isSuspended) {
        const activeAdmins = await tx.user.count({
          where: { role: 'ADMIN', isSuspended: false }
        });
        if (activeAdmins <= 1) {
          const error = new Error('You cannot delete the last active administrator. Promote another administrator first.');
          error.status = 400;
          throw error;
        }
      }

      await tx.user.delete({ where: { id: user.id } });
    }, { isolationLevel: 'Serializable' });

    return res.status(200).json({ message: 'Account deleted successfully.' });
  } catch (error) {
    if (error.code === 'P2034') {
      return res.status(409).json({ error: 'Another account change happened at the same time. Please try again.' });
    }
    if (error.status) return res.status(error.status).json({ error: error.message });
    next(error);
  }
});

export default router;
