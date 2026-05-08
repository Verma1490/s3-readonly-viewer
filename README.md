# S3 Browser

Read-only browser for Amazon S3 and S3-compatible object stores (Scality, MinIO, Cloudflare R2, DO Spaces, Backblaze B2, Wasabi, Ceph, and more).

This version uses a local Node/Express backend as a proxy for S3 API calls, so it works even when bucket CORS is restricted.

---

## What It Does

- Create local user accounts (register/login)
- Save multiple S3 connections per user
- List buckets and browse objects/folders
- Filter and sort object lists
- Paginate large prefixes
- Open a file detail panel (Tags, Properties, Headers, Permissions, Preview)
- Download objects

## What It Does Not Do

- Upload, delete, rename, move, or copy objects
- Perform any write operation against your object store

---

## Architecture (Current)

- **Frontend:** React + Vite (`http://localhost:5173`)
- **Backend:** Express API (`http://localhost:3001`)
- **Storage:** local JSON DB (`data/db.json`)
- **Auth:** JWT
- **S3 access:** backend-only via AWS SDK v3

All S3 calls are made by the backend (`/api/s3/*`), not directly from the browser.

---

## Quick Start

```bash
npm install
npm run dev
```

Then open: `http://localhost:5173`

On first run:
- The server auto-generates `.env` with secure `ENCRYPTION_KEY`, `JWT_SECRET`, and default `PORT`.
- You register a local app user and sign in.
- Add an S3 connection from the sidebar.

---

## Required Read Permissions

At minimum for list + browse:
- `s3:ListAllMyBuckets`
- `s3:ListBucket`

For richer object detail features:
- `s3:GetObject` (preview/download)
- `s3:GetObjectTagging` (Tags tab)
- `s3:GetObjectAcl` (Permissions tab)

No write permissions are required.

---

## Why CORS Is Usually Not Needed Now

Since the browser talks to your local backend and the backend talks to S3/Scality, bucket CORS is usually irrelevant for normal app usage.

You only need network reachability from your machine/server to the S3 endpoint.

---

## Project Structure

```text
server/
  index.js               # Express bootstrap + env init
  db.js                  # Local JSON database helpers
  encryption.js          # AES-GCM encryption for stored secrets
  routes/
    auth.js              # Register/login
    connections.js       # CRUD for saved S3 connections
    s3.js                # Bucket/object/tag/head/acl/download proxy routes

src/
  components/
    Sidebar.jsx
    ConnectionForm.jsx
    BucketViewer.jsx
    ObjectViewer.jsx
    ObjectDetailPanel.jsx
    FilePreview.jsx
    AuthScreen.jsx
  lib/
    api.js               # Authenticated calls to backend API
    s3.js                # Frontend helpers for /api/s3/*
```

---

## Security Notes

- Credentials are encrypted before being persisted in the local DB.
- App access is protected by local username/password + JWT.
- Read-only behavior is enforced by feature scope and recommended IAM/policy.
- Do not grant write permissions to the service credentials used by this app.

---

## License

MIT
