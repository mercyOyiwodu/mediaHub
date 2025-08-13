const express = require('express');
const fs = require('fs').promises;
const path = require('path');
const archiver = require('archiver');
const Media = require('../models/Media');
const Album = require('../models/Album');
const User = require('../models/User');
const AuthController = require('../controllers/authController');

const router = express.Router();

// Export user data and media
router.get('/export', AuthController.authenticateToken, async (req, res) => {
  try {
    const userId = req.user.userId;
    
    // Get user data
    const user = await User.findById(userId).select('-password');
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    // Get user's media
    const media = await Media.find({ user: userId })
      .populate('album', 'name description')
      .sort({ uploadDate: -1 });

    // Get user's albums
    const albums = await Album.find({ user: userId })
      .populate('coverImage', 'filename thumbnailPath')
      .sort({ createdDate: -1 });

    // Create export data
    const exportData = {
      user: {
        username: user.username,
        email: user.email,
        firstName: user.firstName,
        lastName: user.lastName,
        createdAt: user.createdAt,
        lastLogin: user.lastLogin
      },
      albums: albums.map(album => ({
        id: album._id,
        name: album.name,
        description: album.description,
        createdDate: album.createdDate,
        mediaCount: album.mediaCount,
        coverImage: album.coverImage ? {
          filename: album.coverImage.filename,
          thumbnailPath: album.coverImage.thumbnailPath
        } : null
      })),
      media: media.map(item => ({
        id: item._id,
        filename: item.filename,
        originalName: item.originalName,
        mimeType: item.mimeType,
        size: item.size,
        uploadDate: item.uploadDate,
        filePath: item.filePath,
        thumbnailPath: item.thumbnailPath,
        album: item.album ? {
          id: item.album._id,
          name: item.album.name
        } : null
      })),
      exportDate: new Date().toISOString(),
      totalMedia: media.length,
      totalAlbums: albums.length
    };

    // Set response headers for JSON download
    const filename = `mediahub-backup-${user.username}-${new Date().toISOString().split('T')[0]}.json`;
    res.setHeader('Content-Type', 'application/json');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    
    res.json(exportData);
  } catch (error) {
    console.error('Export error:', error);
    res.status(500).json({ error: 'Failed to export data' });
  }
});

// Export user data with actual media files (ZIP)
router.get('/export-full', AuthController.authenticateToken, async (req, res) => {
  try {
    const userId = req.user.userId;
    
    // Get user data
    const user = await User.findById(userId).select('-password');
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    // Get user's media
    const media = await Media.find({ user: userId })
      .populate('album', 'name description')
      .sort({ uploadDate: -1 });

    // Get user's albums
    const albums = await Album.find({ user: userId })
      .populate('coverImage', 'filename thumbnailPath')
      .sort({ createdDate: -1 });

    // Create export metadata
    const exportData = {
      user: {
        username: user.username,
        email: user.email,
        firstName: user.firstName,
        lastName: user.lastName,
        createdAt: user.createdAt,
        lastLogin: user.lastLogin
      },
      albums: albums.map(album => ({
        id: album._id,
        name: album.name,
        description: album.description,
        createdDate: album.createdDate,
        mediaCount: album.mediaCount
      })),
      media: media.map(item => ({
        id: item._id,
        filename: item.filename,
        originalName: item.originalName,
        mimeType: item.mimeType,
        size: item.size,
        uploadDate: item.uploadDate,
        album: item.album ? {
          id: item.album._id,
          name: item.album.name
        } : null
      })),
      exportDate: new Date().toISOString(),
      totalMedia: media.length,
      totalAlbums: albums.length
    };

    // Set response headers for ZIP download
    const filename = `mediahub-full-backup-${user.username}-${new Date().toISOString().split('T')[0]}.zip`;
    res.setHeader('Content-Type', 'application/zip');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);

    // Create ZIP archive
    const archive = archiver('zip', {
      zlib: { level: 9 } // Maximum compression
    });

    // Handle archive errors
    archive.on('error', (err) => {
      console.error('Archive error:', err);
      if (!res.headersSent) {
        res.status(500).json({ error: 'Failed to create backup archive' });
      }
    });

    // Pipe archive to response
    archive.pipe(res);

    // Add metadata file
    archive.append(JSON.stringify(exportData, null, 2), { name: 'metadata.json' });

    // Add media files
    for (const item of media) {
      try {
        const filePath = path.join(__dirname, '..', item.filePath);
        const stats = await fs.stat(filePath);
        
        if (stats.isFile()) {
          // Organize files by album or put in root
          const albumFolder = item.album ? `albums/${item.album.name}/` : '';
          const archivePath = `${albumFolder}${item.originalName}`;
          
          archive.file(filePath, { name: archivePath });
        }
      } catch (fileError) {
        console.warn(`File not found: ${item.filePath}`);
        // Continue with other files even if one is missing
      }
    }

    // Add thumbnails if they exist
    for (const item of media) {
      if (item.thumbnailPath) {
        try {
          const thumbnailPath = path.join(__dirname, '..', item.thumbnailPath);
          const stats = await fs.stat(thumbnailPath);
          
          if (stats.isFile()) {
            const albumFolder = item.album ? `albums/${item.album.name}/` : '';
            const archivePath = `${albumFolder}thumbnails/${item.filename}`;
            
            archive.file(thumbnailPath, { name: archivePath });
          }
        } catch (fileError) {
          console.warn(`Thumbnail not found: ${item.thumbnailPath}`);
        }
      }
    }

    // Finalize the archive
    await archive.finalize();
    
  } catch (error) {
    console.error('Full export error:', error);
    if (!res.headersSent) {
      res.status(500).json({ error: 'Failed to export data with files' });
    }
  }
});

// Get backup statistics
router.get('/stats', AuthController.authenticateToken, async (req, res) => {
  try {
    const userId = req.user.userId;
    
    // Get user's media
    const media = await Media.find({ user: userId });
    const albums = await Album.find({ user: userId });
    
    // Calculate total size
    const totalSize = media.reduce((sum, item) => sum + (item.size || 0), 0);
    
    // Group by file type
    const fileTypes = {};
    media.forEach(item => {
      const type = item.mimeType ? item.mimeType.split('/')[0] : 'unknown';
      fileTypes[type] = (fileTypes[type] || 0) + 1;
    });
    
    res.json({
      totalMedia: media.length,
      totalAlbums: albums.length,
      totalSize,
      totalSizeMB: Math.round(totalSize / (1024 * 1024) * 100) / 100,
      fileTypes,
      oldestMedia: media.length > 0 ? Math.min(...media.map(m => new Date(m.uploadDate))) : null,
      newestMedia: media.length > 0 ? Math.max(...media.map(m => new Date(m.uploadDate))) : null
    });
  } catch (error) {
    console.error('Backup stats error:', error);
    res.status(500).json({ error: 'Failed to get backup statistics' });
  }
});

module.exports = router;