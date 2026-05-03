# S3 Browser — Phased Execution Plan

---

## Phase 1: Runnable Shell with Core S3 Access

**Goal:** Open the app in a browser, add a connection, and see your buckets listed. Nothing more.

### Tech Stack Decisions (made before writing any code)

| Concern | Choice | Reason |
|---|---|---|
| Framework | Vite + React | Fast setup, no build complexity, browser-native |
| S3 Client | `@aws-sdk/client-s3` | Official AWS browser bundle, handles CORS |
| Credential Storage | `localStorage` (plain JSON) | Fastest to ship; replaced in Phase 2 |
| Styling | Tailwind CSS | Utility-first, no config overhead |

> Note: CORS must be configured on the S3 bucket/endpoint to allow browser requests from `localhost`. Add this to your bucket CORS policy before testing.

---

### What Gets Built

#### 1. Project Scaffold
- Vite + React project (`npm create vite`)
- `npm run dev` starts the app with no errors
- Single-page layout: left sidebar + main content area

#### 2. Connection Form
- Fields: connection name, access key ID, secret access key, region, endpoint URL
- Save button writes to `localStorage` as a JSON array
- Delete button removes a connection
- No validation beyond required fields

#### 3. Connection Sidebar
- Lists all saved connections by name
- Single click activates a connection
- Active connection highlighted
- "Add Connection" button opens the form

#### 4. Bucket Viewer
- On connection activation: call `ListBuckets` using the stored credentials
- Display: bucket name, creation date
- Loading spinner while the request is in flight
- Error message for access denied, bad credentials, or network failures

---

### Phase 1 Acceptance Gate

Before moving to Phase 2, verify:

- [ ] `npm run dev` opens the app cleanly in a browser
- [ ] A new connection can be added and persists after page refresh
- [ ] Clicking a connection loads and displays the bucket list
- [ ] Switching between two saved connections shows the correct buckets for each
- [ ] An invalid credential shows a readable error (not a silent failure)

---

## Phase 2: Object Navigation, Security Hardening, and Polish

**Goal:** Navigate into buckets and explore objects, download files, preview content, and store credentials securely with encryption.

---

### What Gets Built

#### 1. Encrypted Credential Storage
- Replace `localStorage` with **IndexedDB**
- Encrypt all stored credentials at rest using the **Web Crypto API** (AES-GCM)
- User sets a master password on first launch; a derived key (PBKDF2) is used for encryption
- Credentials are never stored or transmitted in plaintext

#### 2. Object Viewer
- Click a bucket to enter it and list its objects
- Each row shows: name, size (human-readable), last modified, storage class
- Breadcrumb bar showing current path (e.g., `my-bucket / data / 2024 /`)
- Click a folder prefix to navigate into it
- Back navigation via breadcrumb or browser back

#### 3. Pagination
- S3 continuation tokens drive pagination — do not load all objects at once
- "Load more" button or infinite scroll
- Must handle buckets with 10,000+ objects without hanging or crashing

#### 4. Download
- Download button on each object row
- Uses `GetObject` and triggers a browser file download
- No server required — streamed directly in the browser

#### 5. File Preview
- Clicking an object name opens a preview panel or modal
- Supported types:
  - Images: PNG, JPG, GIF, WebP — rendered inline
  - Text: `.txt`, `.log`, `.csv` — shown as plain text
  - JSON: formatted and syntax-highlighted
- Unsupported types show a "Download to view" fallback

#### 6. UX Polish
- Search / filter objects within the current prefix (client-side, not a new S3 call)
- Column sorting (name, size, date)
- Copy object key to clipboard
- Connection count badge in the sidebar header
- Responsive layout (works at 1024px+)

---

### Phase 2 Acceptance Gate

Before calling the app complete, verify:

- [ ] Navigate the full path: connection → bucket → folder → file
- [ ] Credentials survive a browser refresh and remain encrypted in IndexedDB
- [ ] A bucket with 1,000+ objects loads the first page without freezing, and "load more" fetches the next page
- [ ] Download a file successfully
- [ ] Preview an image, a `.txt` file, and a `.json` file in-browser
- [ ] An unsupported file type shows the fallback gracefully
- [ ] Switching connections while inside a bucket resets the object view

---

## Permanently Out of Scope (both phases)

- Upload, delete, rename, move, or copy any object
- Bucket creation or deletion
- Any server-side component or backend
- Automated IAM policy generation

---

## IAM Policy to Use with This App

Attach this read-only policy to the IAM user whose credentials you add to the app:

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
