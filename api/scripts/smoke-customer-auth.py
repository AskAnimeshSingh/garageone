#!/usr/bin/env python3
"""Smoke test customer auth register → me → refresh → logout."""
import json
import urllib.error
import urllib.request

BASE = "http://127.0.0.1:3000"
MOBILE = "+966509998877"


def call(method: str, path: str, body=None, token=None):
    data = None if body is None else json.dumps(body).encode()
    headers = {"Content-Type": "application/json"}
    if token:
        headers["Authorization"] = f"Bearer {token}"
    req = urllib.request.Request(
        BASE + path, data=data, headers=headers, method=method
    )
    try:
        with urllib.request.urlopen(req) as resp:
            return resp.status, json.loads(resp.read().decode())
    except urllib.error.HTTPError as e:
        raw = e.read().decode()
        try:
            payload = json.loads(raw)
        except Exception:
            payload = {"raw": raw}
        return e.code, payload


def main():
    code, scope = call(
        "POST",
        "/v1/customer/auth/resolve-scope",
        {"branchCode": "RYD-01"},
    )
    print("scope", code, scope.get("branchCode") or scope)

    code, otp = call(
        "POST",
        "/v1/customer/auth/otp/request",
        {"branchCode": "RYD-01", "mobile": MOBILE, "purpose": "register"},
    )
    print("otp request", code, {k: otp.get(k) for k in ("sent", "devCode", "message", "statusCode")})
    if code >= 400:
        # maybe already registered — try login path later
        print("otp failed, trying login password flow if account exists")
    else:
        code, verified = call(
            "POST",
            "/v1/customer/auth/otp/verify",
            {
                "branchCode": "RYD-01",
                "mobile": MOBILE,
                "purpose": "register",
                "code": otp["devCode"],
            },
        )
        print("otp verify", code, verified.get("next"), "token?" , bool(verified.get("registrationToken")))
        code, session = call(
            "POST",
            "/v1/customer/auth/register",
            {
                "registrationToken": verified["registrationToken"],
                "firstName": "App",
                "secondName": "Customer",
                "email": "app.customer@example.com",
                "password": "secret123",
                "platform": "android",
            },
        )
        print("register", code, session.get("user", {}).get("mobile"), "access?", bool(session.get("accessToken")))
        if code >= 400:
            print(session)
            return
        access = session["accessToken"]
        refresh = session["refreshToken"]

        code, me = call("GET", "/v1/customer/auth/me", token=access)
        print("me", code, me.get("customer", {}).get("firstName"))

        code, refreshed = call(
            "POST", "/v1/customer/auth/refresh", {"refreshToken": refresh}
        )
        print("refresh", code, bool(refreshed.get("accessToken")))

        code, out = call(
            "POST",
            "/v1/customer/auth/logout",
            {"refreshToken": refreshed.get("refreshToken")},
            token=refreshed["accessToken"],
        )
        print("logout", code, out)

    # password login
    code, login = call(
        "POST",
        "/v1/customer/auth/login",
        {
            "branchCode": "RYD-01",
            "identifier": MOBILE,
            "password": "secret123",
        },
    )
    print("login", code, bool(login.get("accessToken")), login.get("message") or login.get("user", {}).get("mobile"))


if __name__ == "__main__":
    main()
