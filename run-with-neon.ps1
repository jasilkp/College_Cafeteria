$ErrorActionPreference = 'Stop'

$projectRoot = $PSScriptRoot
$envFile = Join-Path $projectRoot '.env.local'
$appJar = Join-Path $projectRoot 'target\cafeteria-preorder-1.0.0.jar'

if (-not (Test-Path -LiteralPath $envFile)) {
    throw 'Neon environment file .env.local was not found. Run neon init first.'
}
if (-not (Test-Path -LiteralPath $appJar)) {
    throw 'Backend JAR not found. Build it with Maven before starting the Neon profile.'
}

$databaseLine = Get-Content -LiteralPath $envFile | Where-Object { $_ -match '^\s*DATABASE_URL=' } | Select-Object -First 1
if (-not $databaseLine) {
    throw 'DATABASE_URL is missing from .env.local. Reconnect the Neon project with neon init.'
}

$connectionString = ($databaseLine -replace '^\s*DATABASE_URL=', '').Trim()
if (($connectionString.StartsWith('"') -and $connectionString.EndsWith('"')) -or
    ($connectionString.StartsWith("'") -and $connectionString.EndsWith("'"))) {
    $connectionString = $connectionString.Substring(1, $connectionString.Length - 2)
}

$neonUri = [Uri]$connectionString
if ($neonUri.Scheme -notin @('postgresql', 'postgres')) {
    throw 'DATABASE_URL is not a PostgreSQL connection string.'
}

$credentials = [Uri]::UnescapeDataString($neonUri.UserInfo)
$separator = $credentials.IndexOf(':')
if ($separator -lt 1) {
    throw 'DATABASE_URL does not contain the expected database role and password.'
}

$databaseUser = $credentials.Substring(0, $separator)
$databasePassword = $credentials.Substring($separator + 1)
$jwtLine = Get-Content -LiteralPath $envFile | Where-Object { $_ -match '^\s*JWT_SECRET=' } | Select-Object -First 1
if (-not $jwtLine) {
    throw 'JWT_SECRET is missing from .env.local. Add a private, randomly generated JWT_SECRET before starting the backend.'
}
$jwtSecret = ($jwtLine -replace '^\s*JWT_SECRET=', '').Trim().Trim('"').Trim("'")
if ([string]::IsNullOrWhiteSpace($jwtSecret)) {
    throw 'JWT_SECRET in .env.local cannot be empty.'
}
$databaseName = [Uri]::UnescapeDataString($neonUri.AbsolutePath.TrimStart('/'))
if ([string]::IsNullOrWhiteSpace($databaseName)) {
    throw 'DATABASE_URL does not specify a database name.'
}

$previousEnvironment = @{
    SPRING_PROFILES_ACTIVE = $env:SPRING_PROFILES_ACTIVE
    DB_URL = $env:DB_URL
    DB_USERNAME = $env:DB_USERNAME
    DB_PASSWORD = $env:DB_PASSWORD
    JWT_SECRET = $env:JWT_SECRET
}
$databasePort = if ($neonUri.Port -gt 0) { $neonUri.Port } else { 5432 }
$jdbcUrl = 'jdbc:postgresql://{0}:{1}/{2}?sslmode=require' -f $neonUri.Host, $databasePort, $databaseName
$exitCode = 0

Push-Location $projectRoot
try {
    $env:SPRING_PROFILES_ACTIVE = 'cloud'
    $env:DB_URL = $jdbcUrl
    $env:DB_USERNAME = $databaseUser
    $env:DB_PASSWORD = $databasePassword
    $env:JWT_SECRET = $jwtSecret

    Write-Host 'Starting the backend with the Neon PostgreSQL database. Connection credentials will not be displayed.'
    & java -jar $appJar
    $exitCode = $LASTEXITCODE
}
finally {
    foreach ($name in @('SPRING_PROFILES_ACTIVE', 'DB_URL', 'DB_USERNAME', 'DB_PASSWORD', 'JWT_SECRET')) {
        if ($null -eq $previousEnvironment[$name]) {
            Remove-Item "Env:$name" -ErrorAction SilentlyContinue
        } else {
            Set-Item "Env:$name" $previousEnvironment[$name]
        }
    }
    Pop-Location
}

if ($exitCode -ne 0) {
    throw "Backend exited with code $exitCode. Check the startup error above."
}
