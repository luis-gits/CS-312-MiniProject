const express = require('express');
const path = require('path');
const app = express();
const PORT = process.env.PORT || 3000;

app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));

app.use(express.static(path.join(__dirname, 'public')));
app.use(express.urlencoded({ extended: true }));

const posts = [
  { id: 1, author: 'Luis Pavia', title: 'Hi Peeps', body: 'Firstest Postest', createdAt: new Date() }
];

app.get('/', (req, res) => {
  res.render('index', { posts });
});

app.get('/posts/new', (req, res) => {
  res.render('new');
});

app.post('/posts', (req, res) => {
 
    const { author, title, body } = req.body;
  if (!author || !title || !body) return res.status(400).send('Fill in Pleeeeeeaseee');
 
  const newPost = { id: Date.now(), author, title, body, createdAt: new Date() };
  posts.push(newPost);
  res.redirect('/');
});

app.get('/posts/:id', (req, res) => {
 
    const id = Number(req.params.id);
  const post = posts.find(p => p.id === id);
 
  if (!post) return res.status(404).send('Post not found');
  res.render('show', { post });
});

app.listen(PORT, () => {
  console.log(`Server is running on http://localhost:${PORT}`);
});