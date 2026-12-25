[CmdletBinding()]
param(
    [string]$BackendPath,
    [string]$EnvFile,
    [ValidateRange(1024, 65535)][int]$GatewayPort = 5500,
    [ValidateRange(1024, 65535)][int]$FrontendPort = 5173,
    [switch]$Stop
)

$ErrorActionPreference = 'Stop'
$frontendRoot = $PSScriptRoot
$integrationRoot = Join-Path $frontendRoot 'integration'
$projectName = 'medicalcenter-local'
if (-not $BackendPath) {
    $BackendPath = Split-Path -Parent $frontendRoot
}

$backendRoot = (Resolve-Path -LiteralPath $BackendPath).Path
$backendCompose = Join-Path $backendRoot 'docker-compose.yaml'
$overlayCompose = Join-Path $integrationRoot 'docker-compose.local.override.yaml'

if (-not (Test-Path -LiteralPath $backendCompose -PathType Leaf) -or
    -not (Test-Path -LiteralPath (Join-Path $backendRoot 'ApiGateway/ApiGateway.csproj') -PathType Leaf)) {
    throw 'В -BackendPath укажите папку бэкенда с docker-compose.yaml и каталогом ApiGateway.'
}

if (-not (Get-Command docker -ErrorAction SilentlyContinue)) {
    throw 'Docker не найден. Установите Docker Desktop и включите Linux containers.'
}

function New-LocalSecret {
    $buffer = New-Object byte[] 24
    $random = [System.Security.Cryptography.RandomNumberGenerator]::Create()
    try {
        $random.GetBytes($buffer)
        return [System.BitConverter]::ToString($buffer).Replace('-', '').ToLowerInvariant()
    }
    finally {
        $random.Dispose()
    }
}

if ($EnvFile) {
    $environmentPath = (Resolve-Path -LiteralPath $EnvFile).Path
    if (-not (Test-Path -LiteralPath $environmentPath -PathType Leaf)) {
        throw 'В -EnvFile укажите существующий файл окружения.'
    }
}
else {
    $environmentPath = Join-Path $backendRoot '.env'

    if (-not (Test-Path -LiteralPath $environmentPath -PathType Leaf)) {
        $localConfig = Join-Path ([Environment]::GetFolderPath('LocalApplicationData')) 'MedicalCenter'
        $sha256 = [System.Security.Cryptography.SHA256]::Create()
        try {
            $backendHash = [System.BitConverter]::ToString(
                $sha256.ComputeHash([System.Text.Encoding]::UTF8.GetBytes($backendRoot.ToLowerInvariant()))
            ).Replace('-', '').ToLowerInvariant().Substring(0, 12)
        }
        finally {
            $sha256.Dispose()
        }
        $environmentPath = Join-Path $localConfig ($backendHash + '.env')

        if (-not $Stop -and -not (Test-Path -LiteralPath $environmentPath -PathType Leaf)) {
            [void][System.IO.Directory]::CreateDirectory($localConfig)
            $variables = @(
                'POSTGRES_USER=medicalcenter',
                ('POSTGRES_PASSWORD=' + (New-LocalSecret)),
                'RABBITMQ_USER=medicalcenter',
                ('RABBITMQ_PASSWORD=' + (New-LocalSecret)),
                'MONGO_USER=medicalcenter',
                ('MONGO_PASSWORD=' + (New-LocalSecret)),
                'MINIO_ROOT_USER=medicalcenter',
                ('MINIO_ROOT_PASSWORD=' + (New-LocalSecret)),
                ('JWT_SECRET_KEY=' + (New-LocalSecret)),
                'RESEND_API_KEY=re_local_disabled'
            )
            $utf8 = New-Object System.Text.UTF8Encoding($false)
            [System.IO.File]::WriteAllLines($environmentPath, $variables, $utf8)
            Write-Host 'Созданы локальные параметры окружения. Отправка писем требует действующего ключа Resend.'
        }
    }
}

$previousEnvironment = @{}
$settings = @{
    MEDICALCENTER_INTEGRATION_DIR = $integrationRoot
    MEDICALCENTER_GATEWAY_PORT = [string]$GatewayPort
    MEDICALCENTER_GATEWAY_URL = "http://127.0.0.1:$GatewayPort"
    VITE_API_BASE_URL = '/'
}
foreach ($name in $settings.Keys) {
    $previousEnvironment[$name] = [Environment]::GetEnvironmentVariable($name, 'Process')
    [Environment]::SetEnvironmentVariable($name, $settings[$name], 'Process')
}

