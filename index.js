require('dotenv').config();
const express = require('express');
const http = require('http');
const mongoose = require('mongoose');
const path = require('path');
const cors = require('cors');
const { Server } = require('socket.io');

const Lyric = require('./models/lyric');
const User = require('./models/user');

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: { origin: "*" }
});

// Middleware
app.use(express.json());
app.use(cors());
app.use(express.static(path.join(__dirname, 'public')));

// EJS setup
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));

// MongoDB connection
mongoose.connect(process.env.MONGO_URI, {
  useNewUrlParser: true,
  useUnifiedTopology: true,
})
.then(() => console.log('✅ MongoDB connected'))
.catch(err => console.error('❌ MongoDB connection error:', err));

/* -------------------------
   BASIC WEB PAGES
------------------------- */
app.get('/', (req, res) => res.render('home', { title: 'Home' }));
app.get('/about', (req, res) => res.render('about', { title: 'About' }));
app.get('/contact', (req, res) => res.render('contact', { title: 'Contact' }));

// Route to lyric editor page
app.get('/editor', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

/* -------------------------
   USER CRUD
------------------------- */
app.get('/api/users', async (req, res) => {
  try {
    const users = await User.find().sort({ createdAt: -1 });
    res.json(users);
  } catch (err) {
    res.status(500).json({ message: 'Server Error' });
  }
});

app.post('/api/users', async (req, res) => {
  try {
    const { username, displayName } = req.body;
    if (!username) return res.status(400).json({ message: 'username required' });

    let user = await User.findOne({ username });
    if (user) return res.status(200).json(user);

    user = new User({ username, displayName });
    await user.save();
    res.status(201).json(user);
  } catch (err) {
    if (err.code === 11000) {
      const existing = await User.findOne({ username: req.body.username });
      if (existing) return res.status(200).json(existing);
    }
    res.status(500).json({ message: 'Server Error', error: err.message });
  }
});

/* -------------------------
   LYRIC CRUD
------------------------- */
app.get('/api/lyrics', async (req, res) => {
  try {
    const lyrics = await Lyric.find().sort({ updatedAt: -1 });
    res.json(lyrics);
  } catch (err) {
    res.status(500).json({ message: 'Server Error' });
  }
});

app.post('/api/lyrics', async (req, res) => {
  try {
    const { title, content, author } = req.body;
    const lyric = new Lyric({ title, content, author });
    await lyric.save();
    res.status(201).json(lyric);
  } catch (err) {
    res.status(500).json({ message: 'Server Error', error: err.message });
  }
});

/* -------------------------
   SOCKET.IO REALTIME
------------------------- */
io.on('connection', (socket) => {
  console.log('🟢 Connected:', socket.id);

  socket.on('join-room', async ({ lyricId, username, title }) => {
    try {
      if (!lyricId || !username) return;
      socket.join(lyricId);
      console.log(`${username} joined room ${lyricId}`);

      let doc = await Lyric.findById(lyricId);

      // If lyric doesn't exist, create it (set author + title)
      if (!doc) {
        doc = new Lyric({
          _id: lyricId,
          title: title || 'Untitled',
          content: '',
          author: username
        });
        await doc.save();
      }

      // If lyric exists but has no author, set author name
      if (!doc.author) {
        doc.author = username;
        await doc.save();
      }

      // If lyric exists but title is missing (and new user provided one)
      if (!doc.title && title) {
        doc.title = title;
        await doc.save();
      }

      socket.emit('init', {
        content: doc.content || '',
        authorName: doc.author,
        title: doc.title || 'Untitled'
      });
    } catch (err) {
      console.error('Join error:', err.message);
    }
  });

  socket.on('edit', async ({ lyricId, content }) => {
    try {
      if (!lyricId) return;
      socket.to(lyricId).emit('remote-edit', { content });
      await Lyric.findByIdAndUpdate(lyricId, { content, updatedAt: new Date() });
    } catch (err) {
      console.error('Edit error:', err.message);
    }
  });

  socket.on('disconnect', () => console.log('🔴 Disconnected:', socket.id));
});

/* -------------------------
   START SERVER
------------------------- */
const PORT = process.env.PORT || 3000;
server.listen(PORT, () => console.log(`🚀 Server running on http://localhost:${PORT}`));

/* -------------------------
   EXTRA NOTE:
   🎤 The "Sing My Song" feature works 100% client-side
   (no backend processing needed). This backend remains unchanged.
------------------------- */
