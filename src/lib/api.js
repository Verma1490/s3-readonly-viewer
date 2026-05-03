const TOKEN_KEY = 's3browser_token'
const USER_KEY = 's3browser_user'

export function getToken() { return localStorage.getItem(TOKEN_KEY) }
export function getUser()  { return localStorage.getItem(USER_KEY) }

export function saveSession(token, username) {
  localStorage.setItem(TOKEN_KEY, token)
  localStorage.setItem(USER_KEY, username)
}

export function clearSession() {
  localStorage.removeItem(TOKEN_KEY)
  localStorage.removeItem(USER_KEY)
}

async function request(method, path, body = null) {
  const headers = { 'Content-Type': 'application/json' }
  const token = getToken()
  if (token) headers['Authorization'] = `Bearer ${token}`

  const res = await fetch(`/api${path}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  })

  if (res.status === 401) {
    clearSession()
    throw new Error('SESSION_EXPIRED')
  }
  if (res.status === 204) return null

  const data = await res.json()
  if (!res.ok) throw new Error(data.error || 'Request failed')
  return data
}

export const api = {
  register:         (username, password) => request('POST', '/auth/register', { username, password }),
  login:            (username, password) => request('POST', '/auth/login',    { username, password }),
  getConnections:   ()       => request('GET',    '/connections'),
  createConnection: (conn)   => request('POST',   '/connections', conn),
  updateConnection: (id, c)  => request('PUT',    `/connections/${id}`, c),
  deleteConnection: (id)     => request('DELETE', `/connections/${id}`),
}
