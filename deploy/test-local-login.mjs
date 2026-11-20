const origins = ['http://localhost:5173', 'http://localhost:5174']

for (const origin of origins) {
  const res = await fetch('http://localhost:3000/auth/login', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Origin: origin,
    },
    body: JSON.stringify({
      email: 'admin@garageone.com',
      password: 'password',
    }),
  })
  const acao = res.headers.get('access-control-allow-origin')
  const text = await res.text()
  console.log({
    origin,
    status: res.status,
    acao,
    body: text.slice(0, 180),
  })
}
