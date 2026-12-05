import { Router } from 'express';
import multer from 'multer';
import path from 'path';
import { fileURLToPath } from 'url';
import { z } from 'zod';
import { prisma } from '../db.js';
import { requireAuth } from '../middleware/auth.js';
import fs from 'node:fs/promises';


const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const router = Router();
const here = path.dirname(fileURLToPath(import.meta.url));
const uploadDir = path.resolve(here, '../../uploads');
const storage = multer.diskStorage({
  destination: uploadDir,
  filename: (req, file, cb) => cb(null, `${Date.now()}-${Math.round(Math.random()*1e9)}${path.extname(file.originalname).toLowerCase()}`)
});

const upload = multer({
  storage,
  limits: {
    fileSize: 4 * 1024 * 1024,
    files: 5
  },
  fileFilter: (req, file, cb) => {
    if (/^image\/(jpeg|png|webp|gif)$/.test(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('Only JPG, PNG, WEBP or GIF images are allowed.'));
    }
  }
});

const include = {
  owner: {
    select: {
      id: true,
      name: true,
      phone: true,
      showPhone: true
    }
  }
};

const sanitizePublicItem = (item) => {
  if (!item?.owner) return item;

  const { showPhone, ...owner } = item.owner;

  return {
    ...item,
    owner: {
      ...owner,
      phone: showPhone ? owner.phone : null
    }
  };
};
const schema = z.object({
  title: z.string().trim().min(3).max(90),
  description: z.string().trim().min(5).max(600),
  category: z.string().trim().min(2).max(50),
  mode: z.enum(['SELL','EXCHANGE','DONATE','BORROW']),
  price: z.coerce.number().int().min(0).max(1000000).default(0),
  condition: z.enum(['LIKE_NEW','GOOD','USED','NEEDS_REPAIR']).default('GOOD'),
  location: z.string().max(100).optional()
});

router.get('/', async (req, res, next) => {
  try {
    const { q, category, mode, sort='recent' } = req.query;
    const where = { status: 'AVAILABLE', isRemoved: false};
    if (category && category !== 'All items') where.category = String(category);
    if (mode && mode !== 'All ways to reuse') where.mode = String(mode).toUpperCase();
    if (q) where.OR = [
      { title: { contains: String(q), mode: 'insensitive' } },
      { description: { contains: String(q), mode: 'insensitive' } },
      { category: { contains: String(q), mode: 'insensitive' } }
    ];
    const orderBy = sort === 'price-low' ? { price: 'asc' } : sort === 'price-high' ? { price: 'desc' } : { createdAt: 'desc' };
    const items = await prisma.item.findMany({
      where,
      include,
      orderBy,
      take: 100
    });

    res.json({
      items: items.map(sanitizePublicItem)
    });
  } catch (error) { next(error); }
});

router.get('/mine', requireAuth, async (req, res, next) => {
  try {
    const items = await prisma.item.findMany({ where: { ownerId: req.user.sub }, include, orderBy: { createdAt: 'desc' } });
    res.json({ items });
  } catch (error) { next(error); }
});


router.post('/', requireAuth, upload.array('images', 5), async (req, res, next) => {
  try {
    // Check whether the platform allows new listings.
    const settings = await prisma.platformSettings.upsert({
      where: { id: 'global' },
      update: {},
      create: { id: 'global' }
    });

    if (!settings.allowNewListings) {
      // Clean up uploaded images because the listing is rejected.
      await Promise.all(
        (req.files || []).map(file =>
          fs.unlink(file.path).catch(() => {})
        )
      );

      return res.status(403).json({
        error: 'New listings are currently disabled by the platform administrator.'
      });
    }

    const parsed = schema.safeParse(req.body);

    if (!parsed.success) {
      return res.status(400).json({
        error: parsed.error.issues[0].message
      });
    }

    const data = parsed.data;
    const files = req.files || [];

    const totalSize = files.reduce((total, file) => total + file.size, 0);

    if (totalSize > 20 * 1024 * 1024) {
      return res.status(400).json({
        error: 'The total size of all images must not exceed 20 MB.'
      });
    }

    const imageUrls = files.map(file => `/uploads/${file.filename}`);

    const item = await prisma.item.create({
      data: {
        ...data,
        price: data.mode === 'SELL' ? data.price : 0,
        ownerId: req.user.sub,
        imageUrl: imageUrls[0] || null,
        imageUrls
      },
      include
    });

    // Find saved searches matching this newly created listing
    try {
      const savedSearches = await prisma.savedSearch.findMany({
        where: {
          userId: { not: req.user.sub }
        },
        select: {
          userId: true,
          name: true,
          query: true,
          category: true,
          mode: true
        }
      });

      const modeMap = {
        "All ways to reuse": null,
        "Sell": "SELL",
        "Exchange": "EXCHANGE",
        "Donate": "DONATE",
        "Borrow": "BORROW"
      };

      const matchingUserIds = new Set();

      for (const search of savedSearches) {
        const keyword = search.query?.trim().toLowerCase() || "";

        const keywordMatches =
          !keyword ||
          `${item.title} ${item.description}`
            .toLowerCase()
            .includes(keyword);

        const categoryMatches =
          !search.category ||
          search.category === "All items" ||
          search.category.toLowerCase() === item.category.toLowerCase();

        const expectedMode = modeMap[search.mode];

        const modeMatches =
          !expectedMode || expectedMode === item.mode;

        if (keywordMatches && categoryMatches && modeMatches) {
          matchingUserIds.add(search.userId);
        }
      }

      // Send only one notification per user for this listing

// Send only one notification per user for this listing,
// but only if they have saved-search notifications enabled.
    if (matchingUserIds.size > 0) {
      const eligibleUsers = await prisma.user.findMany({
        where: {
          id: { in: [...matchingUserIds] },
          receiveSavedSearchNotifications: true,
        },
        select: {
          id: true,
        },
      });

      if (eligibleUsers.length > 0) {
        await prisma.notification.createMany({
          data: eligibleUsers.map(user => ({
            userId: user.id,
            itemId: item.id,
            title: "New matching listing!",
            message: `"${item.title}" matches one of your saved searches.`,
            type: "SAVED_SEARCH_MATCH",
          })),
        });
      }
    }

    } catch (notificationError) {
      // A notification failure should not undo a successful listing.
      console.error("Saved search notification error:", notificationError);
    }


    res.status(201).json({ item });
  } catch (error) {
    next(error);
  }
});


