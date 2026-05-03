# S3 Browser

A browser-based, **read-only** viewer for Amazon S3 and any S3-compatible object storage (MinIO, Scality, Cloudflare R2, DigitalOcean Spaces, Backblaze B2, Wasabi, Ceph, and more).

No backend. No server. Runs entirely in your browser.

---

## Why read-only?

This tool is built for **safe inspection** — auditors, data analysts, and developers who need visibility into S3 data without any risk of modifying it. There is no upload, delete, rename, or copy operation anywhere in the codebase. The recommended IAM policy enforces this at the cloud level as a second layer of defense.

---

## Features

- **Multiple connections** — save unlimited S3 connections, switch between them in one click
- **Encrypted credential storage** — all credentials are encrypted at rest in your browser using AES-256-GCM (Web Crypto API). A passphrase you set derives the key via PBKDF2; the key never leaves your device.
- **Bucket browser** — list and navigate all your buckets
- **Object browser** — explore objects and virtual folders with breadcrumb navigation
- **Pagination** — handles buckets with 10,000+ objects via S3 continuation tokens
- **Download** — download any object directly to your machine
- **File preview** — inline preview for images (JPG, PNG, GIF, WebP, SVG), plain text, JSON (auto-formatted), YAML, Markdown, and common code files
- **Filter & sort** — client-side filter by name; sortable columns (name, size, date)
- **Copy S3 key** — copy the full object key to clipboard in one click
- **Works with AWS S3, MinIO, Scality, Cloudflare R2, DigitalOcean Spaces, Backblaze B2, Wasabi, Ceph, and any store that speaks the S3 API**

---

## Getting started

```bash
git clone https://github.com/your-username/s3-browser.git
cd s3-browser
npm install
npm run dev
```

Open **http://localhost:5173**.

On first launch you will be asked to create a passphrase. This encrypts your saved connections in your browser's IndexedDB.

---

## Connecting to AWS S3

### 1. Create a read-only IAM user

In the [AWS Console](https://console.aws.amazon.com/iam/) → IAM → Users → Create user → attach this inline policy:

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Effect": "Allow",
      "Action": [
        "s3:ListAllMyBuckets",
        "s3:ListBucket",
        "s3:GetObject"
      ],
      "Resource": "*"
    }
  ]
}
```

Then go to the user → **Security credentials** → **Create access key** → copy the Access Key ID and Secret Access Key.

### 2. Configure CORS on each bucket you want to browse

AWS does not allow the `ListBuckets` API to be called from a browser (no CORS support at the service level). The workaround is to enter your bucket names directly in the connection form — then bucket-level operations like `ListObjectsV2` and `GetObject` work fine once you configure CORS on each bucket.

In the AWS Console → your bucket → **Permissions** → **Cross-origin resource sharing (CORS)**:

```json
[
  {
    "AllowedHeaders": ["*"],
    "AllowedMethods": ["GET", "HEAD"],
    "AllowedOrigins": ["http://localhost:5173"],
    "ExposeHeaders": ["ETag", "Content-Length", "Content-Type"],
    "MaxAgeSeconds": 3000
  }
]
```

### 3. Add the connection

Click **+** in the sidebar:

| Field | Value |
|---|---|
| Connection Name | Any label |
| Access Key ID | From step 1 |
| Secret Access Key | From step 1 |
| Region | Your bucket's region, e.g. `us-east-1` |
| Endpoint URL | Leave blank |
| **Bucket Names** | **Comma-separated list of your bucket names** |

> The Bucket Names field is required for AWS S3 because the browser cannot call `ListBuckets` directly. This is an AWS limitation, not a bug in this app.

---

## Connecting to MinIO

MinIO supports CORS configuration and auto-discovery of buckets, so the Bucket Names field can be left blank.

**Configure CORS on MinIO:**

```bash
mc alias set myminio http://localhost:9000 ROOTUSER ROOTPASSWORD

