const express = require('express');
const BulletinPost = require('../models/BulletinPost');
const { requireAdminPin } = require('../middleware/adminAuth');

const router = express.Router();

// List all bulletin posts (pinned first, newest first)
router.get('/', async (req, res, next) => {
  try {
    const posts = await BulletinPost.find({}).sort({ pinned: -1, createdAt: -1 }).lean();
    res.json(posts);
  } catch (err) {
    next(err);
  }
});

// Create post (Admin PIN required)
router.post('/', requireAdminPin, async (req, res, next) => {
  try {
    const { title, content, category = 'announcement', author = 'Admin', pinned = false } = req.body || {};
    if (!title || !String(title).trim() || !content || !String(content).trim()) {
      return res.status(400).json({ error: 'Title and content are required' });
    }

    const post = await BulletinPost.create({
      title: String(title).trim(),
      content: String(content).trim(),
      category: ['announcement', 'rules', 'schedule', 'result', 'general'].includes(category)
        ? category
        : 'announcement',
      author: String(author || 'Admin').trim(),
      pinned: Boolean(pinned),
    });

    res.status(201).json(post);
  } catch (err) {
    next(err);
  }
});

// Update / pin / unpin post (Admin PIN required)
router.put('/:id', requireAdminPin, async (req, res, next) => {
  try {
    const post = await BulletinPost.findById(req.params.id);
    if (!post) {
      return res.status(404).json({ error: 'Bulletin post not found' });
    }

    const { title, content, category, pinned } = req.body || {};
    if (title !== undefined) post.title = String(title).trim();
    if (content !== undefined) post.content = String(content).trim();
    if (category !== undefined) post.category = category;
    if (pinned !== undefined) post.pinned = Boolean(pinned);

    await post.save();
    res.json(post);
  } catch (err) {
    next(err);
  }
});

// Delete post (Admin PIN required)
router.delete('/:id', requireAdminPin, async (req, res, next) => {
  try {
    const deleted = await BulletinPost.findByIdAndDelete(req.params.id);
    if (!deleted) {
      return res.status(404).json({ error: 'Bulletin post not found' });
    }
    res.json({ deleted: true, id: req.params.id });
  } catch (err) {
    next(err);
  }
});

// Add comment to a post (Public)
router.post('/:id/comments', async (req, res, next) => {
  try {
    const post = await BulletinPost.findById(req.params.id);
    if (!post) {
      return res.status(404).json({ error: 'Bulletin post not found' });
    }

    const { authorName, content } = req.body || {};
    if (!authorName || !String(authorName).trim() || !content || !String(content).trim()) {
      return res.status(400).json({ error: 'Name and comment content are required' });
    }

    post.comments.push({
      authorName: String(authorName).trim(),
      content: String(content).trim(),
      createdAt: new Date(),
    });

    await post.save();
    res.status(201).json(post);
  } catch (err) {
    next(err);
  }
});

// Delete comment (Admin PIN required)
router.delete('/:id/comments/:commentId', requireAdminPin, async (req, res, next) => {
  try {
    const post = await BulletinPost.findById(req.params.id);
    if (!post) {
      return res.status(404).json({ error: 'Bulletin post not found' });
    }

    const comment = post.comments.id(req.params.commentId);
    if (!comment) {
      return res.status(404).json({ error: 'Comment not found' });
    }

    comment.deleteOne();
    await post.save();
    res.json(post);
  } catch (err) {
    next(err);
  }
});

module.exports = router;
