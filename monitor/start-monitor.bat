@echo off
title AgriShamba Live Project Monitor
echo Starting AgriShamba Continuous Monitor on http://localhost:4500 ...
start "" http://localhost:4500
cd /d "C:\Users\USER11\Desktop\agrilink\monitor"
node server.js
pause
