import { useEffect, useState } from 'react'
import Sidebar from './components/Sidebar.jsx'
import ConnectionForm from './components/ConnectionForm.jsx'
import BucketViewer from './components/BucketViewer.jsx'
import ObjectViewer from './components/ObjectViewer.jsx'
import AuthScreen from './components/AuthScreen.jsx'
import { api, getToken, getUser, clearSession } from './lib/api.js'

export default function App() {
  const [appState, setAppState] = useState('checking') // checking | unauthenticated | authenticated
  const [username, setUsername] = useState(null)
  const [connections, setConnections] = useState([])
  const [activeId, setActiveId] = useState(null)
  const [activeBucket, setActiveBucket] = useState(null)
  const [currentPath, setCurrentPath] = useState('')
  const [formConn, setFormConn] = useState(null)

  // On mount: if a token exists, load connections to verify it
  useEffect(() => {
    if (!getToken()) return setAppState('unauthenticated')

    api.getConnections()
      .then(conns => {
        setConnections(conns)
        setUsername(getUser())
        setAppState('authenticated')
      })
      .catch(err => {
        setAppState(err.message === 'SESSION_EXPIRED' ? 'unauthenticated' : 'unauthenticated')
      })
  }, [])

  const activeConnection = connections.find(c => c.id === activeId) ?? null

  function handleAuth(user) {
    setUsername(user)
    setConnections([])
    setActiveId(null)
    setActiveBucket(null)
    setCurrentPath('')
    // Load connections after login
    api.getConnections().then(setConnections)
    setAppState('authenticated')
  }

  function handleLogout() {
    clearSession()
    setAppState('unauthenticated')
    setConnections([])
    setActiveId(null)
    setActiveBucket(null)
    setCurrentPath('')
    setUsername(null)
  }

  async function handleSave(conn) {
    try {
      if (conn.id) {
        const updated = await api.updateConnection(conn.id, conn)
        setConnections(prev => prev.map(c => c.id === conn.id ? updated : c))
      } else {
        const created = await api.createConnection(conn)
        setConnections(prev => [...prev, created])
      }
      setFormConn(null)
    } catch (err) {
      if (err.message === 'SESSION_EXPIRED') handleLogout()
      else alert(`Failed to save: ${err.message}`)
    }
  }

  async function handleDelete(id) {
    try {
      await api.deleteConnection(id)
      setConnections(prev => prev.filter(c => c.id !== id))
      if (activeId === id) {
        setActiveId(null)
        setActiveBucket(null)
        setCurrentPath('')
      }
    } catch (err) {
      if (err.message === 'SESSION_EXPIRED') handleLogout()
    }
  }

  function handleSelectConnection(id) {
    setActiveId(id)
    setActiveBucket(null)
    setCurrentPath('')
  }

  if (appState === 'checking') {
    return (
      <div className="flex h-screen items-center justify-center bg-gray-50">
        <p className="text-gray-400 text-sm">Loading…</p>
      </div>
    )
  }

  if (appState === 'unauthenticated') {
    return <AuthScreen onAuth={handleAuth} />
  }

  return (
    <div className="flex h-screen overflow-hidden">
      <Sidebar
        connections={connections}
        activeId={activeId}
        username={username}
        onSelect={handleSelectConnection}
        onEdit={conn => setFormConn(conn)}
        onDelete={handleDelete}
        onAdd={() => setFormConn({})}
        onLogout={handleLogout}
      />

      {activeBucket && activeConnection ? (
        <ObjectViewer
          connection={activeConnection}
          bucket={activeBucket}
          path={currentPath}
          onNavigate={setCurrentPath}
          onBack={() => { setActiveBucket(null); setCurrentPath('') }}
        />
      ) : (
        <BucketViewer
          connection={activeConnection}
          onSelectBucket={bucket => { setActiveBucket(bucket); setCurrentPath('') }}
        />
      )}

      {formConn !== null && (
        <ConnectionForm
          initialConn={formConn.id ? formConn : null}
          onSave={handleSave}
          onCancel={() => setFormConn(null)}
        />
      )}
    </div>
  )
}
