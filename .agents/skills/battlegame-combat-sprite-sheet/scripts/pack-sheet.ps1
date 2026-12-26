[CmdletBinding()]
param(
    [Parameter(Mandatory = $true)] [string] $Layout,
    [Parameter(Mandatory = $true)] [string] $Output,
    [string] $SheetId,
    [string] $ImagePath,
    [switch] $Overwrite
)

$ErrorActionPreference = 'Stop'
if ([bool]$SheetId -ne [bool]$ImagePath) {
    throw 'Provide SheetId and ImagePath together to print the game definition.'
}
if ($SheetId -and $SheetId -cnotmatch '^[A-Za-z_$][A-Za-z0-9_$]*$') {
    throw 'SheetId must be a JavaScript identifier.'
}

$layoutPath = (Get-Item -LiteralPath $Layout).FullName
$outputPath = $ExecutionContext.SessionState.Path.GetUnresolvedProviderPathFromPSPath($Output)
if (-not ('BattleGameSpriteSheetPacker' -as [type])) {
    Add-Type -AssemblyName System.Drawing
    Add-Type -Path (Join-Path $PSScriptRoot 'SpriteSheetPacker.cs') -ReferencedAssemblies 'System.Drawing', 'System.Core', 'System.Web.Extensions'
}
$result = [BattleGameSpriteSheetPacker]::Write($layoutPath, $outputPath, $Overwrite.IsPresent)
if (-not $SheetId) {
    '{0}: {1} frames, {2}x{3}, transparent borders' -f $outputPath, $result.FrameCount, $result.Width, $result.Height
    return
}

$definition = [ordered]@{
    image = $ImagePath
    artScale = $result.ArtScale
    frames = [ordered]@{}
}
foreach ($frame in $result.Frames) {
    if (-not $definition.frames.Contains($frame.Pose)) {
        $definition.frames[$frame.Pose] = [System.Collections.Generic.List[object]]::new()
    }
    $definition.frames[$frame.Pose].Add([ordered]@{
        x = $frame.X; y = $frame.Y; w = $frame.Width; h = $frame.Height
        ox = $frame.OriginX; oy = $frame.OriginY
    })
}
'Game.Data.Sheets.' + $SheetId + ' = ' + (ConvertTo-Json -InputObject $definition -Depth 8) + ';'
