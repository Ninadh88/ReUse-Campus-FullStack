
import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../db.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();
router.use(requireAuth);


const include = {
  item: {
    select: { id: true, title: true, mode: true, price: true }
  },
  requester: {
    select: { id: true, name: true, email: true }
  },
  owner: {
    select: { id: true, name: true, email: true }
  },
  pickupProposals: {
    include: {
      proposedBy: {
        select: { id: true, name: true }
      }
    },
    orderBy: {
      createdAt: 'asc'
    }
  }
};



async function createNotification(userId, title, message, type) {
  const preferenceField = {
    REQUEST_RECEIVED: "receiveRequestNotifications",
    REQUEST_APPROVED: "receiveRequestNotifications",
    REQUEST_REJECTED: "receiveRequestNotifications",
    REQUEST_CANCELLED: "receiveRequestNotifications",
    REQUEST_COMPLETED: "receiveRequestNotifications",
    RETURN_REQUESTED: "receiveRequestNotifications",
    RETURN_CONFIRMED: "receiveRequestNotifications",

    PICKUP_PROPOSED: "receivePickupNotifications",
    PICKUP_CONFIRMED: "receivePickupNotifications",
    PICKUP_COMPLETED: "receivePickupNotifications",
    PICKUP_HANDOVER_CONFIRMED: "receivePickupNotifications",
  }[type];

  if (preferenceField) {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { [preferenceField]: true },
    });

    if (!user || !user[preferenceField]) {
      return null;
    }
  }

  return prisma.notification.create({
    data: { userId, title, message, type },
  });
}


// Get requests sent and received by the logged-in user

router.get('/', async (req, res, next) => {
  try {
    const now = new Date();

    const overdueRequests = await prisma.request.findMany({
      where: {
        requesterId: req.user.sub,
        type: 'BORROW',
        status: 'APPROVED',
        dueDate: { lt: now },
        overdueNotifiedAt: null
      },
      include
    });

    for (const request of overdueRequests) {
      await prisma.$transaction(async tx => {
        const claimed = await tx.request.updateMany({
          where: {
            id: request.id,
            overdueNotifiedAt: null
          },
          data: { overdueNotifiedAt: now }
        });

        if (claimed.count === 1) {
          await tx.notification.create({
            data: {
              userId: request.requesterId,
              title: 'Borrowing overdue',
              message: `Your borrowed item "${request.item.title}" is overdue. Please arrange its return.`,
              type: 'BORROW_OVERDUE'
            }
          });
        }
      });
    }

    const [sent, received] = await Promise.all([
      prisma.request.findMany({
        where: { requesterId: req.user.sub },
        include,
        orderBy: { createdAt: 'desc' }
      }),
      prisma.request.findMany({
        where: { ownerId: req.user.sub },
        include,
        orderBy: { createdAt: 'desc' }
      })
    ]);

    res.json({ sent, received });
  } catch (error) {
    next(error);
  }
});


// Create a request
router.post('/', async (req, res, next) => {
  try {
    // Check whether the platform allows new requests.
    const settings = await prisma.platformSettings.upsert({
      where: { id: 'global' },
      update: {},
      create: { id: 'global' }
    });

    if (!settings.allowNewRequests) {
      return res.status(403).json({
        error: 'New requests are currently disabled by the platform administrator.'
      });
    }

    const parsed = z.object({
      itemId: z.string().min(1),
      message: z.string().max(300).optional(),
      dueDate: z.string().datetime().optional()
    }).safeParse(req.body);

    if (!parsed.success) {
      return res.status(400).json({ error: 'Invalid request details.' });
    }

    const item = await prisma.item.findUnique({
      where: { id: parsed.data.itemId }
    });

    if (!item || item.status !== 'AVAILABLE') {
      return res.status(404).json({
        error: 'This item is no longer available.'
      });
    }

    if (item.ownerId === req.user.sub) {
      return res.status(400).json({
        error: 'You cannot request your own listing.'
      });
    }
    // Prevent duplicate active requests for the same item.
    const existingRequest = await prisma.request.findFirst({
      where: {
        itemId: item.id,
        requesterId: req.user.sub,
        status: {
          in: ['PENDING', 'APPROVED', 'RETURN_REQUESTED']
        }
      }
    });

    if (existingRequest) {
      return res.status(409).json({
        error: 'You already have an active request for this item.'
      });
    }

    let dueDate = null;

    if (item.mode === 'BORROW') {
      if (!parsed.data.dueDate) {
        return res.status(400).json({
          error: 'Please select a proposed return date.'
        });
      }

      dueDate = new Date(parsed.data.dueDate);

      if (Number.isNaN(dueDate.getTime()) || dueDate <= new Date()) {
        return res.status(400).json({
          error: 'The return date must be in the future.'
        });
      }
    }

    const request = await prisma.request.create({
      data: {
        itemId: item.id,
        requesterId: req.user.sub,
        ownerId: item.ownerId,
        type: item.mode,
        message: parsed.data.message,
        dueDate
      },
      include
    });

    await createNotification(
      item.ownerId,
      'New item request',
      `${request.requester.name} requested your item "${item.title}".`,
      'REQUEST_RECEIVED'
    );

    res.status(201).json({ request });
  } catch (error) {
    next(error);
  }
});


