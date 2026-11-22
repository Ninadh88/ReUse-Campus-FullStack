
import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../db.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();

router.use(requireAuth);


// Get a seller's public profile, reviews, rating summary and active listings
router.get('/seller/:sellerId', async (req, res, next) => {
  try {
    const { sellerId } = req.params;

    const [seller, reviews, summary, listings] = await Promise.all([
      prisma.user.findUnique({
        where: { id: sellerId },
        select: {
          id: true,
          name: true,
          department: true,
          studyYear: true,
          bio: true,
          avatarUrl: true,
          createdAt: true
        }
      }),

      prisma.review.findMany({
        where: { sellerId },
        include: {
          reviewer: {
            select: {
              id: true,
              name: true
            }
          }
        },
        orderBy: { createdAt: 'desc' }
      }),

      prisma.review.aggregate({
        where: { sellerId },
        _avg: { rating: true },
        _count: { rating: true }
      }),

      prisma.item.findMany({
        where: {
          ownerId: sellerId,
          status: 'AVAILABLE'
        },
        select: {
          id: true,
          title: true,
          description: true,
          category: true,
          mode: true,
          price: true,
          condition: true,
          imageUrl: true,
          location: true,
          status: true,
          createdAt: true
        },
        orderBy: { createdAt: 'desc' }
      })
    ]);

    if (!seller) {
      return res.status(404).json({
        error: 'Seller not found.'
      });
    }

    res.json({
      seller,
      reviews,
      averageRating: Number(
        (summary._avg.rating || 0).toFixed(1)
      ),
      reviewCount: summary._count.rating,
      listings
    });
  } catch (error) {
    next(error);
  }
});



// Submit a review for a completed transaction
router.post('/:requestId', async (req, res, next) => {
  try {
    const parsed = z.object({
      rating: z.number().int().min(1).max(5),
      comment: z.string().trim().max(500).optional().nullable()
    }).safeParse(req.body);

    if (!parsed.success) {
      return res.status(400).json({
        error: 'Rating must be between 1 and 5. Comment cannot exceed 500 characters.'
      });
    }

    const request = await prisma.request.findUnique({
      where: { id: req.params.requestId }
    });

    if (!request) {
      return res.status(404).json({
        error: 'Transaction not found.'
      });
    }

    if (request.requesterId !== req.user.sub) {
      return res.status(403).json({
        error: 'Only the student who requested the item can review this transaction.'
      });
    }

    if (!['COMPLETED', 'RETURNED'].includes(request.status)) {
      return res.status(400).json({
        error: 'You can review only after the transaction is completed.'
      });
    }

    if (request.ownerId === req.user.sub) {
      return res.status(400).json({
        error: 'You cannot review your own listing.'
      });
    }

    const existingReview = await prisma.review.findUnique({
      where: { requestId: request.id }
    });

    if (existingReview) {
      return res.status(409).json({
        error: 'You have already reviewed this transaction.'
      });
    }

    const review = await prisma.review.create({
      data: {
        rating: parsed.data.rating,
        comment: parsed.data.comment?.trim() || null,
        reviewerId: req.user.sub,
        sellerId: request.ownerId,
        requestId: request.id
      },
      include: {
        reviewer: {
          select: { id: true, name: true }
        }
      }
    });

    res.status(201).json({ review });
  } catch (error) {
    if (error.code === 'P2002') {
      return res.status(409).json({
        error: 'You have already reviewed this transaction.'
      });
    }

    next(error);
  }
});

export default router;
