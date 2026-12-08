# Book of Ages Reader launcher, from Book of Ages (Civ VII). Run by
# "Open Book of Ages Reader.cmd"; it reads nothing but UI.log (and games kept
# by earlier versions) and writes only in the folder it is given (-Reader, the
# mod's reader folder, beside the reader page):
#
#   latest-log.js   the history exports in your latest UI.log, which the
#                   reader opens straight away (as before);
#   games\*.js      each game's latest export, one file a game, kept for good:
#                   a game exported again (later in the game, in another age,
#                   in another session) replaces its own file rather than
#                   adding another;
#   library.js      the list of those games, for the reader's "Your games".
#
# -Earlier lists games folders earlier versions kept games in (separated by |):
# the Book of Ages folder beside the game's Logs folder, and Empire Chronicle's.
# A game found there that isn't kept yet, or is newer there than here, is
# copied across; the old files are left where they are.
#
# A game is recognised by what its chronicle began with (the map's size, and
# the leader, civilisation and date of its first entry), which stay the same
# however far the game goes. A game file can also be opened or dropped on the
# reader like a UI.log.
#
# Exit codes for the .cmd: 2 no UI.log, 3 no export in it.
param([string]$Log, [string]$Reader, [string]$Earlier = "")

$ErrorActionPreference = "Stop"
$utf8 = New-Object System.Text.UTF8Encoding($false)
$q = [char]34
$latest = Join-Path $Reader "latest-log.js"
$games = Join-Path $Reader "games"
$index = Join-Path $Reader "library.js"

# Games kept by earlier versions elsewhere: copied across. A game already kept
# here (by its key, the part in brackets) is replaced only by a newer copy.
foreach ($old in @($Earlier -split '\|' | Where-Object { $_ })) {
  try {
    if (-not (Test-Path -LiteralPath $old)) { continue }
    $from = (Resolve-Path -LiteralPath $old).Path
    if (Test-Path -LiteralPath $games) { if ($from -eq (Resolve-Path -LiteralPath $games).Path) { continue } }
    foreach ($f in Get-ChildItem -LiteralPath $from -Filter "*.js" -File) {
      if ($f.Name -notmatch '\(([0-9a-f]+)\)\.js$') { continue }
      $k = $Matches[1]
      if (-not (Test-Path -LiteralPath $games)) { $null = New-Item -ItemType Directory -Path $games }
      $have = @(Get-ChildItem -LiteralPath $games -Filter "*($k).js" -File)
      if (@($have | Where-Object { $_.LastWriteTime -ge $f.LastWriteTime }).Count -gt 0) { continue }
      foreach ($h in $have) { Remove-Item -LiteralPath $h.FullName }
      Copy-Item -LiteralPath $f.FullName -Destination (Join-Path $games $f.Name)
      Write-Host ("Brought across from " + $from + ": " + $f.Name)
    }
  } catch { Write-Host ("Couldn't bring games across from " + $old) }
}

function Write-Library {
  # Rebuilt from the game files themselves, newest first.
  $items = @()
  if (Test-Path -LiteralPath $games) {
    foreach ($f in Get-ChildItem -LiteralPath $games -Filter "*.js" -File) {
      try {
        $sr = New-Object IO.StreamReader($f.FullName, [Text.Encoding]::UTF8)
        try { $first = $sr.ReadLine() } finally { $sr.Close() }
        if ($first -match '^TG_GAME\((\{.*\}), `$') {
          $meta = $Matches[1] | ConvertFrom-Json
          $items += [pscustomobject]@{ meta = $meta; json = $Matches[1]; file = "games/" + $f.Name }
        }
      } catch { }
    }
  }
  $items = @($items | Sort-Object { [string]$_.meta.savedSort } -Descending)
  $rows = foreach ($i in $items) { "  { ""file"": " + ($i.file | ConvertTo-Json -Compress) + ", ""meta"": " + $i.json + " }" }
  $body = "// Written by ""Open Book of Ages Reader.cmd"": the games kept in the games folder.`r`nwindow.TG_LIBRARY = [`r`n" + ([string]::Join(",`r`n", @($rows))) + "`r`n];`r`n"
  [IO.File]::WriteAllText($index, $body, $utf8)
  return $items.Count
}

if (-not (Test-Path -LiteralPath $Log)) {
  [IO.File]::WriteAllText($latest, 'window.TG_UILOG = null; window.TG_UILOG_AT = null;', $utf8)
  $null = Write-Library
  exit 2
}

