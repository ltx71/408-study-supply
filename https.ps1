$ErrorActionPreference='Stop'
Set-Location $PSScriptRoot
$tool=(Get-ChildItem "$env:ProgramFiles\Java\*\bin\keytool.exe" | Select-Object -Last 1).FullName
if(!$tool){$tool='keytool.exe'}
New-Item -Type Directory -Force .tls | Out-Null
if(!(Test-Path .tls/pass)){[guid]::NewGuid().ToString('N')|Set-Content .tls/pass -Encoding ascii}
$env:ISLES_TLS_PASS=Get-Content .tls/pass
if(!(Test-Path .tls/localhost.p12)){
 & $tool -genkeypair -alias localhost -keyalg RSA -keysize 2048 -validity 365 -storetype PKCS12 -keystore .tls/localhost.p12 -storepass:env ISLES_TLS_PASS -keypass:env ISLES_TLS_PASS -dname CN=localhost -ext SAN=dns:localhost,ip:127.0.0.1
 if($LASTEXITCODE){throw 'Certificate generation failed'}
}
$jar=Get-Item (Join-Path $PSScriptRoot "408补给站.jar")
& java "-Dfile.encoding=UTF-8" -jar $jar.FullName --host=127.0.0.1 --port=4443
