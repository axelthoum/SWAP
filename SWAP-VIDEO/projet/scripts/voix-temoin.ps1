# Génère la voix témoin (synthèse Windows, Hortense) : un fichier WAV par scène, dans public/voix/.
# Sert uniquement à caler le rythme en attendant les vrais enregistrements.
Add-Type -AssemblyName System.Speech
$racine = Split-Path -Parent $PSScriptRoot
$scenes = Get-Content "$racine\src\voix.json" -Raw -Encoding UTF8 | ConvertFrom-Json
New-Item -ItemType Directory -Force "$racine\public\voix" | Out-Null
$s = New-Object System.Speech.Synthesis.SpeechSynthesizer
$s.SelectVoice("Microsoft Hortense Desktop")
$s.Rate = 0
$fmt = New-Object System.Speech.AudioFormat.SpeechAudioFormatInfo(44100, [System.Speech.AudioFormat.AudioBitsPerSample]::Sixteen, [System.Speech.AudioFormat.AudioChannel]::Mono)
foreach ($sc in $scenes) {
  $f = "$racine\public\voix\temoin-$($sc.id).wav"
  $s.SetOutputToWaveFile($f, $fmt)
  $s.Speak($sc.tts)
  $s.SetOutputToNull()
  Write-Output "$($sc.id) -> $f"
}
$s.Dispose()
