const mongoose = require('mongoose');

const seriesStageSchema = new mongoose.Schema(
  {
    stageName: { type: String, required: true, trim: true },
    category: {
      type: String,
      enum: ['bullet', 'blitz', 'rapid', 'classical', 'custom'],
      default: 'blitz',
    },
    timeControl: { type: String, required: true, trim: true },
    gamesCount: { type: Number, required: true, min: 1, max: 20 },
  },
  { _id: false }
);

const podiumEntrySchema = new mongoose.Schema(
  {
    player: { type: mongoose.Schema.Types.ObjectId, ref: 'Player', default: null },
    matchPoints: { type: Number, default: 0 },
    tiebreakLabel: { type: String, default: '' },
    tiebreakValue: { type: Number, default: 0 },
    gamePoints: { type: Number, default: 0 },
    wins: { type: Number, default: 0 },
    draws: { type: Number, default: 0 },
    losses: { type: Number, default: 0 },
  },
  { _id: false }
);

const tournamentSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
    },
    description: {
      type: String,
      trim: true,
      default: '',
    },
    format: {
      type: String,
      enum: ['round_robin', 'swiss', 'knockout', 'tctky_league'],
      required: true,
    },
    status: {
      type: String,
      enum: ['ongoing', 'completed'],
      default: 'ongoing',
    },
    legs: {
      type: Number,
      enum: [1, 2],
      default: 1,
    },
    totalRounds: {
      type: Number,
      required: true,
      min: 1,
    },
    currentRound: {
      type: Number,
      default: 1,
      min: 1,
    },
    seedingBasis: {
      type: String,
      enum: ['internalElo', 'rapid', 'blitz', 'bullet', 'random'],
      default: 'internalElo',
    },
    players: [
      {
        player: { type: mongoose.Schema.Types.ObjectId, ref: 'Player', required: true },
        seed: { type: Number, required: true },
      },
    ],
    seriesConfig: {
      type: [seriesStageSchema],
      default: [
        { stageName: 'Bullet', category: 'bullet', timeControl: '1+0', gamesCount: 2 },
        { stageName: 'Blitz', category: 'blitz', timeControl: '3+0', gamesCount: 2 },
        { stageName: 'Rapid', category: 'rapid', timeControl: '10+0', gamesCount: 2 },
      ],
    },
    startDate: {
      type: Date,
      default: Date.now,
    },
    endDate: {
      type: Date,
      default: null,
    },
    podium: {
      first: { type: podiumEntrySchema, default: null },
      second: { type: podiumEntrySchema, default: null },
      third: { type: podiumEntrySchema, default: null },
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Tournament', tournamentSchema);