# The game may still have UI.log open: read it without locking it.
$fs = [IO.File]::Open($Log, 'Open', 'Read', 'ReadWrite')
$rd = New-Object IO.StreamReader($fs, [Text.Encoding]::UTF8)
$t = $rd.ReadToEnd()
$rd.Close()
$lines = @(($t -split '\r?\n') | Where-Object { $_ -match 'CHRONICLE-DATA' } | ForEach-Object { $_.Substring($_.IndexOf('CHRONICLE-DATA')).Trim() })
$logTime = (Get-Item -LiteralPath $Log).LastWriteTime
$when = $logTime.ToString('d MMM yyyy, HH:mm')
$js = 'window.TG_UILOG = ' + $q + [string]::Join('\n', $lines) + $q + '; window.TG_UILOG_AT = ' + $q + $when + $q + ';'
[IO.File]::WriteAllText($latest, $js, $utf8)
Write-Host ('Found ' + $lines.Count + ' lines of chronicle export.')
if ($lines.Count -eq 0) { $null = Write-Library; exit 3 }

# Each export in the log, whole ones only, in the order they were made.
$exports = [ordered]@{}
foreach ($l in $lines) {
  if ($l -match '^CHRONICLE-DATA\s+([BU]-[0-9a-z]+)\s+(\d+)/(\d+)\s+(\S*)') {
    $id = $Matches[1]; $i = [int]$Matches[2]; $n = [int]$Matches[3]
    if (-not $exports.Contains($id)) { $exports[$id] = @{ n = $n; parts = [string[]]::new($n); lines = [string[]]::new($n); got = 0 } }
    $x = $exports[$id]
    if ($i -ge 1 -and $i -le $x.n -and $null -eq $x.parts[$i - 1]) { $x.parts[$i - 1] = $Matches[4]; $x.lines[$i - 1] = $l; $x.got = $x.got + 1 }
  }
}

function Get-Field([string]$json, [string]$name) {
  $m = [regex]::Match($json, '"' + $name + '":"((?:[^"\\]|\\.)*)"')
  if ($m.Success) { try { return ('"' + $m.Groups[1].Value + '"' | ConvertFrom-Json) } catch { return $m.Groups[1].Value } }
  return ""
}

$kept = @{}
foreach ($id in $exports.Keys) {
  $x = $exports[$id]
  if ($x.got -ne $x.n) { continue }
  try {
    $s = [string]::Join('', $x.parts)
    if ($id.StartsWith('B-')) { $json = [Text.Encoding]::UTF8.GetString([Convert]::FromBase64String($s)) }
    else { $json = [System.Net.WebUtility]::UrlDecode($s) }
  } catch { Write-Host "An export couldn't be read; skipped."; continue }
  $begin = [regex]::Match($json, '\{"type":"begin",[^{}]*\}').Value
  $map = [regex]::Match($json, '"map":\{"w":(\d+),"h":(\d+)')
  $leader = Get-Field $begin 'leader'; $civ = Get-Field $begin 'civ'; $date = Get-Field $begin 'date'
  $turn = [regex]::Match($begin, '"turn":(\d+)').Groups[1].Value
  $size = if ($map.Success) { $map.Groups[1].Value + 'x' + $map.Groups[2].Value } else { '' }
  $sig = "$size|$leader|$civ|$date|$turn"
  $sha = [Security.Cryptography.SHA1]::Create()
  $key = (-join ($sha.ComputeHash([Text.Encoding]::UTF8.GetBytes($sig))[0..4] | ForEach-Object { $_.ToString('x2') }))
  # Later exports of the same game replace earlier ones.
  $kept[$key] = @{ lines = $x.lines; title = (Get-Field $json 'title'); exportedAt = (Get-Field $json 'exportedAt'); realm = (Get-Field $json 'realm');
    leader = $leader; civ = $civ; entries = ([regex]::Matches($json, '\{"type":"')).Count }
}

if (-not (Test-Path -LiteralPath $games)) { $null = New-Item -ItemType Directory -Path $games }
$bad = [IO.Path]::GetInvalidFileNameChars() + [char[]]'()[]'
foreach ($key in $kept.Keys) {
  $g = $kept[$key]
  $who = (($g.leader, $g.civ) | Where-Object { $_ }) -join ' of '
  if (-not $who) { $who = 'Game' }
  $safeName = -join ($who.ToCharArray() | Where-Object { $bad -notcontains $_ })
  $name = "$safeName ($key).js"
  # The one file for this game (even if an earlier one was named differently).
  foreach ($old in Get-ChildItem -LiteralPath $games -Filter "*($key).js" -File) { if ($old.Name -ne $name) { Remove-Item -LiteralPath $old.FullName } }
  $meta = [ordered]@{ key = $key; title = $g.title; realm = $g.realm; leader = $g.leader; civ = $g.civ; exportedAt = $g.exportedAt; saved = $when; savedSort = $logTime.ToString('yyyyMMddHHmmss'); entries = $g.entries }
  $head = 'TG_GAME(' + ($meta | ConvertTo-Json -Compress) + ', `'
  $body = $head + "`r`n" + [string]::Join("`r`n", $g.lines) + "`r`n" + '`);' + "`r`n"
  [IO.File]::WriteAllText((Join-Path $games $name), $body, $utf8)
  Write-Host ("Kept in the library: " + $name)
}
$count = Write-Library
Write-Host ("Your library holds $count game" + $(if ($count -eq 1) { '' } else { 's' }) + '.')
exit 0
