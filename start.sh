#!/bin/bash
# Start the K线监控网站
# Usage: ./start.sh

set -e

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

echo "=== K线监控网站启动脚本 ==="

# Backend
echo ""
echo "[1/2] 启动后端 (FastAPI)..."
cd "$SCRIPT_DIR/backend"

if [ ! -d ".venv" ]; then
  echo "  创建 Python 虚拟环境..."
  python3 -m venv .venv
fi
source .venv/bin/activate

# Install deps if needed
pip install -q -r requirements.txt

if [ ! -f ".env" ]; then
  echo "  警告: 未找到 .env 文件，AI分析功能需要 ANTHROPIC_API_KEY"
  echo "  请复制 .env.example 为 .env 并填入你的 API Key"
fi

uvicorn main:app --reload --port 8000 &
BACKEND_PID=$!
echo "  后端运行在 http://localhost:8000 (PID: $BACKEND_PID)"

# Frontend
echo ""
echo "[2/2] 启动前端 (React)..."
cd "$SCRIPT_DIR/frontend"

if [ ! -d "node_modules" ]; then
  echo "  安装 npm 依赖..."
  npm install
fi

npm run dev &
FRONTEND_PID=$!
echo "  前端运行在 http://localhost:5173 (PID: $FRONTEND_PID)"

echo ""
echo "=== 启动完成 ==="
echo "  访问: http://localhost:5173"
echo "  API文档: http://localhost:8000/docs"
echo "  按 Ctrl+C 停止所有服务"

# Wait for Ctrl+C
trap "echo '正在停止...'; kill $BACKEND_PID $FRONTEND_PID 2>/dev/null; exit 0" INT TERM
wait
