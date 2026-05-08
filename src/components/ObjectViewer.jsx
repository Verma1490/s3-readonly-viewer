import { useCallback, useEffect, useState } from 'react'
import { listObjects, downloadObject } from '../lib/s3.js'
import FilePreview from './FilePreview.jsx'
import ObjectDetailPanel from './ObjectDetailPanel.jsx'

export default function ObjectViewer({ connection, bucket, path, onNavigate, onBack }) {
  const [items, setItems] = useState([])
  const [loading, setLoading] = useState(false)
  const [loadingMore, setLoadingMore] = useState(false)
  const [error, setError] = useState(null)
  const [nextToken, setNextToken] = useState(null)
  const [previewKey, setPreviewKey] = useState(null)
  const [downloading, setDownloading] = useState(null)
  const [filter, setFilter] = useState('')
  const [sortBy, setSortBy] = useState('name')
  const [sortDir, setSortDir] = useState('asc')
  const [copied, setCopied] = useState(null)
  const [selectedFile, setSelectedFile] = useState(null)

  const load = useCallback(async (prefix, token = null) => {
    token ? setLoadingMore(true) : (setLoading(true), setItems([]), setNextToken(null))
    setError(null)
    try {
      const result = await listObjects(connection, bucket, prefix, token)
      const all = [...result.folders, ...result.files]
      setItems(prev => token ? [...prev, ...all] : all)
      setNextToken(result.nextToken)
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
      setLoadingMore(false)
    }
  }, [connection, bucket])

  useEffect(() => {
    load(path)
    setFilter('')
  }, [connection?.id, bucket, path])

  useEffect(() => {
    setSelectedFile(null)
  }, [connection?.id, bucket, path])

  async function handleDownload(key, name) {
    setDownloading(key)
    try {
      await downloadObject(connection, bucket, key, name)
    } catch (err) {
      alert(`Download failed: ${err.message}`)
    } finally {
      setDownloading(null)
    }
  }

  async function handleCopy(key) {
    await navigator.clipboard.writeText(key)
    setCopied(key)
    setTimeout(() => setCopied(null), 1500)
  }

  function toggleSort(field) {
    if (sortBy === field) setSortDir(d => d === 'asc' ? 'desc' : 'asc')
    else { setSortBy(field); setSortDir('asc') }
  }

  const breadcrumbs = buildBreadcrumbs(bucket, path)

  const visible = items
    .filter(item => !filter || item.name.toLowerCase().includes(filter.toLowerCase()))
    .sort((a, b) => {
      if (a.type !== b.type) return a.type === 'folder' ? -1 : 1
      let v = 0
      if (sortBy === 'name') v = a.name.localeCompare(b.name)
      else if (sortBy === 'size') v = (a.size ?? 0) - (b.size ?? 0)
      else if (sortBy === 'date') v = new Date(a.lastModified ?? 0) - new Date(b.lastModified ?? 0)
      return sortDir === 'asc' ? v : -v
    })

  return (
    <div className="flex-1 flex flex-col bg-gray-50 min-h-0 overflow-hidden">
      <header className="px-6 py-3 bg-white border-b border-gray-200 flex-shrink-0">
        <Breadcrumb parts={breadcrumbs} onBack={onBack} onNavigate={onNavigate} />
      </header>

      <div className="px-6 py-2 bg-white border-b border-gray-100 flex items-center gap-3 flex-shrink-0">
        <input
          type="text"
          value={filter}
          onChange={e => setFilter(e.target.value)}
          placeholder="Filter by name…"
          className="px-3 py-1.5 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 w-60"
        />
        {filter && (
          <button onClick={() => setFilter('')} className="text-xs text-gray-400 hover:text-gray-600">
            Clear
          </button>
        )}
        <span className="ml-auto text-xs text-gray-400">
          {visible.length} item{visible.length !== 1 ? 's' : ''}
          {filter && items.length !== visible.length ? ` of ${items.length}` : ''}
        </span>
      </div>

      <div
        className={
          selectedFile
            ? 'flex-1 min-h-0 grid grid-rows-[minmax(0,1fr)_minmax(200px,min(45vh,520px))]'
            : 'flex-1 flex flex-col min-h-0'
        }
      >
        <div className={`min-h-0 overflow-y-auto p-6 ${selectedFile ? '' : 'flex-1'}`}>
          {loading && <Spinner label="Loading…" />}

          {!loading && error && (
            <div className="bg-red-50 border border-red-200 rounded-xl p-4 max-w-md">
              <p className="text-red-700 font-medium text-sm">Failed to load objects</p>
              <p className="text-red-600 text-sm mt-1">{error}</p>
            </div>
          )}

          {!loading && !error && visible.length === 0 && (
            <p className="text-sm text-gray-400">
              {filter ? 'No items match your filter.' : 'This location is empty.'}
            </p>
          )}

          {!loading && !error && visible.length > 0 && (
            <div className="bg-white border border-gray-200 rounded-xl overflow-hidden shadow-sm">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-gray-50 border-b border-gray-200">
                    <SortTh label="Name" field="name" current={sortBy} dir={sortDir} onSort={toggleSort} className="px-4 py-3 text-left" />
                    <SortTh label="Size" field="size" current={sortBy} dir={sortDir} onSort={toggleSort} className="px-4 py-3 text-right w-28" />
                    <SortTh label="Modified" field="date" current={sortBy} dir={sortDir} onSort={toggleSort} className="px-4 py-3 text-left w-36" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {visible.map(item => (
                    item.type === 'folder' ? (
                      <FolderRow key={item.prefix} item={item} onNavigate={onNavigate} />
                    ) : (
                      <FileRow
                        key={item.key}
                        item={item}
                        selected={selectedFile?.key === item.key}
                        onSelect={() => setSelectedFile({ key: item.key, name: item.name })}
                      />
                    )
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {nextToken && !loading && (
            <div className="mt-4 flex justify-center">
              <button
                onClick={() => load(path, nextToken)}
                disabled={loadingMore}
                className="px-5 py-2 text-sm text-blue-600 border border-blue-300 rounded-lg hover:bg-blue-50 disabled:opacity-50 transition-colors"
              >
                {loadingMore ? 'Loading…' : 'Load more'}
              </button>
            </div>
          )}
        </div>

        {selectedFile && (
          <div className="min-h-0 flex flex-col overflow-hidden border-t border-gray-200">
            <ObjectDetailPanel
              connection={connection}
              bucket={bucket}
              fileKey={selectedFile.key}
              fileName={selectedFile.name}
              onClose={() => setSelectedFile(null)}
              onDownload={() => handleDownload(selectedFile.key, selectedFile.name)}
              onCopyKey={() => handleCopy(selectedFile.key)}
              copied={copied === selectedFile.key}
              downloading={downloading === selectedFile.key}
              onPopOutPreview={
                isPreviewable(selectedFile.name)
                  ? () => setPreviewKey(selectedFile.key)
                  : undefined
              }
            />
          </div>
        )}
      </div>

      {previewKey && (
        <FilePreview
          connection={connection}
          bucket={bucket}
          fileKey={previewKey}
          onClose={() => setPreviewKey(null)}
        />
      )}
    </div>
  )
}

function Breadcrumb({ parts, onBack, onNavigate }) {
  return (
    <nav className="flex items-center gap-1.5 text-sm flex-wrap min-w-0">
      <button
        onClick={onBack}
        className="text-xs text-gray-400 hover:text-gray-700 flex-shrink-0 transition-colors"
      >
        ← Buckets
      </button>
      <span className="text-gray-300 flex-shrink-0">|</span>
      {parts.map((part, i) => (
        <span key={i} className="flex items-center gap-1.5 min-w-0">
          {i > 0 && <span className="text-gray-300 flex-shrink-0">/</span>}
          {i < parts.length - 1 ? (
            <button
              onClick={() => onNavigate(part.prefix)}
              className="text-blue-500 hover:text-blue-700 font-medium truncate transition-colors"
            >
              {part.label}
            </button>
          ) : (
            <span className="text-gray-700 font-semibold truncate">{part.label}</span>
          )}
        </span>
      ))}
    </nav>
  )
}

function buildBreadcrumbs(bucket, path) {
  const parts = [{ label: bucket, prefix: '' }]
  if (!path) return parts
  const segments = path.split('/').filter(Boolean)
  let prefix = ''
  for (const seg of segments) {
    prefix += seg + '/'
    parts.push({ label: seg, prefix })
  }
  return parts
}

function SortTh({ label, field, current, dir, onSort, className }) {
  const active = current === field
  return (
    <th
      className={`${className} text-left text-xs font-semibold text-gray-500 uppercase tracking-wide cursor-pointer hover:text-gray-700 select-none`}
      onClick={() => onSort(field)}
    >
      {label}{' '}
      <span className={active ? 'text-blue-500' : 'opacity-30'}>
        {active ? (dir === 'asc' ? '↑' : '↓') : '↕'}
      </span>
    </th>
  )
}

function FolderRow({ item, onNavigate }) {
  return (
    <tr
      className="hover:bg-blue-50 cursor-pointer transition-colors group"
      onClick={() => onNavigate(item.prefix)}
    >
      <td className="px-4 py-2.5 flex items-center gap-2">
        <span className="text-yellow-400 text-base flex-shrink-0">📁</span>
        <span className="text-blue-600 group-hover:underline truncate">{item.name}</span>
      </td>
      <td className="px-4 py-2.5 text-right text-gray-300 text-xs">—</td>
      <td className="px-4 py-2.5 text-gray-300 text-xs">—</td>
    </tr>
  )
}

function FileRow({ item, selected, onSelect }) {
  return (
    <tr
      className={`cursor-pointer transition-colors group ${
        selected ? 'bg-blue-50 ring-1 ring-inset ring-blue-200/80' : 'hover:bg-gray-50'
      }`}
      onClick={onSelect}
    >
      <td className="px-4 py-2.5">
        <div className="flex items-center gap-2 min-w-0">
          <span className="flex-shrink-0 text-sm">{fileIcon(item.name)}</span>
          <span
            className="font-mono text-gray-800 text-xs truncate"
            title={item.key}
          >
            {item.name}
          </span>
          {item.storageClass && item.storageClass !== 'STANDARD' && (
            <span className="flex-shrink-0 text-xs text-gray-400 bg-gray-100 rounded px-1 py-0.5">
              {item.storageClass}
            </span>
          )}
        </div>
      </td>
      <td className="px-4 py-2.5 text-right text-gray-500 text-xs tabular-nums">
        {formatSize(item.size)}
      </td>
      <td className="px-4 py-2.5 text-gray-500 text-xs">
        {item.lastModified
          ? new Date(item.lastModified).toLocaleDateString(undefined, {
              year: 'numeric', month: 'short', day: 'numeric',
            })
          : '—'}
      </td>
    </tr>
  )
}

function isPreviewable(name) {
  const ext = name.split('.').pop()?.toLowerCase() ?? ''
  return ['jpg', 'jpeg', 'png', 'gif', 'webp', 'svg', 'bmp',
    'txt', 'log', 'csv', 'md', 'json', 'xml', 'yaml', 'yml',
    'sh', 'py', 'js', 'ts', 'jsx', 'tsx', 'html', 'css', 'env', 'toml', 'ini', 'conf',
  ].includes(ext)
}

function fileIcon(name) {
  const ext = name.split('.').pop()?.toLowerCase() ?? ''
  if (['jpg', 'jpeg', 'png', 'gif', 'webp', 'svg', 'bmp'].includes(ext)) return '🖼'
  if (['json', 'xml', 'yaml', 'yml', 'toml'].includes(ext)) return '📋'
  if (['zip', 'gz', 'tar', 'bz2', 'rar', '7z'].includes(ext)) return '📦'
  if (['mp4', 'mkv', 'mov', 'avi', 'webm'].includes(ext)) return '🎬'
  if (['mp3', 'wav', 'flac', 'aac'].includes(ext)) return '🎵'
  if (['pdf'].includes(ext)) return '📕'
  return '📄'
}

function formatSize(bytes) {
  if (bytes === undefined || bytes === null) return '—'
  if (bytes === 0) return '0 B'
  const units = ['B', 'KB', 'MB', 'GB', 'TB']
  const i = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1)
  return `${(bytes / Math.pow(1024, i)).toFixed(i > 0 ? 1 : 0)} ${units[i]}`
}

function Spinner({ label }) {
  return (
    <div className="flex items-center gap-2 text-gray-400">
      <svg className="animate-spin h-4 w-4 text-blue-500" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8z" />
      </svg>
      {label && <span className="text-sm">{label}</span>}
    </div>
  )
}
