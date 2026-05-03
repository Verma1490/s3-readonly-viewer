import { useState } from 'react'

const DEFAULTS = {
  name: '',
  accessKeyId: '',
  secretAccessKey: '',
  region: 'us-east-1',
  endpoint: '',
  buckets: '',
}

export default function ConnectionForm({ onSave, onCancel, initialConn = null }) {
  const isEditing = !!initialConn?.id
  const [form, setForm] = useState(() => initialConn ? { ...DEFAULTS, ...initialConn } : DEFAULTS)
  const [errors, setErrors] = useState({})
  const [showSecret, setShowSecret] = useState(false)

  function set(field, value) {
    setForm(f => ({ ...f, [field]: value }))
    setErrors(e => ({ ...e, [field]: undefined }))
  }

  function validate() {
    const e = {}
    if (!form.name.trim()) e.name = 'Required'
    if (!form.accessKeyId.trim()) e.accessKeyId = 'Required'
    if (!form.secretAccessKey.trim()) e.secretAccessKey = 'Required'
    if (!form.region.trim()) e.region = 'Required'
    return e
  }

  function handleSubmit(e) {
    e.preventDefault()
    const errs = validate()
    if (Object.keys(errs).length > 0) {
      setErrors(errs)
      return
    }
    onSave({ ...form })
  }

  function handleBackdrop(e) {
    if (e.target === e.currentTarget) onCancel()
  }

  return (
    <div
      className="fixed inset-0 bg-black/50 flex items-center justify-center z-50"
      onClick={handleBackdrop}
    >
      <div className="bg-white rounded-xl shadow-2xl w-full max-w-md mx-4">
        <div className="px-6 py-4 border-b border-gray-100">
          <h2 className="text-base font-semibold text-gray-900">{isEditing ? 'Edit Connection' : 'Add Connection'}</h2>
          <p className="text-xs text-gray-400 mt-0.5">Credentials are stored locally in your browser.</p>
        </div>

        <form onSubmit={handleSubmit} className="px-6 py-4 space-y-4">
          <Field
            label="Connection Name"
            value={form.name}
            onChange={v => set('name', v)}
            placeholder="e.g. Production AWS"
            error={errors.name}
          />

          <Field
            label="Access Key ID"
            value={form.accessKeyId}
            onChange={v => set('accessKeyId', v)}
            placeholder="AKIAIOSFODNN7EXAMPLE"
            error={errors.accessKeyId}
            mono
          />

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Secret Access Key</label>
            <div className="relative">
              <input
                type={showSecret ? 'text' : 'password'}
                value={form.secretAccessKey}
                onChange={e => set('secretAccessKey', e.target.value)}
                placeholder="wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY"
                className={`w-full px-3 py-2 pr-10 text-sm font-mono border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent ${
                  errors.secretAccessKey ? 'border-red-400 bg-red-50' : 'border-gray-300'
                }`}
              />
              <button
                type="button"
                onClick={() => setShowSecret(s => !s)}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 text-xs px-1"
              >
                {showSecret ? 'hide' : 'show'}
              </button>
            </div>
            {errors.secretAccessKey && (
              <p className="text-red-500 text-xs mt-1">{errors.secretAccessKey}</p>
            )}
          </div>

          <Field
            label="Region"
            value={form.region}
            onChange={v => set('region', v)}
            placeholder="us-east-1"
            error={errors.region}
          />

          <Field
            label="Endpoint URL"
            value={form.endpoint}
            onChange={v => set('endpoint', v)}
            placeholder="https://play.min.io"
            hint="Leave blank for AWS S3. Set for MinIO or other S3-compatible storage."
          />

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Bucket Names
              <span className="ml-1.5 text-xs font-normal text-amber-600 bg-amber-50 px-1.5 py-0.5 rounded">Required for AWS S3</span>
            </label>
            <input
              type="text"
              value={form.buckets}
              onChange={e => set('buckets', e.target.value)}
              placeholder="my-bucket, logs-bucket, data-bucket"
              className="w-full px-3 py-2 text-sm font-mono border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            />
            <p className="text-gray-400 text-xs mt-1">
              Comma-separated. AWS S3 blocks bucket listing from browsers — list your buckets here to bypass this.
              Leave blank for MinIO and other stores that support auto-discovery.
            </p>
          </div>

          <div className="flex justify-end gap-3 pt-2 border-t border-gray-100">
            <button
              type="button"
              onClick={onCancel}
              className="px-4 py-2 text-sm text-gray-600 hover:text-gray-900 border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-sm text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors font-medium"
            >
              {isEditing ? 'Save Changes' : 'Save Connection'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

function Field({ label, value, onChange, placeholder, error, hint, mono = false }) {
  return (
    <div>
      <label className="block text-sm font-medium text-gray-700 mb-1">{label}</label>
      <input
        type="text"
        value={value}
        onChange={e => onChange(e.target.value)}
        placeholder={placeholder}
        className={`w-full px-3 py-2 text-sm border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent ${
          mono ? 'font-mono' : ''
        } ${error ? 'border-red-400 bg-red-50' : 'border-gray-300'}`}
      />
      {error && <p className="text-red-500 text-xs mt-1">{error}</p>}
      {hint && !error && <p className="text-gray-400 text-xs mt-1">{hint}</p>}
    </div>
  )
}
