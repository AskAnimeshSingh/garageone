const BASE = process.env.API_BASE || 'http://127.0.0.1:3000';
const MOBILE = '+966509998877';

async function call(method, path, body, token) {
  const res = await fetch(BASE + path, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  let json;
  try {
    json = JSON.parse(text);
  } catch {
    json = { raw: text };
  }
  return { status: res.status, json };
}

const scope = await call('POST', '/v1/customer/auth/resolve-scope', {
  branchCode: 'RYD-01',
});
console.log('scope', scope.status, scope.json.branchCode || scope.json);

const otp = await call('POST', '/v1/customer/auth/otp/request', {
  branchCode: 'RYD-01',
  mobile: MOBILE,
  purpose: 'register',
});
console.log('otp request', otp.status, {
  sent: otp.json.sent,
  devCode: otp.json.devCode,
  message: otp.json.message,
});

if (otp.status < 400) {
  const verified = await call('POST', '/v1/customer/auth/otp/verify', {
    branchCode: 'RYD-01',
    mobile: MOBILE,
    purpose: 'register',
    code: otp.json.devCode,
  });
  console.log('otp verify', verified.status, verified.json.next);

  const reg = await call('POST', '/v1/customer/auth/register', {
    registrationToken: verified.json.registrationToken,
    firstName: 'App',
    secondName: 'Customer',
    email: 'app.customer@example.com',
    password: 'secret123',
    platform: 'android',
  });
  console.log(
    'register',
    reg.status,
    reg.json.user?.mobile,
    !!reg.json.accessToken,
  );

  if (reg.status < 400) {
    const me = await call('GET', '/v1/customer/auth/me', null, reg.json.accessToken);
    console.log('me', me.status, me.json.customer?.firstName);

    const refreshed = await call('POST', '/v1/customer/auth/refresh', {
      refreshToken: reg.json.refreshToken,
    });
    console.log('refresh', refreshed.status, !!refreshed.json.accessToken);

    const out = await call(
      'POST',
      '/v1/customer/auth/logout',
      { refreshToken: refreshed.json.refreshToken },
      refreshed.json.accessToken,
    );
    console.log('logout', out.status, out.json);
  } else {
    console.log(reg.json);
  }
}

const login = await call('POST', '/v1/customer/auth/login', {
  branchCode: 'RYD-01',
  identifier: MOBILE,
  password: 'secret123',
});
console.log(
  'login',
  login.status,
  !!login.json.accessToken,
  login.json.user?.mobile || login.json.message,
);
