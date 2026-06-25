#!/bin/bash
PORT=3333

echo "Verificando se a porta $PORT está em uso..."

PID=$(lsof -t -i:$PORT)

if [ -z "$PID" ]; then
  echo "Porta $PORT livre. Iniciando o servidor..."
else
  echo "Porta $PORT está em uso pelo processo PID $PID. Finalizando processo..."
  kill -9 $PID
  echo "Processo finalizado."
fi

echo "Iniciando o servidor Node.js (DEV)..."
npm run dev
