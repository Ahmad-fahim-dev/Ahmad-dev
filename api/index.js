const express = require('express');
const fs = require('fs');
const path = require('path');
const cors = require('cors');
const { createClient } = require('@supabase/supabase-js');
const multer = require('multer');
const { v4: uuidv4 } = require('uuid');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');

// Security dependencies
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const xss = require('xss-clean');
const hpp = require('hpp');

const app = express();

// Trust the first proxy hop: this app runs behind Vercel's reverse proxy, so
// req.ip must be resolved from X-Forwarded-For. Without this, express-rate-limit
// throws ERR_ERL_UNEXPECTED_X_FORWARDED_FOR and miscounts users per IP.
app.set('trust proxy', 1);

const JWT_SECRET = process.env.JWT_SECRET || 'your-secret-key-change-in-production';
const SUPABASE_URL = process.env.SUPABASE_URL;
const SUPABASE_ANON_KEY = process.env.SUPABASE_ANON_KEY;

// Middleware
// Security headers
app.use(helmet({
  contentSecurityPolicy: false, // Disabled for simplicity if loading external images/scripts (like Supabase, fonts, analytics)
  crossOriginEmbedderPolicy: false
}));

// CORS
// Only allow localhost and specific Vercel domains in production
const allowedOrigins = [
  'http://localhost:3000',
  'http://localhost:5000',
  'https://ahmad-dev-two.vercel.app',
  process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : null
].filter(Boolean);

app.use(cors({
  origin: function (origin, callback) {
    if (!origin || allowedOrigins.includes(origin) || origin.endsWith('.vercel.app')) {
      callback(null, true);
    } else {
      callback(new Error('Not allowed by CORS'));
    }
  }
}));

// Body parser
app.use(express.json({ limit: '10kb' })); // Limit body payload size

// Data sanitization against XSS
app.use(xss());

// Prevent HTTP parameter pollution
app.use(hpp());

// General API Rate Limiting
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100, // Limit each IP to 100 requests per windowMs
  message: 'Too many requests from this IP, please try again in 15 minutes.',
  standardHeaders: true,
  legacyHeaders: false,
});
app.use('/api/', limiter);

// Stricter Rate Limiting for Login
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 20, // Limit each IP to 20 login requests per windowMs
  message: 'Too many login attempts from this IP, please try again after 15 minutes.'
});

// Supabase Connection
let supabase = null;
let isConnected = false;
let configMissing = false;

if (SUPABASE_URL && SUPABASE_ANON_KEY) {
  try {
    supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
    isConnected = true;
    console.log('Supabase client initialized');
  } catch (error) {
    console.error('Supabase initialization error:', error.message);
  }
} else {
  console.log('No Supabase credentials provided');
  if (process.env.NODE_ENV === 'production') {
    console.error('CRITICAL: Running in production without Supabase credentials!');
    configMissing = true;
  } else {
    console.log('Using local file storage for development');
  }
}

// Local Persistence Setup
const dataDir = path.join(__dirname, '../data');
const blogsFile = path.join(dataDir, 'blogs.json');
const projectsFile = path.join(dataDir, 'projects.json');
const adminFile = path.join(dataDir, 'admin.json');

// Static fallback data (bundled into the serverless function at build time via
// require(), so it works even when the /data folder is not in the lambda bundle).
// Used to degrade gracefully when the Supabase project is unreachable
// (paused, deleted, or DNS failure) instead of returning raw 500 errors.
let staticBlogs = [];
let staticProjects = [];
let staticAdmin = null;
try { staticBlogs = require('../data/blogs.json'); } catch (e) { console.log('Static blogs fallback unavailable'); }
try { staticProjects = require('../data/projects.json'); } catch (e) { console.log('Static projects fallback unavailable'); }
try { staticAdmin = require('../data/admin.json'); } catch (e) { console.log('Static admin fallback unavailable'); }

