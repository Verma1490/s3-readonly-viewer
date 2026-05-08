import { useEffect, useState } from 'react'
import { listBuckets } from '../lib/s3.js'

export default function BucketViewer({ connection, onSelectBucket }) {
  const [buckets, setBuckets] = useState([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)
  const [retryCount, setRetryCount] = useState(0)

  useEffect(() => {
    if (!connection) {
      setBuckets([])
      setError(null)
      return
    }

    let cancelled = false
    setLoading(true)
    setError(null)
    setBuckets([])

    listBuckets(connection)
      .then(result => { if (!cancelled) setBuckets(result) })
      .catch(err => { if (!cancelled) setError(formatError(err)) })
      .finally(() => { if (!cancelled) setLoading(false) })

    return () => { cancelled = true }
  }, [connection?.id, retryCount])

  if (!connection) {
    return (
      <div className="flex-1 flex items-center justify-center bg-gray-50">
        <div className="text-center">
          <div className="text-6xl mb-4 opacity-20">☁</div>
          <p className="text-gray-500 font-medium">No connection selected</p>
          <p className="text-gray-400 text-sm mt-1">
            Pick a connection from the sidebar, or add a new one.
          </p>
        </div>
      </div>
    )
  }

  return (
    <div className="flex-1 flex flex-col bg-gray-50 overflow-hidden">
      <header className="px-6 py-4 bg-white border-b border-gray-200 flex-shrink-0">
        <div className="flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-green-400 flex-shrink-0" />
          <h2 className="text-sm font-semibold text-gray-900">{connection.name}</h2>
        </div>
        <p className="text-xs text-gray-400 mt-0.5 ml-4">
          {connection.endpoint
            ? connection.endpoint
            : `s3.${connection.region}.amazonaws.com`}
        </p>
      </header>

      <div className="flex-1 overflow-auto p-6">
        {loading && <LoadingState />}
        {!loading && error && <ErrorState error={error} onRetry={() => setRetryCount(c => c + 1)} />}
        {!loading && !error && buckets.length === 0 && <EmptyState />}
        {!loading && !error && buckets.length > 0 && (
          <BucketTable buckets={buckets} onSelect={onSelectBucket} />
        )}
      </div>
    </div>
  )
}

function LoadingState() {
  return (
    <div className="flex items-center gap-3 text-gray-500">
      <svg className="animate-spin h-4 w-4 text-blue-500" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8z" />
      </svg>
      <span className="text-sm">Loading buckets…</span>
    </div>
  )
}

function ErrorState({ error, onRetry }) {
  return (
    <div className="border rounded-xl p-5 max-w-lg bg-red-50 border-red-200">
      <div className="flex items-start gap-3">
        <span className="text-lg flex-shrink-0">⚠</span>
        <div className="flex-1">
          <div className="flex items-center justify-between gap-4">
            <p className="font-medium text-sm text-red-700">Failed to load buckets</p>
            <button
              onClick={onRetry}
              className="flex-shrink-0 text-xs text-red-600 border border-red-300 hover:bg-red-100 rounded px-2 py-1 transition-colors"
            >
              Retry
            </button>
          </div>

          <p className="text-red-600 text-sm mt-1">{error}</p>
          <details className="mt-3">
            <summary className="text-xs text-red-500 cursor-pointer select-none hover:text-red-700">
              Troubleshooting tips
            </summary>
            <ul className="text-xs text-red-500 mt-2 space-y-1 list-disc list-inside">
              <li>Verify your Access Key ID and Secret Access Key are correct</li>
              <li>Check that the selected region matches your account (AWS) or endpoint (S3-compatible)</li>
              <li>Ensure the IAM user has <code className="font-mono">s3:ListAllMyBuckets</code> permission</li>
              <li>If using MinIO or a custom endpoint, confirm the endpoint URL is reachable from this machine</li>
            </ul>
          </details>
        </div>
      </div>
    </div>
  )
}

function EmptyState() {
  return (
    <div className="text-sm text-gray-400">
      No buckets found for this connection.
    </div>
  )
}

function BucketTable({ buckets, onSelect }) {
  return (
    <div className="bg-white border border-gray-200 rounded-xl overflow-hidden shadow-sm">
      <table className="w-full text-sm">
        <thead>
          <tr className="bg-gray-50 border-b border-gray-200">
            <th className="px-5 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wide">
              Bucket Name
            </th>
            <th className="px-5 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wide">
              Created
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-100">
          {buckets.map(b => (
            <tr
              key={b.Name}
              className="hover:bg-blue-50 transition-colors cursor-pointer group"
              onClick={() => onSelect(b.Name)}
            >
              <td className="px-5 py-3 font-mono text-blue-600 group-hover:underline text-sm">
                {b.Name}
              </td>
              <td className="px-5 py-3 text-gray-500 text-sm">
                {b.CreationDate
                  ? new Date(b.CreationDate).toLocaleDateString(undefined, {
                      year: 'numeric',
                      month: 'short',
                      day: 'numeric',
                    })
                  : '—'}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className="px-5 py-2 bg-gray-50 border-t border-gray-100 text-xs text-gray-400">
        {buckets.length} bucket{buckets.length !== 1 ? 's' : ''} — click a bucket to browse its objects
      </div>
    </div>
  )
}

function formatError(err) {
  const msg = err.message || String(err)
  if (
    msg.includes('Failed to fetch') ||
    msg.includes('NetworkingError') ||
    msg.includes('Network request failed') ||
    msg.includes('fetch')
  ) {
    return 'Could not reach the app server. Ensure `npm run dev` is running and try again.'
  }
  if (msg.includes('InvalidClientTokenId') || msg.includes('InvalidAccessKeyId')) {
    return 'Invalid Access Key ID. Double-check the key you entered.'
  }
  if (msg.includes('SignatureDoesNotMatch')) {
    return 'Signature mismatch — your Secret Access Key is likely incorrect.'
  }
  if (msg.includes('AccessDenied') || msg.includes('403')) {
    return 'Access denied. Ensure the IAM user has s3:ListAllMyBuckets permission.'
  }
  return msg
}
