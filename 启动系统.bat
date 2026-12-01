@echo off
chcp 65001 >nul
title 软件定义网络（SDN）学习系统
cd /d "%~dp0"
where python >nul 2>nul
if %errorlevel%==0 (
  echo 正在启动 SDN 学习系统 ...
  python server\serve.py
) else (
  echo 未检测到 Python，将直接使用浏览器打开系统。
  start "" "%~dp0index.html"
)
pause
