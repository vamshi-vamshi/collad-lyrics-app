require('dotenv').config();
const mongoose = require('mongoose');
const Lyric = require('./models/lyric');

mongoose.connect(process.env.MONGO_URI)
  .then(() => seedData())
  .catch(err => console.log(err));

async function seedData() {
  await Lyric.deleteMany({});
  await Lyric.create([
    { _id: 'example-song-1', title: "Example Song", content: "Line 1\nLine 2", author: null }
  ]);
  console.log("Database seeded ✅");
  mongoose.disconnect();
}
