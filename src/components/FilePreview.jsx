import { useEffect, useState } from 'react'
import { getObject } from '../lib/s3.js'

const MAX_TEXT_BYTES = 5 * 1024 * 1024

export default function FilePreview({ connection, bucket, fileKey, onClose }) {
  const [state, setState] = useState('loading') // loading | ready | error
  const [content, setContent] = useState(null)
  const [contentType, setContentType] = useState('')
  const [error, setError] = useState(null)

  const fileName = fileKey.split('/').pop()
  const fileType = detectType(fileName)

  useEffect(() => {
    let objectUrl = null

    async function load() {
      try {
        const res = await getObject(connection, bucket, fileKey)
        setContentType(res.ContentType || '')

        if (fileType === 'image') {
          const bytes = await res.Body.transformToByteArray()
          const blob = new Blob([bytes], { type: res.ContentType || 'image/*' })
          objectUrl = URL.createObjectURL(blob)
          setContent(objectUrl)
        } else if (fileType === 'text' || fileType === 'json') {
          if (res.ContentLength && res.ContentLength > MAX_TEXT_BYTES) {
            throw new Error(
              `File is ${formatSize(res.ContentLength)} — too large to preview. Download it instead.`,
            )
          }
          const text = await res.Body.transformToString()
          setContent(fileType === 'json' ? tryFormat(text) : text)
        } else {
          setContent(null)
        }
        setState('ready')
      } catch (err) {
        setError(err.message)
        setState('error')
      }
    }

    load()
    return () => { if (objectUrl) URL.revokeObjectURL(objectUrl) }
  }, [fileKey])

  function handleBackdrop(e) {
    if (e.target === e.currentTarget) onClose()
  }

  return (
    <div
      className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4"
      onClick={handleBackdrop}
    >
      <div className="bg-white rounded-xl shadow-2xl w-full max-w-4xl max-h-[90vh] flex flex-col">
        <header className="px-5 py-3 border-b border-gray-200 flex items-center justify-between flex-shrink-0">
          <div className="min-w-0 mr-4">
            <p className="font-mono text-sm font-semibold text-gray-900 truncate" title={fileName}>
              {fileName}
            </p>
            {contentType && (
              <p className="text-xs text-gray-400 mt-0.5">{contentType}</p>
            )}
          </div>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600 w-7 h-7 flex items-center justify-center rounded hover:bg-gray-100 flex-shrink-0 transition-colors"
          >
            ✕
          </button>
        </header>

        <div className="flex-1 overflow-auto min-h-0 p-5">
          {state === 'loading' && (
            <div className="flex items-center justify-center h-32 text-gray-400 gap-2">
              <Spinner />
              <span className="text-sm">Loading preview…</span>
            </div>
          )}

          {state === 'error' && (
            <div className="flex items-center justify-center h-32">
              <p className="text-gray-500 text-sm text-center">{error}</p>
            </div>
          )}

          {state === 'ready' && fileType === 'image' && (
            <div className="flex items-center justify-center">
              <img
                src={content}
                alt={fileName}
                className="max-w-full max-h-full object-contain rounded"
              />
            </div>
          )}

          {state === 'ready' && (fileType === 'text' || fileType === 'json') && (
            <pre className="text-xs font-mono text-gray-800 whitespace-pre-wrap break-all leading-relaxed">
              {content}
            </pre>
          )}

          {state === 'ready' && fileType === 'other' && (
            <div className="flex flex-col items-center justify-center h-32 text-gray-400 gap-2">
              <span className="text-4xl">📄</span>
              <p className="text-sm font-medium">No preview available for this file type</p>
              <p className="text-xs">Download the file to open it.</p>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

function detectType(filename) {
  const ext = filename.split('.').pop()?.toLowerCase() ?? ''
  if (['jpg', 'jpeg', 'png', 'gif', 'webp', 'svg', 'bmp', 'ico'].includes(ext)) return 'image'
  if (['json'].includes(ext)) return 'json'
  if (['txt', 'log', 'csv', 'md', 'xml', 'yaml', 'yml', 'sh', 'py', 'js', 'ts', 'jsx', 'tsx', 'html', 'css', 'env', 'toml', 'ini', 'conf'].includes(ext)) return 'text'
  return 'other'
}

function tryFormat(text) {
  try { return JSON.stringify(JSON.parse(text), null, 2) } catch { return text }
}

function formatSize(bytes) {
  const units = ['B', 'KB', 'MB', 'GB']
  const i = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1)
  return `${(bytes / Math.pow(1024, i)).toFixed(1)} ${units[i]}`
}

function Spinner() {
  return (
    <svg className="animate-spin h-4 w-4 text-blue-500" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8z" />
    </svg>
  )
}