$compose = @(
    'compose', '--project-directory', $backendRoot, '--project-name', $projectName,
    '-f', $backendCompose, '-f', $overlayCompose
)
if (Test-Path -LiteralPath $environmentPath -PathType Leaf) {
    $compose += @('--env-file', $environmentPath)
}

try {
    & docker info --format '{{.ServerVersion}}' 2>$null | Out-Null
    if ($LASTEXITCODE -ne 0) {
        throw 'Docker Engine недоступен. Запустите Docker Desktop, дождитесь готовности Linux Engine и повторите команду.'
    }

    $projectContainers = & docker ps -aq --filter "label=com.docker.compose.project=$projectName"
    if ($LASTEXITCODE -ne 0) { throw 'Не удалось проверить, какие контейнеры принадлежат локальному стеку.' }
    foreach ($container in $projectContainers) {
        $labelJson = & docker inspect --format '{{json .Config.Labels}}' $container
        if ($LASTEXITCODE -ne 0) { throw 'Не удалось проверить каталог работающего локального стека.' }
        $labels = $labelJson | ConvertFrom-Json
        $workingDirectory = $labels.'com.docker.compose.project.working_dir'
        if ($workingDirectory -ne $backendRoot) {
            throw "Локальный стек уже относится к другой папке бэкенда. Для остановки используйте -BackendPath '$workingDirectory'."
        }
    }

    if ($Stop) {
        & docker @compose down
        if ($LASTEXITCODE -ne 0) { throw 'Не удалось остановить Docker Compose.' }
        return
    }

    if ($GatewayPort -eq $FrontendPort) {
        throw 'Укажите разные порты шлюза и фронтенда.'
    }

    if (-not (Get-Command node -ErrorAction SilentlyContinue) -or
        -not (Get-Command npm.cmd -ErrorAction SilentlyContinue)) {
        throw 'Для фронтенда установите Node.js 22.12 или новее.'
    }

    $nodeVersionText = & node -p 'process.versions.node'
    if ($LASTEXITCODE -ne 0 -or [version]$nodeVersionText -lt [version]'22.12.0') {
        throw 'Для фронтенда установите Node.js 22.12 или новее.'
    }

    & docker @compose config --quiet
    if ($LASTEXITCODE -ne 0) {
        throw 'Не удалось загрузить Docker Compose. Обновите Docker Desktop: для файла переопределений нужен Docker Compose 2.24.4 или новее.'
    }

    Push-Location -LiteralPath $frontendRoot
    try {
        if (-not (Test-Path -LiteralPath 'node_modules/.bin/vite.cmd' -PathType Leaf)) {
            & npm.cmd ci
            if ($LASTEXITCODE -ne 0) { throw 'Не удалось установить зависимости фронтенда через npm ci.' }
        }

        Write-Host 'Собираем и запускаем бэкенд MedicalCenter. Первый запуск может занять несколько минут.'
        $services = @()
        & docker @compose up -d --build @services
        if ($LASTEXITCODE -ne 0) {
            & docker @compose ps --all
            throw 'Бэкенд не запустился. Посмотрите ошибку Docker выше. Если порт шлюза занят, повторите команду с другим -GatewayPort.'
        }

        $probe = "http://127.0.0.1:$GatewayPort/services/api/v1/services?pageNumber=1&pageSize=10"
        $deadline = [DateTime]::UtcNow.AddSeconds(90)
        $ready = $false

        do {
            try {
                $response = Invoke-WebRequest -Uri $probe -UseBasicParsing -TimeoutSec 3
                $ready = $response.StatusCode -eq 200 -and $response.Headers['Content-Type'] -match 'application/json'
            }
            catch {
                $ready = $false
            }

            if (-not $ready) { Start-Sleep -Seconds 2 }
        } while (-not $ready -and [DateTime]::UtcNow -lt $deadline)

        if (-not $ready) {
            & docker @compose ps --all
            throw "Шлюз не вернул JSON по адресу $probe. Проверьте состояние gateway и services-api."
        }

        Write-Host "Кабинет MedicalCenter: http://127.0.0.1:$FrontendPort/"
        Write-Host "API Gateway: http://127.0.0.1:$GatewayPort/ (корневой URL не содержит веб-страницы)."
        & npm.cmd run dev -- --host 127.0.0.1 --port $FrontendPort --strictPort
        if ($LASTEXITCODE -ne 0) {
            throw 'Не удалось запустить фронтенд. Если порт занят, повторите команду с другим -FrontendPort.'
        }
    }
    finally {
        Pop-Location
    }
}
finally {
    foreach ($name in $previousEnvironment.Keys) {
        [Environment]::SetEnvironmentVariable($name, $previousEnvironment[$name], 'Process')
    }
}