// Detect network-level failures (deleted/paused Supabase project, DNS outage, etc.)
const isNetworkError = (err) => {
  const cause = err && err.cause && err.cause.code ? ` ${err.cause.code}` : '';
  const msg = `${(err && err.message) || ''}${cause}`;
  return /fetch failed|ENOTFOUND|ECONNREFUSED|ETIMEDOUT|EAI_AGAIN|ECONNRESET|network/i.test(msg);
};

// Ensure data directory exists (Local only)
try {
  if (process.env.NODE_ENV !== 'production' && !fs.existsSync(dataDir)) {
    fs.mkdirSync(dataDir, { recursive: true });
  }
} catch (err) {
  console.log('Could not create data directory:', err.message);
}

// Helper: Load Data
const loadData = (file, defaultData = []) => {
  try {
    if (fs.existsSync(file)) {
      return JSON.parse(fs.readFileSync(file, 'utf8'));
    }
    try {
      fs.writeFileSync(file, JSON.stringify(defaultData, null, 2));
    } catch (e) { /* ignore read-only fs error */ }
    return defaultData;
  } catch (err) {
    console.error(`Error loading data from ${file}:`, err.message);
    return defaultData;
  }
};

// Helper: Save Data
const saveLocalData = (file, data) => {
  try {
    fs.writeFileSync(file, JSON.stringify(data, null, 2));
    return true;
  } catch (err) {
    console.error(`Error saving data to ${file}:`, err.message);
    return false;
  }
};

// Initialize default admin if using local storage
if (!isConnected) {
  let admin = loadData(adminFile, null);
  if (!admin) {
    admin = {
      username: 'Ahmad',
      password: bcrypt.hashSync('iamkhanbb', 10)
    };
    saveLocalData(adminFile, admin);
  }
}

// Multer configuration
const storage = multer.memoryStorage();
const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 }
});

// Auth middleware
const authenticateToken = (req, res, next) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  if (!token) {
    return res.status(401).json({ error: 'Access denied' });
  }

  jwt.verify(token, JWT_SECRET, (err, user) => {
    if (err) return res.status(403).json({ error: 'Invalid token' });
    req.user = user;
    next();
  });
};

// Config Check Middleware for Production
app.use((req, res, next) => {
  if (configMissing && req.path.startsWith('/api')) {
    return res.status(500).json({
      error: 'Server Configuration Error: Database credentials missing in Vercel settings.'
    });
  }
  next();
});

// ============== API ROUTES ==============

// Admin login
app.post('/api/admin/login', loginLimiter, async (req, res) => {
  const { username, password } = req.body;

  try {
    let admin;
    if (isConnected) {
      const { data, error } = await supabase
        .from('admins')
        .select('*')
        .ilike('username', username.trim())
        .single();

      if (error && isNetworkError(error)) {
        // Supabase unreachable (paused/deleted project) — fall back to the
        // bundled admin account so the panel remains usable in read-only mode.
        console.log('Supabase unreachable — using bundled admin fallback for login');
        admin = staticAdmin && staticAdmin.username.toLowerCase() === username.trim().toLowerCase()
          ? staticAdmin : null;
      } else if (error && error.code !== 'PGRST116') { // PGRST116 is "Row not found"
        console.error('Supabase login error:', error);
        return res.status(500).json({ error: 'Database error' });
      } else {
        admin = data;
      }
    } else {
      admin = loadData(adminFile, null);
      if (admin && admin.username.toLowerCase() !== username.trim().toLowerCase()) admin = null;
    }

    if (!admin) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    const validPassword = await bcrypt.compare(password.trim(), admin.password);
    if (!validPassword) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    const token = jwt.sign({ username }, JWT_SECRET, { expiresIn: '24h' });
    res.json({ token, username });
  } catch (error) {
    console.error('Login error:', error);
    // Network-level failure (Supabase project unreachable): fall back to the
    // bundled admin account so login still works in read-only fallback mode.
    if (isConnected && isNetworkError(error) && staticAdmin && username && password) {
      if (staticAdmin.username.toLowerCase() !== username.trim().toLowerCase()) {
        return res.status(401).json({ error: 'Invalid credentials' });
      }
      const validPassword = await bcrypt.compare(password.trim(), staticAdmin.password);
      if (!validPassword) {
        return res.status(401).json({ error: 'Invalid credentials' });
      }
      const token = jwt.sign({ username }, JWT_SECRET, { expiresIn: '24h' });
      return res.json({ token, username });
    }
    res.status(500).json({ error: error.message || 'Server error' });
  }
});

