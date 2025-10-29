const socket = io();

const joinBtn = document.getElementById('joinBtn');
const usernameInput = document.getElementById('username');
const lyricIdInput = document.getElementById('lyricId');
const titleInput = document.getElementById('title'); // new input for song title
const editor = document.getElementById('editor');
const authorLabel = document.getElementById('authorLabel');
const titleLabel = document.getElementById('titleLabel');

// 🎤 Sing My Song buttons (from HTML)
const speakBtn = document.getElementById('speakBtn');
const stopBtn = document.getElementById('stopBtn');

let currentLyricId = '';
let username = '';
let userId = '';
let songTitle = '';
let speaking = false;

// --------------------------
// JOIN ROOM LOGIC
// --------------------------
joinBtn.addEventListener('click', async () => {
  username = usernameInput.value.trim();
  currentLyricId = lyricIdInput.value.trim();
  songTitle = titleInput.value.trim() || 'Untitled';

  if (!username || !currentLyricId) return alert('Enter both name and lyric ID!');

  // Create or ensure user exists
  try {
    const res = await fetch('/api/users', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username })
    });

    if (res.ok) {
      const data = await res.json();
      userId = data._id;
    } else {
      const listRes = await fetch('/api/users');
      if (listRes.ok) {
        const users = await listRes.json();
        const found = users.find(u => u.username === username);
        if (found) userId = found._id;
      }
    }
  } catch (err) {
    console.error('User create/fetch error:', err);
  }

  // Join lyric room and include title
  socket.emit('join-room', { lyricId: currentLyricId, username, userId, title: songTitle });

  editor.disabled = false;
  speakBtn.disabled = false;
  document.getElementById('userForm').style.display = 'none';
});

// --------------------------
// LIVE EDITING SYNC
// --------------------------
editor.addEventListener('input', () => {
  socket.emit('edit', { lyricId: currentLyricId, content: editor.value });
});

socket.on('remote-edit', ({ content }) => {
  editor.value = content;
});

socket.on('init', ({ content, authorName, title }) => {
  editor.value = content || '';

  if (title) {
    titleLabel.textContent = `Title: ${title}`;
    titleLabel.style.display = 'block';
  } else {
    titleLabel.textContent = 'Title: Untitled';
    titleLabel.style.display = 'block';
  }

  if (authorName) {
    authorLabel.textContent = `Author: ${authorName}`;
    authorLabel.style.display = 'block';
  } else {
    authorLabel.textContent = 'Author: (not set)';
    authorLabel.style.display = 'block';
  }
});

// --------------------------
// 🎵 "Sing My Song" Feature
// --------------------------
const speakLyrics = () => {
  const lyrics = editor.value.trim();
  if (!lyrics) return alert('Write some lyrics first!');

  const lines = lyrics.split(/\n+/);
  speaking = true;
  speakBtn.disabled = true;
  stopBtn.disabled = false;

  const speakLine = (index) => {
    if (!speaking || index >= lines.length) {
      speakBtn.disabled = false;
      stopBtn.disabled = true;
      return;
    }

    const line = lines[index].trim();
    if (line) {
      const utterance = new SpeechSynthesisUtterance(line);
      utterance.lang = 'en-US';
      utterance.rate = 0.95;
      utterance.pitch = 1.15;

      utterance.onend = () => setTimeout(() => speakLine(index + 1), 600);

      speechSynthesis.speak(utterance);
    } else {
      speakLine(index + 1);
    }
  };

  speakLine(0);
};

speakBtn.addEventListener('click', speakLyrics);
stopBtn.addEventListener('click', () => {
  speaking = false;
  speechSynthesis.cancel();
  speakBtn.disabled = false;
  stopBtn.disabled = true;
});
