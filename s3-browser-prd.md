# Product Requirements Document (PRD)
## Product Name: Read-Only Multi-S3 Viewer

---

## 1. Overview

### Product Summary
A browser-based, client-side application that allows users to connect to multiple Amazon S3 and S3-compatible storage systems in a strictly read-only mode. Users can explore buckets and objects safely, with zero risk of modifying data.

### Key Value Proposition
- Safe, read-only access to S3 data
- Unlimited saved connections
- One-click connection switching
- No backend required (client-only architecture)

---

## 2. Product Principles (Non-Negotiable)

1. **Zero Write Capability**
   - No operation in the app should modify cloud data.

2. **Defense-in-Depth**
   - Enforce read-only at:
     - Cloud level (IAM)
     - Application level (no write code paths)

3. **Simplicity Over Power**
   - Focus on visibility, not management.

---

## 3. Goals & Non-Goals

### Goals
- Enable safe inspection of S3 buckets and objects
- Support unlimited S3 connections
- Provide fast, intuitive navigation
- Ensure strong client-side security

### Non-Goals
- ❌ Upload, delete, rename, or modify objects
- ❌ Bucket creation or deletion
- ❌ DevOps automation features
- ❌ Server-side credential storage (v1)

---

## 4. Target Users

- Auditors / compliance teams
- Developers needing safe access
- Data analysts exploring stored files
- Organizations sharing restricted credentials

---

## 5. Core Features

---

### 5.1 Multi-Connection Management

#### Description
Users can configure and store multiple S3 connections.

#### Requirements
- Unlimited connections
- Each connection includes:
  - Access Key ID
  - Secret Access Key
  - Region
  - Endpoint URL (AWS S3, MinIO, etc.)
  - Custom connection name

- Local persistence using IndexedDB
- Encryption using Web Crypto API

#### Acceptance Criteria
- Supports 50+ connections smoothly
- Connections persist across sessions securely

---

### 5.2 One-Click Connection Switching

#### Description
Instantly switch between saved connections.

#### Requirements
- Sidebar listing all connections
- Single-click activation
- Active connection highlighted
- Auto-load buckets on selection

#### Acceptance Criteria
- Switch time < 1 second
- No credential re-entry required

---

### 5.3 Bucket Viewer

#### Description
Displays all buckets for the active connection.

#### Capabilities
- List buckets
- Show:
  - Bucket name
  - Creation date

#### Restrictions
- ❌ No create bucket
- ❌ No delete bucket

#### Acceptance Criteria
- Loads within 2 seconds
- Handles empty or restricted responses gracefully

---

### 5.4 Object Viewer

#### Description
Explore objects within a selected bucket.

#### Capabilities
- List objects with:
  - Name
  - Size
  - Last modified
  - Storage class (optional)

- Folder navigation via prefixes

- Optional:
  - ✅ Download objects
  - ✅ Preview files (images, JSON, text)

#### Restrictions
- ❌ No upload
- ❌ No delete
- ❌ No rename
- ❌ No move/copy

#### Acceptance Criteria
- Handles large buckets (10k+ objects via pagination)
- Smooth navigation and search

---

### 5.5 Strict Read-Only Enforcement

#### A. Cloud-Level Enforcement (MANDATORY)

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