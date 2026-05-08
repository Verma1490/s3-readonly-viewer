import { Router } from 'express'
import jwt from 'jsonwebtoken'
import { basename } from 'path'
import {
  S3Client,
  ListBucketsCommand,
  ListObjectsV2Command,
  GetObjectCommand,
  GetObjectTaggingCommand,
  HeadObjectCommand,
  GetObjectAclCommand,
} from '@aws-sdk/client-s3'
import db from '../db.js'
import { decrypt } from '../encryption.js'

const router = Router()

function auth(req, res, next) {
  const token = req.headers.authorization?.split(' ')[1]
  if (!token) return res.status(401).json({ error: 'Unauthorized' })
  try {
    req.user = jwt.verify(token, process.env.JWT_SECRET)
    next()
  } catch {
    res.status(401).json({ error: 'Session expired. Please log in again.' })
  }
}

router.use(auth)

function getConnection(req) {
  const connectionId = String(req.query.connectionId || '').trim()
  if (!connectionId) return null
  return db.getConnection(connectionId, req.user.userId)
}

function createS3Client(connection) {
  const config = {
    region: connection.region || 'us-east-1',
    credentials: {
      accessKeyId: connection.accessKeyId,
      secretAccessKey: decrypt(connection.secretAccessKeyEnc),
    },
  }
  if (connection.endpoint) {
    config.endpoint = connection.endpoint
    config.forcePathStyle = true
  }
  return new S3Client(config)
}

async function bodyToBuffer(body) {
  if (!body) return Buffer.alloc(0)
  if (typeof body.transformToByteArray === 'function') {
    const bytes = await body.transformToByteArray()
    return Buffer.from(bytes)
  }
  const chunks = []
  for await (const chunk of body) chunks.push(Buffer.from(chunk))
  return Buffer.concat(chunks)
}

function inferFromNameOrType(key, contentType) {
  const ext = key.split('.').pop()?.toLowerCase() || ''
  if (ext === 'parquet' || contentType === 'application/parquet' || contentType === 'application/x-parquet') {
    return { format: 'Parquet', confidence: 'high', source: 'extension/content-type' }
  }
  if (ext === 'orc' || contentType?.includes('orc')) {
    return { format: 'ORC', confidence: 'high', source: 'extension/content-type' }
  }
  if (ext === 'avro' || contentType?.includes('avro')) {
    return { format: 'Avro', confidence: 'high', source: 'extension/content-type' }
  }
  if (ext === 'json' || contentType?.includes('json')) {
    return { format: 'JSON', confidence: 'high', source: 'extension/content-type' }
  }
  if (ext === 'csv' || contentType?.includes('csv')) {
    return { format: 'CSV', confidence: 'high', source: 'extension/content-type' }
  }
  return null
}

async function detectFormat(client, bucket, key, contentType, contentLength) {
  const inferred = inferFromNameOrType(key, contentType)
  if (inferred) return inferred

  // Lightweight parquet sniff for opaque file names.
  if (contentLength == null || contentLength < 4) {
    return { format: 'Unknown', confidence: 'low', source: 'insufficient-bytes' }
  }
  try {
    const headRes = await client.send(new GetObjectCommand({
      Bucket: bucket,
      Key: key,
      Range: 'bytes=0-3',
    }))
    const headBytes = await bodyToBuffer(headRes.Body)

    const tailStart = Math.max(0, Number(contentLength) - 4)
    const tailRes = await client.send(new GetObjectCommand({
      Bucket: bucket,
      Key: key,
      Range: `bytes=${tailStart}-${Number(contentLength) - 1}`,
    }))
    const tailBytes = await bodyToBuffer(tailRes.Body)

    if (headBytes.toString('utf8') === 'PAR1' && tailBytes.toString('utf8') === 'PAR1') {
      return { format: 'Parquet', confidence: 'high', source: 'magic-bytes' }
    }
  } catch {
    // Detection is best-effort; metadata request should still succeed.
  }

  if (contentType === 'application/octet-stream') {
    return { format: 'Binary (generic)', confidence: 'low', source: 'content-type' }
  }
  return { format: 'Unknown', confidence: 'low', source: 'fallback' }
}

router.get('/buckets', async (req, res) => {
  const connection = getConnection(req)
  if (!connection) return res.status(404).json({ error: 'Connection not found.' })

  try {
    const client = createS3Client(connection)
    const out = await client.send(new ListBucketsCommand({}))
    return res.json(out.Buckets ?? [])
  } catch (err) {
    return res.status(502).json({ error: err.message || 'Failed to list buckets.' })
  }
})

router.get('/objects', async (req, res) => {
  const connection = getConnection(req)
  if (!connection) return res.status(404).json({ error: 'Connection not found.' })

  const bucket = String(req.query.bucket || '').trim()
  const prefix = String(req.query.prefix || '')
  const continuationToken = req.query.continuationToken ? String(req.query.continuationToken) : null
  if (!bucket) return res.status(400).json({ error: 'bucket is required.' })

  try {
    const client = createS3Client(connection)
    const params = {
      Bucket: bucket,
      Prefix: prefix,
      Delimiter: '/',
      MaxKeys: 50,
    }
    if (continuationToken) params.ContinuationToken = continuationToken

    const out = await client.send(new ListObjectsV2Command(params))
    const folders = (out.CommonPrefixes ?? []).map(p => ({
      type: 'folder',
      prefix: p.Prefix,
      name: p.Prefix.slice(prefix.length),
    }))
    const files = (out.Contents ?? [])
      .filter(o => o.Key !== prefix)
      .map(o => ({
        type: 'file',
        key: o.Key,
        name: o.Key.slice(prefix.length),
        size: o.Size,
        lastModified: o.LastModified,
        storageClass: o.StorageClass,
      }))

    return res.json({
      folders,
      files,
      nextToken: out.NextContinuationToken ?? null,
      isTruncated: out.IsTruncated ?? false,
    })
  } catch (err) {
    return res.status(502).json({ error: err.message || 'Failed to list objects.' })
  }
})

