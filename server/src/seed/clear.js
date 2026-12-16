require('dotenv').config();
const mongoose = require('mongoose');
const { connectDB } = require('../config/db');
const Player = require('../models/Player');
const Tournament = require('../models/Tournament');
const Match = require('../models/Match');
const ChampionFrame = require('../models/ChampionFrame');
const BulletinPost = require('../models/BulletinPost');

async function clearDatabase({ disconnect = true } = {}) {
  if (mongoose.connection.readyState === 0) {
    await connectDB();
  }

  console.log('[Clear] Connected to MongoDB. Removing all documents from all collections...');

  const [playersRes, tournamentsRes, matchesRes, championsRes, bulletinRes] = await Promise.all([
    Player.deleteMany({}),
    Tournament.deleteMany({}),
    Match.deleteMany({}),
    ChampionFrame.deleteMany({}),
    BulletinPost.deleteMany({}),
  ]);

  console.log('[Clear] Database cleared successfully:');
  console.log(`  • Player:        ${playersRes.deletedCount} deleted`);
  console.log(`  • Tournament:    ${tournamentsRes.deletedCount} deleted`);
  console.log(`  • Match:         ${matchesRes.deletedCount} deleted`);
  console.log(`  • ChampionFrame: ${championsRes.deletedCount} deleted`);
  console.log(`  • BulletinPost:  ${bulletinRes.deletedCount} deleted`);

  if (disconnect) {
    await mongoose.disconnect();
  }
}

if (require.main === module) {
  clearDatabase({ disconnect: true })
    .then(() => process.exit(0))
    .catch((err) => {
      console.error('[Clear Error]', err);
      process.exit(1);
    });
}

module.exports = { clearDatabase };
