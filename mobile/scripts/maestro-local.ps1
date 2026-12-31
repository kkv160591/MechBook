param(
  [Parameter(Mandatory = $true, Position = 0)]
  [ValidateSet("start", "test")]
  [string]$Action,

  [string]$Phone,
  [string]$Pin,
  [switch]$IncludePayment
)

$ErrorActionPreference = "Stop"

$mobileRoot = Split-Path -Parent $PSScriptRoot
$repoRoot = Split-Path -Parent $mobileRoot
$backendEnv = Join-Path $repoRoot "backend\.env"
$androidSdk = if ($env:ANDROID_HOME) {
  $env:ANDROID_HOME
} elseif ($env:ANDROID_SDK_ROOT) {
  $env:ANDROID_SDK_ROOT
} else {
  Join-Path $env:LOCALAPPDATA "Android\Sdk"
}

if (-not (Test-Path (Join-Path $androidSdk "platform-tools\adb.exe"))) {
  throw "Android SDK platform-tools are missing from $androidSdk."
}

$env:ANDROID_HOME = $androidSdk
$env:ANDROID_SDK_ROOT = $androidSdk
$maestroBin = Join-Path $env:LOCALAPPDATA "Programs\Maestro\bin"
$env:PATH = @(
  $maestroBin,
  (Join-Path $androidSdk "platform-tools"),
  (Join-Path $androidSdk "emulator"),
  $env:PATH
) -join ";"

if (-not (Test-Path $backendEnv)) {
  throw "backend\.env is required for local Maestro testing."
}

$settings = @{}
foreach ($line in Get-Content $backendEnv) {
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

try {
  $dynamoEndpoint = [uri]$settings["DYNAMODB_ENDPOINT"]
} catch {
  throw "DYNAMODB_ENDPOINT must be set to a valid loopback URL in backend\.env."
}

if (-not $settings["DYNAMODB_ENDPOINT"]) {
  throw "DYNAMODB_ENDPOINT must be set to local DynamoDB in backend\.env."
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

$apiPort = if ($settings["PORT"]) { $settings["PORT"] } else { "3001" }
$apiUrl = "http://127.0.0.1:$apiPort"
try {
  $health = Invoke-RestMethod -Uri $apiUrl -TimeoutSec 5
} catch {
  throw "The local backend is not responding at $apiUrl. Start it with backend npm run maestro:local."
}

if ($health.message -ne "GarageBook API Running" -or $health.localOnly -ne $true) {
  throw "The backend at $apiUrl is not running with the guarded local-only configuration."
}

Push-Location $mobileRoot
try {
  if ($Action -eq "start") {
    $env:EXPO_PUBLIC_API_URL = "http://10.0.2.2:$apiPort"
    npx.cmd expo run:android
    if ($LASTEXITCODE -ne 0) {
      exit $LASTEXITCODE
    }
    return
  }

  if (-not $Phone -or $Phone -notmatch '^[6-9]\d{9}$') {
    throw "Supply a valid local owner phone with -Phone."
  }

  if (-not $Pin -or $Pin -notmatch '^\d{4}$') {
    throw "Supply the local owner 4-digit PIN with -Pin."
  }

  if (-not (Get-Command maestro -ErrorAction SilentlyContinue)) {
    throw "Maestro CLI is required. Install it from https://maestro.mobile.dev/ and retry."
  }

  $runId = (Get-Date).ToString("yyyyMMddHHmmssfff")
  $customerPhone = "9" + (Get-Random -Minimum 100000000 -Maximum 999999999)
  $workerPhone = "8" + (Get-Random -Minimum 100000000 -Maximum 999999999)
  $flows = @(
    @{
      Path = ".maestro\flows\auth-validation.yaml"
      ExtraEnv = @()
    },
    @{
      Path = ".maestro\flows\owner-regression.yaml"
      ExtraEnv = @(
        "-e", "MAESTRO_RUN_ID=$runId",
        "-e", "MAESTRO_CUSTOMER_PHONE=$customerPhone",
        "-e", "MAESTRO_WORKER_PHONE=$workerPhone"
      )
    },
    @{
      Path = ".maestro\flows\inventory-crud.yaml"
      ExtraEnv = @(
        "-e", "MAESTRO_RUN_ID=$runId"
      )
    },
    @{
      Path = ".maestro\flows\job-lifecycle.yaml"
      ExtraEnv = @(
        "-e", "MAESTRO_RUN_ID=$runId"
      )
    }
  )

  foreach ($flow in $flows) {
    $maestroArgs = @(
      "test",
      "-e", "MAESTRO_PHONE=$Phone",
      "-e", "MAESTRO_PIN=$Pin"
    ) + $flow.ExtraEnv + @($flow.Path)

    & maestro @maestroArgs
    if ($LASTEXITCODE -ne 0) {
      exit $LASTEXITCODE
    }
  }

  $workerArgs = @(
    "test",
    "-e", "MAESTRO_WORKER_PHONE=$workerPhone",
    "-e", "MAESTRO_WORKER_PIN=2468",
    ".maestro\flows\worker-permissions.yaml"
  )
  & maestro @workerArgs
  if ($LASTEXITCODE -ne 0) {
    exit $LASTEXITCODE
  }

  if ($IncludePayment) {
    $paymentArgs = @(
      "test",
      "-e", "MAESTRO_PHONE=$Phone",
      "-e", "MAESTRO_PIN=$Pin",
      ".maestro\flows\payment-test-card.yaml"
    )
    & maestro @paymentArgs
    if ($LASTEXITCODE -ne 0) {
      exit $LASTEXITCODE
    }
  }
} finally {
  Pop-Location
}
