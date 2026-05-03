import {
  S3Client,
  ListBucketsCommand,
  ListObjectsV2Command,
  GetObjectCommand,
} from '@aws-sdk/client-s3'

export function createS3Client(connection) {
  const config = {
    region: connection.region || 'us-east-1',
    credentials: {
      accessKeyId: connection.accessKeyId,
      secretAccessKey: connection.secretAccessKey,
    },
  }
  if (connection.endpoint) {
    config.endpoint = connection.endpoint
    config.forcePathStyle = true
  }
  return new S3Client(config)
}

export async function listBuckets(connection) {
  const res = await createS3Client(connection).send(new ListBucketsCommand({}))
  return res.Buckets ?? []
}

export async function listObjects(connection, bucket, prefix = '', continuationToken = null) {
  const params = {
    Bucket: bucket,
    Prefix: prefix,
    Delimiter: '/',
    MaxKeys: 200,
  }
  if (continuationToken) params.ContinuationToken = continuationToken

  const res = await createS3Client(connection).send(new ListObjectsV2Command(params))

  const folders = (res.CommonPrefixes ?? []).map(p => ({
    type: 'folder',
    prefix: p.Prefix,
    name: p.Prefix.slice(prefix.length),
  }))

  const files = (res.Contents ?? [])
    .filter(o => o.Key !== prefix)
    .map(o => ({
      type: 'file',
      key: o.Key,
      name: o.Key.slice(prefix.length),
      size: o.Size,
      lastModified: o.LastModified,
      storageClass: o.StorageClass,
    }))

  return {
    folders,
    files,
    nextToken: res.NextContinuationToken ?? null,
    isTruncated: res.IsTruncated ?? false,
  }
}

export async function getObject(connection, bucket, key) {
  return createS3Client(connection).send(new GetObjectCommand({ Bucket: bucket, Key: key }))
}

export async function downloadObject(connection, bucket, key, filename) {
  const res = await createS3Client(connection).send(
    new GetObjectCommand({ Bucket: bucket, Key: key }),
  )
  const bytes = await res.Body.transformToByteArray()
  const blob = new Blob([bytes], { type: res.ContentType || 'application/octet-stream' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  URL.revokeObjectURL(url)
}
