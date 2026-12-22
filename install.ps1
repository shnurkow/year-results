# Установщик скилла «Итоги года» для Claude Code (Windows 10 и 11).
# Одной командой в PowerShell:  iex ((irm https://raw.githubusercontent.com/shnurkow/year-results/main/install.ps1) -replace '^\uFEFF')
# (-replace убирает метку UTF-8 в начале файла: без неё Windows PowerShell 5.1 читает русский текст неверно, а с ней не работает iex)
# Из скачанной папки:           powershell -ExecutionPolicy Bypass -File install.ps1 [-NoModel] [-Model large-v3-turbo]
# Что делает: ставит Node.js, Python и ffmpeg (через winget), копирует скилл в папку скиллов Claude Code,
# создаёт в нём папку .venv с Pillow и faster-whisper и скачивает модель расшифровки речи (около 1,6 ГБ).
param([string]$Model = 'large-v3-turbo', [switch]$NoModel)
& {
$Repo = 'shnurkow/year-results'
$ProgressPreference = 'SilentlyContinue'
[Net.ServicePointManager]::SecurityProtocol = [Net.ServicePointManager]::SecurityProtocol -bor [Net.SecurityProtocolType]::Tls12
$Base = if ($env:CLAUDE_CONFIG_DIR) { $env:CLAUDE_CONFIG_DIR } else { Join-Path $HOME '.claude' }
$Dest = Join-Path $Base 'skills\year-results'

function Say($t) { Write-Host "`n== $t" -ForegroundColor Cyan }
function Has($c) { [bool](Get-Command $c -ErrorAction SilentlyContinue) }
function Check($what) { if ($LASTEXITCODE -ne 0) { throw "$what не получилось (код $LASTEXITCODE)" } }
function Refresh-Path { $env:Path = [Environment]::GetEnvironmentVariable('Path', 'Machine') + ';' + [Environment]::GetEnvironmentVariable('Path', 'User') }
$q = "import sys; print(sys.executable if sys.version_info >= (3, 9) else '')"
function Try-Py([scriptblock]$s) { try { $v = & $s 2>$null; if ($LASTEXITCODE -eq 0 -and $v) { return ([string]$v).Trim() } } catch {} }
function Find-Python {
  if (Has py) { $v = Try-Py { py -3 -c $q }; if ($v) { return $v } }
  if (Has python) { return Try-Py { python -c $q } }
}
function Node-Ok { if (-not (Has node)) { return $false }; node -e "process.exit(+process.versions.node.split('.')[0] >= 18 ? 0 : 1)"; return $LASTEXITCODE -eq 0 }
function Winget-Install($id, $name) {
  if (-not (Has winget)) { throw "Нет winget. Установите $name вручную и запустите установщик снова." }
  Say "Ставлю $name"
  winget install -e --id $id --accept-source-agreements --accept-package-agreements --silent
  Check "Установить $name"
  Refresh-Path
}

try {
  Say 'Проверяю программы'
  if (-not (Node-Ok)) { Winget-Install 'OpenJS.NodeJS.LTS' 'Node.js' }
  if (-not (Has ffmpeg)) { Winget-Install 'Gyan.FFmpeg' 'ffmpeg' }
  $py = Find-Python
  if (-not $py) { Winget-Install 'Python.Python.3.12' 'Python'; $py = Find-Python }
  if (-not $py) { throw 'Python установлен, но пока не виден. Откройте PowerShell заново и запустите установщик ещё раз.' }
  Write-Host "Node.js $(node --version), Python: $py, ffmpeg: есть"

  $here = $PSScriptRoot  # пусто, если установщик запущен через irm | iex
  if ($here -and (Test-Path (Join-Path $here 'SKILL.md'))) { $src = $here }
  else {
    Say 'Скачиваю скилл'
    $tmp = Join-Path ([IO.Path]::GetTempPath()) ('year-results-' + [guid]::NewGuid())
    New-Item -ItemType Directory $tmp | Out-Null
    Invoke-WebRequest "https://github.com/$Repo/archive/refs/heads/main.zip" -OutFile "$tmp\skill.zip" -UseBasicParsing
    Expand-Archive "$tmp\skill.zip" $tmp
    $src = Join-Path $tmp 'year-results-main'
  }
  New-Item -ItemType Directory -Force $Dest | Out-Null
  if ((Resolve-Path $src).Path.TrimEnd('\') -ne (Resolve-Path $Dest).Path.TrimEnd('\')) {
    foreach ($d in 'scripts', 'references', 'assets') { $p = Join-Path $Dest $d; if (Test-Path $p) { Remove-Item $p -Recurse -Force } }
    Get-ChildItem $src -Force | Where-Object { $_.Name -notin '.git', '.venv' } | Copy-Item -Destination $Dest -Recurse -Force
  }
  if ($tmp) { Remove-Item $tmp -Recurse -Force }

  Say 'Ставлю Pillow и faster-whisper'
  $vpy = Join-Path $Dest '.venv\Scripts\python.exe'
  if (-not (Test-Path $vpy)) { & $py -m venv (Join-Path $Dest '.venv'); Check 'Создать .venv' }
  & $vpy -m pip install --disable-pip-version-check -q --upgrade pillow "faster-whisper>=1.1,<2"; Check 'Поставить Pillow и faster-whisper'

  if (-not $NoModel) {
    Say "Скачиваю модель расшифровки $Model (около 1,6 ГБ, это надолго)"
    $env:HF_HUB_DISABLE_SYMLINKS_WARNING = '1'
    & $vpy -c "from faster_whisper import WhisperModel; WhisperModel('$Model', device='cpu', compute_type='int8'); print('ok')"; Check 'Скачать модель'
  }

  Say 'Готово'
  Write-Host "Скилл лежит в $Dest"
  Write-Host 'Дальше: откройте Claude Code в папке с экспортом чата и напишите /year-results'
} catch {
  Write-Host "`nОшибка: $($_.Exception.Message)" -ForegroundColor Red
  Write-Host 'Исправьте причину и запустите установщик снова: готовые шаги он пропустит.'
}
}
