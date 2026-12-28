@echo off
rem Klik dua kali untuk menjalankan Zunyel. Tutup jendela ini untuk berhenti.
title Zunyel
cd /d "%~dp0"
if not exist node_modules call npm install
call npm run dev
pause
