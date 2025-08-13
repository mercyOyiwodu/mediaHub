const express = require('express');
const multer = require('multer');
const path = require('path');
const fs = require('fs-extra');
const sharp = require('sharp');
const Media = require('../models/Media');
const Album = require('../models/Album');
const AuthController = require('../controllers/authController');

const router = express.Router();

// Configure multer for file uploads
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const isVideo = file.mimetype.startsWith('video/');
    const uploadPath = isVideo ? 'uploads/videos' : 'uploads/photos';
    cb(null, uploadPath);
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, uniqueSuffix + path.extname(file.originalname));
  }
});

const fileFilter = (req, file, cb) => {
  const allowedTypes = /jpeg|jpg|png|gif|webp|mp4|avi|mov|wmv|flv|webm/;
  const extname = allowedTypes.test(path.extname(file.originalname).toLowerCase());
  const mimetype = allowedTypes.test(file.mimetype);
  
  if (mimetype && extname) {
    return cb(null, true);
  } else {
    cb(new Error('Only images and videos are allowed!'));
  }
};

const upload = multer({
  storage: storage,
  limits: {
    fileSize: 100 * 1024 * 1024 // 100MB limit
  },
  fileFilter: fileFilter
});

// Generate thumbnail for images
const generateThumbnail = async (filePath, filename, isVideo = false) => {
  try {
    const thumbnailDir = path.join(__dirname, '../uploads/thumbnails');
    const thumbnailPath = path.join(thumbnailDir, `thumb_${filename}`);
    
    if (isVideo) {
      // For videos, we'll create a placeholder thumbnail
      // In a production app, you'd use ffmpeg to extract a frame
      const placeholderPath = path.join(thumbnailDir, `thumb_${filename}.jpg`);
      await sharp({
        create: {
          width: 300,
          height: 200,
          channels: 3,
          background: { r: 100, g: 100, b: 100 }
        }
      })
      .jpeg()
      .toFile(placeholderPath);
      return `thumbnails/thumb_${filename}.jpg`;
    } else {
      // Generate thumbnail for images
      const outputPath = `${thumbnailPath}.jpg`;
      await sharp(filePath)
        .resize(300, 200, { fit: 'cover' })
        .jpeg({ quality: 80 })
        .toFile(outputPath);
      return `thumbnails/thumb_${filename}.jpg`;
    }
  } catch (error) {
    console.error('Error generating thumbnail:', error);
    return null;
  }
};

// Upload media
router.post('/upload', AuthController.authenticateToken, upload.array('files', 10), async (req, res) => {
  try {
    if (!req.files || req.files.length === 0) {
      return res.status(400).json({ error: 'No files uploaded' });
    }

    const { albumId, tags } = req.body;
    const uploadedMedia = [];

    for (const file of req.files) {
      const isVideo = file.mimetype.startsWith('video/');
      const type = isVideo ? 'video' : 'photo';
      
      // Generate thumbnail
      const thumbnailPath = await generateThumbnail(file.path, file.filename, isVideo);
      
      // Get image metadata for photos
      let metadata = {};
      if (!isVideo) {
        try {
          const imageMetadata = await sharp(file.path).metadata();
          metadata = {
            width: imageMetadata.width,
            height: imageMetadata.height,
            format: imageMetadata.format
          };
        } catch (error) {
          console.error('Error reading image metadata:', error);
        }
      }

      const media = new Media({
        filename: file.filename,
        originalName: file.originalname,
        type: type,
        mimeType: file.mimetype,
        size: file.size,
        path: file.path.replace(/\\/g, '/'),
        thumbnailPath: thumbnailPath,
        tags: tags ? tags.split(',').map(tag => tag.trim()) : [],
        album: albumId || null,
        user: req.user.userId,
        metadata: metadata
      });

      await media.save();
      uploadedMedia.push(media);

      // Update album media count if album specified
      if (albumId) {
        const album = await Album.findById(albumId);
        if (album) {
          await album.updateMediaCount();
        }
      }
    }

    res.status(201).json({
      message: 'Files uploaded successfully',
      media: uploadedMedia
    });
  } catch (error) {
    console.error('Upload error:', error);
    res.status(500).json({ error: 'Failed to upload files' });
  }
});

