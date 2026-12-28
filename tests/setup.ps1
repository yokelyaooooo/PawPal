# Check the actual embedded wizard. Install only on the disposable hosted runner.
param([switch]$Install)
$ErrorActionPreference = 'Stop'
if ($Install -and ($env:GITHUB_ACTIONS -ne 'true' -or $env:PAWPAL_RUNNER -ne 'github-hosted')) {
    throw 'Full installation checks run only on a disposable GitHub runner.'
}
Add-Type -AssemblyName UIAutomationClient,UIAutomationTypes
$version = (Get-Content -Raw -Encoding UTF8 package.json | ConvertFrom-Json).version
$exe = (Resolve-Path -LiteralPath "release\PawPal-Setup-$version-x64.exe").Path
$parent = Join-Path ([IO.Path]::GetTempPath()) ("PawPal Test " + [Guid]::NewGuid().ToString('N'))
$target = Join-Path $parent 'PawPal'
$root = [Windows.Automation.AutomationElement]::RootElement
function Get-WizardControl([string]$Name) {
    $property = [Windows.Automation.AutomationElement]::AutomationIdProperty
    $condition = [Windows.Automation.PropertyCondition]::new($property, $Name)
    $control = $window.FindFirst([Windows.Automation.TreeScope]::Descendants, $condition)
    if (!$control) { throw "Missing control $Name" }
    return $control
}
function Invoke-WizardButton([string]$Name) {
    (Get-WizardControl $Name).GetCurrentPattern([Windows.Automation.InvokePattern]::Pattern).Invoke()
}
$launcher = Start-Process -FilePath $exe -ArgumentList "/currentuser /D=$parent" -PassThru -WindowStyle Hidden
try {
    $deadline = [DateTime]::UtcNow.AddSeconds(35)
    do {
        Start-Sleep -Milliseconds 400
        $wizard = Get-CimInstance Win32_Process -Filter "ParentProcessId=$($launcher.Id) AND Name='PawPalSetup.exe'"
        if ($wizard) {
            $property = [Windows.Automation.AutomationElement]::ProcessIdProperty
            $condition = [Windows.Automation.PropertyCondition]::new($property, [int]$wizard.ProcessId)
            $window = $root.FindFirst([Windows.Automation.TreeScope]::Children,$condition)
        }
    } until ($window -or $launcher.HasExited -or [DateTime]::UtcNow -gt $deadline)
    if (!$window) { throw 'The embedded WPF window failed to open' }
    $field = (Get-WizardControl 'Folder').GetCurrentPattern([Windows.Automation.ValuePattern]::Pattern)
    if ($field.Current.Value -ne $target) { throw "Initial path was $($field.Current.Value)" }
    $field.SetValue($target)
    if (!(Get-WizardControl 'Hint').Current.Name.EndsWith($target)) { throw 'Duplicate directory' }
    $field.SetValue($parent)
    if (!(Get-WizardControl 'Hint').Current.Name.EndsWith($target)) { throw 'Missing PawPal suffix' }
    Write-Output "Installation directory preview verified in $($window.Current.Name)"
    if ($Install) {
        Invoke-WizardButton 'Primary'
        $deadline = [DateTime]::UtcNow.AddSeconds(150)
        do {
            Start-Sleep -Milliseconds 700
        } until ((Get-WizardControl 'Cancel').Current.IsEnabled -or [DateTime]::UtcNow -gt $deadline)
        foreach ($file in 'PawPal.exe','Uninstall PawPal.exe','resources\PawInput.exe','resources\app.asar') {
            if (!(Test-Path -LiteralPath (Join-Path $target $file))) { throw "Installer did not write $file" }
        }
    }
    Invoke-WizardButton 'Cancel'
    if (!$launcher.WaitForExit(15000)) { throw 'Setup did not exit' }
    if ($Install -and $launcher.ExitCode -ne 0) { throw "Setup exit code $($launcher.ExitCode)" }
} finally {
    if (!$launcher.HasExited) {
        if ($window) { $window.GetCurrentPattern([Windows.Automation.WindowPattern]::Pattern).Close() }
        if (!$launcher.WaitForExit(3000)) { $launcher.Kill() }
    }
}
if ($Install) {
    $uninstaller = Start-Process -FilePath (Join-Path $target 'Uninstall PawPal.exe') -ArgumentList '/S /currentuser' -WindowStyle Hidden -PassThru
    if (!$uninstaller.WaitForExit(45000) -or $uninstaller.ExitCode -ne 0) { throw 'Uninstall failed' }
    for ($i = 0; $i -lt 40 -and (Test-Path -LiteralPath "$target\PawPal.exe"); $i++) { Start-Sleep -Milliseconds 500 }
    if (Test-Path -LiteralPath "$target\PawPal.exe") { throw 'PawPal.exe remained after uninstall' }
}
