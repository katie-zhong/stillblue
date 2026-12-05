$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Speech
$root = Split-Path $PSScriptRoot -Parent
$speaker = New-Object System.Speech.Synthesis.SpeechSynthesizer
$speaker.SelectVoice('Microsoft Zira Desktop')
$speaker.Rate = -1
$speaker.Volume = 90
try {
  foreach ($line in (Get-Content -LiteralPath (Join-Path $root 'voice-lines.json') -Raw | ConvertFrom-Json)) {
    $speaker.SetOutputToWaveFile((Join-Path $root ('voice-source\' + $line.id + '.wav')))
    $speaker.Speak($line.text)
    $speaker.SetOutputToNull()
  }
} finally { $speaker.Dispose() }
