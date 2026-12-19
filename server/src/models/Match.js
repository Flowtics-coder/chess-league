const mongoose = require('mongoose');

const subGameSchema = new mongoose.Schema({
  gameNumber: { type: Number, required: true },
  stageName: { type: String, default: '', trim: true },
  category: {
    type: String,
    enum: ['bullet', 'blitz', 'rapid', 'classical', 'tiebreak', 'custom', 'unselected'],
    default: 'blitz',
  },
  timeControl: { type: String, default: '', trim: true },
  isTiebreak: { type: Boolean, default: false },
  isCancelled: { type: Boolean, default: false },
  whitePlayer: { type: mongoose.Schema.Types.ObjectId, ref: 'Player', required: true },
  blackPlayer: { type: mongoose.Schema.Types.ObjectId, ref: 'Player', required: true },
  result: {
    type: String,
    enum: ['1-0', '0.5-0.5', '0-1', null],
    default: null,
  },
  pgn: { type: String, default: '' },
  chessComUrl: { type: String, default: '' },
  playedAt: { type: Date, default: null },
  whiteEloDelta: { type: Number, default: 0 },
  blackEloDelta: { type: Number, default: 0 },
});

const matchSchema = new mongoose.Schema(
  {
    tournamentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Tournament',
      required: true,
      index: true,
    },
    round: {
      type: Number,
      required: true,
    },
    leg: {
      type: Number,
      default: 1,
    },
    matchOrder: {
      type: Number,
      default: 0,
    },
    stage: {
      type: String,
      enum: ['group', 'final', null],
      default: null,
    },
    bracketType: {
      type: String,
      enum: ['main', 'third_place', null],
      default: null,
    },
    roundName: {
      type: String,
      default: '',
    },
    nextMatchId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Match',
      default: null,
    },
    nextMatchSlot: {
      type: String,
      enum: ['playerA', 'playerB', null],
      default: null,
    },
    loserNextMatchId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Match',
      default: null,
    },
    loserNextMatchSlot: {
      type: String,
      enum: ['playerA', 'playerB', null],
      default: null,
    },
    playerA: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Player',
      default: null,
    },
    playerB: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Player',
      default: null,
    },
    playerASeed: { type: Number, default: null },
    playerBSeed: { type: Number, default: null },
    isBye: {
      type: Boolean,
      default: false,
    },
    scheduledAt: {
      type: Date,
      default: null,
    },
    status: {
      type: String,
      enum: ['pending', 'scheduled', 'in_progress', 'completed', 'bye'],
      default: 'scheduled',
    },
    subGames: {
      type: [subGameSchema],
      default: [],
    },
    scoreA: { type: Number, default: 0 },
    scoreB: { type: Number, default: 0 },
    eloChangeA: { type: Number, default: 0 },
    eloChangeB: { type: Number, default: 0 },
    winner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Player',
      default: null,
    },
    isDraw: {
      type: Boolean,
      default: false,
    },
  },
  { timestamps: true }
);

matchSchema.index({ tournamentId: 1, round: 1, matchOrder: 1 });

module.exports = mongoose.model('Match', matchSchema);
