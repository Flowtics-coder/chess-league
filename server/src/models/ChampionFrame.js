const mongoose = require('mongoose');

const championFrameSchema = new mongoose.Schema(
  {
    tournamentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Tournament',
      default: null,
    },
    playerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Player',
      required: true,
    },
    seasonName: {
      type: String,
      required: true,
      trim: true,
    },
    championName: {
      type: String,
      required: true,
      trim: true,
    },
    portraitUrl: {
      type: String,
      trim: true,
      default: '',
    },
    format: {
      type: String,
      enum: ['round_robin', 'swiss', 'knockout', 'tctky_league'],
      default: 'round_robin',
    },
    awardedAt: {
      type: Date,
      default: Date.now,
    },
    caption: {
      type: String,
      trim: true,
      default: '',
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('ChampionFrame', championFrameSchema);
