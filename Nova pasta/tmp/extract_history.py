import os
import json
from pathlib import Path

brain_dir = Path(r"C:\Users\8903\.gemini\antigravity-ide\brain")
output_file = Path(r"c:\wpp-auto\docs\docgeral\historico_conversas.md")

histories = []

for conv_dir in brain_dir.iterdir():
    if conv_dir.is_dir():
        transcript_path = conv_dir / ".system_generated" / "logs" / "transcript.jsonl"
        if transcript_path.exists():
            first_user_msg = "N/A"
            last_model_msg = "N/A"
            created_at = "N/A"
            
            with open(transcript_path, 'r', encoding='utf-8') as f:
                for line in f:
                    try:
                        data = json.loads(line)
                        if data.get("type") == "USER_INPUT":
                            if first_user_msg == "N/A":
                                first_user_msg = data.get("content", "").replace("<USER_REQUEST>", "").replace("</USER_REQUEST>", "").split("<ADDITIONAL_METADATA>")[0].strip()
                                created_at = data.get("created_at", "N/A")
                        elif data.get("type") == "PLANNER_RESPONSE" and data.get("source") == "MODEL":
                            content = data.get("content")
                            if content:
                                last_model_msg = content.strip()
                    except:
                        pass
            
            if created_at != "N/A":
                histories.append({
                    "id": conv_dir.name,
                    "date": created_at,
                    "first_msg": first_user_msg,
                    "last_msg": last_model_msg
                })

histories.sort(key=lambda x: x["date"], reverse=True)

with open(output_file, 'w', encoding='utf-8') as f:
    f.write("# Histórico Global de Conversas\n\n")
    f.write("Este arquivo contém o resumo de todas as conversas anteriores para fácil acesso.\n\n")
    for h in histories:
        f.write(f"## Conversa ID: `{h['id']}`\n")
        f.write(f"**Data:** {h['date']}\n\n")
        f.write(f"**Primeira Mensagem do Usuário:**\n> {h['first_msg']}\n\n")
        # limit last msg size
        lmsg = h['last_msg']
        if len(lmsg) > 500:
            lmsg = lmsg[:500] + "...\n[Mensagem truncada]"
        f.write(f"**Última Resposta do Assistente:**\n{lmsg}\n\n")
        f.write("---\n\n")

print(f"Histórico salvo em {output_file}")
