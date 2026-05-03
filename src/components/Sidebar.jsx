export default function Sidebar({ connections, activeId, username, onSelect, onDelete, onEdit, onAdd, onLogout }) {
  return (
    <div className="w-64 bg-gray-900 flex flex-col h-screen flex-shrink-0">
      <div className="px-4 py-4 border-b border-gray-700 flex items-center justify-between">
        <h1 className="text-white font-semibold text-sm tracking-widest uppercase">S3 Browser</h1>
        <button
          onClick={onAdd}
          className="w-6 h-6 flex items-center justify-center text-gray-400 hover:text-white hover:bg-gray-700 rounded transition-colors text-lg leading-none"
          title="Add connection"
        >
          +
        </button>
      </div>

      <div className="flex-1 overflow-y-auto py-2">
        {connections.length === 0 ? (
          <div className="px-4 py-8 text-center">
            <p className="text-gray-500 text-sm">No connections yet.</p>
            <button
              onClick={onAdd}
              className="text-blue-400 hover:text-blue-300 text-sm mt-2 underline"
            >
              Add your first one
            </button>
          </div>
        ) : (
          connections.map(conn => (
            <ConnectionItem
              key={conn.id}
              conn={conn}
              active={conn.id === activeId}
              onSelect={() => onSelect(conn.id)}
              onEdit={() => onEdit(conn)}
              onDelete={() => onDelete(conn.id)}
            />
          ))
        )}
      </div>

      <div className="px-4 py-3 border-t border-gray-700 flex items-center justify-between gap-2">
        <div className="min-w-0">
          <p className="text-gray-400 text-xs truncate">{username}</p>
          <p className="text-gray-600 text-xs">
            {connections.length} connection{connections.length !== 1 ? 's' : ''}
          </p>
        </div>
        <button
          onClick={onLogout}
          className="flex-shrink-0 text-xs text-gray-600 hover:text-gray-300 transition-colors"
          title="Sign out"
        >
          Sign out
        </button>
      </div>
    </div>
  )
}

function ConnectionItem({ conn, active, onSelect, onEdit, onDelete }) {
  const mutedClass = active
    ? 'text-blue-200 hover:text-white hover:bg-blue-500'
    : 'text-gray-500 hover:bg-gray-700'

  return (
    <div
      onClick={onSelect}
      className={`group flex items-center justify-between px-3 py-2 mx-2 rounded cursor-pointer mb-0.5 ${
        active ? 'bg-blue-600 text-white' : 'text-gray-300 hover:bg-gray-800'
      }`}
    >
      <div className="flex items-center gap-2 min-w-0">
        <span className="text-xs opacity-60">{active ? '●' : '○'}</span>
        <span className="text-sm truncate">{conn.name}</span>
      </div>
      <div className="flex items-center gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity flex-shrink-0">
        <button
          onClick={e => { e.stopPropagation(); onEdit() }}
          className={`text-xs px-1 py-0.5 rounded ${mutedClass} transition-colors`}
          title="Edit connection"
        >
          ✏
        </button>
        <button
          onClick={e => { e.stopPropagation(); onDelete() }}
          className={`text-xs px-1 py-0.5 rounded ${active ? 'text-blue-200 hover:text-white hover:bg-blue-500' : 'text-gray-500 hover:text-red-400 hover:bg-gray-700'} transition-colors`}
          title="Remove connection"
        >
          ✕
        </button>
      </div>
    </div>
  )
}