router.post('/:id/pickup/proposals', async (req, res, next) => {
  try {
    const parsed = z.object({
      location: z.string().trim().min(2).max(120),
      dateTime: z.string().datetime(),
      message: z.string().trim().min(1).max(300)
    }).safeParse(req.body);

    if (!parsed.success) {
      return res.status(400).json({
        error: 'Please provide a valid location, date, time and message.'
      });
    }

    const dateTime = new Date(parsed.data.dateTime);

    if (Number.isNaN(dateTime.getTime()) || dateTime <= new Date()) {
      return res.status(400).json({
        error: 'Pickup date and time must be in the future.'
      });
    }

    const result = await prisma.$transaction(async tx => {
      const request = await tx.request.findUnique({
        where: { id: req.params.id }
      });

      if (!request) {
        throw Object.assign(new Error('Request not found.'), {
          status: 404
        });
      }

      const isOwner = request.ownerId === req.user.sub;
      const isRequester = request.requesterId === req.user.sub;

      if (!isOwner && !isRequester) {
        throw Object.assign(new Error('You cannot coordinate this pickup.'), {
          status: 403
        });
      }

      if (request.status !== 'APPROVED') {
        throw Object.assign(new Error('Only approved requests can arrange pickup.'), {
          status: 409
        });
      }

      if (request.pickupStatus === 'COMPLETED') {
        throw Object.assign(new Error('The handover is already completed.'), {
          status: 409
        });
      }

      await tx.pickupProposal.updateMany({
        where: {
          requestId: request.id,
          status: {
            in: ['PENDING', 'ACCEPTED']
          }
        },
        data: {
          status: 'SUPERSEDED'
        }
      });

      const proposal = await tx.pickupProposal.create({
        data: {
          requestId: request.id,
          proposedById: req.user.sub,
          location: parsed.data.location,
          dateTime,
          message: parsed.data.message
        }
      });

      await tx.request.update({
        where: { id: request.id },
        data: {
          pickupStatus: 'PROPOSED',
          buyerHandoverConfirmedAt: null,
          sellerHandoverConfirmedAt: null
        }
      });

      return { request, proposal };
    });

    const otherUserId =
      result.request.ownerId === req.user.sub
        ? result.request.requesterId
        : result.request.ownerId;

    await createNotification(
      otherUserId,
      'New pickup proposal',
      `A new pickup proposal was sent for "${result.request.itemId}".`,
      'PICKUP_PROPOSED'
    );

    const updatedRequest = await prisma.request.findUnique({
      where: { id: req.params.id },
      include
    });

    res.status(201).json({
      proposal: result.proposal,
      request: updatedRequest
    });
  } catch (error) {
    next(error);
  }
});


// Accept the latest pending pickup proposal
router.patch('/:id/pickup/proposals/:proposalId/accept', async (req, res, next) => {
  try {
    const result = await prisma.$transaction(async tx => {
      const request = await tx.request.findUnique({
        where: { id: req.params.id }
      });

      if (!request) {
        throw Object.assign(new Error('Request not found.'), {
          status: 404
        });
      }

      const isOwner = request.ownerId === req.user.sub;
      const isRequester = request.requesterId === req.user.sub;

      if (!isOwner && !isRequester) {
        throw Object.assign(new Error('You cannot accept this proposal.'), {
          status: 403
        });
      }

      if (request.status !== 'APPROVED') {
        throw Object.assign(new Error('This request is not approved.'), {
          status: 409
        });
      }

      if (request.pickupStatus === 'COMPLETED') {
        throw Object.assign(new Error('The handover is already completed.'), {
          status: 409
        });
      }

      const proposal = await tx.pickupProposal.findFirst({
        where: {
          id: req.params.proposalId,
          requestId: request.id,
          status: 'PENDING'
        }
      });

      if (!proposal) {
        throw Object.assign(new Error('This proposal is no longer pending.'), {
          status: 409
        });
      }

      if (proposal.proposedById === req.user.sub) {
        throw Object.assign(new Error('You cannot accept your own proposal.'), {
          status: 400
        });
      }

      const latestProposal = await tx.pickupProposal.findFirst({
        where: {
          requestId: request.id
        },
        orderBy: {
          createdAt: 'desc'
        }
      });

      if (latestProposal?.id !== proposal.id) {
        throw Object.assign(new Error('Only the latest proposal can be accepted.'), {
          status: 409
        });
      }

      const accepted = await tx.pickupProposal.updateMany({
        where: {
          id: proposal.id,
          status: 'PENDING'
        },
        data: {
          status: 'ACCEPTED',
          acceptedAt: new Date()
        }
      });

      if (accepted.count !== 1) {
        throw Object.assign(new Error('This proposal has already been processed.'), {
          status: 409
        });
      }

      await tx.request.update({
        where: { id: request.id },
        data: {
          pickupStatus: 'CONFIRMED'
        }
      });

      return { request, proposal };
    });

    await createNotification(
      result.proposal.proposedById,
      'Pickup proposal accepted',
      `Your pickup proposal for "${result.request.itemId}" was accepted.`,
      'PICKUP_CONFIRMED'
    );

    const updatedRequest = await prisma.request.findUnique({
      where: { id: req.params.id },
      include
    });

    res.json({ request: updatedRequest });
  } catch (error) {
    next(error);
  }
});


