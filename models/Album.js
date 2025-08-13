const mongoose = require('mongoose');

const albumSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true,
    trim: true
  },
  description: {
    type: String,
    trim: true
  },
  coverImage: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Media'
  },
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  createdAt: {
    type: Date,
    default: Date.now
  },
  mediaCount: {
    type: Number,
    default: 0
  },
  isDefault: {
    type: Boolean,
    default: false
  }
});

// Virtual for getting media in this album
albumSchema.virtual('media', {
  ref: 'Media',
  localField: '_id',
  foreignField: 'album'
});

// Update media count when media is added/removed
albumSchema.methods.updateMediaCount = async function() {
  const Media = mongoose.model('Media');
  this.mediaCount = await Media.countDocuments({ album: this._id });
  return this.save();
};

module.exports = mongoose.model('Album', albumSchema);