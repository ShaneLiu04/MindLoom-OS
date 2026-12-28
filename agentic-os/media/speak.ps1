# Local speech worker: base64 UTF-8 text in, base64 WAV out, one JSON line each. No files or network.
$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
Add-Type -AssemblyName System.Speech
$voice = New-Object System.Speech.Synthesis.SpeechSynthesizer
$installed = $voice.GetInstalledVoices() | Where-Object { $_.Enabled } | ForEach-Object { $_.VoiceInfo }
$pick = $installed | Where-Object { $_.Culture.Name -eq 'zh-CN' } | Select-Object -First 1
if (-not $pick) { exit 3 }
$voice.SelectVoice($pick.Name)
$voice.Rate = 2
[Console]::Out.WriteLine('{"type":"ready"}')
while ($null -ne ($line = [Console]::In.ReadLine())) {
  if (-not $line.Trim()) { continue }
  $request = $line | ConvertFrom-Json
  $buffer = New-Object System.IO.MemoryStream
  try {
    $voice.SetOutputToWaveStream($buffer)
    $voice.Speak([Text.Encoding]::UTF8.GetString([Convert]::FromBase64String($request.text)))
    $voice.SetOutputToNull()
    [Console]::Out.WriteLine('{"req":' + [int]$request.req + ',"wav":"' + [Convert]::ToBase64String($buffer.ToArray()) + '"}')
  } catch {
    [Console]::Out.WriteLine('{"req":' + [int]$request.req + ',"error":"speech"}')
  } finally { $buffer.Dispose() }
}