// Get all blogs
app.get('/api/blogs', async (req, res) => {
  try {
    let blogs;
    if (isConnected) {
      const { data, error } = await supabase
        .from('blogs')
        .select('*')
        .order('created_at', { ascending: false });

      if (error) throw error;

      // Map keys to match frontend expectation (snake_case from DB to camelCase if needed, 
      // but frontend likely expects whatever we send. 
      // The previous implementation used camelCase (createdAt). 
      // Supabase returns snake_case (created_at).
      // We should map them to maintain compatibility.
      blogs = data.map(b => ({
        id: b.id,
        title: b.title,
        content: b.content,
        excerpt: b.excerpt,
        image: b.image,
        author: b.author,
        createdAt: b.created_at,
        updatedAt: b.updated_at
      }));
    } else {
      blogs = loadData(blogsFile);
      blogs.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    }
    res.json(blogs);
  } catch (error) {
    console.error('Error fetching blogs:', error);
    if (isConnected && isNetworkError(error)) {
      const fallback = [...staticBlogs].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
      return res.set('X-Data-Source', 'static-fallback').json(fallback);
    }
    res.status(500).json({ error: error.message || 'Server error' });
  }
});

// Get single blog
app.get('/api/blogs/:id', async (req, res) => {
  try {
    let blog;
    if (isConnected) {
      const { data, error } = await supabase
        .from('blogs')
        .select('*')
        .eq('id', req.params.id)
        .single();

      if (error) {
        if (error.code === 'PGRST116') return res.status(404).json({ error: 'Blog not found' });
        throw error;
      }

      blog = {
        id: data.id,
        title: data.title,
        content: data.content,
        excerpt: data.excerpt,
        image: data.image,
        author: data.author,
        createdAt: data.created_at,
        updatedAt: data.updated_at
      };
    } else {
      const blogs = loadData(blogsFile);
      blog = blogs.find(b => b.id === req.params.id);
    }

    if (!blog) return res.status(404).json({ error: 'Blog not found' });
    res.json(blog);
  } catch (error) {
    console.error('Error fetching blog:', error);
    if (isConnected && isNetworkError(error)) {
      const blog = staticBlogs.find(b => b.id === req.params.id || b.slug === req.params.id);
      if (!blog) return res.status(404).json({ error: 'Blog not found' });
      return res.set('X-Data-Source', 'static-fallback').json(blog);
    }
    res.status(500).json({ error: error.message || 'Server error' });
  }
});

// Create blog
app.post('/api/blogs', authenticateToken, upload.single('image'), async (req, res) => {
  try {
    const newBlog = {
      title: req.body.title,
      content: req.body.content,
      excerpt: req.body.excerpt || req.body.content.substring(0, 150) + '...',
      image: req.file ? `data:${req.file.mimetype};base64,${req.file.buffer.toString('base64')}` : null,
      author: req.body.author || 'Admin'
    };

    if (isConnected) {
      const { data, error } = await supabase
        .from('blogs')
        .insert([newBlog])
        .select()
        .single();

      if (error) throw error;

      res.status(201).json({
        id: data.id,
        title: data.title,
        content: data.content,
        excerpt: data.excerpt,
        image: data.image,
        author: data.author,
        createdAt: data.created_at,
        updatedAt: data.updated_at
      });
    } else {
      const localBlog = {
        ...newBlog,
        id: uuidv4(),
        createdAt: new Date(),
        updatedAt: new Date()
      };
      const blogs = loadData(blogsFile);
      blogs.push(localBlog);
      saveLocalData(blogsFile, blogs);
      res.status(201).json(localBlog);
    }
  } catch (error) {
    console.error('Error creating blog:', error);
    if (isConnected && isNetworkError(error)) {
      return res.status(503).json({ error: 'Database unreachable — the site is running in read-only fallback mode. Restore Supabase to enable changes.' });
    }
    res.status(500).json({ error: error.message || 'Server error' });
  }
});

