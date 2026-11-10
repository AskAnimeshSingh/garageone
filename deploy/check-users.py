#!/usr/bin/env python3
import subprocess

sql = 'SELECT email, role, "isActive", length("passwordHash") FROM "User" ORDER BY email;'
out = subprocess.check_output(
    ["sudo", "-u", "postgres", "psql", "-p", "5433", "-d", "garageone", "-c", sql],
    text=True,
)
print(out)
