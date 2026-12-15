import React, { useEffect, useMemo, useState } from 'react'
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

const API = import.meta.env.VITE_API_URL || 'http://localhost:8080'
const ADMIN_ORDER_STEPS = { PLACED: ['CONFIRMED'], CONFIRMED: ['PREPARING'], PREPARING: ['READY'] }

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
  if (!response.ok) throw new Error(data?.message || 'Request failed')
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
  const [newItem, setNewItem] = useState({ name: '', description: '', price: '', category: 'VEG', available: true, menuDate: localDateIso(), initialQuantity: '0' })
  const [user, setUser] = useState(() => JSON.parse(localStorage.getItem('campusbite_user') || 'null'))
  const [screen, setScreen] = useState(() => user ? (user.role === 'ADMIN' ? 'admin' : 'menu') : 'role-select')
  const [authMode, setAuthMode] = useState('login')
  const [loginRole, setLoginRole] = useState(null)
  const [auth, setAuth] = useState({ name: '', email: '', password: '' })
  const [pickupTime, setPickupTime] = useState('')
  const [notice, setNotice] = useState('')
  const [menuFilter, setMenuFilter] = useState('ALL')
  const [menuSearch, setMenuSearch] = useState('')
  const total = useMemo(() => cart.reduce((sum, item) => sum + Number(item.price) * item.quantity, 0), [cart])
  const visibleMenu = useMemo(() => menu.filter(item => (menuFilter === 'ALL' || item.category === menuFilter) && `${item.name} ${item.description || ''}`.toLowerCase().includes(menuSearch.toLowerCase())), [menu, menuFilter, menuSearch])
  const activePickup = useMemo(() => orders
    .filter(order => !['PICKED_UP', 'CANCELLED'].includes(order.status))
    .sort((a, b) => Number(b.id) - Number(a.id))[0] || null, [orders])
  function foodImage(item) {
    const name = item.name.toLowerCase()
    if (name.includes('dosa')) return '/images/masala-dosa.jpg'
    if (name.includes('paneer') || name.includes('rice') || item.category === 'VEG') return '/images/paneer-rice-bowl.jpg'
    if (name.includes('lime') || name.includes('soda') || item.category === 'BEVERAGE') return '/images/fresh-lime-soda.jpg'
    return '/images/masala-dosa.jpg'
  }

  useEffect(() => { loadMenu() }, [])
  useEffect(() => { if (user) loadOrders() }, [user])
  useEffect(() => {
    if (user?.role !== 'STUDENT') return
    const timer = window.setInterval(loadOrders, 15000)
    return () => window.clearInterval(timer)
  }, [user])
  useEffect(() => { if (user?.role === 'ADMIN') loadAdmin() }, [user])

  async function loadMenu() {
    try { setMenu(await request(`/api/menu?date=${localDateIso()}`)) }
    catch (e) { setNotice(e.message) }
  }
  async function loadOrders() {
    try { setOrders(await request('/api/orders')) } catch (e) { setNotice(e.message) }
  }
  async function loadAdmin() {
    const [ordersResult, inventoryResult] = await Promise.allSettled([
      request('/api/orders/admin'),
      request(`/api/inventory?date=${localDateIso()}`)
    ])
    if (ordersResult.status === 'fulfilled') setAdminOrders(ordersResult.value)
    if (inventoryResult.status === 'fulfilled') setInventory(inventoryResult.value)
    const failure = [ordersResult, inventoryResult].find(result => result.status === 'rejected')
    if (failure) setNotice(failure.reason.message)
  }
  function add(item) {
    setCart(old => old.some(x => x.id === item.id) ? old.map(x => x.id === item.id ? { ...x, quantity: x.quantity + 1 } : x) : [...old, { ...item, quantity: 1 }])
  }
  function change(id, delta) {
    setCart(old => old.map(x => x.id === id ? { ...x, quantity: x.quantity + delta } : x).filter(x => x.quantity > 0))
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
      setLastOrder(order); setCart([]); setPickupTime(''); await loadOrders(); setScreen('confirmation')
    } catch (e) { setNotice(e.message) }
  }
  async function createMenuItem(event) {
    event.preventDefault()
    const category = { BREAKFAST: 'VEG', LUNCH: 'VEG', DESSERT: 'SNACK' }[newItem.category] || newItem.category
    try { await request('/api/menu', { method: 'POST', body: JSON.stringify({ ...newItem, category, price: Number(newItem.price), initialQuantity: Number(newItem.initialQuantity) }) }); setNotice('Menu item and starting inventory added.'); setNewItem({ ...newItem, name: '', description: '', price: '', initialQuantity: '0' }); await Promise.all([loadMenu(), loadAdmin()]) } catch (e) { setNotice(e.message) }
  }
  async function updateInventory(item, quantity) {
    try { await request('/api/inventory', { method: 'PUT', body: JSON.stringify({ menuItemId: item.menuItemId, quantityAvailable: Number(quantity), date: item.date }) }); setNotice('Inventory updated.'); await loadAdmin() } catch (e) { setNotice(e.message) }
  }
  async function updateStatus(order, status) {
    try { await request(`/api/orders/${order.id}/status?status=${status}`, { method: 'PATCH' }); await loadAdmin() } catch (e) { setNotice(e.message) }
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
    try { await request(`/api/menu/${item.id}`, { method: 'DELETE' }); setNotice('Menu item deleted.'); await loadMenu() } catch (e) { setNotice(e.message) }
  }
  function logout() { localStorage.removeItem('campusbite_token'); localStorage.removeItem('campusbite_user'); setUser(null); setOrders([]); setAdminOrders([]); setLoginRole(null); setAuthMode('login'); setScreen('role-select') }

  const isAuthScreen = !user && (screen === 'role-select' || screen === 'auth')
  const isAdminDashboard = user?.role === 'ADMIN' && screen === 'admin'
  const isStudentDashboard = user?.role === 'STUDENT'
  return <div className={`app ${isAuthScreen ? 'auth-app' : ''} ${isAdminDashboard ? 'admin-app' : ''} ${isStudentDashboard ? 'student-app' : ''}`}>
    <header className="topbar"><div className="brand"><span className="brand-mark">✦</span><span>Campus<span>Bite</span></span></div><nav><button className={screen === 'menu' ? 'active' : ''} onClick={() => setScreen('menu')}>Today’s menu</button>{user && <button className={screen === 'orders' ? 'active' : ''} onClick={() => setScreen('orders')}>My orders</button>}</nav><div className="account">{user ? <><span>Hi, {user.name}</span><button className="ghost" onClick={logout}>Log out</button></> : <button className="primary small" onClick={() => setScreen('auth')}>Sign in</button>}<button className="cart-button" onClick={() => setScreen('cart')}>Cart <b>{cart.reduce((n, x) => n + x.quantity, 0)}</b></button></div></header>
    <main>{user?.role === 'ADMIN' && <><button className="admin-launch" onClick={() => setScreen('admin')}>Admin dashboard</button><button className="admin-exit" onClick={logout}>Sign out</button></>}
      {screen === 'admin' && user?.role === 'ADMIN' && <section className="admin-menu-list"><div className="section-head"><div><p className="eyebrow">MENU CATALOG</p><h2>Full menu list</h2></div><span className="pill">{menu.length} items today</span></div><div className="admin-menu-grid">{menu.map(item => <article className="admin-menu-card" key={item.id}><div><span className="category">{item.category}</span><h3>{item.name}</h3><p>{item.description || 'No description added.'}</p></div><div className="admin-menu-meta"><strong>₹{Number(item.price).toFixed(2)}</strong><span className={item.available ? 'available' : 'unavailable'}>{item.available ? 'Available' : 'Unavailable'}</span><button className="delete-link" onClick={() => deleteMenuItem(item)}>Delete</button></div></article>)}{!menu.length && <div className="empty">No menu items found for today.</div>}</div></section>}
      {screen === 'admin' && user?.role === 'ADMIN' && <section className="admin-overview"><div><p className="eyebrow">TODAY AT A GLANCE</p><h1>Good morning, {user.name.split(' ')[0]}</h1><p>Keep the cafeteria moving with a quick view of today’s activity.</p></div><div className="admin-stats"><div><strong>{menu.length}</strong><span>Menu items</span></div><div><strong>{inventory.reduce((sum, item) => sum + item.quantityAvailable, 0)}</strong><span>Units in stock</span></div><div><strong>{adminOrders.filter(order => !['PICKED_UP','CANCELLED'].includes(order.status)).length}</strong><span>Active orders</span></div></div></section>}
      {screen === 'role-select' && <section className="role-select panel"><p className="eyebrow">WELCOME TO CAMPUSBITE</p><h1>How would you like to sign in?</h1><p className="hero-copy">Choose your account type to continue to the right dashboard.</p><div className="role-cards"><button className="role-card" onClick={() => { setLoginRole('ADMIN'); setAuthMode('login'); setScreen('auth') }}><span className="role-icon">⌘</span><strong>Admin login</strong><small>Manage menu, stock, and orders</small></button><button className="role-card" onClick={() => { setLoginRole('STUDENT'); setAuthMode('login'); setScreen('auth') }}><span className="role-icon">◉</span><strong>Student login</strong><small>Browse meals and place orders</small></button></div><button className="link" onClick={() => { setLoginRole('STUDENT'); setAuthMode('register'); setScreen('auth') }}>New student? Create an account</button></section>}
      {screen === 'admin' && user?.role === 'ADMIN' && <section className="panel admin-panel"><p className="eyebrow">CAFETERIA OPERATIONS</p><h2>Admin dashboard</h2><div className="admin-grid"><form className="checkout" onSubmit={createMenuItem}><h3>Add menu item</h3><label>Name<input required value={newItem.name} onChange={e => setNewItem({ ...newItem, name: e.target.value })} /></label><label>Description<input value={newItem.description} onChange={e => setNewItem({ ...newItem, description: e.target.value })} /></label><label>Price<input required type="number" min="0.01" step="0.01" value={newItem.price} onChange={e => setNewItem({ ...newItem, price: e.target.value })} /></label><label>Category<select value={newItem.category} onChange={e => setNewItem({ ...newItem, category: e.target.value })}><option>BREAKFAST</option><option>LUNCH</option><option>SNACK</option><option>DESSERT</option></select></label><label>Total quantity<input required type="number" min="0" step="1" value={newItem.initialQuantity} onChange={e => setNewItem({ ...newItem, initialQuantity: e.target.value })} /></label><button className="primary">Add to menu</button></form><div><h3>Today’s inventory</h3>{menu.length ? menu.map(menuItem => { const item = inventory.find(entry => Number(entry.menuItemId) === Number(menuItem.id)) || { menuItemId: menuItem.id, menuItemName: menuItem.name, quantityAvailable: 0, date: menuItem.menuDate || localDateIso() }; return <div className="admin-row" key={item.menuItemId}><span>{item.menuItemName}</span><input aria-label={`Stock for ${item.menuItemName}`} type="number" min="0" defaultValue={item.quantityAvailable} onBlur={e => updateInventory(item, e.target.value)} /></div> }) : <div className="empty">No menu items available to manage stock.</div>}</div></div><h3>Verify a pickup</h3><form className="pickup-lookup" onSubmit={lookupPickupToken}><label htmlFor="pickup-token-input">Student pickup token<input id="pickup-token-input" value={pickupCode} onChange={e => setPickupCode(e.target.value.toUpperCase())} placeholder="Enter 10-character token" maxLength={10} required /></label><button className="primary">Find order</button></form>{pickupOrder && <div className="pickup-result"><div><span className="order-id">Order #{pickupOrder.id}</span><span className={`status ${String(pickupOrder.status).toLowerCase()}`}>{pickupOrder.status}</span></div><p>{pickupOrder.items?.map(item => `${item.menuItemName} ×${item.quantity}`).join(', ')}</p><strong>₹{Number(pickupOrder.totalAmount).toFixed(2)}</strong>{pickupOrder.status === 'READY' ? <button className="primary" onClick={redeemPickupToken}>Confirm pickup and use token</button> : <small>{pickupOrder.status === 'PICKED_UP' ? 'This token has already been redeemed.' : 'Pickup can be confirmed once the order status is READY.'}</small>}</div>}<h3>Order queue</h3><div className="orders">{adminOrders.map(order => <div className="admin-row" key={order.id}><span>#{order.id} · {order.digitalToken}</span><select value={order.status} onChange={e => updateStatus(order, e.target.value)}>{[order.status, ...(ADMIN_ORDER_STEPS[order.status] || [])].map(status => <option key={status}>{status}</option>)}</select><strong>₹{Number(order.totalAmount).toFixed(2)}</strong></div>)}</div></section>}
      {notice && <div className="notice">{notice}<button onClick={() => setNotice('')}>×</button></div>}
      {screen === 'menu' && <>{user?.role === 'STUDENT' && <section className="student-welcome"><div><p className="eyebrow">CAMPUS CAFETERIA · {new Date().toLocaleDateString(undefined, { weekday: 'long', month: 'short', day: 'numeric' })}</p><h1>Hi {user.name.split(' ')[0]}, what sounds good?</h1><p>Order ahead, skip the queue, and pick up when it suits you.</p></div><div className="student-summary"><button onClick={() => setScreen('orders')}><strong>{orders.length}</strong><span>Your orders</span></button><button onClick={() => setScreen('cart')}><strong>{cart.reduce((count, item) => count + item.quantity, 0)}</strong><span>In your cart</span></button></div></section>}{user?.role === 'STUDENT' && <section className="dashboard-pickup"><div className="dashboard-pickup-header"><div><p className="eyebrow">LIVE ORDER PASS</p><h2>{activePickup ? 'Your pickup token' : 'Your next pickup'}</h2></div><div className="dashboard-pickup-controls">{activePickup && <span className={`status ${String(activePickup.status).toLowerCase()}`}>{activePickup.status.replace('_', ' ')}</span>}<button type="button" className="pickup-refresh" onClick={loadOrders} aria-label="Refresh order status">↻ Refresh</button></div></div>{activePickup ? <><div className="dashboard-pickup-main"><div className="dashboard-token"><span>SHOW THIS CODE AT PICKUP</span><strong>{activePickup.digitalToken}</strong><button type="button" onClick={() => copyPickupToken(activePickup.digitalToken)}>{copiedToken === activePickup.digitalToken ? 'Copied ✓' : 'Copy token'}</button></div><div className="dashboard-order-details"><div><span>ORDER</span><strong>#{activePickup.id}</strong></div><div><span>PICKUP TIME</span><strong>{activePickup.pickupTime ? new Date(activePickup.pickupTime).toLocaleString(undefined, { weekday: 'short', hour: 'numeric', minute: '2-digit' }) : 'Not set'}</strong></div><div><span>YOUR ITEMS</span><strong>{activePickup.items?.map(item => `${item.menuItemName} ×${item.quantity}`).join(', ')}</strong></div></div></div><ol className="pickup-steps">{['PLACED', 'CONFIRMED', 'PREPARING', 'READY'].map((step, index) => <li key={step} className={index <= ['PLACED', 'CONFIRMED', 'PREPARING', 'READY'].indexOf(activePickup.status) ? 'done' : ''}><span>{index <= ['PLACED', 'CONFIRMED', 'PREPARING', 'READY'].indexOf(activePickup.status) ? '✓' : index + 1}</span><small>{step.replace('_', ' ')}</small></li>)}</ol><p className={`pickup-status-note ${activePickup.status === 'READY' ? 'is-ready' : ''}`}>{activePickup.status === 'READY' ? 'Your meal is ready. Show this token to cafeteria staff for pickup.' : 'Your token will be checked by staff once your order is ready.'}</p></> : <div className="pickup-empty-state"><span className="pickup-empty-icon">✳</span><div><strong>No active pickup yet</strong><p>Your token and order progress will appear here after you place an order.</p></div><button type="button" onClick={() => document.getElementById('menu')?.scrollIntoView({ behavior: 'smooth' })}>Browse today’s menu</button></div>}</section>}<section className="hero"><div><p className="eyebrow">FRESH FROM THE CAFETERIA</p><h1>Good food.<br/><em>Less waiting.</em></h1><p className="hero-copy">Pre-order your meal, choose a pickup time, and get back to your day.</p><button className="primary" onClick={() => document.getElementById('menu')?.scrollIntoView({ behavior: 'smooth' })}>Browse today’s menu ↓</button></div><div className="hero-card"><span>⌁</span><strong>Pickup token</strong><p>Get your unique token instantly when you place an order.</p></div></section><section id="menu" className="section student-menu"><div className="section-head"><div><p className="eyebrow">TODAY’S SELECTION</p><h2>Find your favorite</h2></div><span className="pill">{menu.length} items</span></div><div className="menu-tools"><input aria-label="Search menu" placeholder="Search meals…" value={menuSearch} onChange={e => setMenuSearch(e.target.value)} /><div className="menu-filters">{['ALL','VEG','NON_VEG','BEVERAGE','SNACK'].map(category => <button key={category} className={menuFilter === category ? 'selected' : ''} onClick={() => setMenuFilter(category)}>{category === 'ALL' ? 'All items' : category.replace('_',' ')}</button>)}</div></div><div className="menu-grid">{visibleMenu.map(item => <article className="food-card" key={item.id}><div className={`food-art ${String(item.category).toLowerCase()}`}><img src={foodImage(item)} alt={item.name} loading="lazy" /></div><div className="food-info"><span className="category">{item.category.replace('_',' ')}</span><h3>{item.name}</h3><p>{item.description || 'Prepared fresh by our cafeteria team.'}</p><div className="food-bottom"><strong>₹{Number(item.price).toFixed(2)}</strong><button className="add" disabled={!item.available} onClick={() => add(item)}>{item.available ? '+ Add to cart' : 'Unavailable'}</button></div></div></article>)}{!visibleMenu.length && <div className="empty">No meals match your search. Try another filter.</div>}</div></section></>}
      {screen === 'confirmation' && lastOrder && <section className="panel pickup-confirmation"><p className="eyebrow">ORDER PLACED</p><h2>Your order is in the queue</h2><p>Keep this pickup token ready. It becomes valid when the cafeteria marks your order as ready.</p><div className="pickup-ticket"><span>YOUR PICKUP TOKEN</span><code>{lastOrder.digitalToken}</code><div><span>Order #{lastOrder.id}</span><span className={`status ${String(lastOrder.status).toLowerCase()}`}>{lastOrder.status}</span></div></div><p className="pickup-hint">Show the token to cafeteria staff when your order is ready. The staff will verify and redeem it at pickup.</p><div className="pickup-actions"><button className="primary" onClick={() => setScreen('orders')}>View my orders</button><button className="ghost" onClick={() => setScreen('menu')}>Back to menu</button></div></section>}
      {screen === 'cart' && <section className="panel"><p className="eyebrow">YOUR ORDER</p><h2>Review your cart</h2>{cart.length ? <><div className="cart-list">{cart.map(x => <div className="cart-row" key={x.id}><div><strong>{x.name}</strong><small>₹{Number(x.price).toFixed(2)} each</small></div><div className="quantity"><button onClick={() => change(x.id, -1)}>−</button><span>{x.quantity}</span><button onClick={() => change(x.id, 1)}>+</button></div><strong>₹{(Number(x.price) * x.quantity).toFixed(2)}</strong></div>)}</div><form className="checkout" onSubmit={checkout}><label>Pickup time<input required type="datetime-local" value={pickupTime} onChange={e => setPickupTime(e.target.value)} /></label><div className="total"><span>Total</span><strong>₹{total.toFixed(2)}</strong></div><button className="primary" disabled={!user}>{user ? 'Place order' : 'Sign in to place order'}</button></form></> : <div className="empty">Your cart is empty. Add something delicious from the menu.</div>}</section>}
      {screen === 'orders' && <section className="panel"><p className="eyebrow">ORDER HISTORY</p><h2>Your orders</h2>{orders.length ? <div className="orders">{orders.map(o => <div className="order-card" key={o.id}><div><span className="order-id">Order #{o.id}</span><h3>{o.items?.map(i => `${i.menuItemName} ×${i.quantity}`).join(', ')}</h3><small>Pickup {new Date(o.pickupTime).toLocaleString()}</small></div><div className="order-right"><span className={`status ${String(o.status).toLowerCase()}`}>{o.status}</span><div className="order-token"><small>Pickup token</small><code>{o.digitalToken}</code><small>{o.status === 'READY' ? 'Show this to cafeteria staff' : o.status === 'PICKED_UP' ? 'Already used' : 'Use when your order is ready'}</small></div><b>₹{Number(o.totalAmount).toFixed(2)}</b></div></div>)}</div> : <div className="empty">You have not placed any orders yet.</div>}</section>}
      {screen === 'auth' && <section className="auth panel"><p className="eyebrow">WELCOME TO CAMPUSBITE</p><h2>{authMode === 'login' ? 'Sign in to order' : 'Create your account'}</h2><form onSubmit={submitAuth}><label>{authMode === 'register' ? 'Your name' : 'Name (optional)'}<input required={authMode === 'register'} autoComplete="name" placeholder={authMode === 'register' ? 'Enter your full name' : 'Enter your name'} value={auth.name} onChange={e => setAuth({ ...auth, name: e.target.value })} /></label><label>Email<input required type="email" autoComplete="email" value={auth.email} onChange={e => setAuth({ ...auth, email: e.target.value })} /></label><label>Password<input required minLength="6" type="password" autoComplete={authMode === 'login' ? 'current-password' : 'new-password'} value={auth.password} onChange={e => setAuth({ ...auth, password: e.target.value })} /></label><button className="primary">{authMode === 'login' ? 'Sign in' : 'Create account'}</button></form><button className="link" onClick={() => { setAuthMode(authMode === 'login' ? 'register' : 'login'); setAuth({ name: '', email: auth.email, password: '' }) }}>{authMode === 'login' ? 'Need an account? Register' : 'Already have an account? Sign in'}</button></section>}
    </main><footer>CampusBite · Campus cafeteria pre-order system</footer>
  </div>
}

createRoot(document.getElementById('root')).render(<App />)
