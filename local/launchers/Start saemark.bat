@echo off
title saemark
cd /d "%~dp0"
echo Starting saemark... Keep this window open while you use saemark.
runtime\node.exe server.js
pause
