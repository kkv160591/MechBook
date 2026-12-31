$ErrorActionPreference = "Stop"

$backendRoot = Split-Path -Parent $PSScriptRoot
$envFile = Join-Path $backendRoot ".env"

if (-not (Test-Path $envFile)) {
  throw "backend\.env is required for local Maestro testing."
}

$settings = @{}
foreach ($line in Get-Content $envFile) {
  if ($line -match '^\s*([^#=]+?)\s*=\s*(.*?)\s*$') {
    $name = $matches[1].Trim()
    $value = $matches[2].Trim()
    if (
      ($value.StartsWith('"') -and $value.EndsWith('"')) -or
      ($value.StartsWith("'") -and $value.EndsWith("'"))
    ) {
      $value = $value.Substring(1, $value.Length - 2)
    }
    $settings[$name] = $value
  }
}

if ($settings["NODE_ENV"] -eq "production") {
  throw "Local Maestro testing refuses NODE_ENV=production."
}

if (-not $settings["DYNAMODB_ENDPOINT"]) {
  throw "DYNAMODB_ENDPOINT must be set to local DynamoDB in backend\.env."
}

try {
  $dynamoEndpoint = [uri]$settings["DYNAMODB_ENDPOINT"]
} catch {
  throw "DYNAMODB_ENDPOINT must be a valid loopback URL."
}

if ($dynamoEndpoint.Scheme -ne "http" -or -not $dynamoEndpoint.IsLoopback) {
  throw "Local Maestro testing refuses non-loopback DynamoDB endpoints."
}

$testKeyId = $settings["RAZORPAY_KEY_ID"]
if (
  $settings["RAZORPAY_MODE"] -ne "TEST" -or
  -not $testKeyId -or
  -not $testKeyId.StartsWith("rzp_test_") -or
  -not $settings["RAZORPAY_KEY_SECRET"]
) {
  throw "Local Maestro testing requires Razorpay TEST mode and test credentials."
}

if (-not (Test-NetConnection -ComputerName $dynamoEndpoint.Host -Port $dynamoEndpoint.Port -InformationLevel Quiet)) {
  throw "Local DynamoDB is not reachable at the configured loopback endpoint."
}

$env:MECHBOOK_LOCAL_ONLY = "true"
$env:NODE_ENV = "development"
$env:HOST = "127.0.0.1"
$env:PORT = if ($settings["PORT"]) { $settings["PORT"] } else { "3001" }
$env:DYNAMODB_ENDPOINT = $settings["DYNAMODB_ENDPOINT"]
$env:RAZORPAY_MODE = "TEST"
$env:RAZORPAY_KEY_ID = $settings["RAZORPAY_KEY_ID"]
$env:RAZORPAY_KEY_SECRET = $settings["RAZORPAY_KEY_SECRET"]
Remove-Item Env:AWS_LAMBDA_FUNCTION_NAME -ErrorAction SilentlyContinue

Push-Location $backendRoot
try {
  npm.cmd run dev
  if ($LASTEXITCODE -ne 0) {
    exit $LASTEXITCODE
  }
} finally {
  Pop-Location
}
