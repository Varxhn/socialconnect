# SocialConnect

A full-stack modern social media web application built with React, Node.js, Express, MongoDB, Mongoose, Cloudinary, and Socket.IO.

## Features

- **Authentication**: Register, Login (email or username), Logout, JWT persistent sessions, Forgot & Reset Password, bcrypt password hashing.
- **Home Feed & Explore**: Following and For You feeds, multi-image and video posts, edit/delete own posts, likes, comments (add & delete), repost/share with quote, bookmarks, hashtag filtering, infinite scroll, and skeleton loading screens.
- **User Profiles**: Avatar and cover image uploads, bio, location, website, followers & following lists, follow/unfollow toggle, post grid/list views, and saved bookmarks tab.
- **Real-Time Messaging & Notifications**: Socket.IO 1-on-1 direct messaging with typing indicators, online status dots, media attachments, unread badges, and instant activity notifications.
- **UI/UX**: Dark mode default with persistent Light/Dark theme switching, responsive desktop/tablet/mobile layouts, and toast notifications.

## Tech Stack

- **Frontend**: React 18, Vite, React Router DOM, Axios, Lucide React, Socket.IO Client
- **Backend**: Node.js, Express.js, JWT, bcryptjs, Multer, Cloudinary (with automatic local `/uploads` fallback when Cloudinary credentials are omitted), Socket.IO
- **Database**: MongoDB with Mongoose ODM (includes optional `mongodb-memory-server` fallback in development when `USE_IN_MEMORY_DB=auto`)

## Local Setup

### 1. Backend

```bash
cd backend
cp .env.example .env
npm install
npm run dev
```

Backend runs at `http://localhost:5000`.

### 2. Frontend

```bash
cd frontend
cp .env.example .env
npm install
npm run dev
```

Frontend runs at `http://localhost:5173`.

## Demo Credentials

When starting with an empty database, SocialConnect seeds sample creators and posts automatically (`SEED_ON_BOOT=true`):

- **Email**: `maya@socialconnect.dev`
- **Password**: `password123`
