import { useEffect, useState, useRef } from 'react'
import {
  getObject,
  getObjectTags,
  getObjectHead,
  getObjectAcl,
  buildObjectDisplayUrl,
} from '../lib/s3.js'

const MAX_PREVIEW_BYTES = 5 * 1024 * 1024

const TABS = [
  { id: 'preview', label: 'Preview' },
  { id: 'tags', label: 'Tags' },
  { id: 'properties', label: 'Properties' },
  { id: 'headers', label: 'Headers' },
  { id: 'permissions', label: 'Permissions' },
]

export default function ObjectDetailPanel({
  connection,
  bucket,
  fileKey,
  fileName,
  onClose,
  onDownload,
  onCopyKey,
  copied,
  downloading,
  onPopOutPreview,
}) {
  const [tab, setTab] = useState('tags')
  const [tagsState, setTagsState] = useState({ status: 'idle' })
  const [headState, setHeadState] = useState({ status: 'idle' })
  const [aclState, setAclState] = useState({ status: 'idle' })
  const [previewState, setPreviewState] = useState({ status: 'idle' })
  const previewBlobRef = useRef(null)

  const displayUrl = buildObjectDisplayUrl(connection, bucket, fileKey)
  const previewable = isPreviewableFile(fileName)
  const fileType = detectPreviewType(fileName)

  useEffect(() => {
    setTab('tags')
    setTagsState({ status: 'idle' })
    setHeadState({ status: 'idle' })
    setAclState({ status: 'idle' })
    setPreviewState({ status: 'idle' })
    if (previewBlobRef.current) {
      URL.revokeObjectURL(previewBlobRef.current)
      previewBlobRef.current = null
    }
  }, [fileKey, connection?.id, bucket])

  // Do not put *State.status in deps: setLoading triggers a re-run whose cleanup
  // cancels the in-flight request and leaves UI stuck on "Loading…".
  useEffect(() => {
    if (tab !== 'tags') return
    let cancelled = false
    setTagsState({ status: 'loading' })
    getObjectTags(connection, bucket, fileKey)
      .then(r => {
        if (!cancelled) setTagsState({ status: 'ok', tags: r.tags ?? [] })
      })
      .catch(err => {
        if (!cancelled) setTagsState({ status: 'err', error: err.message })
      })
    return () => { cancelled = true }
  }, [tab, connection?.id, bucket, fileKey])

  useEffect(() => {
    if (tab !== 'properties' && tab !== 'headers') return
    let cancelled = false
    setHeadState({ status: 'loading' })
    getObjectHead(connection, bucket, fileKey)
      .then(data => {
        if (!cancelled) setHeadState({ status: 'ok', data })
      })
      .catch(err => {
        if (!cancelled) setHeadState({ status: 'err', error: err.message })
      })
    return () => { cancelled = true }
  }, [tab, connection?.id, bucket, fileKey])

  useEffect(() => {
    if (tab !== 'permissions') return
    let cancelled = false
    setAclState({ status: 'loading' })
    getObjectAcl(connection, bucket, fileKey)
      .then(data => {
        if (!cancelled) setAclState({ status: 'ok', data })
      })
      .catch(err => {
        if (!cancelled) setAclState({ status: 'err', error: err.message })
      })
    return () => { cancelled = true }
  }, [tab, connection?.id, bucket, fileKey])

  useEffect(() => {
    if (tab !== 'preview') return
    let cancelled = false
    setPreviewState({ status: 'loading' })

    async function load() {
      try {
        const res = await getObject(connection, bucket, fileKey)
        const contentType = res.ContentType || ''

        if (fileType === 'image') {
          const bytes = await res.Body.transformToByteArray()
          const blob = new Blob([bytes], { type: contentType || 'image/*' })
          const objectUrl = URL.createObjectURL(blob)
          if (previewBlobRef.current) URL.revokeObjectURL(previewBlobRef.current)
          previewBlobRef.current = objectUrl
          if (!cancelled) setPreviewState({ status: 'ok', kind: 'image', src: objectUrl, contentType })
        } else if (fileType === 'text' || fileType === 'json') {
          if (res.ContentLength && res.ContentLength > MAX_PREVIEW_BYTES) {
            throw new Error(
              `File is ${formatSize(res.ContentLength)} — too large to preview here. Use Download.`,
            )
          }
          const text = await res.Body.transformToString()
          const content = fileType === 'json' ? tryFormatJson(text) : text
          if (!cancelled) setPreviewState({ status: 'ok', kind: 'text', content, contentType })
        } else {
          if (!cancelled) setPreviewState({ status: 'ok', kind: 'none', contentType })
        }
      } catch (err) {
        if (!cancelled) setPreviewState({ status: 'err', error: err.message })
      }
    }

    load()
    return () => {
      cancelled = true
    }
  }, [tab, connection?.id, bucket, fileKey, fileType])

  useEffect(() => () => {
    if (previewBlobRef.current) {
      URL.revokeObjectURL(previewBlobRef.current)
      previewBlobRef.current = null
    }
  }, [])

  return (
    <div className="flex h-full min-h-0 flex-1 flex-col overflow-hidden bg-white shadow-[0_-4px_14px_rgba(0,0,0,0.06)]">
      <div className="flex flex-shrink-0 flex-wrap items-center gap-2 px-3 py-2 border-b border-gray-100 bg-gray-50/80">
        <p className="text-[11px] font-mono text-gray-600 truncate flex-1 min-w-0" title={displayUrl}>
          {displayUrl}
        </p>
        <div className="flex items-center gap-1.5 flex-shrink-0">
          <button
            type="button"
            onClick={onCopyKey}
            className="text-xs px-2 py-1 rounded border border-gray-300 text-gray-700 hover:bg-white"
          >
            {copied ? 'Copied' : 'Copy key'}
          </button>
          <button
            type="button"
            onClick={onDownload}
            disabled={downloading}
            className="text-xs px-2 py-1 rounded border border-gray-300 text-gray-700 hover:bg-white disabled:opacity-40"
          >
            {downloading ? '…' : 'Download'}
          </button>
          {previewable && onPopOutPreview && (
            <button
              type="button"
              onClick={onPopOutPreview}
              className="text-xs px-2 py-1 rounded border border-blue-200 text-blue-700 hover:bg-blue-50"
            >
              Pop out
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="text-xs px-2 py-1 rounded text-gray-500 hover:text-gray-800 hover:bg-gray-100"
            title="Close details"
          >
            ✕
          </button>
        </div>
      </div>

      <div className="flex border-b border-gray-200 px-2 gap-0.5 overflow-x-auto flex-shrink-0">
        {TABS.map(t => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`px-3 py-2 text-xs font-medium whitespace-nowrap border-b-2 -mb-px transition-colors ${
              tab === t.id
                ? 'border-blue-600 text-blue-700'
                : 'border-transparent text-gray-500 hover:text-gray-800'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div className="min-h-0 flex-1 overflow-y-scroll overflow-x-hidden overscroll-contain p-3 text-sm [scrollbar-gutter:stable]">
        {tab === 'tags' && <TagsPane state={tagsState} />}
        {tab === 'properties' && <PropertiesPane headState={headState} />}
        {tab === 'headers' && <HeadersPane headState={headState} />}
        {tab === 'permissions' && <AclPane aclState={aclState} />}
        {tab === 'preview' && (
          <PreviewPane
            state={previewState}
            fileName={fileName}
            previewable={previewable}
          />
        )}
      </div>
    </div>
  )
}

function TagsPane({ state }) {
  if (state.status === 'loading' || state.status === 'idle') {
    return <p className="text-gray-400 text-sm">Loading tags…</p>
  }
  if (state.status === 'err') {
    return <p className="text-red-600 text-sm">{state.error}</p>
  }
  const tags = state.tags ?? []
  if (tags.length === 0) {
    return <p className="text-gray-500 text-sm">No tags on this object.</p>
  }
  return <KeyValueTable rows={tags.map(t => ({ key: t.Key, value: t.Value }))} />
}

function PropertiesPane({ headState }) {
  if (headState.status === 'loading' || headState.status === 'idle') {
    return <p className="text-gray-400 text-sm">Loading properties…</p>
  }
  if (headState.status === 'err') {
    return <p className="text-red-600 text-sm">{headState.error}</p>
  }
  const d = headState.data
  const rows = [
    { key: 'Detected format', value: d.detectedFormat?.format ?? 'Unknown' },
    { key: 'Format confidence', value: d.detectedFormat?.confidence ?? 'low' },
    { key: 'Format source', value: d.detectedFormat?.source ?? 'fallback' },
    { key: 'Content-Type', value: d.contentType ?? '—' },
    { key: 'Content-Length', value: d.contentLength != null ? String(d.contentLength) : '—' },
    { key: 'Last-Modified', value: d.lastModified ? formatDateTime(d.lastModified) : '—' },
    { key: 'ETag', value: d.etag ?? '—' },
    { key: 'Storage Class', value: d.storageClass ?? '—' },
    { key: 'Version ID', value: d.versionId ?? '—' },
    { key: 'Server-side encryption', value: d.serverSideEncryption ?? '—' },
  ]
  const metaEntries = Object.entries(d.metadata ?? {})
  return (
    <div className="space-y-4">
      <KeyValueTable rows={rows} />
      {metaEntries.length > 0 && (
        <div>
          <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">User metadata</p>
          <KeyValueTable rows={metaEntries.map(([key, value]) => ({ key, value: String(value) }))} />
        </div>
      )}
    </div>
  )
}

function HeadersPane({ headState }) {
  if (headState.status === 'loading' || headState.status === 'idle') {
    return <p className="text-gray-400 text-sm">Loading headers…</p>
  }
  if (headState.status === 'err') {
    return <p className="text-red-600 text-sm">{headState.error}</p>
  }
  const d = headState.data
  const rows = [
    { key: 'Content-Type', value: d.contentType },
    { key: 'Cache-Control', value: d.cacheControl },
    { key: 'Content-Disposition', value: d.contentDisposition },
    { key: 'Content-Encoding', value: d.contentEncoding },
    { key: 'Content-Language', value: d.contentLanguage },
    { key: 'Expires', value: d.expires },
  ].filter(r => r.value != null && r.value !== '')
  if (rows.length === 0) {
    return <p className="text-gray-500 text-sm">No additional HTTP headers returned.</p>
  }
  return <KeyValueTable rows={rows.map(r => ({ key: r.key, value: String(r.value) }))} />
}

function AclPane({ aclState }) {
  if (aclState.status === 'loading' || aclState.status === 'idle') {
    return <p className="text-gray-400 text-sm">Loading permissions…</p>
  }
  if (aclState.status === 'err') {
    return <p className="text-red-600 text-sm">{aclState.error}</p>
  }
  const { owner, grants } = aclState.data
  return (
    <div className="space-y-3">
      {owner && (owner.displayName || owner.id) && (
        <div className="text-xs text-gray-600">
          <span className="font-semibold text-gray-700">Owner: </span>
          {owner.displayName || owner.id || '—'}
        </div>
      )}
      {(!grants || grants.length === 0) ? (
        <p className="text-gray-500 text-sm">No grants returned.</p>
      ) : (
        <table className="w-full text-xs border border-gray-200 rounded-lg overflow-hidden">
          <thead>
            <tr className="bg-gray-50 border-b border-gray-200">
              <th className="text-left px-3 py-2 font-semibold text-gray-500 uppercase">Grantee</th>
              <th className="text-left px-3 py-2 font-semibold text-gray-500 uppercase">Permission</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {grants.map((g, i) => (
              <tr key={i}>
                <td className="px-3 py-2 font-mono text-gray-800 break-all">{g.grantee}</td>
                <td className="px-3 py-2 text-gray-700">{g.permission}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  )
}

function PreviewPane({ state, fileName, previewable }) {
  if (!previewable) {
    return (
      <div className="text-center text-gray-500 py-8 text-sm">
        <p>No inline preview for this file type.</p>
        <p className="text-xs mt-1">Use Download to open the file locally.</p>
      </div>
    )
  }
  if (state.status === 'loading' || state.status === 'idle') {
    return <p className="text-gray-400 text-sm">Loading preview…</p>
  }
  if (state.status === 'err') {
    return <p className="text-red-600 text-sm">{state.error}</p>
  }
  if (state.kind === 'image') {
    return (
      <div className="flex justify-center max-h-[min(280px,35vh)] overflow-auto">
        <img src={state.src} alt={fileName} className="max-w-full object-contain rounded" />
      </div>
    )
  }
  if (state.kind === 'text') {
    return (
      <pre className="text-xs font-mono text-gray-800 whitespace-pre-wrap break-all leading-relaxed max-h-[min(280px,35vh)] overflow-auto">
        {state.content}
      </pre>
    )
  }
  return (
    <div className="text-center text-gray-500 py-6 text-sm">
      <p>Preview is not available for this type in the panel.</p>
      <p className="text-xs mt-1 text-gray-400">{state.contentType || ''}</p>
    </div>
  )
}

function KeyValueTable({ rows }) {
  return (
    <table className="w-full text-xs border border-gray-200 rounded-lg overflow-hidden">
      <thead>
        <tr className="bg-gray-50 border-b border-gray-200">
          <th className="text-left px-3 py-2 font-semibold text-gray-500 uppercase w-[30%]">Key</th>
          <th className="text-left px-3 py-2 font-semibold text-gray-500 uppercase">Value</th>
        </tr>
      </thead>
      <tbody className="divide-y divide-gray-100">
        {rows.map((r, i) => (
          <tr key={i}>
            <td className="px-3 py-2 font-mono text-gray-800 align-top">{r.key}</td>
            <td className="px-3 py-2 font-mono text-gray-700 break-all">{r.value}</td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}

function isPreviewableFile(name) {
  const ext = name.split('.').pop()?.toLowerCase() ?? ''
  return ['jpg', 'jpeg', 'png', 'gif', 'webp', 'svg', 'bmp', 'ico',
    'txt', 'log', 'csv', 'md', 'json', 'xml', 'yaml', 'yml',
    'sh', 'py', 'js', 'ts', 'jsx', 'tsx', 'html', 'css', 'env', 'toml', 'ini', 'conf',
  ].includes(ext)
}

function detectPreviewType(filename) {
  const ext = filename.split('.').pop()?.toLowerCase() ?? ''
  if (['jpg', 'jpeg', 'png', 'gif', 'webp', 'svg', 'bmp', 'ico'].includes(ext)) return 'image'
  if (['json'].includes(ext)) return 'json'
  if (['txt', 'log', 'csv', 'md', 'xml', 'yaml', 'yml', 'sh', 'py', 'js', 'ts', 'jsx', 'tsx', 'html', 'css', 'env', 'toml', 'ini', 'conf'].includes(ext)) return 'text'
  return 'other'
}

function tryFormatJson(text) {
  try { return JSON.stringify(JSON.parse(text), null, 2) } catch { return text }
}

function formatSize(bytes) {
  const units = ['B', 'KB', 'MB', 'GB']
  const i = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1)
  return `${(bytes / Math.pow(1024, i)).toFixed(1)} ${units[i]}`
}

function formatDateTime(iso) {
  try {
    return new Date(iso).toLocaleString(undefined, {
      year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit',
    })
  } catch {
    return iso
  }
}
