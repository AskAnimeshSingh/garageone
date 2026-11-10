#!/usr/bin/env python3
import json
import urllib.error
import urllib.request


def try_login(email: str, password: str) -> None:
    payload = json.dumps({"email": email, "password": password}).encode()
    req = urllib.request.Request(
        "http://127.0.0.1:3050/auth/login",
        data=payload,
        headers={"Content-Type": "application/json"},
    )
    try:
        with urllib.request.urlopen(req) as resp:
            data = json.loads(resp.read().decode())
            print(
                "OK",
                email,
                "->",
                data.get("user", {}).get("role"),
                "token",
                len(data.get("accessToken", "")),
            )
    except urllib.error.HTTPError as e:
        print("FAIL", email, e.code, e.read().decode()[:120])


for email, password in [
    ("admin@garageone.com", "password"),
    ("superadmin@gmail.com", "password"),
    ("advisor@garageone.com", "password"),
]:
    try_login(email, password)
