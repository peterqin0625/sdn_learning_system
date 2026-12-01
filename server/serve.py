#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
软件定义网络（SDN）学习系统 —— 本地静态服务器
江西软件职业技术大学 · 网络工程学院

用法：
    python3 server/serve.py                 # 默认 http://127.0.0.1:8080
    python3 server/serve.py --port 9000     # 指定端口
    python3 server/serve.py --host 0.0.0.0  # 允许局域网访问（机房演示）
    python3 server/serve.py --no-browser    # 不自动打开浏览器

说明：系统为纯静态前端，本脚本仅提供静态文件服务并禁用缓存，
      便于修改题库后立即刷新生效。也可以用 nginx / IIS / http-server 部署。
"""

import argparse
import http.server
import os
import socket
import socketserver
import sys
import threading
import webbrowser

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


class Handler(http.server.SimpleHTTPRequestHandler):
    """带缓存控制的静态文件处理器"""

    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=ROOT, **kwargs)

    def end_headers(self):
        self.send_header("Cache-Control", "no-store, no-cache, must-revalidate, max-age=0")
        self.send_header("Pragma", "no-cache")
        self.send_header("Expires", "0")
        # 允许本地以 file:// 之外的方式加载字体等资源
        self.send_header("Access-Control-Allow-Origin", "*")
        super().end_headers()

    def log_message(self, fmt, *args):
        # 精简日志输出
        sys.stdout.write("  [%s] %s\n" % (self.log_date_time_string(), fmt % args))


class ThreadingServer(socketserver.ThreadingMixIn, socketserver.TCPServer):
    daemon_threads = True
    allow_reuse_address = True


def pick_port(host, port):
    """端口被占用时自动向后寻找可用端口"""
    for p in range(port, port + 30):
        with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
            s.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
            try:
                s.bind((host if host != "0.0.0.0" else "", p))
                return p
            except OSError:
                continue
    return port


def main():
    ap = argparse.ArgumentParser(description="SDN 学习系统本地服务器")
    ap.add_argument("--host", default="127.0.0.1", help="监听地址，默认 127.0.0.1")
    ap.add_argument("--port", type=int, default=8080, help="监听端口，默认 8080")
    ap.add_argument("--no-browser", action="store_true", help="启动后不自动打开浏览器")
    args = ap.parse_args()

    if not os.path.exists(os.path.join(ROOT, "index.html")):
        print("！ 未找到 index.html，请确认脚本位于系统目录的 server/ 下")
        sys.exit(1)

    port = pick_port(args.host, args.port)
    url = "http://%s:%d/" % ("127.0.0.1" if args.host == "0.0.0.0" else args.host, port)

    print("=" * 62)
    print("  软件定义网络（SDN）学习系统")
    print("  江西软件职业技术大学 · 网络工程学院")
    print("=" * 62)
    print("  站点目录 : %s" % ROOT)
    print("  访问地址 : %s" % url)
    if args.host == "0.0.0.0":
        try:
            ip = socket.gethostbyname(socket.gethostname())
            print("  局域网   : http://%s:%d/" % (ip, port))
        except Exception:
            pass
    print("  停止服务 : Ctrl + C")
    print("=" * 62)

    if not args.no_browser:
        threading.Timer(0.8, lambda: webbrowser.open(url)).start()

    with ThreadingServer((args.host, port), Handler) as httpd:
        try:
            httpd.serve_forever()
        except KeyboardInterrupt:
            print("\n已停止服务。")


if __name__ == "__main__":
    main()
