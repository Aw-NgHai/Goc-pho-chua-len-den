#!/bin/sh
cd "$(dirname "$0")"
git add -A content VERSION.json
git commit -m "Cap nhat noi dung"
git push