// Update blog
app.put('/api/blogs/:id', authenticateToken, upload.single('image'), async (req, res) => {
  try {
    const updateData = {
      title: req.body.title,
      content: req.body.content,
      excerpt: req.body.excerpt,
      author: req.body.author,
      updated_at: new Date().toISOString() // Supabase specific key for update
    };

    // For local, we use camelCase
    const localUpdateData = { ...updateData, updatedAt: new Date() };
    delete localUpdateData.updated_at;

    if (req.file) {
      const img = `data:${req.file.mimetype};base64,${req.file.buffer.toString('base64')}`;
      updateData.image = img;
      localUpdateData.image = img;
    }

    let blog;
    if (isConnected) {
      const { data, error } = await supabase
        .from('blogs')
        .update(updateData)
        .eq('id', req.params.id)
        .select()
        .single();

      if (error) throw error;

      blog = {
        id: data.id,
        title: data.title,
        content: data.content,
        excerpt: data.excerpt,
        image: data.image,
        author: data.author,
        createdAt: data.created_at,
        updatedAt: data.updated_at
      };
    } else {
      const blogs = loadData(blogsFile);
      const index = blogs.findIndex(b => b.id === req.params.id);
      if (index !== -1) {
        blogs[index] = { ...blogs[index], ...localUpdateData };
        saveLocalData(blogsFile, blogs);
        blog = blogs[index];
      }
    }

    if (!blog) return res.status(404).json({ error: 'Blog not found' });
    res.json(blog);
  } catch (error) {
    console.error('Error updating blog:', error);
    if (isConnected && isNetworkError(error)) {
      return res.status(503).json({ error: 'Database unreachable — the site is running in read-only fallback mode. Restore Supabase to enable changes.' });
    }
    res.status(500).json({ error: error.message || 'Server error' });
  }
});

// Delete blog
app.delete('/api/blogs/:id', authenticateToken, async (req, res) => {
  try {
    if (isConnected) {
      const { error } = await supabase
        .from('blogs')
        .delete()
        .eq('id', req.params.id);

      if (error) throw error;
    } else {
      let blogs = loadData(blogsFile);
      blogs = blogs.filter(b => b.id !== req.params.id);
      saveLocalData(blogsFile, blogs);
    }

    res.json({ message: 'Blog deleted successfully' });
  } catch (error) {
    console.error('Error deleting blog:', error);
    if (isConnected && isNetworkError(error)) {
      return res.status(503).json({ error: 'Database unreachable — the site is running in read-only fallback mode. Restore Supabase to enable changes.' });
    }
    res.status(500).json({ error: error.message || 'Server error' });
  }
});

// Get all projects
app.get('/api/projects', async (req, res) => {
  try {
    let projects;
    if (isConnected) {
      const { data, error } = await supabase
        .from('projects')
        .select('*')
        .order('created_at', { ascending: false });

      if (error) throw error;

      projects = data.map(p => ({
        id: p.id,
        title: p.title,
        description: p.description,
        technologies: p.technologies,
        githubLink: p.github_link,
        liveLink: p.live_link,
        image: p.image,
        createdAt: p.created_at,
        updatedAt: p.updated_at
      }));
    } else {
      projects = loadData(projectsFile);
      projects.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    }
    res.json(projects);
  } catch (error) {
    console.error('Error fetching projects:', error);
    if (isConnected && isNetworkError(error)) {
      const fallback = [...staticProjects].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
      return res.set('X-Data-Source', 'static-fallback').json(fallback);
    }
    res.status(500).json({ error: error.message || 'Server error' });
  }
});

