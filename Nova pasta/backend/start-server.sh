#!/bin/bash

PORT=3333

echo "Verificando se a porta $PORT está em uso..."

PID=$(sudo lsof -t -i:$PORT)

if [ -n "$PID" ]; then
  echo "Porta $PORT está em uso pelo processo PID $PID. Finalizando processo..."
  sudo kill -9 $PID
  sleep 1
  echo "Processo finalizado."
else
  echo "Porta $PORT livre."
fi

echo "Iniciando o servidor Node.js..."

if command -v pm2 > /dev/null; then
  echo "→ Iniciando via PM2"
  pm2 delete wpp-backend 2>/dev/null
  pm2 start src/server.js --name wpp-backend
  pm2 logs wpp-backend
else
  echo "→ Iniciando via npm"
  npm start
fi
