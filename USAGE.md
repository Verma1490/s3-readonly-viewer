# S3 Browser — Usage Guide

---

## Starting the app

```
npm run dev
```

Open **http://localhost:5173** in your browser.

---

## First-time setup

The first time you open the app you will be asked to create a **passphrase**. This passphrase encrypts all your saved credentials locally using AES-256-GCM (Web Crypto API). The encrypted data is stored in your browser's IndexedDB — nothing is ever sent to a server.

- Choose any passphrase (4+ characters). There is no recovery if you forget it.
- Every time you open the app in a new browser session, you will need to enter the passphrase to unlock it.
- If you forget your passphrase, use **"Reset app"** on the lock screen. This permanently clears all saved connections and lets you start fresh.

---

## Connecting to AWS S3

### Step 1 — Create an IAM user

1. Sign in to the [AWS Console](https://console.aws.amazon.com/iam/).
2. Go to **IAM → Users → Create user**.
3. Give it a name (e.g. `s3-browser-readonly`).
4. Choose **"Attach policies directly"** and create a new inline policy with this JSON:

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

5. Go to the user → **Security credentials** → **Create access key**.
6. Choose **"Local code"** as the use case, then copy the **Access Key ID** and **Secret Access Key**.

> These are the only credentials the app needs. There is no write permission in this policy.

---

### Step 2 — Configure CORS on your buckets

Because the app runs in your browser and calls the S3 API directly (no server proxy), your S3 buckets must allow cross-origin requests.

For **each bucket** you want to browse:

1. Open the bucket in the AWS Console → **Permissions** → **Cross-origin resource sharing (CORS)**.
2. Paste this configuration:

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

> If you later host the app at a different URL, update `AllowedOrigins` to match.

---

### Step 3 — Add the connection in the app

Click **+** in the sidebar and fill in:

| Field | Value |
|---|---|
| Connection Name | Any label, e.g. `Production AWS` |
| Access Key ID | From Step 1 |
| Secret Access Key | From Step 1 |
| Region | Your bucket's region, e.g. `us-east-1` |
| Endpoint URL | **Leave blank** for AWS S3 |

Click **Save Connection**, then click the connection in the sidebar to load your buckets.

---

### Common AWS errors

| Error shown | What it means | Fix |
|---|---|---|
| "Network error — CORS issue" | The bucket CORS policy is missing or wrong | Add the CORS config from Step 2 |
| "Invalid Access Key ID" | The key ID is wrong or the user was deleted | Re-check the IAM credentials |
| "Signature mismatch" | The secret key is wrong | Re-copy the secret key (it's only shown once) |
| "Access denied" | The IAM policy is missing a permission | Check the policy in IAM |

---

## Connecting to MinIO

MinIO is a self-hosted S3-compatible object store. Setup is simpler than AWS because you control everything.

### Configure CORS in MinIO

Run this against your MinIO instance:

```bash
mc alias set myminio http://localhost:9000 ROOTUSER ROOTPASSWORD

mc admin config set myminio/ cors <<EOF
[
  {
    "AllowedHeaders": ["*"],
    "AllowedMethods": ["GET", "HEAD"],
    "AllowedOrigins": ["http://localhost:5173"],
    "ExposeHeaders": ["ETag", "Content-Length"],
    "MaxAgeSeconds": 3000
  }
]
EOF

mc admin service restart myminio/
```

Or in the MinIO Console: **Settings → CORS** (MinIO RELEASE.2024-01-01 and later supports it via the UI).

### Add the connection

| Field | Value |
|---|---|
| Connection Name | e.g. `MinIO Local` |
| Access Key ID | Your MinIO access key |
| Secret Access Key | Your MinIO secret key |
| Region | `us-east-1` (any value works for MinIO) |
| Endpoint URL | `http://localhost:9000` (or your MinIO host) |

The app automatically enables **path-style URLs** when an endpoint is provided, which is required by MinIO.

---

## Connecting to other S3-compatible stores

### Cloudflare R2

1. In the Cloudflare dashboard → **R2 → Manage R2 API tokens** → Create a token with **Read permissions**.
2. Note your **Account ID** from the R2 overview page.
3. Enable CORS on the bucket: go to the bucket → **Settings → CORS policy**, add `http://localhost:5173` as an allowed origin with `GET` and `HEAD` methods.

| Field | Value |
|---|---|
| Access Key ID | R2 token Access Key ID |
| Secret Access Key | R2 token Secret Access Key |
| Region | `auto` |
| Endpoint URL | `https://<ACCOUNT_ID>.r2.cloudflarestorage.com` |

---

### DigitalOcean Spaces

1. Go to **API → Spaces Keys** → Generate new key.
2. CORS on Spaces: in the Spaces UI → select your Space → **Settings → CORS Configurations** → add `http://localhost:5173`, methods `GET HEAD`.

| Field | Value |
|---|---|
| Access Key ID | Spaces key |
| Secret Access Key | Spaces secret |
| Region | `us-east-1` (ignored, but required) |
| Endpoint URL | `https://<region>.digitaloceanspaces.com` e.g. `https://nyc3.digitaloceanspaces.com` |

---

### Backblaze B2

Backblaze B2's S3-compatible API works with this app.

1. In the Backblaze dashboard → **App Keys** → Create a new application key with **Read Only** permissions.
2. CORS for B2: go to **Buckets → Bucket Settings → CORS Rules** and add a rule allowing `http://localhost:5173` for `b2_download_file`, `b2_list_file_names`, `b2_list_file_versions`.

| Field | Value |
|---|---|
| Access Key ID | B2 application key ID |
| Secret Access Key | B2 application key |
| Region | Your region, e.g. `us-west-004` (shown in your bucket endpoint) |
| Endpoint URL | `https://s3.<region>.backblazeb2.com` e.g. `https://s3.us-west-004.backblazeb2.com` |

---

### Wasabi

Wasabi's S3 API is drop-in compatible.

1. **Console → Access Keys** → Create key (read-only bucket policy recommended).
2. CORS: Wasabi supports S3 CORS configuration via its console or AWS CLI. Apply the same CORS JSON as the AWS S3 section.

| Field | Value |
|---|---|
| Region | e.g. `us-east-1` or `eu-central-1` |
| Endpoint URL | `https://s3.wasabisys.com` (or your regional endpoint) |

---

### Scality

Scality has two products that work with this app:

- **Scality RING** — enterprise scale-out object storage with a full S3-compatible API
- **Scality CloudServer** (open source, formerly Zenko CloudServer) — a standalone S3 server you can run on-premises

Both use standard S3 SigV4 authentication and path-style URLs.

#### Step 1 — Configure CORS

Scality implements the S3 CORS API, so you configure it the same way as any S3-compatible store — using the AWS CLI pointed at your Scality endpoint.

Run this for each bucket you want to browse:

```bash
aws s3api put-bucket-cors \
  --bucket your-bucket-name \
  --endpoint-url http://your-scality-host:8000 \
  --cors-configuration '{
    "CORSRules": [{
      "AllowedHeaders": ["*"],
      "AllowedMethods": ["GET", "HEAD"],
      "AllowedOrigins": ["http://localhost:5173"],
      "ExposeHeaders": ["ETag", "Content-Length", "Content-Type"],
      "MaxAgeSeconds": 3000
    }]
  }'
```

> Replace `http://your-scality-host:8000` with your actual Scality endpoint. For RING, this is typically your S3 connector URL. For CloudServer, the default port is `8000`.

To verify the CORS config was applied:

```bash
aws s3api get-bucket-cors \
  --bucket your-bucket-name \
  --endpoint-url http://your-scality-host:8000
```

#### Step 2 — Add the connection

| Field | Value |
|---|---|
| Connection Name | e.g. `Scality Production` |
| Access Key ID | Your Scality access key |
| Secret Access Key | Your Scality secret key |
| Region | Any value, e.g. `us-east-1` — Scality ignores this field |
| Endpoint URL | Your Scality S3 endpoint, e.g. `http://scality.internal:8000` |
| Bucket Names | Leave blank — Scality supports `ListBuckets` from browsers |

The app automatically enables path-style URLs when an endpoint is provided. Scality requires path-style, so this is handled for you.

#### Notes on Scality RING

- The S3 connector port in RING is typically configured by your admin (commonly `80`, `443`, or a custom port)
- If your RING deployment uses HTTPS, use `https://` in the endpoint URL and ensure the certificate is trusted by your browser
- Authentication uses the same access key / secret key mechanism as AWS S3

#### Notes on Scality CloudServer

- Default port is `8000`; change this if your deployment uses a different port
- CloudServer can be run with Docker: `docker run -p 8000:8000 zenko/cloudserver`
- For local testing the default credentials are `accessKey1` / `verySecretKey1`

---

## Navigating the app

```
Sidebar → click connection → Bucket list → click bucket → Object viewer
```

### Object viewer

- **Folders** appear at the top with a 📁 icon. Click to enter.
- **Breadcrumb** at the top shows your current path. Click any segment to jump back to it. Click **← Buckets** to return to the bucket list.
- **Filter** — type in the filter box to search within the current folder. This is a client-side filter (no new S3 requests).
- **Sort** — click any column header (Name, Size, Modified) to sort. Click again to reverse.
- **Load more** — appears at the bottom if there are more than 200 objects. Click to fetch the next page.

### Per-file actions (hover a row to see them)

| Action | What it does |
|---|---|
| Copy key | Copies the full S3 object key to clipboard (e.g. `data/2024/file.csv`) |
| Preview | Opens an inline preview (images, text, JSON, YAML, code files) |
| Download | Fetches the file and triggers a browser download |

### Preview support

| Renders inline | Shows as text | Not supported (download to open) |
|---|---|---|
| JPG, PNG, GIF, WebP, SVG | TXT, LOG, CSV, MD, JSON, YAML, XML, shell scripts, source code | PDF, ZIP, video, audio, binary |

> Files over 5 MB show a "too large to preview" message for text types. Images have no size limit for preview.

---

## Security notes

- Credentials are encrypted at rest in IndexedDB using **AES-256-GCM**.
- The encryption key is derived from your passphrase using **PBKDF2 with 200,000 iterations and SHA-256**.
- The key is only held in memory for the duration of your session — it is never persisted.
- This app has **zero write capability** — no SDK call in the codebase can modify or delete data.
- The IAM policy in this guide enforces read-only at the cloud level as a second layer of defense.
