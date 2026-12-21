import React, { useEffect, useMemo, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import './styles.css'
import './admin.css'
import './roles.css'
import './auth.css'
import './polish.css'
import './admin-polish.css'
import './admin-actions.css'
import './admin-menu.css'
import './student.css'
import './pickup.css'

const API = import.meta.env.VITE_API_URL || (import.meta.env.DEV ? 'http://localhost:8080' : '')
const ADMIN_ORDER_STEPS = { PLACED: ['CONFIRMED'], CONFIRMED: ['PREPARING'], PREPARING: ['READY'] }
const ADMIN_NEXT_ACTION = {
  PLACED: { status: 'CONFIRMED', label: 'Confirm order' },
  CONFIRMED: { status: 'PREPARING', label: 'Start preparing' },
  PREPARING: { status: 'READY', label: 'Mark READY & notify' }
}

function playReadyChime() {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext
    if (!AudioCtx) return
    const ctx = new AudioCtx()
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.type = 'sine'
    osc.frequency.setValueAtTime(660, ctx.currentTime)
    osc.frequency.setValueAtTime(880, ctx.currentTime + 0.14)
    gain.gain.setValueAtTime(0.08, ctx.currentTime)
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.4)
    osc.connect(gain)
    gain.connect(ctx.destination)
    osc.start()
    osc.stop(ctx.currentTime + 0.4)
  } catch { /* ignore autoplay restrictions */ }
}
const DISH_PHOTO_PRESETS = [
  { label: 'Appam', url: '/images/appam.jpg' },
  { label: 'Chicken Curry', url: '/images/chicken-curry.jpg' },
  { label: 'Veg Curry', url: '/images/veg-curry.jpg' },
  { label: 'Porotta', url: '/images/porotta.jpg' },
  { label: 'Idli', url: '/images/idli.jpg' },
  { label: 'Masala Dosa', url: '/images/masala-dosa.jpg' },
  { label: 'Rice Bowl', url: '/images/paneer-rice-bowl.jpg' },
  { label: 'Lime Soda', url: '/images/fresh-lime-soda.jpg' }
]

function guessDishImage(name = '', category = 'VEG') {
  const lower = String(name).toLowerCase()
  if (lower.includes('appam') || lower.includes('palappam') || lower.includes('puttu')) return '/images/appam.jpg'
  if (lower.includes('chicken') || lower.includes('beef') || lower.includes('mutton') || lower.includes('fish') || lower.includes('egg')) return '/images/chicken-curry.jpg'
  if (lower.includes('veg curry') || lower.includes('vegetable') || lower.includes('kurma') || lower.includes('sambar')) return '/images/veg-curry.jpg'
  if (lower.includes('porotta') || lower.includes('parotta') || lower.includes('chapati') || lower.includes('roti')) return '/images/porotta.jpg'
  if (lower.includes('idli') || lower.includes('idly') || lower.includes('vada')) return '/images/idli.jpg'
  if (lower.includes('dosa')) return '/images/masala-dosa.jpg'
  if (lower.includes('biriyani') || lower.includes('biryani') || lower.includes('rice') || lower.includes('paneer') || lower.includes('meals')) return '/images/paneer-rice-bowl.jpg'
  if (lower.includes('lime') || lower.includes('soda') || lower.includes('juice') || lower.includes('tea') || lower.includes('chai') || lower.includes('coffee') || category === 'BEVERAGE') return '/images/fresh-lime-soda.jpg'
  if (category === 'NON_VEG') return '/images/chicken-curry.jpg'
  return '/images/veg-curry.jpg'
}

function readResizedImage(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onerror = () => reject(new Error('Could not read the selected image.'))
    reader.onload = () => {
      const img = new Image()
      img.onerror = () => reject(new Error('Selected file is not a valid image.'))
      img.onload = () => {
        const maxWidth = 640
        const scale = img.width > maxWidth ? maxWidth / img.width : 1
        const canvas = document.createElement('canvas')
        canvas.width = Math.round(img.width * scale)
        canvas.height = Math.round(img.height * scale)
        canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height)
        resolve(canvas.toDataURL('image/jpeg', 0.8))
      }
      img.src = reader.result
    }
    reader.readAsDataURL(file)
  })
}

function isTodayOrder(order) {
  const value = order?.createdAt || order?.pickupTime
  if (!value) return false
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return false
  const pad = n => String(n).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}` === localDateIso()
}

function formatOrderDate(order) {
  const value = order?.createdAt || order?.pickupTime
  if (!value) return ''
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })
}

function localDateIso() {
  const now = new Date()
  const pad = value => String(value).padStart(2, '0')
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`
}

async function request(path, options = {}) {
  const token = localStorage.getItem('campusbite_token')
  const response = await fetch(`${API}${path}`, {
    ...options,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}), ...(options.headers || {}) }
  })
  const text = await response.text()
  const data = text ? JSON.parse(text) : null
  if (!response.ok) {
    const fieldError = data?.fieldErrors ? Object.values(data.fieldErrors).join(', ') : ''
    throw new Error(data?.message || fieldError || data?.error || 'Request failed')
  }
  return data
}