router.get('/:id', async (req, res, next) => {
  try {
    const item = await prisma.item.findUnique({
      where: { id: req.params.id },
      include
    });

    if (!item || item.isRemoved) {
      return res.status(404).json({ error: 'Listing not found.' });
    }

    res.json({ item: sanitizePublicItem(item) });
  } catch (error) {
    next(error);
  }
});


router.patch(
  '/:id',
  requireAuth,
  upload.array('images', 5),
  async (req, res, next) => {
    const uploadedFiles = req.files || [];

    try {
      const current = await prisma.item.findUnique({
        where: { id: req.params.id }
      });

      if (!current) {
        return res.status(404).json({ error: 'Item not found.' });
      }

      if (current.ownerId !== req.user.sub) {
        return res.status(403).json({
          error: 'Only the owner can edit this listing.'
        });
      }

      const parsed = schema.partial().safeParse(req.body);

      if (!parsed.success) {
        return res.status(400).json({
          error: parsed.error.issues[0].message
        });
      }

      let requestedImageUrls;

      try {
        requestedImageUrls = JSON.parse(
          req.body.existingImageUrls || '[]'
        );
      } catch {
        return res.status(400).json({
          error: 'Invalid existing image data.'
        });
      }

      if (
        !Array.isArray(requestedImageUrls) ||
        !requestedImageUrls.every(url => typeof url === 'string')
      ) {
        return res.status(400).json({
          error: 'Invalid existing image data.'
        });
      }

      const currentImageUrls = current.imageUrls?.length
        ? current.imageUrls
        : current.imageUrl
          ? [current.imageUrl]
          : [];

      const retainedImages = requestedImageUrls.filter(url =>
        currentImageUrls.includes(url)
      );

      if (retainedImages.length !== requestedImageUrls.length) {
        return res.status(400).json({
          error: 'Invalid image selection.'
        });
      }

      const totalSize = uploadedFiles.reduce(
        (total, file) => total + file.size,
        0
      );

      if (totalSize > 20 * 1024 * 1024) {
        return res.status(400).json({
          error: 'The total size of new photos must not exceed 20 MB.'
        });
      }

      const newImageUrls = uploadedFiles.map(
        file => `/uploads/${file.filename}`
      );

      const imageUrls = [...retainedImages, ...newImageUrls];

      if (imageUrls.length > 5) {
        return res.status(400).json({
          error: 'A listing can have a maximum of 5 photos.'
        });
      }

      const item = await prisma.item.update({
        where: { id: req.params.id },
        data: {
          ...parsed.data,
          price:
            (parsed.data.mode ?? current.mode) === 'BORROW'
              ? 0
              : (parsed.data.price ?? current.price),
          imageUrls,
          imageUrl: imageUrls[0] || null
        },
        include
      });

      // Remove photo files that the seller deleted.
      const removedImages = currentImageUrls.filter(
        url => !imageUrls.includes(url)
      );

      const uploadDir = path.join(__dirname, '../../uploads');

      await Promise.all(
        removedImages.map(url =>
          fs.unlink(path.join(uploadDir, path.basename(url)))
            .catch(() => {})
        )
      );

      res.json({ item });
    } catch (error) {
      // Clean up newly uploaded files if the update fails.
      await Promise.all(
        uploadedFiles.map(file =>
          fs.unlink(file.path).catch(() => {})
        )
      );

      next(error);
    }
  }
);


router.delete('/:id', requireAuth, async (req, res, next) => {
  try {
    const current = await prisma.item.findUnique({ where: { id: req.params.id } });
    if (!current) return res.status(404).json({ error: 'Item not found.' });
    if (current.ownerId !== req.user.sub) return res.status(403).json({ error: 'Only the owner can remove this listing.' });
    await prisma.item.delete({ where: { id: req.params.id } });
    res.json({ message: 'Listing deleted.' });
  } catch (error) { next(error); }
});
export default router;
