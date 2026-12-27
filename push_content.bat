@echo off
cd /d "%~dp0"
git add -A content VERSION.json
git commit -m "Cap nhat noi dung"
git push
pause
