const mongoose = require('mongoose');

const mediaSchema = new mongoose.Schema({
  filename: {
    type: String,
    required: true
  },
  originalName: {
    type: String,
    required: true
  },
  type: {
    type: String,
    enum: ['photo', 'video'],
    required: true
  },
  mimeType: {
    type: String,
    required: true
  },
  size: {
    type: Number,
    required: true
  },
  path: {
    type: String,
    required: true
  },
  thumbnailPath: {
    type: String
  },
  uploadDate: {
    type: Date,
    default: Date.now
  },
  tags: [{
    type: String,
    trim: true
  }],
  album: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Album'
  },
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  metadata: {
    width: Number,
    height: Number,
    format: String,
    duration: Number // for videos
  }
});

// Index for search functionality
mediaSchema.index({ originalName: 'text', tags: 'text' });
mediaSchema.index({ type: 1 });
mediaSchema.index({ uploadDate: -1 });

module.exports = mongoose.model('Media', mediaSchema);