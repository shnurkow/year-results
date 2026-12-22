#!/usr/bin/env bash
# Проверка после установки: крошечный выдуманный экспорт Telegram → расшифровка → сборка страницы → проверки.
# bash .github/smoke.sh ПАПКА_УСТАНОВЛЕННОГО_СКИЛЛА
set -euo pipefail
SK="$1"; PY="$SK/.venv/bin/python"; [ -x "$PY" ] || PY="$SK/.venv/Scripts/python.exe"
T="$(mktemp -d)"; E="$T/export"; D="$T/data"; W="$T/work"
mkdir -p "$E/voice_messages" "$E/photos" "$D/notes" "$W"
TEXT="Привет! Это проверка расшифровки голосового сообщения."

# голос: на Mac — say, на Linux — espeak-ng, на Windows — встроенный синтез речи
if command -v say >/dev/null; then say -v Milena -o "$T/voice.aiff" "$TEXT"; V="$T/voice.aiff"
elif command -v espeak-ng >/dev/null; then espeak-ng -v ru -w "$T/voice.wav" "$TEXT"; V="$T/voice.wav"
else powershell.exe -NoProfile -Command "Add-Type -AssemblyName System.Speech; \$s=New-Object System.Speech.Synthesis.SpeechSynthesizer; \$s.SetOutputToWaveFile('$(cygpath -w "$T")\\voice.wav'); \$s.Speak('$TEXT')"; V="$T/voice.wav"; fi
ffmpeg -v error -y -i "$V" -c:a libopus -b:a 32k "$E/voice_messages/audio_1@01-03-2025.ogg"
"$PY" -c "import sys; from PIL import Image; Image.new('RGB', (800, 600), (40, 90, 160)).save(sys.argv[1])" "$E/photos/photo_1@01-03-2025.jpg"

msg() { # номер, время, автор, содержимое
  printf '<div class="message default clearfix" id="message%s">\n<div class="body">\n<div class="pull_right date details" title="01.03.2025 %s UTC+03:00">%s</div>\n<div class="from_name">\n%s\n</div>\n%s\n</div>\n</div>\n' "$1" "$2" "${2:0:5}" "$3" "$4"; }
{
  echo '<!DOCTYPE html><html><head><meta charset="utf-8"/></head><body><div class="page_wrap"><div class="page_body chat_page"><div class="history">'
  msg 5001 10:00:00 'Глаша Петрова' '<div class="media_wrap clearfix">
<a class="media clearfix pull_left block_link media_voice_message" href="voice_messages/audio_1@01-03-2025.ogg">
<div class="body">
<div class="title bold">
Voice message
</div>
<div class="status details">
00:04, 20.1 KB
</div>
</div>
</a>
</div>'
  msg 5002 10:05:00 'Родион Иванов' '<div class="media_wrap clearfix">
<a class="photo_wrap clearfix pull_left" href="photos/photo_1@01-03-2025.jpg">
<img class="photo" src="photos/photo_1@01-03-2025.jpg" style="width: 260px; height: 195px"/>
</a>
</div>
<div class="text">
Море!
</div>'
  msg 5003 10:06:00 'Глаша Петрова' '<div class="text">
пароль от вайфая: dacha2025!
</div>'
  echo '</div></div></div></body></html>'
} > "$E/messages.html"

printf '{"year":2025,"A":{"name":"Глаша","match":["Глаша"]},"B":{"name":"Родион","match":["Родион"]}}' > "$D/config.json"
node "$SK/scripts/parse.js" "$D" "$E"
"$PY" -I "$SK/scripts/transcribe.py" "$D" --kinds voice
echo "расшифровка: $(cat "$D/voice.jsonl")"
node -e "process.exit(/[а-яё]/i.test(require('fs').readFileSync(process.argv[1],'utf8')) ? 0 : 1)" "$D/voice.jsonl" || { echo "ОШИБКА: в расшифровке нет русского текста"; exit 1; }
node "$SK/scripts/stats.js" "$D" >/dev/null
node "$SK/scripts/chunks.js" "$D" "$W/chunks"

cat > "$D/notes/03.json" <<'J'
{"summary": "Проверка скилла.",
 "events": [{"date": "2025-03-01", "title": "Проверка", "story": "Глаша записала голосовое, Родион прислал фото моря.", "photos": [5002], "weight": 3}],
 "voice": [{"id": 5001, "why": "Голосовое Глаши.", "weight": 3, "story": "Проверка"}],
 "photos": [{"id": 5002, "caption": "Синее море.", "weight": 3}]}
J
echo '{"gallery": [5002], "videos": [], "storyVoices": {"5001": "Проверка"}}' > "$D/curate.json"
node "$SK/scripts/build.js" "$D" "$W/media" "$W/want.json" --want
"$PY" -I "$SK/scripts/dups.py" "$D" "$W/want.json" "$W/pairs.json"
"$PY" -I "$SK/scripts/sheets.py" "$D" "$W/sheets" --kinds photo
"$PY" -I "$SK/scripts/media.py" "$D/messages.json" "$W/want.json" "$W/media"
node "$SK/scripts/build.js" "$D" "$W/media" "$W/page.html"
node "$SK/scripts/verify.js" "$D" "$W/page.html" "$W/want.json"
grep -q '<audio' "$W/page.html" && grep -q 'image/webp' "$W/page.html" || { echo "ОШИБКА: на странице нет голосового или фото"; exit 1; }
! grep -q 'dacha2025' "$W/page.html" || { echo "ОШИБКА: пароль попал на страницу"; exit 1; }
echo "ПРОВЕРКА ПРОЙДЕНА: страница $(du -k "$W/page.html" | cut -f1) КБ"
rm -rf "$T"