// Get single project
app.get('/api/projects/:id', async (req, res) => {
  try {
    let project;
    if (isConnected) {
      const { data, error } = await supabase
        .from('projects')
        .select('*')
        .eq('id', req.params.id)
        .single();

      if (error) {
        if (error.code === 'PGRST116') return res.status(404).json({ error: 'Project not found' });
        throw error;
      }

      project = {
        id: data.id,
        title: data.title,
        description: data.description,
        technologies: data.technologies,
        githubLink: data.github_link,
        liveLink: data.live_link,
        image: data.image,
        createdAt: data.created_at,
        updatedAt: data.updated_at
      };
    } else {
      const projects = loadData(projectsFile);
      project = projects.find(p => p.id === req.params.id);
    }

    if (!project) return res.status(404).json({ error: 'Project not found' });
    res.json(project);
  } catch (error) {
    console.error('Error fetching project:', error);
    if (isConnected && isNetworkError(error)) {
      const project = staticProjects.find(p => p.id === req.params.id || p.slug === req.params.id);
      if (!project) return res.status(404).json({ error: 'Project not found' });
      return res.set('X-Data-Source', 'static-fallback').json(project);
    }
    res.status(500).json({ error: error.message || 'Server error' });
  }
});

// Create project
app.post('/api/projects', authenticateToken, upload.single('image'), async (req, res) => {
  try {
    const newProject = {
      title: req.body.title,
      description: req.body.description,
      technologies: req.body.technologies ? req.body.technologies.split(',').map(t => t.trim()) : [],
      github_link: req.body.githubLink || '',
      live_link: req.body.liveLink || '',
      image: req.file ? `data:${req.file.mimetype};base64,${req.file.buffer.toString('base64')}` : null
    };

    if (isConnected) {
      const { data, error } = await supabase
        .from('projects')
        .insert([newProject])
        .select()
        .single();

      if (error) throw error;

      res.status(201).json({
        id: data.id,
        title: data.title,
        description: data.description,
        technologies: data.technologies,
        githubLink: data.github_link,
        liveLink: data.live_link,
        image: data.image,
        createdAt: data.created_at,
        updatedAt: data.updated_at
      });
    } else {
      const localProject = {
        id: uuidv4(),
        title: newProject.title,
        description: newProject.description,
        technologies: newProject.technologies,
        githubLink: newProject.github_link,
        liveLink: newProject.live_link,
        image: newProject.image,
        createdAt: new Date(),
        updatedAt: new Date()
      };
      const projects = loadData(projectsFile);
      projects.push(localProject);
      saveLocalData(projectsFile, projects);
      res.status(201).json(localProject);
    }
  } catch (error) {
    console.error('Error creating project:', error);
    if (isConnected && isNetworkError(error)) {
      return res.status(503).json({ error: 'Database unreachable — the site is running in read-only fallback mode. Restore Supabase to enable changes.' });
    }
    res.status(500).json({ error: error.message || 'Server error' });
  }
});

// Update project
app.put('/api/projects/:id', authenticateToken, upload.single('image'), async (req, res) => {
  try {
    const updateData = {
      title: req.body.title,
      description: req.body.description,
      technologies: req.body.technologies ? req.body.technologies.split(',').map(t => t.trim()) : undefined,
      github_link: req.body.githubLink,
      live_link: req.body.liveLink,
      updated_at: new Date().toISOString()
    };

    // Prepare local update data (camelCase)
    const localUpdateData = {
      ...updateData,
      updatedAt: new Date(),
      githubLink: updateData.github_link,
      liveLink: updateData.live_link
    };
    delete localUpdateData.updated_at;
    delete localUpdateData.github_link;
    delete localUpdateData.live_link;

    if (req.file) {
      const img = `data:${req.file.mimetype};base64,${req.file.buffer.toString('base64')}`;
      updateData.image = img;
      localUpdateData.image = img;
    }

    let project;
    if (isConnected) {
      const { data, error } = await supabase
        .from('projects')
        .update(updateData)
        .eq('id', req.params.id)
        .select()
        .single();

      if (error) throw error;

      project = {
        id: data.id,
        title: data.title,
        description: data.description,
        technologies: data.technologies,
        githubLink: data.github_link,
        liveLink: data.live_link,
        image: data.image,
        createdAt: data.created_at,
        updatedAt: data.updated_at
      };
    } else {
      const projects = loadData(projectsFile);
      const index = projects.findIndex(p => p.id === req.params.id);
      if (index !== -1) {
        projects[index] = { ...projects[index], ...localUpdateData };
        saveLocalData(projectsFile, projects);
        project = projects[index];
      }
    }

    if (!project) return res.status(404).json({ error: 'Project not found' });
    res.json(project);
  } catch (error) {
    console.error('Error updating project:', error);
    if (isConnected && isNetworkError(error)) {
      return res.status(503).json({ error: 'Database unreachable — the site is running in read-only fallback mode. Restore Supabase to enable changes.' });
    }
    res.status(500).json({ error: error.message || 'Server error' });
  }
});

