#!/usr/bin/env bash
# 软件定义网络（SDN）学习系统 —— Linux / macOS 启动脚本
cd "$(dirname "$0")" || exit 1
if command -v python3 >/dev/null 2>&1; then
  PY=python3
elif command -v python >/dev/null 2>&1; then
  PY=python
else
  echo "未检测到 Python，请先安装 Python 3，或直接双击 index.html 使用。"
  exit 1
fi
echo "正在启动 SDN 学习系统 ..."
"$PY" server/serve.py "$@"
