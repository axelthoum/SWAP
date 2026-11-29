# Génère les voix PROVISOIRES (synthèse vocale Windows) : un fichier WAV par réplique de src/voix.json.
# Deux voix différentes pour entendre l'alternance : Paul pour Rayan, Hortense pour Axel (voix « OneCore » de Windows).
# Sert uniquement à caler le rythme en attendant les vrais enregistrements.
# Usage (depuis le dossier projet) :
#   powershell -ExecutionPolicy Bypass -File scripts\voix-temoin.ps1
#   node scripts/importer-voix.mjs public/voix/brut --temoin     (coupe les blancs, égalise, recale la vidéo)
Add-Type -AssemblyName System.Runtime.WindowsRuntime
[Windows.Media.SpeechSynthesis.SpeechSynthesizer, Windows.Media.SpeechSynthesis, ContentType = WindowsRuntime] | Out-Null
$asTask = ([System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object { $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation`1' })[0]
function Attendre($op, [Type]$type) { $t = $asTask.MakeGenericMethod($type).Invoke($null, @($op)); $t.Wait(-1) | Out-Null; $t.Result }

$racine = Split-Path -Parent $PSScriptRoot
$repliques = Get-Content "$racine\src\voix.json" -Raw -Encoding UTF8 | ConvertFrom-Json
$sortie = "$racine\public\voix\brut"
New-Item -ItemType Directory -Force $sortie | Out-Null

$voix = @{
  "Rayan" = @{ nom = "*Paul*"; debit = "+2%"; hauteur = "+0%" }
  "Axel"  = @{ nom = "*Hortense*"; debit = "+6%"; hauteur = "+0%" }
}
$synth = New-Object Windows.Media.SpeechSynthesis.SpeechSynthesizer
foreach ($r in $repliques) {
  $v = $voix[$r.qui]
  $synth.Voice = [Windows.Media.SpeechSynthesis.SpeechSynthesizer]::AllVoices | Where-Object { $_.DisplayName -like $v.nom -and $_.Language -eq "fr-FR" } | Select-Object -First 1
  $texte = [System.Security.SecurityElement]::Escape($r.tts)
  $ssml = "<speak version='1.0' xmlns='http://www.w3.org/2001/10/synthesis' xml:lang='fr-FR'><prosody rate='$($v.debit)' pitch='$($v.hauteur)'>$texte</prosody></speak>"
  $flux = Attendre ($synth.SynthesizeSsmlToStreamAsync($ssml)) ([Windows.Media.SpeechSynthesis.SpeechSynthesisStream])
  $f = "$sortie\$($r.id).wav"
  $lecture = [System.IO.WindowsRuntimeStreamExtensions]::AsStreamForRead($flux)
  $fichier = [System.IO.File]::Create($f)
  $lecture.CopyTo($fichier)
  $fichier.Close(); $lecture.Close()
  Write-Output "$($r.id) ($($r.qui)) -> $f"
}