// Delete project
app.delete('/api/projects/:id', authenticateToken, async (req, res) => {
  try {
    if (isConnected) {
      const { error } = await supabase
        .from('projects')
        .delete()
        .eq('id', req.params.id);

      if (error) throw error;
    } else {
      let projects = loadData(projectsFile);
      projects = projects.filter(p => p.id !== req.params.id);
      saveLocalData(projectsFile, projects);
    }

    res.json({ message: 'Project deleted successfully' });
  } catch (error) {
    console.error('Error deleting project:', error);
    if (isConnected && isNetworkError(error)) {
      return res.status(503).json({ error: 'Database unreachable — the site is running in read-only fallback mode. Restore Supabase to enable changes.' });
    }
    res.status(500).json({ error: error.message || 'Server error' });
  }
});

// Health check
app.get('/api/health', (req, res) => {
  res.json({
    status: 'OK',
    supabase: isConnected,
    staticFallback: staticBlogs.length > 0 || staticProjects.length > 0,
    timestamp: new Date().toISOString()
  });
});

// Contact form submission (from the portfolio contact form on index.html)
// Rate limiting: covered by the general /api/ limiter above (100 req / 15 min / IP).
const CONTACT_EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
app.post('/api/contact', async (req, res) => {
  try {
    const body = req.body || {};
    // Honeypot: the hidden #form-gotcha field is sent as "website".
    // Humans never see or fill it; bots that do are silently dropped.
    const gotcha = String(body.website || '').trim();
    if (gotcha !== '') {
      return res.status(201).json({ ok: true });
    }

    const name = String(body.name || '').trim();
    const email = String(body.email || '').trim();
    const message = String(body.message || '').trim();

    if (!name || name.length > 100) {
      return res.status(400).json({ error: 'Please provide your name (1-100 characters).' });
    }
    if (!CONTACT_EMAIL_RE.test(email) || email.length > 254) {
      return res.status(400).json({ error: 'Please provide a valid email address.' });
    }
    if (!message || message.length > 2000) {
      return res.status(400).json({ error: 'Please provide a message (1-2000 characters).' });
    }

    if (!isConnected) {
      console.error('Contact form error: Supabase not connected');
      return res.status(500).json({ error: 'Message service is unavailable right now.' });
    }

    const { error } = await supabase
      .from('contact_messages')
      .insert([{ name, email, message }]);

    if (error) {
      console.error('Supabase contact insert error:', error);
      if (isNetworkError(error)) {
        return res.status(503).json({ error: 'Message service is temporarily unavailable (database unreachable). Please try again later.' });
      }
      return res.status(500).json({ error: 'Could not save the message right now.' });
    }

    res.status(201).json({ ok: true });
  } catch (error) {
    console.error('Error handling contact submission:', error);
    if (isConnected && isNetworkError(error)) {
      return res.status(503).json({ error: 'Message service is temporarily unavailable (database unreachable). Please try again later.' });
    }
    res.status(500).json({ error: 'Server error' });
  }
});

// Export the app for use in server.js
module.exports = app;
