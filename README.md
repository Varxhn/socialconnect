# SocialConnect

A full-stack modern social media web application built with React, Node.js, Express, MongoDB, Mongoose, Cloudinary, and Socket.IO.

## Features

- **Authentication**: Register, Login (email or username), Logout, JWT persistent sessions, Forgot & Reset Password, bcrypt password hashing.
- **24h Ephemeral Stories & Live Vibe**: Gradient text or photo/video stories with a 24-hour TTL index, interactive story viewer, and live user mood/vibe badges.
- **Home Feed & Explore**: Following and For You feeds, multi-image and video posts, interactive live polls, multi-emoji reactions, edit/delete own posts, comments, repost/share with quote, bookmarks, hashtag filtering, and infinite scroll.
- **User Profiles**: Avatar and cover image uploads, bio, location, website, followers & following lists, follow/unfollow toggle, post grid/list views, and saved bookmarks tab.
- **Real-Time Messaging & Notifications**: Socket.IO 1-on-1 direct messaging with typing indicators, online status dots, media attachments, unread badges, and instant activity notifications.
- **UI/UX & Quick Jump**: Dark mode default with persistent Light/Dark theme switching, `Ctrl+K` command palette, responsive desktop/tablet/mobile layouts, skeleton loading screens, and toast notifications.

## Tech Stack

- **Frontend**: React 18, Vite, React Router DOM, Axios, Lucide React, Socket.IO Client
- **Backend**: Node.js, Express.js, JWT, bcryptjs, Multer, Cloudinary (with automatic local `/uploads` fallback when Cloudinary credentials are omitted), Socket.IO
- **Database**: MongoDB with Mongoose ODM (includes automatic `mongodb-memory-server` fallback in development when `USE_IN_MEMORY_DB=auto`)

## Prerequisites

- **Node.js 18+** (tested on Node 24) and **npm**
- **MongoDB** (optional for local development — if no local MongoDB server is running on `127.0.0.1:27017`, the backend automatically starts an embedded MongoDB instance via `mongodb-memory-server`)

## Quick Local Setup (Windows, macOS, Linux)

Clone the repository and run the two root commands:

```bash
git clone https://github.com/Varxhn/socialconnect.git
cd socialconnect
npm run setup
npm run dev
```

- `npm run setup` creates `backend/.env` and `frontend/.env` from `.env.example` (if missing) and installs dependencies in both folders.
- `npm run dev` starts both servers together:
  - **Backend API & Socket.IO**: `http://localhost:5000`
  - **Frontend (Vite)**: `http://localhost:5173` *(if 5173 is in use, Vite prints the fallback port such as `5174`)*

> **Note:** On the very first boot without a local MongoDB service running, `mongodb-memory-server` downloads the MongoDB binary once (~600 MB, ~30–60 seconds). Wait until the console prints `SocialConnect server listening on http://localhost:5000`.

### Manual Setup (Two Terminals)

#### 1. Backend

```bash
cd backend
npm install
copy .env.example .env
npm run dev
```

#### 2. Frontend

```bash
cd frontend
npm install
copy .env.example .env
npm run dev
```

## Testing

```bash
npm test
npm run build
```

## Demo Credentials

When starting with an empty database, SocialConnect seeds sample creators, stories, polls, and posts automatically (`SEED_ON_BOOT=true`):

- **Email**: `maya@socialconnect.dev`
- **Password**: `password123`

## Password Reset Emails (6-Digit Code via Gmail / SMTP)

When clicking **Forgot password?**, SocialConnect sends an email containing a **6-digit reset code** (valid for 15 minutes) and a direct reset link:

- **Real Inbox via Gmail SMTP**:
  1. Sign in to the sender Google Account and turn **2-Step Verification** **On** under **Security**.
  2. Open https://myaccount.google.com/apppasswords (or search **App passwords** in Google Account), enter **`SocialConnect`**, and click **Create** — Google generates a **16-character App Password**.
  3. Set these values in your local (gitignored) `backend/.env`:
     ```env
     SMTP_HOST=smtp.gmail.com
     SMTP_PORT=587
     SMTP_SECURE=false
     SMTP_USER=your_gmail@gmail.com
     SMTP_PASS=your_16_char_app_password
     EMAIL_FROM=SocialConnect <your_gmail@gmail.com>
     ```
  4. Register an account on `/register` with the destination email address, then request a reset code on `/forgot-password`.
  - **Troubleshooting `535-5.7.8 Username and Password not accepted`**: Ensure you are signed in to the exact same Google account as `SMTP_USER` when creating the App Password (check your top-right Google profile icon if multiple accounts are signed in), and use Google's 16-letter App Password rather than your normal Gmail login password.
- **Zero-Config Local Dev**: If `SMTP_PASS` is left blank, SocialConnect automatically uses an Ethereal SMTP test inbox and displays an **Open sent email preview** link alongside the dev code.

## Deploy to Vercel

SocialConnect includes [vercel.json](vercel.json) and [api/index.js](api/index.js) to deploy both the Vite frontend and Express REST API together in a single Vercel project:

1. Push/import the repository (`https://github.com/Varxhn/socialconnect`) in Vercel.
2. Leave the **Root Directory** as `./` (`vercel.json` configures install, build, `frontend/dist` output, and `/api/*` routing automatically).
3. Add these **Environment Variables** in Vercel Project Settings:
   - `MONGO_URI`: Your MongoDB Atlas connection string (`mongodb+srv://...`)
   - `JWT_SECRET`: Strong random secret string
   - `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`: Required for persistent image/video uploads on serverless Vercel
   - `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`, `EMAIL_FROM`: Optional for 6-digit Gmail password reset emails
4. Deploy — Vercel builds `frontend/dist`, serves static assets with immutable caching, and runs the Express API via `/api/index.js`. *(Note: In single-project Vercel serverless mode without a persistent WebSocket host, chat and notifications automatically fall back to lightweight background polling; if you also host `backend/` on a WebSocket-capable Node server, set `VITE_SOCKET_URL` in Vercel.)*
