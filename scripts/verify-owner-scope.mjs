const API = process.env.API_URL || 'http://localhost:3000'

async function login(email) {
  const res = await fetch(`${API}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password: 'password' }),
  })
  const data = await res.json()
  if (!res.ok) throw new Error(`${email}: ${JSON.stringify(data)}`)
  return data
}

async function stats(token, workshopId) {
  const res = await fetch(`${API}/dashboard/stats`, {
    headers: {
      Authorization: `Bearer ${token}`,
      'X-Workshop-Id': workshopId,
    },
  })
  const data = await res.json()
  if (!res.ok) throw new Error(`stats ${workshopId}: ${JSON.stringify(data)}`)
  return data
}

async function customers(token, workshopId) {
  const res = await fetch(`${API}/customers`, {
    headers: {
      Authorization: `Bearer ${token}`,
      'X-Workshop-Id': workshopId,
    },
  })
  const data = await res.json()
  if (!res.ok) throw new Error(`customers: ${JSON.stringify(data)}`)
  return data
}

for (const email of [
  'owner@garageone.com',
  'admin@garageone.com',
  'superadmin@gmail.com',
  'advisor@garageone.com',
]) {
  const { accessToken, user } = await login(email)
  console.log('\n===', email, '===')
  console.log({
    role: user.role,
    canSwitchWorkshops: user.canSwitchWorkshops,
    workshops: (user.workshops || []).map((w) => w.name),
    branchName: user.branchName,
  })

  if (user.canSwitchWorkshops) {
    const all = await stats(accessToken, 'all')
    console.log('ALL activeCount', all.activeCount, 'byBranch', (all.byBranch || []).map((b) => ({
      name: b.branchName,
      active: b.activeCount,
    })))
    const jeddah = (user.workshops || []).find((w) => /jeddah/i.test(w.name))
    if (jeddah) {
      const one = await stats(accessToken, jeddah.id)
      console.log('JEDDAH activeCount', one.activeCount, 'scope', one.scope)
      const cust = await customers(accessToken, jeddah.id)
      console.log('JEDDAH customers', cust.length, cust.map((c) => c.customerNumber))
    }
    const allCust = await customers(accessToken, 'all')
    console.log('ALL customers', allCust.length)
  } else {
    const one = await stats(accessToken, 'all')
    console.log('advisor forced scope activeCount', one.activeCount, 'byBranchLen', (one.byBranch || []).length)
  }
}
