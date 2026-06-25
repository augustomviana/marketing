#!/bin/bash

echo "=== Limpando e Diagnóstico de Ambiente Node/PM2 ==="

# Parar e deletar todos os processos PM2
echo "-> Parando e deletando todos os processos PM2..."
pm2 stop all
pm2 delete all

# Limpar logs do PM2
echo "-> Limpando logs do PM2..."
pm2 flush

# Limpar cache do Node e possíveis lixos de node_modules
echo "-> Limpando cache do Node e node_modules/.cache..."
rm -rf node_modules/.cache
rm -rf .cache
rm -rf dist

# (Opcional) Remover arquivos de rotas/controllers antigos
echo "-> Procurando arquivos suspeitos de rotas/controllers duplicados..."
find ./src -type f \( -iname "*session*" -o -iname "*controller*" -o -iname "*route*" \) | grep -E "legacy|old|copy|backup|Controller|controller|Route|route"

echo "Se necessário, REMOVA arquivos antigos, legados ou duplicados!"

echo ""
echo "-> Checando possíveis conflitos de export/import (session/controller/routes)..."
grep -Hnri "export " ./src | grep -Ei "session|controller|route"
grep -Hnri "import " ./src | grep -Ei "session|controller|route"


# Mostrar status do PM2
echo "-> Status do PM2 após limpeza:"
pm2 list

# Dica para reinstalar dependências se precisar
echo ""
echo "Se persistir algum erro estranho, considere executar:"
echo "npm install --force"

# Dica para reiniciar o backend
echo ""
echo "Para subir novamente o backend, use:"
echo "pm2 start src/server.js --name wpp-backend"

echo ""
echo "=== FIM do Script de Limpeza ==="


#chmod +x clean_backend.sh
#./clean_backend.sh
