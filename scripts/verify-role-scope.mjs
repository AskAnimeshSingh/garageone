const API = process.env.API_URL || 'http://localhost:3000'

async function check(email) {
  const res = await fetch(`${API}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password: 'password' }),
  })
  const data = await res.json()
  if (!res.ok) {
    console.log(email, 'FAIL', data)
    return
  }
  const u = data.user
  console.log(email, {
    role: u.role,
    roleName: u.roleName,
    canSwitchWorkshops: u.canSwitchWorkshops,
    workshops: (u.workshops || []).map((w) => w.name),
    branchName: u.branchName,
  })
}

await check('admin@garageone.com')
await check('owner@garageone.com')
await check('superadmin@gmail.com')