// Campus pickup: confirm physical handover
router.patch('/:id/pickup/confirm-handover', async (req, res, next) => {
  try {
    const updated = await prisma.$transaction(async tx => {
      const request = await tx.request.findUnique({
        where: { id: req.params.id }
      });

      if (!request) {
        throw Object.assign(new Error('Request not found.'), {
          status: 404
        });
      }

      const isOwner = request.ownerId === req.user.sub;
      const isRequester = request.requesterId === req.user.sub;

      if (!isOwner && !isRequester) {
        throw Object.assign(new Error('You cannot confirm this handover.'), {
          status: 403
        });
      }

      if (request.status !== 'APPROVED') {
        throw Object.assign(new Error('This request is not approved.'), {
          status: 409
        });
      }

      if (request.pickupStatus !== 'CONFIRMED') {
        throw Object.assign(
          new Error('The pickup arrangement must be accepted first.'),
          { status: 409 }
        );
      }

      const acceptedProposal = await tx.pickupProposal.findFirst({
        where: {
          requestId: request.id,
          status: 'ACCEPTED'
        }
      });

      if (!acceptedProposal) {
        throw Object.assign(
          new Error('No accepted pickup proposal was found.'),
          { status: 409 }
        );
      }

      if (
        (isRequester && request.buyerHandoverConfirmedAt) ||
        (isOwner && request.sellerHandoverConfirmedAt)
      ) {
        throw Object.assign(
          new Error('You have already confirmed the handover.'),
          { status: 409 }
        );
      }

      const now = new Date();

      const buyerConfirmed = isRequester
        ? now
        : request.buyerHandoverConfirmedAt;

      const sellerConfirmed = isOwner
        ? now
        : request.sellerHandoverConfirmedAt;

      const bothConfirmed = buyerConfirmed && sellerConfirmed;

      return tx.request.update({
        where: { id: request.id },
        data: {
          ...(isRequester && { buyerHandoverConfirmedAt: now }),
          ...(isOwner && { sellerHandoverConfirmedAt: now }),
          ...(bothConfirmed && { pickupStatus: 'COMPLETED' })
        },
        include
      });
    }, {
      isolationLevel: 'Serializable'
    });

    const completed = updated.pickupStatus === 'COMPLETED';

    const otherUserId =
      updated.requesterId === req.user.sub
        ? updated.ownerId
        : updated.requesterId;

    await createNotification(
      otherUserId,
      completed
        ? 'Pickup completed!'
        : 'Handover confirmation received',
      completed
        ? `Both parties confirmed the handover of "${updated.item.title}".`
        : `The other person confirmed the handover of "${updated.item.title}". Please confirm it too.`,
      completed
        ? 'PICKUP_COMPLETED'
        : 'PICKUP_HANDOVER_CONFIRMED'
    );

    res.json({ request: updated });
  } catch (error) {
    next(error);
  }
});


