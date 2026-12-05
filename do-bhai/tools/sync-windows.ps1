# Do Bhai: clone or sync this project into D:\Games\Do Bhai (Windows PowerShell)
# Usage (first time):  powershell -ExecutionPolicy Bypass -File sync-windows.ps1
# Usage (any time):    run again to pull the latest changes, or pass -Push to commit & push your local edits.
param([switch]$Push, [string]$Dest = "D:\Games\Do Bhai", [string]$Branch = "claude/friendly-brown-nhvtkr")
$Repo = "https://github.com/vyomshah-dot/folkswithfolks.git"
if (-not (Get-Command git -ErrorAction SilentlyContinue)) { Write-Error "Install Git for Windows first: https://git-scm.com/download/win"; exit 1 }
if (-not (Test-Path "$Dest\.git")) {
  New-Item -ItemType Directory -Force -Path (Split-Path $Dest) | Out-Null
  git clone --filter=blob:none --sparse --branch $Branch $Repo "$Dest"
  Set-Location "$Dest"; git sparse-checkout set do-bhai
} else { Set-Location "$Dest" }
if ($Push) {
  git add do-bhai; git commit -m "Update Do Bhai from laptop"; git push origin HEAD
} else {
  git pull --rebase origin $Branch
}
Write-Host "`nDo Bhai is at: $Dest\do-bhai"
Write-Host "Play: open $Dest\do-bhai\game\index.html in Chrome/Edge"
Write-Host "3D models: $Dest\do-bhai\art\do_bhai_assets.blend (Blender 4.x)"
