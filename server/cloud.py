#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
软件定义网络（SDN）学习系统 —— 云部署专用静态服务器

与本地版 server/serve.py 的区别：
  1. 监听 0.0.0.0（容器内必须监听所有网卡，外部才能访问）
  2. 端口读取环境变量 PORT，默认 3000（Cloady 默认转发端口）
  3. 不自动打开浏览器、不做端口自动漂移，保证平台健康检查通过
  4. 禁用缓存，更新题库后刷新浏览器即可生效

用法：
    python3 server/cloud.py                 # 监听 3000
    PORT=8080 python3 server/cloud.py       # 监听 8080（需平台同步设置 PORT=8080）
"""

import http.server
import os
import socketserver
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PORT = int(os.environ.get("PORT", "3000"))


class Handler(http.server.SimpleHTTPRequestHandler):
    """带缓存控制的静态文件处理器"""

    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=ROOT, **kwargs)

    def end_headers(self):
        self.send_header("Cache-Control", "no-store, no-cache, must-revalidate, max-age=0")
        self.send_header("Pragma", "no-cache")
        self.send_header("Expires", "0")
        self.send_header("Access-Control-Allow-Origin", "*")
        super().end_headers()

    def log_message(self, fmt, *args):
        sys.stdout.write("[%s] %s\n" % (self.log_date_time_string(), fmt % args))
        sys.stdout.flush()


class Server(socketserver.ThreadingMixIn, socketserver.TCPServer):
    daemon_threads = True
    allow_reuse_address = True


def main():
    if not os.path.exists(os.path.join(ROOT, "index.html")):
        sys.exit("ERROR: index.html not found in %s" % ROOT)

    print("=" * 60, flush=True)
    print("  SDN 学习系统 · 云部署模式", flush=True)
    print("  站点目录 : %s" % ROOT, flush=True)
    print("  监听地址 : 0.0.0.0:%d" % PORT, flush=True)
    print("=" * 60, flush=True)

    with Server(("0.0.0.0", PORT), Handler) as httpd:
        try:
            httpd.serve_forever()
        except KeyboardInterrupt:
            print("已停止服务。", flush=True)


if __name__ == "__main__":
    main()