mc admin config set myminio/ cors <<EOF
[{
  "AllowedHeaders": ["*"],
  "AllowedMethods": ["GET", "HEAD"],
  "AllowedOrigins": ["http://localhost:5173"],
  "ExposeHeaders": ["ETag", "Content-Length"],
  "MaxAgeSeconds": 3000
}]
EOF

mc admin service restart myminio/
```

**Connection settings:**

| Field | Value |
|---|---|
| Region | `us-east-1` (any value works) |
| Endpoint URL | `http://localhost:9000` |
| Bucket Names | Leave blank |

---

## Other S3-compatible stores

| Provider | Endpoint | Notes |
|---|---|---|
| **Scality RING** | `https://your-scality-host` | Region: any value. CORS via AWS CLI pointed at Scality endpoint. |
| **Scality CloudServer** | `http://your-host:8000` | Open-source S3 server. Region: any value. |
| **Cloudflare R2** | `https://<account-id>.r2.cloudflarestorage.com` | Region: `auto`. Configure CORS in R2 bucket settings. |
| **DigitalOcean Spaces** | `https://<region>.digitaloceanspaces.com` | e.g. `https://nyc3.digitaloceanspaces.com`. Configure CORS in Spaces UI. |
| **Backblaze B2** | `https://s3.<region>.backblazeb2.com` | e.g. `https://s3.us-west-004.backblazeb2.com`. Configure CORS in B2 bucket settings. |
| **Wasabi** | `https://s3.wasabisys.com` | Standard S3 CORS config applies. |
| **Ceph RGW** | `http://your-ceph-host:7480` | Region: any value. CORS via S3 API or Ceph dashboard. |

Full setup instructions for each provider are in [USAGE.md](./USAGE.md).

> **General rule:** if your storage system speaks the S3 API with SigV4 authentication, this app connects to it. Set the Endpoint URL, use path-style addressing (enabled automatically), configure CORS on your buckets, and you're done.

---

## Security

### Credential storage

- Credentials are **never stored in plaintext**.
- All connection data is encrypted using **AES-256-GCM** (Web Crypto API) before being written to IndexedDB.
- The encryption key is derived from your passphrase using **PBKDF2 with 200,000 iterations and SHA-256**. This key is held in memory only — it is never persisted.
- Credentials never leave your machine. There is no backend, no analytics, no telemetry.

### Zero write capability

- There is no upload, delete, rename, copy, or move operation anywhere in the codebase.
- The IAM policy in this guide gives only `s3:ListAllMyBuckets`, `s3:ListBucket`, and `s3:GetObject` — no write permissions.
- Read-only is enforced at both the application level and the cloud level.

### Is it safe to commit this project to GitHub?

Yes. The project source code contains no credentials or secrets. All credentials are stored in your **browser's IndexedDB** and never touch the filesystem. The `.gitignore` excludes `node_modules/`, build output, and local config files.

---

## Tech stack

| Layer | Choice |
|---|---|
| Framework | React 18 + Vite 6 |
| S3 client | AWS SDK v3 (`@aws-sdk/client-s3`) |
| Styling | Tailwind CSS v4 |
| Encryption | Web Crypto API (AES-256-GCM, PBKDF2) |
| Storage | IndexedDB (via minimal custom wrapper) |
| Build | Vite |

No backend. No database. No authentication server. A single `npm run dev` is all it takes to run.

---

## Project structure

```
src/
  components/
    BucketViewer.jsx    # Lists buckets for the active connection
    ConnectionForm.jsx  # Add / edit connection modal
    FilePreview.jsx     # Inline preview modal (images, text, JSON)
    ObjectViewer.jsx    # Browse objects, folders, pagination
    Sidebar.jsx         # Connection list
    UnlockScreen.jsx    # Passphrase setup / unlock screen
  lib/
    crypto.js           # AES-GCM encrypt/decrypt, PBKDF2 key derivation
    db.js               # Minimal IndexedDB promise wrapper
    s3.js               # S3 client factory, listBuckets, listObjects, getObject, download
    storage.js          # Vault operations (setup, unlock, save, clear)
  App.jsx
  main.jsx
  index.css
```

---

## License

MIT