function App() {
  const [menu, setMenu] = useState([])
  const [cart, setCart] = useState([])
  const [orders, setOrders] = useState([])
  const [adminOrders, setAdminOrders] = useState([])
  const [inventory, setInventory] = useState([])
  const [lastOrder, setLastOrder] = useState(null)
  const [copiedToken, setCopiedToken] = useState('')
  const [pickupCode, setPickupCode] = useState('')
  const [pickupOrder, setPickupOrder] = useState(null)
  const [newItem, setNewItem] = useState({ name: '', description: '', price: '', category: 'VEG', available: true, menuDate: localDateIso(), initialQuantity: '0', imageUrl: '' })
  const [user, setUser] = useState(() => JSON.parse(localStorage.getItem('campusbite_user') || 'null'))
  const [screen, setScreen] = useState(() => user ? (user.role === 'ADMIN' ? 'admin' : 'menu') : 'role-select')
  const [authMode, setAuthMode] = useState('login')
  const [loginRole, setLoginRole] = useState(null)
  const [auth, setAuth] = useState({ name: '', email: '', password: '' })
  const [pickupTime, setPickupTime] = useState('')
  const [notice, setNotice] = useState('')
  const [menuFilter, setMenuFilter] = useState('ALL')
  const [menuSearch, setMenuSearch] = useState('')
  const [adminOrderView, setAdminOrderView] = useState('today')
  const [adminOrderStatus, setAdminOrderStatus] = useState('ALL')
  const [adminSection, setAdminSection] = useState('overview')
  const [editingMenuId, setEditingMenuId] = useState(null)
  const [lastAdminRefresh, setLastAdminRefresh] = useState(null)
  const [readyAlert, setReadyAlert] = useState(null)
  const [selectedPickupId, setSelectedPickupId] = useState(null)
  const prevOrderStatusesRef = useRef({})
  const [stockDrafts, setStockDrafts] = useState({})
  const total = useMemo(() => cart.reduce((sum, item) => sum + Number(item.price) * item.quantity, 0), [cart])
  const visibleMenu = useMemo(() => menu.filter(item => (menuFilter === 'ALL' || item.category === menuFilter) && `${item.name} ${item.description || ''}`.toLowerCase().includes(menuSearch.toLowerCase())), [menu, menuFilter, menuSearch])
  const todayAdminOrders = useMemo(() => adminOrders
    .filter(isTodayOrder)
    .sort((a, b) => Number(b.id) - Number(a.id)), [adminOrders])
  const olderAdminOrders = useMemo(() => adminOrders
    .filter(order => !isTodayOrder(order))
    .sort((a, b) => Number(b.id) - Number(a.id)), [adminOrders])
  const baseAdminOrders = adminOrderView === 'today' ? todayAdminOrders : olderAdminOrders
  const visibleAdminOrders = useMemo(() => adminOrderStatus === 'ALL'
    ? baseAdminOrders
    : baseAdminOrders.filter(order => order.status === adminOrderStatus), [baseAdminOrders, adminOrderStatus])
  const activePickups = useMemo(() => orders
    .filter(order => !['PICKED_UP', 'CANCELLED'].includes(order.status))
    .sort((a, b) => Number(b.id) - Number(a.id)), [orders])
  const activePickup = useMemo(() => activePickups.find(order => Number(order.id) === Number(selectedPickupId)) || activePickups[0] || null, [activePickups, selectedPickupId])
  function foodImage(item) {
    if (item?.imageUrl && item.imageUrl.trim()) return item.imageUrl
    return guessDishImage(item?.name, item?.category)
  }

  useEffect(() => { loadMenu() }, [])
  useEffect(() => { if (user) loadOrders() }, [user])
  useEffect(() => {
    if (user?.role !== 'STUDENT') return
    const timer = window.setInterval(loadOrders, 10000)
    return () => window.clearInterval(timer)
  }, [user])
  useEffect(() => { if (user?.role === 'ADMIN') loadAdmin() }, [user])
  useEffect(() => {
    if (user?.role !== 'ADMIN' || screen !== 'admin') return
    const timer = window.setInterval(loadAdmin, 15000)
    return () => window.clearInterval(timer)
  }, [user, screen])

  async function loadMenu() {
    try { setMenu(await request(`/api/menu?date=${localDateIso()}`)) }
    catch (e) { setNotice(e.message) }
  }
  async function loadOrders() {
    try {
      const latest = await request('/api/orders')
      const prev = prevOrderStatusesRef.current
      const hadHistory = Object.keys(prev).length > 0
      const newlyReady = hadHistory
        ? latest.find(order => order.status === 'READY' && prev[order.id] && prev[order.id] !== 'READY')
        : null
      const nextMap = {}
      latest.forEach(order => { nextMap[order.id] = order.status })
      prevOrderStatusesRef.current = nextMap
      setOrders(latest)
      if (newlyReady) {
        setReadyAlert(newlyReady)
        playReadyChime()
        if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
          new Notification('CampusBite — Order Ready!', {
            body: `Order #${newlyReady.id} is ready for pickup. Token: ${newlyReady.digitalToken}`
          })
        }
      }
    } catch (e) { setNotice(e.message) }
  }
  async function loadAdmin() {
    const [ordersResult, inventoryResult] = await Promise.allSettled([
      request('/api/orders/admin'),
      request(`/api/inventory?date=${localDateIso()}`)
    ])
    if (ordersResult.status === 'fulfilled') setAdminOrders(ordersResult.value)
    if (inventoryResult.status === 'fulfilled') {
      setInventory(inventoryResult.value)
      const drafts = {}
      inventoryResult.value.forEach(entry => { drafts[entry.menuItemId] = String(entry.quantityAvailable) })
      setStockDrafts(drafts)
    }
    if (ordersResult.status === 'fulfilled' || inventoryResult.status === 'fulfilled') {
      setLastAdminRefresh(new Date())
    }
    const failure = [ordersResult, inventoryResult].find(result => result.status === 'rejected')
    if (failure) setNotice(failure.reason.message)
  }
  function add(item) {
    const maxStock = typeof item.quantityAvailable === 'number' ? item.quantityAvailable : Infinity
    if (maxStock <= 0) {
      setNotice(`${item.name} is currently out of stock.`)
      return
    }
    setCart(old => {
      const existing = old.find(x => x.id === item.id)
      if (existing && existing.quantity >= maxStock) {
        setNotice(`Only ${maxStock} ${item.name} available today.`)
        return old
      }
      return existing
        ? old.map(x => x.id === item.id ? { ...x, quantity: x.quantity + 1 } : x)
        : [...old, { ...item, quantity: 1 }]
    })
  }
  function change(id, delta) {
    const menuItem = menu.find(m => m.id === id)
    const maxStock = typeof menuItem?.quantityAvailable === 'number' ? menuItem.quantityAvailable : Infinity
    setCart(old => old.map(x => {
      if (x.id !== id) return x
      const nextQty = x.quantity + delta
      if (delta > 0 && nextQty > maxStock) {
        setNotice(`Only ${maxStock} ${x.name} available today.`)
        return x
      }
      return { ...x, quantity: nextQty }
    }).filter(x => x.quantity > 0))
  }
  async function cancelStudentOrder(order) {
    if (!window.confirm(`Cancel order #${order.id}?`)) return
    try {
      await request(`/api/orders/${order.id}`, { method: 'DELETE' })
      setNotice(`Order #${order.id} cancelled.`)
      await Promise.all([loadOrders(), loadMenu()])
    } catch (e) { setNotice(e.message) }
  }
  async function submitAuth(event) {
    event.preventDefault(); setNotice('')
    try {
      const data = await request(`/api/auth/${authMode}`, { method: 'POST', body: JSON.stringify(auth) })
      if (authMode === 'login' && loginRole && data.role !== loginRole) throw new Error(`This account is not a ${loginRole.toLowerCase()} account.`)
      localStorage.setItem('campusbite_token', data.token); localStorage.setItem('campusbite_user', JSON.stringify(data)); setUser(data); setScreen(data.role === 'ADMIN' ? 'admin' : 'menu')
    } catch (e) { setNotice(e.message) }
  }
  async function checkout(event) {
    event.preventDefault(); setNotice('')
    try {
      const order = await request('/api/orders', { method: 'POST', body: JSON.stringify({ items: cart.map(x => ({ menuItemId: x.id, quantity: x.quantity })), pickupTime }) })
      setLastOrder(order); setSelectedPickupId(order.id); setCart([]); setPickupTime(''); await Promise.all([loadOrders(), loadMenu()]); setScreen('confirmation')
    } catch (e) { setNotice(e.message) }
  }
  function resetDishForm() {
    setEditingMenuId(null)
    setNewItem({ name: '', description: '', price: '', category: 'VEG', available: true, menuDate: localDateIso(), initialQuantity: '0', imageUrl: '' })
  }
  function startEditMenuItem(item) {
    setEditingMenuId(item.id)
    setNewItem({
      name: item.name || '',
      description: item.description || '',
      price: String(item.price ?? ''),
      category: item.category || 'VEG',
      available: Boolean(item.available),
      menuDate: item.menuDate || localDateIso(),
      initialQuantity: '0',
      imageUrl: item.imageUrl || ''
    })
    setAdminSection('add-menu')
    setNotice('')
  }
  async function saveMenuItem(event) {
    event.preventDefault()
    const payload = {
      name: newItem.name.trim(),
      description: newItem.description.trim(),
      price: Number(newItem.price),
      category: newItem.category,
      available: Boolean(newItem.available),
      menuDate: newItem.menuDate || localDateIso(),
      initialQuantity: editingMenuId ? undefined : Number(newItem.initialQuantity),
      imageUrl: newItem.imageUrl.trim() || guessDishImage(newItem.name, newItem.category)
    }
    try {
      if (editingMenuId) {
        await request(`/api/menu/${editingMenuId}`, { method: 'PUT', body: JSON.stringify(payload) })
        setNotice(`Updated ${payload.name}.`)
      } else {
        await request('/api/menu', { method: 'POST', body: JSON.stringify(payload) })
        setNotice('New menu item and starting stock added.')
      }
      resetDishForm()
      await Promise.all([loadMenu(), loadAdmin()])
      setAdminSection('overview')
    } catch (e) { setNotice(e.message) }
  }
  async function toggleMenuAvailability(item) {
    try {
      await request(`/api/menu/${item.id}`, {
        method: 'PUT',
        body: JSON.stringify({
          name: item.name,
          description: item.description || '',
          price: Number(item.price),
          category: item.category,
          available: !item.available,
          menuDate: item.menuDate || localDateIso(),
          imageUrl: item.imageUrl || null
        })
      })
      setNotice(`${item.name} marked as ${!item.available ? 'Available' : 'Sold out'}.`)
      await Promise.all([loadMenu(), loadAdmin()])
    } catch (e) { setNotice(e.message) }
  }
  async function cancelAdminOrder(order) {
    if (!window.confirm(`Cancel order #${order.id} and restore its stock?`)) return
    try {
      await request(`/api/orders/${order.id}`, { method: 'DELETE' })
      setNotice(`Order #${order.id} cancelled and stock restored.`)
      await loadAdmin()
    } catch (e) { setNotice(e.message) }
  }
  async function handleDishPhotoUpload(event) {
    const file = event.target.files?.[0]
    if (!file) return
    try {
      const dataUrl = await readResizedImage(file)
      setNewItem(prev => ({ ...prev, imageUrl: dataUrl }))
      setNotice('Photo loaded and ready to save.')
    } catch (e) { setNotice(e.message) }
    event.target.value = ''
  }
  async function updateInventory(item, quantity) {
    const parsed = Number(quantity)
    if (Number.isNaN(parsed) || parsed < 0) { setNotice('Please enter a valid stock quantity (0 or more).'); return }
    try {
      await request('/api/inventory', { method: 'PUT', body: JSON.stringify({ menuItemId: item.menuItemId, quantityAvailable: parsed, date: item.date || localDateIso() }) })
      setNotice(`Stock updated for ${item.menuItemName}.`)
      await loadAdmin()
    } catch (e) { setNotice(e.message) }
  }
  async function updateStatus(order, status) {
    try {
      await request(`/api/orders/${order.id}/status?status=${status}`, { method: 'PATCH' })
      setNotice(status === 'READY'
        ? `Order #${order.id} marked READY — the student will be notified automatically.`
        : `Order #${order.id} updated to ${status.replace('_', ' ')}.`)
      await loadAdmin()
    } catch (e) { setNotice(e.message) }
  }
  async function copyPickupToken(token) {
    try {
      await navigator.clipboard.writeText(token)
      setCopiedToken(token)
      window.setTimeout(() => setCopiedToken(''), 1800)
    } catch { setNotice('Could not copy the token. Select and copy it manually.') }
  }
  async function lookupPickupToken(event) {
    event.preventDefault(); setNotice(''); setPickupOrder(null)
    try { setPickupOrder(await request(`/api/orders/token/${encodeURIComponent(pickupCode.trim().toUpperCase())}`)) }
    catch (e) { setNotice(e.message) }
  }
  async function redeemPickupToken() {
    if (!pickupOrder) return
    try {
      const updated = await request(`/api/orders/token/${encodeURIComponent(pickupOrder.digitalToken)}/pickup`, { method: 'POST' })
      setPickupOrder(updated); setNotice('Pickup confirmed. This token has now been used.'); await loadAdmin()
    } catch (e) { setNotice(e.message) }
  }
  async function deleteMenuItem(item) {
    if (!window.confirm(`Delete ${item.name} from the menu?`)) return
    try { await request(`/api/menu/${item.id}`, { method: 'DELETE' }); setNotice('Menu item deleted.'); await Promise.all([loadMenu(), loadAdmin()]) } catch (e) { setNotice(e.message) }
  }
  function logout() { localStorage.removeItem('campusbite_token'); localStorage.removeItem('campusbite_user'); prevOrderStatusesRef.current = {}; setReadyAlert(null); setUser(null); setOrders([]); setAdminOrders([]); setLoginRole(null); setAuthMode('login'); setScreen('role-select') }

  const isAdminLogin = authMode === 'login' && loginRole === 'ADMIN'
  const isAuthScreen = !user && (screen === 'role-select' || screen === 'auth')
  const isAdminDashboard = user?.role === 'ADMIN' && screen === 'admin'
  const isStudentDashboard = user?.role === 'STUDENT'
  return <div className={`app ${isAuthScreen ? 'auth-app' : ''} ${isAdminDashboard ? 'admin-app' : ''} ${isStudentDashboard ? 'student-app' : ''}`}>
    <header className="topbar"><div className="brand"><span className="brand-mark">✦</span><span>Campus<span>Bite</span></span></div><nav><button className={screen === 'menu' ? 'active' : ''} onClick={() => setScreen('menu')}>Today’s menu</button>{user && <button className={screen === 'orders' ? 'active' : ''} onClick={() => setScreen('orders')}>My orders</button>}</nav><div className="account">{user ? <><span>Hi, {user.name}</span><button className="ghost" onClick={logout}>Log out</button></> : <button className="primary small" onClick={() => setScreen('auth')}>Sign in</button>}<button className="cart-button" onClick={() => setScreen('cart')}>Cart <b>{cart.reduce((n, x) => n + x.quantity, 0)}</b></button></div></header>
    <main>{user?.role === 'ADMIN' && <><button className="admin-launch" onClick={() => setScreen('admin')}>Admin dashboard</button><button className="admin-exit" onClick={logout}>Sign out</button></>}
      {screen === 'admin' && user?.role === 'ADMIN' && <section className="admin-menu-list"><div className="section-head"><div><p className="eyebrow">MENU CATALOG</p><h2>Full menu list</h2></div><span className="pill">{menu.length} items today</span></div><div className="admin-menu-grid">{menu.map(item => <article className="admin-menu-card" key={item.id}><img src={foodImage(item)} alt={item.name} style={{ width: '100%', height: '140px', objectFit: 'cover', borderRadius: '10px', marginBottom: '0.75rem' }} /><div><span className="category">{item.category.replace('_', ' ')}</span><h3>{item.name}</h3><p>{item.description || 'No description added.'}</p></div><div className="admin-menu-meta" style={{ flexWrap: 'wrap', gap: '0.45rem' }}><strong>₹{Number(item.price).toFixed(2)}</strong><button type="button" className={item.available ? 'available' : 'unavailable'} onClick={() => toggleMenuAvailability(item)} style={{ border: 'none', cursor: 'pointer', font: 'inherit' }} title="Click to toggle availability">{item.available ? 'Available' : 'Sold out'}</button><button type="button" className="ghost small" onClick={() => startEditMenuItem(item)}>Edit</button><button type="button" className="delete-link" onClick={() => deleteMenuItem(item)}>Delete</button></div></article>)}{!menu.length && <div className="empty">No menu items found for today.</div>}</div></section>}
      {screen === 'admin' && user?.role === 'ADMIN' && <section className="admin-overview"><div><p className="eyebrow">TODAY AT A GLANCE</p><h1>Good morning, {user.name.split(' ')[0]}</h1><p>Keep the cafeteria moving with a quick view of today’s activity.</p></div><div className="admin-stats"><div><strong>{menu.length}</strong><span>Menu items</span></div><div><strong>{inventory.reduce((sum, item) => sum + item.quantityAvailable, 0)}</strong><span>Units in stock</span></div><div><strong>{todayAdminOrders.filter(order => !['PICKED_UP','CANCELLED'].includes(order.status)).length}</strong><span>Active orders today</span></div></div></section>}
      {screen === 'role-select' && <>
        <section className="role-select panel student-entry">
          <div className="student-entry-brand">
            <span className="eyebrow">CAMPUS CAFETERIA</span>
            <h1>Skip the queue.<br />Order fresh.</h1>
            <p className="hero-copy">Pre-order your meals in seconds, track live kitchen progress, and pick up with a one-time token.</p>
            <ul className="student-perks">
              <li><span>✓</span> Instant pickup token</li>
              <li><span>✓</span> Live order-ready alerts</li>
              <li><span>✓</span> Real-time menu & stock</li>
            </ul>
          </div>
          <div className="student-entry-form">
            <div className="auth-tabs" role="tablist" aria-label="Student authentication">
              <button
                type="button"
                role="tab"
                aria-selected={authMode === 'login'}
                className={authMode === 'login' ? 'active' : ''}
                onClick={() => { setLoginRole('STUDENT'); setAuthMode('login'); setNotice('') }}
              >
                Student Sign In
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={authMode === 'register'}
                className={authMode === 'register' ? 'active' : ''}
                onClick={() => { setLoginRole('STUDENT'); setAuthMode('register'); setNotice('') }}
              >
                Create Account
              </button>
            </div>
            <h2>{authMode === 'login' ? 'Welcome back' : 'Join CampusBite'}</h2>
            <p className="auth-sub">{authMode === 'login' ? 'Sign in with your campus email to place an order.' : 'Create your free student account in seconds.'}</p>
            <form onSubmit={(e) => { setLoginRole('STUDENT'); submitAuth(e) }}>
              {authMode === 'register' && (
                <label>Full name
                  <input required autoComplete="name" placeholder="Enter your full name" value={auth.name} onChange={e => setAuth({ ...auth, name: e.target.value })} />
                </label>
              )}
              <label>Email
                <input required type="email" autoComplete="email" placeholder="student@campus.edu" value={auth.email} onChange={e => setAuth({ ...auth, email: e.target.value })} />
              </label>
              <label>Password
                <input required minLength={6} type="password" autoComplete={authMode === 'login' ? 'current-password' : 'new-password'} placeholder={authMode === 'register' ? 'At least 6 characters' : 'Enter your password'} value={auth.password} onChange={e => setAuth({ ...auth, password: e.target.value })} />
              </label>
              <button className="primary">{authMode === 'login' ? 'Sign in as Student' : 'Create Student Account'}</button>
            </form>
            <button type="button" className="link" onClick={() => setScreen('menu')}>Browse today’s menu first →</button>
          </div>
        </section>
        <button
          type="button"
          className="staff-access-link"
          onClick={() => { setLoginRole('ADMIN'); setAuthMode('login'); setAuth({ name: '', email: 'admin', password: '1234' }); setNotice(''); setScreen('auth') }}
        >
          Staff / Admin login
        </button>
      </>}
      {screen === 'admin' && user?.role === 'ADMIN' && <section className="panel admin-panel"><div className="section-head" style={{ flexWrap: 'wrap', gap: '0.75rem' }}><div><p className="eyebrow">CAFETERIA OPERATIONS{lastAdminRefresh ? ` · UPDATED ${lastAdminRefresh.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}` : ''}</p><h2>Admin dashboard</h2></div><div className="menu-filters" style={{ alignItems: 'center' }}><button type="button" onClick={() => Promise.all([loadMenu(), loadAdmin()])} title="Refresh orders and stock">↻ Refresh</button><button type="button" className={adminSection === 'overview' ? 'selected' : ''} onClick={() => { resetDishForm(); setAdminSection('overview') }}>Daily stock & orders</button><button type="button" className={adminSection === 'add-menu' ? 'selected' : ''} onClick={() => { if (adminSection !== 'add-menu') resetDishForm(); setAdminSection('add-menu') }}>{editingMenuId ? 'Edit menu item' : '+ Add new menu item'}</button></div></div>{adminSection === 'add-menu' ? <form className="checkout" onSubmit={saveMenuItem}><h3>{editingMenuId ? `Edit dish: ${newItem.name || ''}` : 'Add a new menu item'}</h3><p className="hero-copy">{editingMenuId ? 'Update the dish details, availability, or photo below.' : 'The 5 default dishes are loaded automatically each day. Use this section whenever you want to add an extra dish.'}</p><label>Dish name<input required value={newItem.name} onChange={e => setNewItem({ ...newItem, name: e.target.value })} placeholder="e.g. Beef Fry or Lime Juice" /></label><label>Description<input value={newItem.description} onChange={e => setNewItem({ ...newItem, description: e.target.value })} placeholder="Short description for students" /></label><label>Price (₹)<input required type="number" min="0.01" step="0.01" value={newItem.price} onChange={e => setNewItem({ ...newItem, price: e.target.value })} /></label><label>Category<select value={newItem.category} onChange={e => setNewItem({ ...newItem, category: e.target.value })}><option value="VEG">VEG</option><option value="NON_VEG">NON VEG</option><option value="BEVERAGE">BEVERAGE</option><option value="SNACK">SNACK</option></select></label><label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}><input type="checkbox" checked={Boolean(newItem.available)} onChange={e => setNewItem({ ...newItem, available: e.target.checked })} style={{ width: 'auto' }} /><span>Available for students to order</span></label>{!editingMenuId && <label>Starting stock for today<input required type="number" min="0" step="1" value={newItem.initialQuantity} onChange={e => setNewItem({ ...newItem, initialQuantity: e.target.value })} /></label>}<div><span style={{ display: 'block', fontWeight: 600, marginBottom: '0.4rem' }}>Dish photo (auto-matched, choose preset, upload, or paste URL)</span><div style={{ display: 'flex', gap: '1rem', alignItems: 'center', marginBottom: '0.75rem', flexWrap: 'wrap' }}><img src={newItem.imageUrl.trim() || guessDishImage(newItem.name, newItem.category)} alt="Dish preview" style={{ width: '110px', height: '82px', objectFit: 'cover', borderRadius: '10px', border: '1px solid rgba(0,0,0,0.12)' }} /><div style={{ flex: 1, minWidth: '220px', display: 'grid', gap: '0.5rem' }}><input type="file" accept="image/*" onChange={handleDishPhotoUpload} aria-label="Upload dish photo" /><input type="text" value={newItem.imageUrl} onChange={e => setNewItem({ ...newItem, imageUrl: e.target.value })} placeholder="Or paste image URL (https://... or /images/...)" /></div></div><div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(92px, 1fr))', gap: '0.5rem', marginBottom: '0.5rem' }}>{DISH_PHOTO_PRESETS.map(preset => { const selected = (newItem.imageUrl.trim() || guessDishImage(newItem.name, newItem.category)) === preset.url; return <button type="button" key={preset.url} onClick={() => setNewItem(prev => ({ ...prev, imageUrl: preset.url }))} style={{ padding: '0.25rem', borderRadius: '8px', border: selected ? '2px solid #0f766e' : '1px solid rgba(0,0,0,0.12)', background: '#fff', cursor: 'pointer', textAlign: 'center' }}><img src={preset.url} alt={preset.label} style={{ width: '100%', height: '54px', objectFit: 'cover', borderRadius: '6px', display: 'block' }} /><small style={{ display: 'block', marginTop: '0.2rem', fontSize: '0.72rem' }}>{preset.label}</small></button> })}</div></div><div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}><button className="primary">{editingMenuId ? 'Save changes' : 'Add menu item'}</button>{editingMenuId && <button type="button" className="ghost" onClick={() => { resetDishForm(); setAdminSection('overview') }}>Cancel</button>}</div></form> : <><div><h3>Today’s inventory (update daily stock)</h3>{menu.length ? menu.map(menuItem => { const item = inventory.find(entry => Number(entry.menuItemId) === Number(menuItem.id)) || { menuItemId: menuItem.id, menuItemName: menuItem.name, quantityAvailable: 0, date: menuItem.menuDate || localDateIso() }; const draft = stockDrafts[item.menuItemId] ?? String(item.quantityAvailable); return <div className="admin-row" key={item.menuItemId}><div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}><img src={foodImage(menuItem)} alt={item.menuItemName} style={{ width: '48px', height: '48px', objectFit: 'cover', borderRadius: '8px' }} /><div><strong>{item.menuItemName}</strong><br /><small>₹{Number(menuItem.price).toFixed(2)} · {menuItem.category.replace('_', ' ')} · {menuItem.available ? 'Available' : 'Sold out'}</small></div></div><div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}><input aria-label={`Stock for ${item.menuItemName}`} type="number" min="0" value={draft} onChange={e => setStockDrafts(prev => ({ ...prev, [item.menuItemId]: e.target.value }))} style={{ width: '80px' }} /><button type="button" className="primary small" onClick={() => updateInventory(item, draft)}>Save</button><button type="button" className="ghost small" onClick={() => startEditMenuItem(menuItem)}>Edit</button><button type="button" className="delete-link" onClick={() => deleteMenuItem(menuItem)}>Delete</button></div></div> }) : <div className="empty">No menu items available to manage stock.</div>}</div><h3>Verify a pickup</h3><form className="pickup-lookup" onSubmit={lookupPickupToken}><label htmlFor="pickup-token-input">Student pickup token<input id="pickup-token-input" value={pickupCode} onChange={e => setPickupCode(e.target.value.toUpperCase())} placeholder="Enter 10-character token" maxLength={10} required /></label><button className="primary">Find order</button></form>{pickupOrder && <div className="pickup-result"><div><span className="order-id">Order #{pickupOrder.id}{pickupOrder.customerName ? ` · ${pickupOrder.customerName}` : ''}</span><span className={`status ${String(pickupOrder.status).toLowerCase()}`}>{pickupOrder.status}</span></div><p>{pickupOrder.items?.map(item => `${item.menuItemName} ×${item.quantity}`).join(', ')}</p><strong>₹{Number(pickupOrder.totalAmount).toFixed(2)}</strong>{pickupOrder.status === 'READY' ? <button className="primary" onClick={redeemPickupToken}>Confirm pickup and use token</button> : <small>{pickupOrder.status === 'PICKED_UP' ? 'This token has already been redeemed.' : 'Pickup can be confirmed once the order status is READY.'}</small>}</div>}<div className="section-head" style={{ marginTop: '1.5rem', flexWrap: 'wrap', gap: '0.5rem' }}><div><h3>{adminOrderView === 'today' ? 'Today’s orders' : 'Older orders'}</h3></div><div className="menu-filters"><button type="button" className={adminOrderView === 'today' ? 'selected' : ''} onClick={() => setAdminOrderView('today')}>Today ({todayAdminOrders.length})</button><button type="button" className={adminOrderView === 'older' ? 'selected' : ''} onClick={() => setAdminOrderView('older')}>Older orders ({olderAdminOrders.length})</button></div></div><div className="menu-filters" style={{ marginBottom: '0.75rem', flexWrap: 'wrap' }}>{['ALL', 'PLACED', 'CONFIRMED', 'PREPARING', 'READY', 'PICKED_UP', 'CANCELLED'].map(st => <button type="button" key={st} className={adminOrderStatus === st ? 'selected' : ''} onClick={() => setAdminOrderStatus(st)}>{st === 'ALL' ? `All (${baseAdminOrders.length})` : `${st.replace('_', ' ')} (${baseAdminOrders.filter(o => o.status === st).length})`}</button>)}</div><div className="orders">{visibleAdminOrders.map(order => <div className="admin-row" key={order.id} style={{ alignItems: 'flex-start', gap: '0.75rem', flexWrap: 'wrap' }}><div style={{ flex: 1, minWidth: '220px' }}><div><strong>#{order.id} · {order.digitalToken}</strong>{order.customerName ? ` · ${order.customerName}` : ''}{adminOrderView === 'older' && formatOrderDate(order) ? ` · ${formatOrderDate(order)}` : ''}</div><small style={{ display: 'block', marginTop: '0.25rem' }}>{order.items?.length ? order.items.map(item => `${item.menuItemName} ×${item.quantity}`).join(', ') : 'No items listed'}</small><small style={{ display: 'block', opacity: 0.78 }}>{order.pickupTime ? `Pickup: ${new Date(order.pickupTime).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })}` : 'Pickup time not set'}</small></div><div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>{ADMIN_NEXT_ACTION[order.status] && <button type="button" className="primary small" onClick={() => updateStatus(order, ADMIN_NEXT_ACTION[order.status].status)}>{ADMIN_NEXT_ACTION[order.status].label}</button>}<select value={order.status} onChange={e => updateStatus(order, e.target.value)}>{[order.status, ...(ADMIN_ORDER_STEPS[order.status] || [])].map(status => <option key={status}>{status}</option>)}</select><strong>₹{Number(order.totalAmount).toFixed(2)}</strong>{!['PICKED_UP', 'CANCELLED'].includes(order.status) && <button type="button" className="delete-link" onClick={() => cancelAdminOrder(order)}>Cancel</button>}</div></div>)}{!visibleAdminOrders.length && <div className="empty">{adminOrderStatus !== 'ALL' ? `No ${adminOrderStatus.replace('_', ' ').toLowerCase()} orders here.` : adminOrderView === 'today' ? 'No orders placed today yet.' : 'No older orders found.'}</div>}</div></>}</section>}
      {readyAlert && user?.role === 'STUDENT' && <div className="notice" style={{ background: '#e3f7ec', borderColor: '#78c9a1', color: '#145238', fontWeight: 600 }}><span>Order #{readyAlert.id} is READY for pickup! Show token <code>{readyAlert.digitalToken}</code> at the counter.</span><button type="button" onClick={() => setReadyAlert(null)}>×</button></div>}
      {notice && <div className="notice">{notice}<button onClick={() => setNotice('')}>×</button></div>}
      {screen === 'menu' && <>{user?.role === 'STUDENT' && <section className="student-welcome"><div><p className="eyebrow">CAMPUS CAFETERIA · {new Date().toLocaleDateString(undefined, { weekday: 'long', month: 'short', day: 'numeric' })}</p><h1>Hi {user.name.split(' ')[0]}, what sounds good?</h1><p>Order ahead, skip the queue, and pick up when it suits you.</p></div><div className="student-summary"><button onClick={() => setScreen('orders')}><strong>{orders.length}</strong><span>Your orders</span></button><button onClick={() => setScreen('cart')}><strong>{cart.reduce((count, item) => count + item.quantity, 0)}</strong><span>In your cart</span></button></div></section>}{user?.role === 'STUDENT' && <section className="dashboard-pickup"><div className="dashboard-pickup-header"><div><p className="eyebrow">LIVE ORDER PASS</p><h2>{activePickup ? 'Your pickup token' : 'Your next pickup'}</h2></div><div className="dashboard-pickup-controls">{activePickup && <span className={`status ${String(activePickup.status).toLowerCase()}`}>{activePickup.status.replace('_', ' ')}</span>}<button type="button" className="pickup-refresh" onClick={loadOrders} aria-label="Refresh order status">↻ Refresh</button></div></div>{activePickups.length > 1 && <div className="menu-filters" style={{ marginBottom: '14px' }}>{activePickups.map(order => <button type="button" key={order.id} className={activePickup?.id === order.id ? 'selected' : ''} onClick={() => setSelectedPickupId(order.id)}>#{order.id} · {order.status.replace('_', ' ')}</button>)}</div>}{activePickup ? <><div className="dashboard-pickup-main"><div className="dashboard-token"><span>SHOW THIS CODE AT PICKUP</span><strong>{activePickup.digitalToken}</strong><button type="button" onClick={() => copyPickupToken(activePickup.digitalToken)}>{copiedToken === activePickup.digitalToken ? 'Copied ✓' : 'Copy token'}</button></div><div className="dashboard-order-details"><div><span>ORDER</span><strong>#{activePickup.id}</strong></div><div><span>PICKUP TIME</span><strong>{activePickup.pickupTime ? new Date(activePickup.pickupTime).toLocaleString(undefined, { weekday: 'short', hour: 'numeric', minute: '2-digit' }) : 'Not set'}</strong></div><div><span>YOUR ITEMS</span><strong>{activePickup.items?.map(item => `${item.menuItemName} ×${item.quantity}`).join(', ')}</strong></div></div></div><ol className="pickup-steps">{['PLACED', 'CONFIRMED', 'PREPARING', 'READY'].map((step, index) => <li key={step} className={index <= ['PLACED', 'CONFIRMED', 'PREPARING', 'READY'].indexOf(activePickup.status) ? 'done' : ''}><span>{index <= ['PLACED', 'CONFIRMED', 'PREPARING', 'READY'].indexOf(activePickup.status) ? '✓' : index + 1}</span><small>{step.replace('_', ' ')}</small></li>)}</ol><div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px', flexWrap: 'wrap', marginTop: '12px' }}><p className={`pickup-status-note ${activePickup.status === 'READY' ? 'is-ready' : ''}`} style={{ flex: 1, margin: 0 }}>{activePickup.status === 'READY' ? 'Your meal is READY! Show this token to cafeteria staff for pickup.' : activePickup.status === 'PREPARING' ? 'The kitchen is preparing your meal right now. We will alert you as soon as it is ready.' : activePickup.status === 'CONFIRMED' ? 'Your order is confirmed and queued for preparation.' : 'Order placed! Waiting for the cafeteria to confirm it.'}</p>{activePickup.status === 'PLACED' && <button type="button" className="delete-link" onClick={() => cancelStudentOrder(activePickup)}>Cancel order</button>}</div></> : <div className="pickup-empty-state"><span className="pickup-empty-icon">✳</span><div><strong>No active pickup yet</strong><p>Your token and order progress will appear here after you place an order.</p></div><button type="button" onClick={() => document.getElementById('menu')?.scrollIntoView({ behavior: 'smooth' })}>Browse today’s menu</button></div>}</section>}<section className="hero"><div><p className="eyebrow">FRESH FROM THE CAFETERIA</p><h1>Good food.<br/><em>Less waiting.</em></h1><p className="hero-copy">Pre-order your meal, choose a pickup time, and get back to your day.</p><button className="primary" onClick={() => document.getElementById('menu')?.scrollIntoView({ behavior: 'smooth' })}>Browse today’s menu ↓</button></div><div className="hero-card"><span>⌁</span><strong>Pickup token</strong><p>Get your unique token instantly when you place an order.</p></div></section><section id="menu" className="section student-menu"><div className="section-head"><div><p className="eyebrow">TODAY’S SELECTION</p><h2>Find your favorite</h2></div><span className="pill">{menu.length} items</span></div><div className="menu-tools"><input aria-label="Search menu" placeholder="Search meals…" value={menuSearch} onChange={e => setMenuSearch(e.target.value)} /><div className="menu-filters">{['ALL','VEG','NON_VEG','BEVERAGE','SNACK'].map(category => <button key={category} className={menuFilter === category ? 'selected' : ''} onClick={() => setMenuFilter(category)}>{category === 'ALL' ? 'All items' : category.replace('_',' ')}</button>)}</div></div><div className="menu-grid">{visibleMenu.map(item => { const stock = typeof item.quantityAvailable === 'number' ? item.quantityAvailable : null; const outOfStock = !item.available || (stock !== null && stock <= 0); return <article className="food-card" key={item.id}><div className={`food-art ${String(item.category).toLowerCase()}`}><img src={foodImage(item)} alt={item.name} loading="lazy" /></div><div className="food-info"><div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}><span className="category">{item.category.replace('_',' ')}</span>{stock !== null && <span style={{ fontSize: '11px', fontWeight: 700, padding: '2px 8px', borderRadius: '999px', background: stock <= 0 ? '#feeae7' : stock <= 5 ? '#fff3d6' : '#e7f5ef', color: stock <= 0 ? '#b44337' : stock <= 5 ? '#91620c' : '#0e7c66' }}>{stock <= 0 ? 'Out of stock' : stock <= 5 ? `Only ${stock} left` : `${stock} left`}</span>}</div><h3>{item.name}</h3><p>{item.description || 'Prepared fresh by our cafeteria team.'}</p><div className="food-bottom"><strong>₹{Number(item.price).toFixed(2)}</strong><button className="add" disabled={outOfStock} onClick={() => add(item)}>{!item.available ? 'Unavailable' : stock !== null && stock <= 0 ? 'Out of stock' : '+ Add to cart'}</button></div></div></article> })}{!visibleMenu.length && <div className="empty">No meals match your search. Try another filter.</div>}</div></section></>}
      {screen === 'confirmation' && lastOrder && <section className="panel pickup-confirmation"><p className="eyebrow">ORDER PLACED</p><h2>Your order is in the queue</h2><p>Keep this pickup token ready. It becomes valid when the cafeteria marks your order as ready.</p><div className="pickup-ticket"><span>YOUR PICKUP TOKEN</span><code>{lastOrder.digitalToken}</code><div><span>Order #{lastOrder.id}</span><span className={`status ${String(lastOrder.status).toLowerCase()}`}>{lastOrder.status}</span></div></div><p className="pickup-hint">Show the token to cafeteria staff when your order is ready. The staff will verify and redeem it at pickup.</p><div className="pickup-actions"><button className="primary" onClick={() => setScreen('orders')}>View my orders</button><button className="ghost" onClick={() => setScreen('menu')}>Back to menu</button></div></section>}
      {screen === 'cart' && <section className="panel"><p className="eyebrow">YOUR ORDER</p><h2>Review your cart</h2>{cart.length ? <><div className="cart-list">{cart.map(x => <div className="cart-row" key={x.id}><div><strong>{x.name}</strong><small>₹{Number(x.price).toFixed(2)} each</small></div><div className="quantity"><button onClick={() => change(x.id, -1)}>−</button><span>{x.quantity}</span><button onClick={() => change(x.id, 1)}>+</button></div><strong>₹{(Number(x.price) * x.quantity).toFixed(2)}</strong></div>)}</div><form className="checkout" onSubmit={checkout}><label>Pickup time<input required type="datetime-local" value={pickupTime} onChange={e => setPickupTime(e.target.value)} /></label><div className="total"><span>Total</span><strong>₹{total.toFixed(2)}</strong></div><button className="primary" disabled={!user}>{user ? 'Place order' : 'Sign in to place order'}</button></form></> : <div className="empty">Your cart is empty. Add something delicious from the menu.</div>}</section>}
      {screen === 'orders' && <section className="panel"><p className="eyebrow">ORDER HISTORY</p><h2>Your orders</h2>{orders.length ? <div className="orders">{orders.map(o => <div className="order-card" key={o.id}><div><span className="order-id">Order #{o.id}</span><h3>{o.items?.map(i => `${i.menuItemName} ×${i.quantity}`).join(', ')}</h3><small>Pickup {new Date(o.pickupTime).toLocaleString()}</small></div><div className="order-right"><span className={`status ${String(o.status).toLowerCase()}`}>{o.status}</span><div className="order-token"><small>Pickup token</small><code>{o.digitalToken}</code><small>{o.status === 'READY' ? 'Show this to cafeteria staff' : o.status === 'PICKED_UP' ? 'Already used' : 'Use when your order is ready'}</small></div><b>₹{Number(o.totalAmount).toFixed(2)}</b>{o.status === 'PLACED' && <button type="button" className="delete-link" onClick={() => cancelStudentOrder(o)}>Cancel order</button>}</div></div>)}</div> : <div className="empty">You have not placed any orders yet.</div>}</section>}
      {screen === 'auth' && <section className="auth panel"><p className="eyebrow">{isAdminLogin ? 'STAFF ACCESS' : 'WELCOME TO CAMPUSBITE'}</p><h2>{isAdminLogin ? 'Admin sign in' : authMode === 'login' ? 'Student sign in' : 'Create your account'}</h2><form onSubmit={submitAuth}>{!isAdminLogin && authMode === 'register' && <label>Full name<input required autoComplete="name" placeholder="Enter your full name" value={auth.name} onChange={e => setAuth({ ...auth, name: e.target.value })} /></label>}<label>{isAdminLogin ? 'Username' : 'Email'}<input required type={isAdminLogin ? 'text' : 'email'} autoComplete={isAdminLogin ? 'username' : 'email'} value={auth.email} onChange={e => setAuth({ ...auth, email: e.target.value })} /></label><label>Password<input required minLength={isAdminLogin ? undefined : 6} type="password" autoComplete={authMode === 'login' ? 'current-password' : 'new-password'} value={auth.password} onChange={e => setAuth({ ...auth, password: e.target.value })} /></label><button className="primary">{authMode === 'login' ? 'Sign in' : 'Create account'}</button></form>{isAdminLogin ? <button type="button" className="link" onClick={() => { setLoginRole('STUDENT'); setAuthMode('login'); setAuth({ name: '', email: '', password: '' }); setNotice(''); setScreen('role-select') }}>← Back to Student login</button> : <button className="link" onClick={() => { setAuthMode(authMode === 'login' ? 'register' : 'login'); setAuth({ name: '', email: auth.email, password: '' }) }}>{authMode === 'login' ? 'Need an account? Register' : 'Already have an account? Sign in'}</button>}</section>}
    </main><footer>CampusBite · Campus cafeteria pre-order system</footer>
  </div>
}

createRoot(document.getElementById('root')).render(<App />)
