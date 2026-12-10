# Ahmad Fahim - Portfolio Website

A simple portfolio website with blog and project management capabilities. Built with HTML, CSS, JavaScript, and Node.js/Express backend.


## Static content layer (public pages)

The public pages no longer depend on the API to render:

- `data/projects.json` — the single source for the "Selected work" carousel,
  the projects grid (`projects.html`) and the homepage stats. Fields:
  `id, title, summary, category (ml|backend|data), tags[], image, imageAlt,
  github, demo, featured, year`.
- `data/articles.json` — the blog list (`blog.html`). Fields:
  `slug, title, date, excerpt, readingTime, tags[]`.
- `blog/<slug>.html` — one static page per article, generated from the shared
  article template (styles in `style.css`, `.blog-content`).
- After editing either data file, refresh the baked HTML lists the same way
  (or edit the static markup by hand).

Placeholders on purpose (fill these in):

- `demo` URLs in `data/projects.json` (the "Live demo" button hides itself
  while empty);
- `FORM_ENDPOINT` in `assets/site.js` (Formspree/Web3Forms endpoint for the
  contact form);
- project screenshots live at `/images/projects/<id>.webp` — replace the
  files, keep the names.

## Binary assets — one-time push with authenticated git

The deployment pipeline that produced this commit could only push text files
(UTF-8). Raster assets are therefore served through transitional
`vercel.json` rewrites that point each missing binary URL at an on-brand SVG
stand-in. Vercel checks the filesystem **before** rewrites, so the moment
the real files below are pushed, they win automatically — no other change is
needed.

Run this once from your local clone (you have the files in your working copy):

```bash
git add AA.webp og-image.png favicon.ico favicon-32.png apple-touch-icon.png \
        images/projects/*.webp images/articles/*.webp AA.jpg
git commit -m "Add raster assets: project screenshots, article covers, og-image, favicon set"
git push origin main
```

What each file is:

- `images/projects/<id>.webp` — real project screenshots (the carousel and
  `projects.html` cards use them);
- `images/articles/<slug>.webp` — real article cover images;
- `og-image.png` — 1200x630 social preview card (link previews);
- `favicon.ico` / `favicon-32.png` / `apple-touch-icon.png` — AF monogram
  icon set (until pushed, the SVG `favicon.svg` serves via rewrite);
- `AA.webp` — WebP version of the hero photo (<150KB; `AA.jpg` is the
  fallback);
- `AA.jpg` — optimized hero photo (the repo currently carries the original
  5.6MB file; the optimized one is smaller).

## Features

- **Portfolio Homepage** - Showcase your skills and experience
- **Blog System** - Write and manage blog posts with image uploads
- **Projects Showcase** - Display your projects with details and links
- **Admin Panel** - Secure admin interface to manage content
- **Responsive Design** - Works on desktop and mobile

## Project Structure

```
├── index.html          # Main portfolio page
├── blog.html           # Blog listing page
├── blog-detail.html    # Individual blog post page
├── projects.html       # Projects showcase page
├── admin.html          # Admin panel for content management
├── server.js           # Express server with API endpoints
├── package.json        # Node.js dependencies
├── data/               # JSON data storage
│   ├── blogs.json
│   ├── projects.json
│   └── admin.json
├── uploads/            # Image uploads folder
└── style.css           # Global styles (if any)
```

## Quick Start

### 1. Install Dependencies

```bash
npm install
```

### 2. Start the Server

```bash
# Development mode (with auto-restart)
npm run dev

# Production mode
npm start
```

### 3. Access the Website

Open your browser and go to:
- **Website**: http://localhost:5000
- **Admin Panel**: http://localhost:5000/admin.html

### Default Admin Login
- **Username**: Ahmad
- **Password**: $$dollar$$

> ⚠️ **Important**: Change the default password in production!

## Deployment

### Deploy to Render/Railway/Heroku

1. Push this folder to GitHub:
```bash
git init
git add .
git commit -m "Initial commit"
git branch -M main
git remote add origin https://github.com/YOUR_USERNAME/YOUR_REPO.git
git push -u origin main
```

2. Connect your GitHub repository to Render/Railway/Heroku
3. Set environment variables:
   - `JWT_SECRET` - A secure random string for JWT tokens
4. Deploy!

### Environment Variables

Create a `.env` file for local development (optional):

```env
PORT=5000
JWT_SECRET=your-super-secret-key-here
```

## API Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | /api/health | Health check |
| POST | /api/admin/login | Admin login |
| GET | /api/blogs | Get all blogs |
| GET | /api/blogs/:id | Get single blog |
| POST | /api/blogs | Create blog (auth required) |
| PUT | /api/blogs/:id | Update blog (auth required) |
| DELETE | /api/blogs/:id | Delete blog (auth required) |
| GET | /api/projects | Get all projects |
| GET | /api/projects/:id | Get single project |
| POST | /api/projects | Create project (auth required) |
| PUT | /api/projects/:id | Update project (auth required) |
| DELETE | /api/projects/:id | Delete project (auth required) |

## Customization

### Change Admin Credentials

Edit `data/admin.json`:

```json
{
  "username": "your-username",
  "password": "your-hashed-password"
}
```

To generate a hashed password, use Node.js:

```javascript
const bcrypt = require('bcryptjs');
const hash = bcrypt.hashSync('your-password', 10);
console.log(hash);
```

### Update Personal Information

Edit `index.html` to update:
- Name and title
- Skills
- Contact information
- Social media links

## Technologies Used

- **Frontend**: HTML5, CSS3, Vanilla JavaScript
- **Backend**: Node.js, Express.js
- **Authentication**: JWT (JSON Web Tokens)
- **File Uploads**: Multer
- **Data Storage**: JSON files (no database required)

## License

MIT License - feel free to use this template for your own portfolio!

## Author

**Ahmad Fahim**
- AI/ML Python Developer
- Charsadda, Peshawar

---

Made with ❤️ by Ahmad Fahim
