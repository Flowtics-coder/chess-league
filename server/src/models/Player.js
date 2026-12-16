const mongoose = require('mongoose');

const playerSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
    },
    chessUsername: {
      type: String,
      trim: true,
      lowercase: true,
      default: '',
    },
    avatar: {
      type: String,
      trim: true,
      default: '',
    },
    profileUrl: {
      type: String,
      trim: true,
      default: '',
    },
    title: {
      type: String,
      trim: true,
      default: '',
    },
    country: {
      type: String,
      trim: true,
      default: '',
    },
    bio: {
      type: String,
      trim: true,
      default: '',
    },
    chessElo: {
      rapid: { type: Number, default: null },
      blitz: { type: Number, default: null },
      bullet: { type: Number, default: null },
    },
    baseInternalElo: {
      type: Number,
      default: 1200,
    },
    internalElo: {
      type: Number,
      default: 1200,
    },
    peakInternalElo: {
      type: Number,
      default: 1200,
    },
    officialGamesCount: {
      type: Number,
      default: 0,
    },
    lastSyncedAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true }
);

playerSchema.index(
  { chessUsername: 1 },
  {
    unique: true,
    partialFilterExpression: { chessUsername: { $type: 'string', $gt: '' } },
  }
);

module.exports = mongoose.model('Player', playerSchema);
