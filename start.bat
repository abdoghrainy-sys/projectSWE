@echo off
echo Starting SmartHome OS Web Server on http://localhost:8080 ...
start "" "http://localhost:8080"
node "%~dp0server.js"
pause
