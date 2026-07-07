# VentureBoard AI - Frontend Application

This directory contains the independent frontend client for VentureBoard AI, built with React, Vite, and TailwindCSS.

## Installation & Setup

1. **Navigate to the frontend directory:**
   ```bash
   cd frontend
   ```

2. **Install dependencies:**
   ```bash
   npm install
   ```

3. **Configure environment variables:**
   Create a `.env` file based on `.env.example`:
   ```bash
   cp .env.example .env
   ```
   Set `VITE_API_URL` to point to your running backend (defaults to `http://localhost:8000`).

4. **Run the local development server:**
   ```bash
   npm run dev
   ```

## Building for Production

To compile the application:
```bash
npm run build
```
This compiles the application assets into the `dist/` directory.

## Vercel Deployment Settings

When deploying this frontend to Vercel, use the following configuration settings:
- **Framework Preset:** Vite
- **Root Directory:** `frontend`
- **Build Command:** `npm run build`
- **Output Directory:** `dist`
- **Environment Variables:** Define `VITE_API_URL` with your production backend URL.
