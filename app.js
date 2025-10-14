import express from 'express';
import bodyParser from 'body-parser';
import methodOverride from 'method-override';
import session from 'express-session';
import flash from 'connect-flash';
import bcrypt from 'bcrypt';
import dotenv from 'dotenv';
import pool from './db.js';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3000;

app.set('view engine', 'ejs');
app.use(express.static('public'));
app.use(bodyParser.urlencoded({ extended: true }));
app.use(methodOverride('_method'));

app.use(
  session({
    secret: process.env.SESSION_SECRET,
    resave: false,
    saveUninitialized: false,
  })
);

app.use(flash());

app.use((req, res, next) => {
  res.locals.success = req.flash('success');
  res.locals.error = req.flash('error');
  res.locals.currentUser = req.session.user;
  next();
});

app.get('/', async (req, res) => {
  try {
    const result = await pool.query('SELECT * FROM blogs ORDER BY date_created DESC');
    res.render('index', { posts: result.rows });
  } catch (err) {
    console.error(err);
    res.send('Error loading posts.');
  }
});

app.get('/signup', (req, res) => {
  res.render('signup');
});

app.post('/signup', async (req, res) => {
  const { user_id, password, name } = req.body;
  try {
    const checkUser = await pool.query('SELECT * FROM users WHERE user_id = $1', [user_id]);
    if (checkUser.rows.length > 0) {
      req.flash('error', 'User ID already taken. Please choose another.');
      return res.redirect('/signup');
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    await pool.query(
      'INSERT INTO users (user_id, password_hash, name, created_at) VALUES ($1, $2, $3, NOW())',
      [user_id, hashedPassword, name]
    );

    req.flash('success', 'Signup successful! Please sign in.');
    res.redirect('/signin');
  } catch (err) {
    console.error(err);
    req.flash('error', 'Error signing up. Try again.');
    res.redirect('/signup');
  }
});

app.get('/signin', (req, res) => {
  res.render('signin');
});

app.post('/signin', async (req, res) => {
  const { user_id, password } = req.body;
  try {
    const result = await pool.query('SELECT * FROM users WHERE user_id = $1', [user_id]);
    const user = result.rows[0];

    if (!user) {
      req.flash('error', 'User not found.');
      return res.redirect('/signin');
    }

    const match = await bcrypt.compare(password, user.password_hash);
    if (!match) {
      req.flash('error', 'Incorrect password.');
      return res.redirect('/signin');
    }

    req.session.user = user;
    req.flash('success', `Welcome back, ${user.name}!`);
    res.redirect('/');
  } catch (err) {
    console.error(err);
    req.flash('error', 'Error signing in.');
    res.redirect('/signin');
  }
});

app.get('/logout', (req, res) => {
  req.session.destroy();
  res.redirect('/');
});

app.get('/new', (req, res) => {
  if (!req.session.user) {
    req.flash('error', 'Please log in to create a post.');
    return res.redirect('/signin');
  }
  res.render('new');
});

app.post('/new', async (req, res) => {
  const { title, body } = req.body;
  const user = req.session.user;

  if (!user) {
    req.flash('error', 'You must be logged in.');
    return res.redirect('/signin');
  }

  try {
    await pool.query(
      'INSERT INTO blogs (creator_user_id, creator_name, title, body, date_created) VALUES ($1, $2, $3, $4, NOW())',
      [user.user_id, user.name, title, body]
    );
    req.flash('success', 'Post created!');
    res.redirect('/');
  } catch (err) {
    console.error(err);
    req.flash('error', 'Error creating post.');
    res.redirect('/new');
  }
});

app.get('/blogs/:id', async (req, res) => {
  try {
    const result = await pool.query('SELECT * FROM blogs WHERE blog_id = $1', [req.params.id]);
    const blog = result.rows[0];
    if (!blog) return res.send('Post not found');
    res.render('show', { post: blog });
  } catch (err) {
    console.error(err);
    res.send('Error loading post.');
  }
});

app.get('/blogs/:id/edit', async (req, res) => {
  const user = req.session.user;
  try {
    const result = await pool.query('SELECT * FROM blogs WHERE blog_id = $1', [req.params.id]);
    const blog = result.rows[0];

    if (!user || blog.creator_user_id !== user.user_id) {
      req.flash('error', 'Unauthorized access.');
      return res.redirect('/');
    }

    res.render('edit', { post: blog });
  } catch (err) {
    console.error(err);
    res.send('Error loading post.');
  }
});

app.put('/blogs/:id', async (req, res) => {
  const { title, body } = req.body;
  const user = req.session.user;

  try {
    const blogResult = await pool.query('SELECT * FROM blogs WHERE blog_id = $1', [req.params.id]);
    const blog = blogResult.rows[0];

    if (!user || blog.creator_user_id !== user.user_id) {
      req.flash('error', 'You are not authorized to edit this post.');
      return res.redirect('/');
    }

    await pool.query('UPDATE blogs SET title = $1, body = $2, date_updated = NOW() WHERE blog_id = $3', [
      title,
      body,
      req.params.id,
    ]);

    req.flash('success', 'Post updated!');
    res.redirect(`/blogs/${req.params.id}`);
  } catch (err) {
    console.error(err);
    req.flash('error', 'Error updating post.');
    res.redirect('/');
  }
});

app.delete('/blogs/:id', async (req, res) => {
  const user = req.session.user;

  try {
    const blogResult = await pool.query('SELECT * FROM blogs WHERE blog_id = $1', [req.params.id]);
    const blog = blogResult.rows[0];

    if (!user || blog.creator_user_id !== user.user_id) {
      req.flash('error', 'You are not authorized to delete this post.');
      return res.redirect('/');
    }

    await pool.query('DELETE FROM blogs WHERE blog_id = $1', [req.params.id]);
    req.flash('success', 'Post deleted.');
    res.redirect('/');
  } catch (err) {
    console.error(err);
    req.flash('error', 'Error deleting post.');
    res.redirect('/');
  }
});

app.listen(PORT, () => {
  console.log(`Server is running on http://localhost:${PORT}`);
});
