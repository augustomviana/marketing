#!/bin/bash
PORT=3333

echo "Verificando se a porta $PORT está em uso..."

PIDS=$(sudo lsof -t -i:$PORT)

if [ -z "$PIDS" ]; then
  echo "Porta $PORT livre. Iniciando o servidor..."
else
  echo "Porta $PORT está em uso pelos processos PID(s): $PIDS. Finalizando processos..."
  for PID in $PIDS; do
    sudo kill -9 $PID
    echo "Processo $PID finalizado."
  done
  sleep 1
fi

echo "Iniciando o servidor Node.js (DEV)..."
npm run dev
