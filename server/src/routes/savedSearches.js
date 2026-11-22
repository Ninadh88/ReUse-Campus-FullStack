
import { Router } from "express";
import { prisma } from "../db.js";
import { requireAuth } from "../middleware/auth.js";

const router = Router();

// GET /api/saved-searches
router.get("/", requireAuth, async (req, res, next) => {
  try {
    const searches = await prisma.savedSearch.findMany({
      where: { userId: req.user.sub },
      orderBy: { createdAt: "desc" }
    });

    res.json({ searches });
  } catch (error) {
    next(error);
  }
});

// POST /api/saved-searches
router.post("/", requireAuth, async (req, res, next) => {
  try {
    const { name, query, category, mode, sort } = req.body;

    if (typeof name !== "string" || !name.trim()) {
      return res.status(400).json({
        error: "Please provide a name for this saved search."
      });
    }

    if (name.trim().length > 60) {
      return res.status(400).json({
        error: "Search name must be 60 characters or fewer."
      });
    }

    const search = await prisma.savedSearch.create({
      data: {
        userId: req.user.sub,
        name: name.trim(),
        query: typeof query === "string" ? query.trim() : "",
        category: category || "All items",
        mode: mode || "All ways to reuse",
        sort: sort || "recent"
      }
    });

    res.status(201).json({ search });
  } catch (error) {
    next(error);
  }
});


// PATCH /api/saved-searches/:id
router.patch("/:id", requireAuth, async (req, res, next) => {
  try {
    const { name, query, category, mode, sort } = req.body;

    if (typeof name !== "string" || !name.trim()) {
      return res.status(400).json({
        error: "Please provide a name for this saved search."
      });
    }

    if (name.trim().length > 60) {
      return res.status(400).json({
        error: "Search name must be 60 characters or fewer."
      });
    }

    const result = await prisma.savedSearch.updateMany({
      where: {
        id: req.params.id,
        userId: req.user.sub
      },
      data: {
        name: name.trim(),
        query: typeof query === "string" ? query.trim() : "",
        category: category || "All items",
        mode: mode || "All ways to reuse",
        sort: sort || "recent"
      }
    });

    if (result.count === 0) {
      return res.status(404).json({
        error: "Saved search not found."
      });
    }

    const search = await prisma.savedSearch.findFirst({
      where: {
        id: req.params.id,
        userId: req.user.sub
      }
    });

    res.json({ search });
  } catch (error) {
    next(error);
  }
});


// DELETE /api/saved-searches/:id
router.delete("/:id", requireAuth, async (req, res, next) => {
  try {
    const result = await prisma.savedSearch.deleteMany({
      where: {
        id: req.params.id,
        userId: req.user.sub
      }
    });

    if (result.count === 0) {
      return res.status(404).json({
        error: "Saved search not found."
      });
    }

    res.json({
      message: "Saved search deleted successfully."
    });
  } catch (error) {
    next(error);
  }
});

export default router;
