#!/usr/bin/env bash
# Установщик скилла «Итоги года» для Claude Code и Codex (macOS и Linux).
# Одной командой:   curl -fsSL https://raw.githubusercontent.com/shnurkow/year-results/main/install.sh | bash
# Из скачанной папки: bash install.sh   (без модели: YEAR_RESULTS_NO_MODEL=1 bash install.sh)
# Что делает: ставит Node.js, Python и ffmpeg (на macOS через Homebrew, его тоже ставит при необходимости;
# на Debian и Ubuntu через apt), копирует скилл
# в папку скиллов Claude Code, даёт на неё ссылку в ~/.agents/skills (там скиллы ищет Codex), создаёт в нём папку .venv с Pillow и faster-whisper и скачивает модель расшифровки речи (около 1,6 ГБ).
set -euo pipefail
# Всё тело — в функции main: при запуске через curl | bash оболочка сначала прочтёт скрипт целиком.
# Иначе программы, которые читают ввод (например brew), «съедают» оставшиеся строки установщика.
main() {
REPO="shnurkow/year-results"
MODEL="${YEAR_RESULTS_MODEL:-large-v3-turbo}"
DEST="${CLAUDE_CONFIG_DIR:-$HOME/.claude}/skills/year-results"

say() { printf '\n== %s\n' "$1"; }
has() { command -v "$1" >/dev/null 2>&1; }
node_ok() { has node && node -e 'process.exit(+process.versions.node.split(".")[0] >= 18 ? 0 : 1)'; }
py_ok() { "$1" -c 'import sys, ensurepip; sys.exit(0 if sys.version_info >= (3, 9) else 1)' >/dev/null 2>&1; }
NEWWIN=""
# Homebrew может быть поставлен, но не прописан в PATH: находим его и прописываем для новых окон Терминала
brew_env() {
  for b in /opt/homebrew/bin/brew /usr/local/bin/brew; do
    [ -x "$b" ] || continue
    eval "$("$b" shellenv)"
    grep -qs "$b shellenv" "$HOME/.zprofile" || { printf '\neval "$(%s shellenv)"\n' "$b" >> "$HOME/.zprofile"; NEWWIN=1; }
    return 0
  done
  return 1
}

say "Проверяю программы"
if [ "$(uname -s)" = Darwin ]; then
  if ! has brew && ! brew_env; then
    say "Ставлю Homebrew: через него на Mac ставятся остальные программы"
    echo "Homebrew попросит пароль от Mac. Символы при вводе не видны, так и должно быть. Это займёт 5–15 минут."
    /bin/bash -c "$(curl -fsSL https://raw.githubusercontent.com/Homebrew/install/HEAD/install.sh)" < /dev/tty
    brew_env || { echo "Homebrew не установился. Поставьте его по инструкции https://brew.sh и запустите установщик снова."; exit 1; }
  fi
  node_ok || brew install node < /dev/null
  has ffmpeg || brew install ffmpeg < /dev/null
  PY3="$(brew --prefix)/opt/python@3.12/bin/python3.12"
  py_ok "$PY3" || brew install python@3.12 < /dev/null
elif has apt-get; then
  PY3=python3
  if ! has ffmpeg || ! py_ok "$PY3"; then sudo apt-get update < /dev/null && sudo apt-get install -y ffmpeg python3 python3-venv < /dev/null; fi
  node_ok || { echo "Нужен Node.js 18 или новее: https://nodejs.org. Установите его и запустите установщик снова."; exit 1; }
else
  PY3=python3
  node_ok && has ffmpeg && py_ok "$PY3" || { echo "Установите Node.js 18+, Python 3.9+ (с модулем venv) и ffmpeg, потом запустите установщик снова."; exit 1; }
fi
echo "Node.js $(node --version), $("$PY3" --version), ffmpeg: есть"

SRC=""
if [ -n "${BASH_SOURCE[0]:-}" ] && [ -f "$(dirname "${BASH_SOURCE[0]}")/SKILL.md" ]; then SRC="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd -P)"; fi
if [ -z "$SRC" ]; then
  say "Скачиваю скилл"
  TMP="$(mktemp -d)"; trap 'rm -rf "$TMP"' EXIT
  curl -fsSL "https://github.com/$REPO/archive/refs/heads/main.tar.gz" | tar xz -C "$TMP"
  SRC="$TMP/year-results-main"
fi
mkdir -p "$DEST"
if [ "$SRC" != "$(cd "$DEST" && pwd -P)" ]; then
  rm -rf "$DEST/scripts" "$DEST/references" "$DEST/assets"
  (cd "$SRC" && tar cf - --exclude=.git --exclude=.venv .) | (cd "$DEST" && tar xf -)
fi

# Codex ищет скиллы в ~/.agents/skills: ставим туда ссылку, чтобы копия была одна
LINK="$HOME/.agents/skills/year-results"
mkdir -p "$(dirname "$LINK")"
if [ -L "$LINK" ] || [ ! -e "$LINK" ]; then ln -sfn "$(cd "$DEST" && pwd -P)" "$LINK"
else echo "Папка $LINK уже есть и это не ссылка. Codex возьмёт скилл из неё. Удалите её и запустите установщик снова, чтобы он видел новую версию."; fi

say "Ставлю Pillow и faster-whisper"
[ -x "$DEST/.venv/bin/python" ] || "$PY3" -m venv "$DEST/.venv"
"$DEST/.venv/bin/python" -m pip install --disable-pip-version-check -q --upgrade pillow "faster-whisper>=1.1,<2"

if [ -z "${YEAR_RESULTS_NO_MODEL:-}" ]; then
  say "Скачиваю модель расшифровки $MODEL (около 1,6 ГБ, это надолго)"
  "$DEST/.venv/bin/python" -c "from faster_whisper import WhisperModel; WhisperModel('$MODEL', device='cpu', compute_type='int8'); print('ok')"
fi

say "Готово"
echo "Скилл лежит в $DEST"
[ -z "$NEWWIN" ] || echo "Сначала закройте это окно Терминала и откройте новое: так новые программы станут видны."
echo "Дальше откройте в папке с экспортом чата Claude Code и напишите /year-results"
echo 'или откройте Codex и напишите $year-results сделай итоги года'
}
main "$@"