// Handle request status changes and borrowing returns
router.patch('/:id/status', async (req, res, next) => {
  try {
    const parsed = z.object({
      status: z.enum([
        'APPROVED',
        'REJECTED',
        'CANCELLED',
        'COMPLETED',
        'RETURN_REQUESTED',
        'RETURNED'
      ])
    }).safeParse(req.body);

    if (!parsed.success) {
      return res.status(400).json({ error: 'Invalid status.' });
    }

    const request = await prisma.request.findUnique({
      where: { id: req.params.id },
      include
    });

    if (!request) {
      return res.status(404).json({ error: 'Request not found.' });
    }

    const isOwner = request.ownerId === req.user.sub;
    const isRequester = request.requesterId === req.user.sub;
    const status = parsed.data.status;

    if (!isOwner && !isRequester) {
      return res.status(403).json({
        error: 'You cannot change this request.'
      });
    }

    if (['APPROVED', 'REJECTED', 'COMPLETED', 'RETURNED'].includes(status) && !isOwner) {
      return res.status(403).json({
        error: 'Only the item owner can perform this action.'
      });
    }

    if (['CANCELLED', 'RETURN_REQUESTED'].includes(status) && !isRequester) {
      return res.status(403).json({
        error: 'Only the requester can perform this action.'
      });
    }

    if (status === 'APPROVED' || status === 'REJECTED' || status === 'CANCELLED') {
      if (request.status !== 'PENDING') {
        return res.status(409).json({
          error: 'This request has already been processed.'
        });
      }
    }

    if (status === 'APPROVED' && request.type === 'BORROW' && !request.dueDate) {
      return res.status(400).json({
        error: 'This borrowing request has no proposed return date.'
      });
    }

    if (status === 'RETURN_REQUESTED') {
      if (request.type !== 'BORROW' || request.status !== 'APPROVED') {
        return res.status(409).json({
          error: 'Only an approved borrowing request can be returned.'
        });
      }
    }

    if (status === 'RETURNED') {
      if (request.type !== 'BORROW' || request.status !== 'RETURN_REQUESTED') {
        return res.status(409).json({
          error: 'There is no pending return confirmation for this request.'
        });
      }
    }


    if (status === 'COMPLETED') {
      if (request.type === 'BORROW') {
        return res.status(400).json({
          error: 'Borrowed items must use the return confirmation process.'
        });
      }

      if (request.status !== 'APPROVED') {
        return res.status(409).json({
          error: 'Only an approved request can be completed.'
        });
      }

      if (request.pickupStatus !== 'COMPLETED') {
        return res.status(409).json({
          error: 'Both participants must confirm the physical handover before completing this transaction.'
        });
      }
    }


    const updated = await prisma.$transaction(async (tx) => {
      if (status === 'APPROVED') {
        const changed = await tx.item.updateMany({
          where: {
            id: request.itemId,
            status: 'AVAILABLE'
          },
          data: { status: 'RESERVED' }
        });

        if (changed.count !== 1) {
          throw Object.assign(
            new Error('This listing is no longer available.'),
            { status: 409 }
          );
        }
      }

      const data = { status };

      if (status === 'RETURN_REQUESTED') {
        data.returnRequestedAt = new Date();
      }

      if (status === 'RETURNED') {
        data.returnedAt = new Date();
      }

      const result = await tx.request.update({
        where: { id: request.id },
        data,
        include
      });

      if (status === 'REJECTED' || status === 'CANCELLED') {
        const approved = await tx.request.count({
          where: {
            itemId: request.itemId,
            status: 'APPROVED'
          }
        });

        const pendingReturn = await tx.request.count({
          where: {
            itemId: request.itemId,
            status: 'RETURN_REQUESTED'
          }
        });

        if (approved === 0 && pendingReturn === 0) {
          await tx.item.updateMany({
            where: {
              id: request.itemId,
              status: 'RESERVED'
            },
            data: { status: 'AVAILABLE' }
          });
        }
      }

      if (status === 'COMPLETED') {
        await tx.item.update({
          where: { id: request.itemId },
          data: { status: 'COMPLETED' }
        });
      }

      if (status === 'RETURNED') {
        // The owner has confirmed receipt of the borrowed item.
        // Only now does the item become available again.
        await tx.item.update({
          where: { id: request.itemId },
          data: { status: 'AVAILABLE' }
        });
      }

      return result;
    });

    // Notifications
    if (status === 'APPROVED') {
      await createNotification(
        request.requesterId,
        'Request approved',
        `Your request for "${updated.item.title}" has been approved.`,
        'REQUEST_APPROVED'
      );
    } else if (status === 'REJECTED') {
      await createNotification(
        request.requesterId,
        'Request rejected',
        `Your request for "${updated.item.title}" was rejected.`,
        'REQUEST_REJECTED'
      );
    } else if (status === 'CANCELLED') {
      await createNotification(
        request.ownerId,
        'Request cancelled',
        `The request for "${updated.item.title}" was cancelled.`,
        'REQUEST_CANCELLED'
      );
    } else if (status === 'COMPLETED') {
      await createNotification(
        request.requesterId,
        'Request completed',
        `Your transaction for "${updated.item.title}" has been completed.`,
        'REQUEST_COMPLETED'
      );
    } else if (status === 'RETURN_REQUESTED') {
      await createNotification(
        request.ownerId,
        'Return requested',
        `${updated.requester.name} says "${updated.item.title}" has been returned. Please confirm receipt.`,
        'RETURN_REQUESTED'
      );
    } else if (status === 'RETURNED') {
      await createNotification(
        request.requesterId,
        'Return confirmed',
        `The owner confirmed the return of "${updated.item.title}".`,
        'RETURN_CONFIRMED'
      );
    }

    res.json({ request: updated });
  } catch (error) {
    next(error);
  }
});

export default router;
