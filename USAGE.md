# S3 Browser — Usage Guide

This guide reflects the current architecture: React frontend + local Express backend proxy.

---

## 1) Start the app

```bash
npm install
npm run dev
```

Open:
- Frontend: `http://localhost:5173`
- Backend API: `http://localhost:3001`

---

## 2) First-run behavior

On first startup, the backend creates:
- `.env` with secure random `ENCRYPTION_KEY` and `JWT_SECRET`
- `data/db.json` for local app users + saved connections

You then:
1. Register a local app account
2. Login
3. Add one or more S3 connections

---

## 3) Add a connection

From sidebar (`+`), fill:

| Field | Description |
|---|---|
| Connection Name | Friendly label |
| Access Key ID | S3 access key |
| Secret Access Key | S3 secret key |
| Region | Real AWS region (or any accepted value for compatible stores) |
| Endpoint URL | Blank for AWS; set endpoint for Scality/MinIO/etc |

Notes:
- Bucket names are now auto-discovered via `ListBuckets`.
- The app uses path-style access automatically when custom endpoint is provided.

---

## 4) Required permissions

### Minimum (list and browse)
- `s3:ListAllMyBuckets`
- `s3:ListBucket`

### Optional (detail features)
- `s3:GetObject` for preview/download
- `s3:GetObjectTagging` for Tags tab
- `s3:GetObjectAcl` for Permissions tab

No write actions are required.

---

## 5) Browsing flow

```text
Sidebar -> select connection -> Bucket list -> select bucket -> Object list
```

### In object list
- Click folder row to navigate down
- Use breadcrumb to navigate up
- Filter by filename
- Sort by name/size/date
- Click **Load more** for pagination

### File detail panel
Click a file row to open bottom detail panel with tabs:
- Preview
- Tags
- Properties
- Headers
- Permissions

Toolbar actions:
- Copy key
- Download
- Pop out (preview modal for previewable files)

---

## 6) Read impact on object store

This app is read-only, but it still creates read/list traffic:
- `ListBuckets` when loading bucket list
- `ListObjectsV2` when browsing prefixes/pages
- `GetObjectTagging`, `HeadObject`, `GetObjectAcl` when detail tabs open
- `GetObject` for preview/download

No create/update/delete operations are performed.

---

## 7) AWS vs S3-compatible notes

### AWS S3
- Leave endpoint blank
- Use a valid AWS region

### Scality / MinIO / others
- Set endpoint URL
- Keep region to accepted value (often `us-east-1` if ignored by provider)
- Ensure your machine can reach the endpoint network-wise

Because calls go through backend proxy, browser bucket CORS is typically not a blocker.

---

## 8) Common errors and fixes

| Error | Likely cause | Fix |
|---|---|---|
| Invalid Access Key ID | Wrong/disabled key | Verify credentials |
| Signature mismatch | Wrong secret or region mismatch | Re-check secret and region |
| Access denied | Missing IAM/policy action | Add required read permissions |
| Connection not found | Stale/deleted saved connection | Recreate connection |
| Failed to fetch object tags/acl | Missing optional permission | Add `GetObjectTagging` / `GetObjectAcl` or ignore those tabs |

---

## 9) Production-style run

```bash
npm run build
npm start
```

Then open: `http://localhost:3001`
