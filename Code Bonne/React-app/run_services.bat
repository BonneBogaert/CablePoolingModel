@echo off
start cmd /k cd React-app\flask-server && python server.py
start cmd /k cd React-app\client && npm start