// Get all media with pagination and filtering
router.get('/', AuthController.authenticateToken, async (req, res) => {
  try {
    const {
      page = 1,
      limit = 20,
      type,
      album,
      search,
      sortBy = 'uploadDate',
      sortOrder = 'desc'
    } = req.query;

    const query = { user: req.user.userId };
    
    if (type && type !== 'all') {
      query.type = type;
    }
    
    if (album) {
      query.album = album;
    }
    
    if (search) {
      query.$text = { $search: search };
    }

    const sortOptions = {};
    sortOptions[sortBy] = sortOrder === 'desc' ? -1 : 1;

    const media = await Media.find(query)
      .populate('album', 'name')
      .sort(sortOptions)
      .limit(limit * 1)
      .skip((page - 1) * limit)
      .exec();

    const total = await Media.countDocuments(query);

    res.json({
      media,
      totalPages: Math.ceil(total / limit),
      currentPage: page,
      total
    });
  } catch (error) {
    console.error('Error fetching media:', error);
    res.status(500).json({ error: 'Failed to fetch media' });
  }
});

// Get single media item
router.get('/:id', AuthController.authenticateToken, async (req, res) => {
  try {
    const media = await Media.findOne({ _id: req.params.id, user: req.user.userId }).populate('album', 'name');
    if (!media) {
      return res.status(404).json({ error: 'Media not found' });
    }
    res.json(media);
  } catch (error) {
    console.error('Error fetching media:', error);
    res.status(500).json({ error: 'Failed to fetch media' });
  }
});

// Update media
router.put('/:id', AuthController.authenticateToken, async (req, res) => {
  try {
    const { tags, album } = req.body;
    const updateData = {};
    
    if (tags) {
      updateData.tags = tags.split(',').map(tag => tag.trim());
    }
    
    if (album !== undefined) {
      updateData.album = album || null;
    }

    const media = await Media.findOneAndUpdate(
      { _id: req.params.id, user: req.user.userId },
      updateData,
      { new: true, runValidators: true }
    ).populate('album', 'name');

    if (!media) {
      return res.status(404).json({ error: 'Media not found' });
    }

    res.json(media);
  } catch (error) {
    console.error('Error updating media:', error);
    res.status(500).json({ error: 'Failed to update media' });
  }
});

// Delete media
router.delete('/:id', AuthController.authenticateToken, async (req, res) => {
  try {
    const media = await Media.findOne({ _id: req.params.id, user: req.user.userId });
    if (!media) {
      return res.status(404).json({ error: 'Media not found' });
    }

    // Delete files from filesystem
    try {
      await fs.remove(media.path);
      if (media.thumbnailPath) {
        await fs.remove(path.join(__dirname, '../uploads', media.thumbnailPath));
      }
    } catch (fileError) {
      console.error('Error deleting files:', fileError);
    }

    await Media.findOneAndDelete({ _id: req.params.id, user: req.user.userId });

    // Update album media count if media was in an album
    if (media.album) {
      const album = await Album.findById(media.album);
      if (album) {
        await album.updateMediaCount();
      }
    }

    res.json({ message: 'Media deleted successfully' });
  } catch (error) {
    console.error('Error deleting media:', error);
    res.status(500).json({ error: 'Failed to delete media' });
  }
});

// Download media file
router.get('/download/:id', AuthController.authenticateToken, async (req, res) => {
  try {
    const media = await Media.findOne({ _id: req.params.id, user: req.user.userId });
    if (!media) {
      return res.status(404).json({ error: 'Media not found' });
    }

    const filePath = path.join(__dirname, '..', media.path);
    
    // Check if file exists
    if (!await fs.pathExists(filePath)) {
      return res.status(404).json({ error: 'File not found on disk' });
    }

    // Set appropriate headers for download
    res.setHeader('Content-Disposition', `attachment; filename="${media.originalName}"`);
    res.setHeader('Content-Type', media.mimeType);
    
    // Stream the file
    res.sendFile(filePath);
  } catch (error) {
    console.error('Error downloading media:', error);
    res.status(500).json({ error: 'Failed to download media' });
  }
});

// Get media statistics
router.get('/stats/overview', AuthController.authenticateToken, async (req, res) => {
  try {
    const userQuery = { user: req.user.userId };
    const totalMedia = await Media.countDocuments(userQuery);
    const totalPhotos = await Media.countDocuments({ ...userQuery, type: 'photo' });
    const totalVideos = await Media.countDocuments({ ...userQuery, type: 'video' });
    const totalAlbums = await Album.countDocuments(userQuery);

    res.json({
      totalMedia,
      totalPhotos,
      totalVideos,
      totalAlbums
    });
  } catch (error) {
    console.error('Error fetching stats:', error);
    res.status(500).json({ error: 'Failed to fetch statistics' });
  }
});

module.exports = router;