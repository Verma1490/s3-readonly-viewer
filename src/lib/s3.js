import { getToken, clearSession } from './api.js'

function authHeaders() {
  const headers = {}
  const token = getToken()
  if (token) headers.Authorization = `Bearer ${token}`
  return headers
}

async function parseApiError(res, fallback = 'Request failed') {
  try {
    const data = await res.json()
    return data.error || fallback
  } catch {
    return fallback
  }
}

async function apiGetJson(path, params) {
  const query = new URLSearchParams(params).toString()
  const res = await fetch(`/api/s3/${path}?${query}`, {
    headers: authHeaders(),
  })
  if (res.status === 401) {
    clearSession()
    throw new Error('SESSION_EXPIRED')
  }
  if (!res.ok) throw new Error(await parseApiError(res))
  return res.json()
}

export async function listBuckets(connection) {
  return apiGetJson('buckets', { connectionId: connection.id })
}

export async function listObjects(connection, bucket, prefix = '', continuationToken = null) {
  return apiGetJson('objects', {
    connectionId: connection.id,
    bucket,
    prefix,
    continuationToken: continuationToken || '',
  })
}

export async function getObject(connection, bucket, key) {
  const query = new URLSearchParams({
    connectionId: connection.id,
    bucket,
    key,
  }).toString()

  const res = await fetch(`/api/s3/object?${query}`, {
    headers: authHeaders(),
  })
  if (res.status === 401) {
    clearSession()
    throw new Error('SESSION_EXPIRED')
  }
  if (!res.ok) throw new Error(await parseApiError(res, 'Failed to fetch object.'))

  const bytes = new Uint8Array(await res.arrayBuffer())
  const contentType = res.headers.get('content-type') || ''
  const contentLength = Number(res.headers.get('content-length') || bytes.byteLength)

  return {
    ContentType: contentType,
    ContentLength: Number.isFinite(contentLength) ? contentLength : bytes.byteLength,
    Body: {
      async transformToByteArray() {
        return bytes
      },
      async transformToString() {
        return new TextDecoder().decode(bytes)
      },
    },
  }
}

export async function getObjectTags(connection, bucket, key) {
  return apiGetJson('object-tags', {
    connectionId: connection.id,
    bucket,
    key,
  })
}

export async function getObjectHead(connection, bucket, key) {
  return apiGetJson('object-head', {
    connectionId: connection.id,
    bucket,
    key,
  })
}

export async function getObjectAcl(connection, bucket, key) {
  return apiGetJson('object-acl', {
    connectionId: connection.id,
    bucket,
    key,
  })
}

export function buildObjectDisplayUrl(connection, bucket, key) {
  const encSegments = key.split('/').map(seg => encodeURIComponent(seg)).join('/')
  if (connection.endpoint?.trim()) {
    const base = connection.endpoint.trim().replace(/\/+$/, '')
    return `${base}/${bucket}/${encSegments}`
  }
  return `s3://${bucket}/${key}`
}

export async function downloadObject(connection, bucket, key, filename) {
  const query = new URLSearchParams({
    connectionId: connection.id,
    bucket,
    key,
    download: '1',
  }).toString()
  const res = await fetch(`/api/s3/object?${query}`, {
    headers: authHeaders(),
  })
  if (res.status === 401) {
    clearSession()
    throw new Error('SESSION_EXPIRED')
  }
  if (!res.ok) throw new Error(await parseApiError(res, 'Download failed.'))

  const blob = await res.blob()
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  URL.revokeObjectURL(url)
}
