const express = require('express');
const Album = require('../models/Album');
const Media = require('../models/Media');
const AuthController = require('../controllers/authController');

const router = express.Router();

// Get all albums
router.get('/', AuthController.authenticateToken, async (req, res) => {
  try {
    const albums = await Album.find({ user: req.user.userId })
      .populate('coverImage', 'filename thumbnailPath')
      .sort({ createdDate: -1 });
    
    res.json(albums);
  } catch (error) {
    console.error('Error fetching albums:', error);
    res.status(500).json({ error: 'Failed to fetch albums' });
  }
});

// Get single album with its media
router.get('/:id', AuthController.authenticateToken, async (req, res) => {
  try {
    const album = await Album.findOne({ _id: req.params.id, user: req.user.userId })
      .populate('coverImage', 'filename thumbnailPath');
    
    if (!album) {
      return res.status(404).json({ error: 'Album not found' });
    }

    const media = await Media.find({ album: req.params.id, user: req.user.userId })
      .sort({ uploadDate: -1 });

    res.json({
      ...album.toObject(),
      media
    });
  } catch (error) {
    console.error('Error fetching album:', error);
    res.status(500).json({ error: 'Failed to fetch album' });
  }
});

// Create new album
router.post('/', AuthController.authenticateToken, async (req, res) => {
  try {
    const { name, description } = req.body;
    
    if (!name || name.trim() === '') {
      return res.status(400).json({ error: 'Album name is required' });
    }

    const album = new Album({
      name: name.trim(),
      description: description ? description.trim() : '',
      user: req.user.userId
    });

    await album.save();
    res.status(201).json(album);
  } catch (error) {
    console.error('Error creating album:', error);
    res.status(500).json({ error: 'Failed to create album' });
  }
});

// Update album
router.put('/:id', AuthController.authenticateToken, async (req, res) => {
  try {
    const { name, description, coverImage } = req.body;
    const updateData = {};
    
    if (name !== undefined) {
      if (!name || name.trim() === '') {
        return res.status(400).json({ error: 'Album name cannot be empty' });
      }
      updateData.name = name.trim();
    }
    
    if (description !== undefined) {
      updateData.description = description.trim();
    }
    
    if (coverImage !== undefined) {
      updateData.coverImage = coverImage || null;
    }

    const album = await Album.findOneAndUpdate(
      { _id: req.params.id, user: req.user.userId },
      updateData,
      { new: true }
    ).populate('coverImage', 'filename thumbnailPath');

    if (!album) {
      return res.status(404).json({ error: 'Album not found' });
    }

    res.json(album);
  } catch (error) {
    console.error('Error updating album:', error);
    res.status(500).json({ error: 'Failed to update album' });
  }
});

// Delete album
router.delete('/:id', AuthController.authenticateToken, async (req, res) => {
  try {
    const album = await Album.findOne({ _id: req.params.id, user: req.user.userId });
    if (!album) {
      return res.status(404).json({ error: 'Album not found' });
    }

    // Remove album reference from all media in this album
    await Media.updateMany(
      { album: req.params.id, user: req.user.userId },
      { $unset: { album: 1 } }
    );

    await Album.findOneAndDelete({ _id: req.params.id, user: req.user.userId });
    res.json({ message: 'Album deleted successfully' });
  } catch (error) {
    console.error('Error deleting album:', error);
    res.status(500).json({ error: 'Failed to delete album' });
  }
});

// Add media to album
router.post('/:id/media', AuthController.authenticateToken, async (req, res) => {
  try {
    const { mediaIds } = req.body;
    
    if (!mediaIds || !Array.isArray(mediaIds)) {
      return res.status(400).json({ error: 'Media IDs array is required' });
    }

    const album = await Album.findOne({ _id: req.params.id, user: req.user.userId });
    if (!album) {
      return res.status(404).json({ error: 'Album not found' });
    }

    // Update media items to belong to this album
    await Media.updateMany(
      { _id: { $in: mediaIds }, user: req.user.userId },
      { album: req.params.id }
    );

    // Update album media count
    await album.updateMediaCount();

    res.json({ message: 'Media added to album successfully' });
  } catch (error) {
    console.error('Error adding media to album:', error);
    res.status(500).json({ error: 'Failed to add media to album' });
  }
});

// Remove media from album
router.delete('/:id/media', AuthController.authenticateToken, async (req, res) => {
  try {
    const { mediaIds } = req.body;
    
    if (!mediaIds || !Array.isArray(mediaIds)) {
      return res.status(400).json({ error: 'Media IDs array is required' });
    }

    const album = await Album.findOne({ _id: req.params.id, user: req.user.userId });
    if (!album) {
      return res.status(404).json({ error: 'Album not found' });
    }

    // Remove album reference from media items
    await Media.updateMany(
      { _id: { $in: mediaIds }, album: req.params.id, user: req.user.userId },
      { $unset: { album: 1 } }
    );

    // Update album media count
    await album.updateMediaCount();

    res.json({ message: 'Media removed from album successfully' });
  } catch (error) {
    console.error('Error removing media from album:', error);
    res.status(500).json({ error: 'Failed to remove media from album' });
  }
});

module.exports = router;