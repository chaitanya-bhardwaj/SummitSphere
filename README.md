# SummitSphere Ã°Å¸Ââ€Ã¯Â¸Â

A trail guide and trip planner for trekking in India, covering 72 mapped routes across 18 states and union territories.

**Live Demo:** [summitsphere.pages.dev](https://summitsphere.pages.dev)

---

## What It Does

SummitSphere puts route discovery, live mountain weather, elevation profiles, offline reading, and private trip planning in one app. Instead of acting like a fake booking site without real trek operators, it focuses on the tools hikers actually use before and during a trip:

- **Discover & compare trails**: Search 72 Indian treks by name, region, nickname (`KGL`, `Tungnath`, `Coorg`, `Manali`), or close spelling. Filter by state, travel month, difficulty, duration, or estimated budget, switch to an interactive map of India, or compare up to 3 treks side by side.
- **Personalised Trek Finder (`/finder`)**: Answer five quick questions (departure city or GPS, budget, days available, travel month, and experience level) to get ranked trek suggestions with clear reasons for each pick. No paid AI API needed.
- **Detailed trek pages (`/trek/:slug`)**: Every trek includes a photo gallery with a lightbox, an interactive Topo/Satellite route map, a persisted DEM elevation profile, 7-day weather with severe-condition alerts (thunderstorms, snow, heavy rain, sub-zero lows, strong gusts), permit and access notes, a downloadable PDF trek guide with a printable packing checklist, and similar trek recommendations.
- **Offline trail guides**: Save any trek page locally on your device so the route guide, itinerary, permits, and packing tips stay readable once mobile signal drops.
- **Trip Planner & trail log (`/trips`, `/plan/:slug`)**: Pick dates, adjust the day-by-day itinerary, split group expenses per person, check off a packing list tailored to the trek and season, keep private notes, log completed treks on your profile, and generate a revocable share link (`/shared/:key`) that shows dates and the itinerary without exposing costs, gear, or notes.
- **Reviews & sourced trail reports**: Each trek combines community reviews (with up to 5 photo uploads per review) with curated firsthand trail notes linked straight to their original sources. Aggregate site star averages are intentionally omitted.
- **Community submissions with moderation**: Signed-in users can submit new trails on a map. Submissions stay hidden from public search, maps, and Near Me until approved in the admin queue.

---

## Product Tour

### Home Discovery, Filters & Interactive Map
![SummitSphere Home Discovery](docs/screenshots/home.png)

### Personalised Trek Finder
![SummitSphere Personalised Trek Finder](docs/screenshots/finder.png)

### Trek Guide, Photo Gallery, Weather Alerts & Route Map
![SummitSphere Trek Guide](docs/screenshots/trek-detail.png)

### Private Trip Planner & Season-Aware Packing Checklist
![SummitSphere Trip Planner](docs/screenshots/planner.png)

---

## System Architecture

![SummitSphere System Architecture](docs/diagrams/architecture.svg)

[Edit architecture diagram in Excalidraw](docs/diagrams/architecture.excalidraw)

---

## Privacy & Moderation Flows

![Trip Privacy and Trek Moderation Flows](docs/diagrams/flows.svg)

[Edit flow diagram in Excalidraw](docs/diagrams/flows.excalidraw)

---

## Tech Stack

| Layer | Technologies |
| --- | --- |
| **Frontend** | React 19, TypeScript 5.9, Vite 7, Tailwind CSS v4, React Router 7, Lucide Icons |
| **Maps & Terrain** | Leaflet, React Leaflet, Esri World Topo & Satellite, OpenStreetMap tracks, custom SVG Elevation Profile |
| **Backend** | Node.js (22+/24), Express 5, Zod 4, Helmet, Express Rate Limit, Multer |
| **Database** | MongoDB, Mongoose 9 (`2dsphere` geo index + cached DEM terrain profiles) |
| **Auth** | JWT, bcrypt, optional Google Identity Services (`google-auth-library`) |
| **External APIs** | Open-Meteo Forecast & Copernicus DEM Elevation, Cloudinary v2 (optional), Brevo (optional) |
| **PDF & Testing** | jsPDF + jspdf-autotable, Node `node:test` + `mongodb-memory-server`, Vitest + Testing Library |
| **Hosting** | Cloudflare Pages (frontend), Render (Express API + `/health` cron), MongoDB Atlas M0 (database) |

---

## Project Structure

```text
SummitSphere/
Ã¢â€Å“Ã¢â€â‚¬Ã¢â€â‚¬ docs/
Ã¢â€â€š   Ã¢â€Å“Ã¢â€â‚¬Ã¢â€â‚¬ diagrams/                 # Editable Excalidraw architecture & flow diagrams (+ SVGs)
Ã¢â€â€š   Ã¢â€â€Ã¢â€â‚¬Ã¢â€â‚¬ screenshots/              # Live application screenshots
Ã¢â€Å“Ã¢â€â‚¬Ã¢â€â‚¬ backend/
Ã¢â€â€š   Ã¢â€Å“Ã¢â€â‚¬Ã¢â€â‚¬ app.js                    # Express app factory, CORS, Helmet, rate limits
Ã¢â€â€š   Ã¢â€Å“Ã¢â€â‚¬Ã¢â€â‚¬ server.js                 # Production server entrypoint (auto-seeds 72 treks on empty DB)
Ã¢â€â€š   Ã¢â€Å“Ã¢â€â‚¬Ã¢â€â‚¬ localServer.js            # Zero-setup local server (in-memory MongoDB + seeded data)
Ã¢â€â€š   Ã¢â€Å“Ã¢â€â‚¬Ã¢â€â‚¬ seed.js                   # Idempotent catalogue seeder (--force to reset)
Ã¢â€â€š   Ã¢â€Å“Ã¢â€â‚¬Ã¢â€â‚¬ treksSeed.json            # 72 curated treks with guides, seasons, budgets & sources
Ã¢â€â€š   Ã¢â€Å“Ã¢â€â‚¬Ã¢â€â‚¬ trailExtras.json          # 137 gallery WebP photos + 153 sourced trail reports
Ã¢â€â€š   Ã¢â€Å“Ã¢â€â‚¬Ã¢â€â‚¬ tracks/                   # OpenStreetMap polyline geometry JSON files
Ã¢â€â€š   Ã¢â€Å“Ã¢â€â‚¬Ã¢â€â‚¬ models/                   # Trek, User, Review, Bookmark (+ Trip in tripRoutes)
Ã¢â€â€š   Ã¢â€Å“Ã¢â€â‚¬Ã¢â€â‚¬ controllers/              # trekController, userController, reviewController, weatherController
Ã¢â€â€š   Ã¢â€Å“Ã¢â€â‚¬Ã¢â€â‚¬ routes/                   # trek, trip, review, bookmark, user, admin, weather, health
Ã¢â€â€š   Ã¢â€Å“Ã¢â€â‚¬Ã¢â€â‚¬ middleware/               # requireAuth, upload (Cloudinary / data-URI fallback), validate
Ã¢â€â€š   Ã¢â€Å“Ã¢â€â‚¬Ã¢â€â‚¬ utils/                    # catalog (slugs/thumbs/extras), external (caching/DEM), trails, emailService
Ã¢â€â€š   Ã¢â€â€Ã¢â€â‚¬Ã¢â€â‚¬ test/                     # 14 backend integration & health tests
Ã¢â€â€š
Ã¢â€â€Ã¢â€â‚¬Ã¢â€â‚¬ frontend/
    Ã¢â€Å“Ã¢â€â‚¬Ã¢â€â‚¬ public/
    Ã¢â€â€š   Ã¢â€Å“Ã¢â€â‚¬Ã¢â€â‚¬ _redirects            # Cloudflare Pages SPA fallback routing
    Ã¢â€â€š   Ã¢â€Å“Ã¢â€â‚¬Ã¢â€â‚¬ robots.txt            # Crawler rules & sitemap reference
    Ã¢â€â€š   Ã¢â€Å“Ã¢â€â‚¬Ã¢â€â‚¬ sitemap.xml           # 74 static & /trek/:slug URLs
    Ã¢â€â€š   Ã¢â€Å“Ã¢â€â‚¬Ã¢â€â‚¬ manifest.webmanifest  # Installable PWA metadata
    Ã¢â€â€š   Ã¢â€Å“Ã¢â€â‚¬Ã¢â€â‚¬ sw.js                 # Service Worker caching app shell & saved offline guides
    Ã¢â€â€š   Ã¢â€â€Ã¢â€â‚¬Ã¢â€â‚¬ treks/                # HD WebP covers (up to 1920px), 960x640 thumbnails & gallery assets
    Ã¢â€Å“Ã¢â€â‚¬Ã¢â€â‚¬ vitest.config.ts          # Vitest + jsdom test configuration
    Ã¢â€â€Ã¢â€â‚¬Ã¢â€â‚¬ src/
        Ã¢â€Å“Ã¢â€â‚¬Ã¢â€â‚¬ App.tsx               # Lazy-loaded routes, ErrorBoundary & MobileBottomNav
        Ã¢â€Å“Ã¢â€â‚¬Ã¢â€â‚¬ index.css             # Warm stone, forest green & charcoal theme styles
        Ã¢â€Å“Ã¢â€â‚¬Ã¢â€â‚¬ pages/                # Home, TrekFinder, TrekDetails, Trips, TripPlanner, SharedTrip,
        Ã¢â€â€š                         # Profile, Bookmarks, CreateTrek, EditTrek, AdminDashboard, Auth pages
        Ã¢â€Å“Ã¢â€â‚¬Ã¢â€â‚¬ components/           # Navbar, MobileBottomNav, DiscoveryBar, TrekCard, CatalogMap,
        Ã¢â€â€š                         # CompareTray, TrekMap, Elevation, WeatherWidget, ReviewList, ReviewForm, TrekPDF, ErrorBoundary
        Ã¢â€Å“Ã¢â€â‚¬Ã¢â€â‚¬ lib/                  # api, discovery, packing, offline, imageCompress, trekGuide, trekImages
        Ã¢â€Å“Ã¢â€â‚¬Ã¢â€â‚¬ hooks/                # useCatalogue, useAuthContext, useLogin, useSignup, useLogout, useDebounce
        Ã¢â€Å“Ã¢â€â‚¬Ã¢â€â‚¬ context/              # AuthContext, DarkModeContext
        Ã¢â€â€Ã¢â€â‚¬Ã¢â€â‚¬ types/                # Shared TypeScript interfaces
```

---

## API Reference

| Group | Endpoints | Purpose |
| --- | --- | --- |
| **Health** | `GET /health` | Readiness probe (`200 ok` / `503 unavailable`, `Cache-Control: no-store`) |
| **Treks** | `GET /api/treks/catalog`, `GET /api/treks/regions`, `GET /api/treks`, `GET /api/treks/:idOrSlug`, `GET /api/treks/:id/elevation`, `POST /api/treks`, `PATCH /api/treks/:id`, `DELETE /api/treks/:id` | Readable slugs, geospatial Near Me, persisted elevation profiles, CRUD |
| **Weather** | `GET /api/weather?lat=&lon=` | 7-day Open-Meteo forecast (rain, snow, wind, humidity) with stale-while-error cache |
| **Trips** | `GET /api/trips`, `GET /api/trips/:id`, `POST /api/trips`, `PUT /api/trips/:id`, `PATCH /api/trips/:id/share`, `DELETE /api/trips/:id`, `GET /api/trips/shared/:key` | Owner-private trip plans; shared endpoint returns only `{ name, trekId, start, days }` |
| **Reviews** | `GET /api/reviews/trek/:idOrSlug`, `POST /api/reviews` (up to 5 photos), `PATCH /api/reviews/:id/report`, `DELETE /api/reviews/:id` | Community reviews + admin moderation (`/reported`, `/:id/resolve`) |
| **Bookmarks** | `GET /api/bookmarks`, `POST /api/bookmarks`, `DELETE /api/bookmarks/:trekId` | Saved treks for signed-in users |
| **Auth** | `POST /api/user/signup`, `POST /api/user/login`, `POST /api/user/logout`, `GET /api/user/google/config`, `POST /api/user/google`, `GET /api/user/profile`, `PUT /api/user/update-avatar`, `POST /api/user/forgot-password`, `POST /api/user/reset-password/:token` | JWT auth + optional Google ID token verification |
| **Admin** | `GET /api/admin/treks/queue`, `PATCH /api/admin/treks/:id/clear`, `DELETE /api/admin/treks/:id` | Role-gated moderation queue |

---

## Running Locally

### Prerequisites
- **Node.js 22.12+ or 24** and `npm`

### 1. Install dependencies

```bash
git clone https://github.com/chaitanya-bhardwaj/summitsphere.git
cd summitsphere

cd backend && npm install
cd ../frontend && npm install
```

### 2. Start in zero-config local mode

The local backend spins up an in-memory MongoDB instance and seeds all 72 treks automatically:

```bash
# Terminal 1: Backend API on http://localhost:5000
cd backend
npm run dev:local

# Terminal 2: Frontend dev server on http://localhost:5173
cd frontend
npm run dev
```

Local demo accounts:
- **Admin**: `admin@summitsphere.local` / `password123`
- **Member**: `explorer@summitsphere.local` / `password123`

Note that `dev:local` uses a temporary in-memory database, so edits reset when the API stops. For a persistent database, copy `backend/.env.example` to `backend/.env`, set `MONGO_URI` and `JWT_SECRET`, and start the server with `npm start` (it seeds all 72 treks automatically if the database is empty, or run `node seed.js --force` to wipe and re-seed).

---

## Google Sign-In Setup

Google Sign-In uses the popup flow on `/login` and `/signup`. Only the public Web Client ID is used by the app; keep the client secret private. Google requires separate projects for development and production.

### Local development
1. Create a **SummitSphere Dev** project in [Google Cloud Console](https://console.cloud.google.com/projectcreate) and configure **Google Auth Platform** as **External** (basic sign-in does not require adding test users).
2. Under **Clients > Create client > Web application**, add `http://localhost` and `http://localhost:5173` as **Authorized JavaScript origins** and leave redirect URIs empty.
3. Add `GOOGLE_CLIENT_ID=your-id.apps.googleusercontent.com` to `backend/.env` and restart the API.

### Production
1. Repeat the setup in a **SummitSphere Production** project using your live HTTPS frontend origin (exact hostname, no trailing slash or path).
2. Set `GOOGLE_CLIENT_ID` and `FRONTEND_URL` on the backend host, and `VITE_API_URL` on the frontend host.
3. Fill in branding details and publish the app under **Audience > Publish app**.

---

## Testing & Verification

```bash
# Backend integration & health tests (14 tests, uses in-memory MongoDB)
cd backend
npm test

# Frontend unit/component tests (11 tests), lint, typecheck & production build
cd ../frontend
npm test
npm run lint
npm run typecheck
npm run build
```

---

## Deployment

![Production Hosting and Caching Topology](docs/diagrams/deployment.svg)

[Edit deployment diagram in Excalidraw](docs/diagrams/deployment.excalidraw)

- **Frontend on Cloudflare Pages** (Free, always on, global edge CDN):
  - Connect your GitHub repository in Cloudflare Pages.
  - Set Root directory to `frontend`, Build command to `npm run build`, and Build output directory to `dist`.
  - Add environment variable `VITE_API_URL` pointing to your Render backend URL (without a trailing slash or `/api`).
  - SPA deep links (`/trek/:slug`, `/finder`, `/shared/:key`) are handled automatically via `frontend/public/_redirects`.
- **Database on MongoDB Atlas M0** (Free, always on, Mumbai `ap-south-1` cluster):
  - Create a free M0 cluster, add a database user, allow network access (`0.0.0.0/0` for Render), and copy the connection string into `MONGO_URI`.
- **Backend on Render Free** (Express + MongoDB, no credit card):
  - Create a Web Service pointing to the `backend` root directory (`npm install` / `npm start`).
  - Set `MONGO_URI`, `JWT_SECRET`, `FRONTEND_URL` (your Cloudflare Pages HTTPS origin), `GOOGLE_CLIENT_ID`, and optional `CLOUDINARY_*` / `BREVO_*` variables.
  - On first boot against an empty MongoDB Atlas database, `server.js` syncs geo indexes and seeds all 72 treks automatically (and skips on every subsequent restart).
  - **Keep-warm heartbeat**: Set up a free 5-minute `GET` job on `cron-job.org` hitting `https://your-render-service.onrender.com/health` to reduce Render Free idle sleep. `/health` returns `200 {"status":"ok"}` when MongoDB is connected and sends `Cache-Control: no-store`.

---

## Data Sources & Attribution

- **Map & route tracks**: Route polylines Ã‚Â© [OpenStreetMap contributors](https://www.openstreetmap.org/copyright) (ODbL) via [Waymarked Trails](https://hiking.waymarkedtrails.org/) (44 route relations and 28 assembled way routes). Interactive basemaps via Esri World Topo & World Imagery.
- **Weather & terrain**: [Open-Meteo](https://open-meteo.com/) forecasts and [Copernicus DEM](https://open-meteo.com/en/docs/elevation-api) elevation data.
- **Photography**: Curated Wikimedia Commons photos converted to local WebP thumbnails and gallery assets, with per-photo author and licence credits listed inside each trek's **Sources & credits** section.
- **Guides & trail reports**: Durations, seasons, distances, and per-person local budgets are estimates (excluding travel to the region). Every trek links directly to its reference sources.

---

## Author

**Chaitanya Bhardwaj**

[Portfolio](https://chaitanya-bhardwaj.is-a.dev) Ã‚Â· [GitHub](https://github.com/chaitanya-bhardwaj) Ã‚Â· [LinkedIn](https://www.linkedin.com/in/chaitanya-bhardwaj-1a1a81372/) Ã‚Â· [chaitanyabh97@gmail.com](mailto:chaitanyabh97@gmail.com)
