# SDN 学习系统 —— Cloady / 通用 PaaS 部署镜像
# 纯静态站点，无需安装任何第三方依赖
FROM python:3.11-alpine

WORKDIR /app
COPY . .

# Cloady 默认把公网流量转发到容器 3000 端口；
# 若你在平台 Environment 里改了 PORT，请同步保持两边一致。
ENV PORT=3000 \
    PYTHONUNBUFFERED=1

EXPOSE 3000

# 云部署专用启动脚本：监听 0.0.0.0，不自动打开浏览器，不做端口漂移
CMD ["python3", "server/cloud.py"]
