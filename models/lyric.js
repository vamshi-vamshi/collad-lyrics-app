const mongoose = require('mongoose');

const LyricSchema = new mongoose.Schema({
  _id: { type: String, required: true }, // allows custom string ID
  title: { type: String, default: 'Untitled' },
  content: { type: String, default: '' },
  author: { type: String, default: '' }, // ✅ now stores author name (username string)
}, { timestamps: true });

module.exports = mongoose.model('Lyric', LyricSchema);