router.get('/object', async (req, res) => {
  const connection = getConnection(req)
  if (!connection) return res.status(404).json({ error: 'Connection not found.' })

  const bucket = String(req.query.bucket || '').trim()
  const key = String(req.query.key || '')
  const download = String(req.query.download || '') === '1'
  if (!bucket || !key) return res.status(400).json({ error: 'bucket and key are required.' })

  try {
    const client = createS3Client(connection)
    const out = await client.send(new GetObjectCommand({ Bucket: bucket, Key: key }))

    const contentType = out.ContentType || 'application/octet-stream'
    const filename = basename(key) || 'download'
    res.setHeader('Content-Type', contentType)
    if (out.ContentLength !== undefined) res.setHeader('Content-Length', String(out.ContentLength))
    if (out.ETag) res.setHeader('ETag', out.ETag)
    if (out.LastModified) res.setHeader('Last-Modified', out.LastModified.toUTCString())
    res.setHeader(
      'Content-Disposition',
      download ? `attachment; filename="${filename}"` : `inline; filename="${filename}"`,
    )

    out.Body.pipe(res)
  } catch (err) {
    return res.status(502).json({ error: err.message || 'Failed to fetch object.' })
  }
})

router.get('/object-tags', async (req, res) => {
  const connection = getConnection(req)
  if (!connection) return res.status(404).json({ error: 'Connection not found.' })

  const bucket = String(req.query.bucket || '').trim()
  const key = String(req.query.key || '')
  if (!bucket || !key) return res.status(400).json({ error: 'bucket and key are required.' })

  try {
    const client = createS3Client(connection)
    const out = await client.send(new GetObjectTaggingCommand({ Bucket: bucket, Key: key }))
    return res.json({ tags: out.TagSet ?? [] })
  } catch (err) {
    return res.status(502).json({ error: err.message || 'Failed to fetch object tags.' })
  }
})

router.get('/object-head', async (req, res) => {
  const connection = getConnection(req)
  if (!connection) return res.status(404).json({ error: 'Connection not found.' })

  const bucket = String(req.query.bucket || '').trim()
  const key = String(req.query.key || '')
  if (!bucket || !key) return res.status(400).json({ error: 'bucket and key are required.' })

  try {
    const client = createS3Client(connection)
    const out = await client.send(new HeadObjectCommand({ Bucket: bucket, Key: key }))
    const detectedFormat = await detectFormat(
      client,
      bucket,
      key,
      out.ContentType ?? null,
      out.ContentLength ?? null,
    )
    return res.json({
      contentType: out.ContentType ?? null,
      contentLength: out.ContentLength ?? null,
      lastModified: out.LastModified?.toISOString() ?? null,
      etag: out.ETag ?? null,
      storageClass: out.StorageClass ?? null,
      metadata: out.Metadata && Object.keys(out.Metadata).length > 0 ? out.Metadata : {},
      cacheControl: out.CacheControl ?? null,
      contentDisposition: out.ContentDisposition ?? null,
      contentEncoding: out.ContentEncoding ?? null,
      contentLanguage: out.ContentLanguage ?? null,
      expires: out.Expires?.toISOString() ?? null,
      serverSideEncryption: out.ServerSideEncryption ?? null,
      versionId: out.VersionId ?? null,
      detectedFormat,
    })
  } catch (err) {
    return res.status(502).json({ error: err.message || 'Failed to fetch object metadata.' })
  }
})

router.get('/object-acl', async (req, res) => {
  const connection = getConnection(req)
  if (!connection) return res.status(404).json({ error: 'Connection not found.' })

  const bucket = String(req.query.bucket || '').trim()
  const key = String(req.query.key || '')
  if (!bucket || !key) return res.status(400).json({ error: 'bucket and key are required.' })

  try {
    const client = createS3Client(connection)
    const out = await client.send(new GetObjectAclCommand({ Bucket: bucket, Key: key }))
    const grants = (out.Grants ?? []).map(g => {
      const ge = g.Grantee
      let grantee = '—'
      if (ge) {
        if (ge.URI) grantee = ge.URI
        else if (ge.EmailAddress) grantee = ge.EmailAddress
        else if (ge.ID) grantee = ge.ID
        else if (ge.DisplayName) grantee = ge.DisplayName
      }
      return { grantee, permission: g.Permission ?? '—' }
    })
    return res.json({
      owner: out.Owner
        ? { id: out.Owner.ID ?? null, displayName: out.Owner.DisplayName ?? null }
        : null,
      grants,
    })
  } catch (err) {
    return res.status(502).json({ error: err.message || 'Failed to fetch object ACL.' })
  }
})

export default router
