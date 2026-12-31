# Sobe o ambiente de desenvolvimento. Ctrl+C encerra só o que este script abriu.
#   -Celular  aceita acesso pela rede local e mostra os endereços para o telefone
#   -Faixa k  0 a 9, para rodar mais de uma cópia: cada faixa tem portas, projeto Compose e banco próprios
#   -Email    sobe também o Mailpit, que recebe os e-mails do desenvolvimento sem enviá-los
param(
    [switch]$Celular,
    [ValidateRange(0, 9)][int]$Faixa = 0,
    [switch]$Email
)

$ErrorActionPreference = 'Stop'
$raiz = Split-Path $PSScriptRoot -Parent
$backend = Join-Path $raiz 'backend'
$frontend = Join-Path $raiz 'frontend'
$abertos = @()
$abriuMysql = $false
$abriuMailpit = $false

# A faixa 0 é a de sempre; as outras somam k a uma base própria.
if ($Faixa -eq 0) {
    $portaSite, $portaApi, $portaGestao, $portaMysql = 5181, 8091, 9090, 3311
    $projeto = 'horto-dev'
} else {
    $portaSite, $portaApi, $portaGestao, $portaMysql = (5200 + $Faixa), (8100 + $Faixa), (9100 + $Faixa), (3320 + $Faixa)
    $projeto = "horto-dev-$Faixa"
}
$portaSmtp = 1025 + $Faixa
$portaCaixa = 8025 + $Faixa
$ambienteAntes = @{}
$pathAntes = $env:PATH

function Set-Ambiente($nome, $valor) {
    if (-not $ambienteAntes.ContainsKey($nome)) {
        $ambienteAntes[$nome] = [Environment]::GetEnvironmentVariable($nome, 'Process')
    }
    [Environment]::SetEnvironmentVariable($nome, $valor, 'Process')
}

function Restore-Ambiente {
    foreach ($nome in @($ambienteAntes.Keys)) {
        [Environment]::SetEnvironmentVariable($nome, $ambienteAntes[$nome], 'Process')
    }
    $ambienteAntes.Clear()
}

function Test-Porta($porta) {
    [bool](Get-NetTCPConnection -State Listen -LocalPort $porta -ErrorAction SilentlyContinue)
}

function Wait-Para($descricao, $segundos, $processo, [scriptblock]$teste) {
    Write-Host "Esperando $descricao..."
    $fim = (Get-Date).AddSeconds($segundos)
    while ((Get-Date) -lt $fim) {
        if (& $teste) { return }
        if ($processo -and $processo.HasExited) { throw "$descricao parou antes de ficar pronto. Veja as mensagens acima." }
        Start-Sleep -Seconds 1
    }
    throw "$descricao não ficou pronto em $segundos segundos."
}

# Java 21: usa JAVA_HOME se for o 21; senão, o java do PATH.
function Find-Java21 {
    $opcoes = @()
    if ($env:JAVA_HOME) { $opcoes += Join-Path $env:JAVA_HOME 'bin\java.exe' }
    $opcoes += @(Get-Command java.exe -All -ErrorAction SilentlyContinue | ForEach-Object { $_.Source })
    foreach ($java in $opcoes) {
        if (-not (Test-Path -LiteralPath $java)) { continue }
        # O java escreve em stderr; o cmd junta as saídas sem virar erro no PowerShell 5.1.
        $texto = (cmd /c "`"$java`" -XshowSettings:properties -version 2>&1") -join "`n"
        if ($texto -match 'java\.specification\.version = 21\b' -and $texto -match 'java\.home = (.+)') {
            return $Matches[1].Trim()
        }
    }
    throw 'Java 21 não encontrado no JAVA_HOME nem no PATH.'
}

try {
    # Há PC sem o System32 no PATH; cmd, taskkill e o mvnw precisam dele.
    $sistema = Join-Path $env:SystemRoot 'System32'
    $env:PATH = "$sistema;$sistema\WindowsPowerShell\v1.0;$env:PATH"

    if (-not (Test-Path -LiteralPath (Join-Path $raiz '.env'))) { & (Join-Path $PSScriptRoot 'criar-env.ps1') }

    cmd /c 'docker info >nul 2>&1'
    if ($LASTEXITCODE -ne 0) { throw 'O Docker não está respondendo. Abra o Docker Desktop e tente de novo.' }
    foreach ($porta in $portaApi, $portaGestao, $portaSite) {
        if (Test-Porta $porta) { throw "A porta $porta já está em uso. Feche o programa que a usa e tente de novo." }
    }
    $javaHome = Find-Java21
    $node = (Get-Command node.exe).Source

    # Banco. O projeto vai em cada comando (-p), para o encerramento parar o contêiner certo.
    Set-Ambiente 'MYSQL_PORTA' "$portaMysql"
    Set-Ambiente 'MAILPIT_PORTA_SMTP' "$portaSmtp"
    Set-Ambiente 'MAILPIT_PORTA_WEB' "$portaCaixa"
    Push-Location $raiz
    try {
        $jaRodava = cmd /c "docker compose -p $projeto ps -q --status running mysql"
        if ($LASTEXITCODE -ne 0) { throw 'O docker compose falhou. Confira o .env.' }
        $abriuMysql = -not $jaRodava
        Write-Host 'Subindo o MySQL e esperando a saúde...'
        cmd /c "docker compose -p $projeto up -d --wait --wait-timeout 180 mysql 2>&1"
        if ($LASTEXITCODE -ne 0) { throw "O MySQL não ficou saudável. Veja: docker compose -p $projeto logs mysql" }
        if ($Email) {
            $jaRodava = cmd /c "docker compose -p $projeto --profile email ps -q --status running mailpit"
            if ($LASTEXITCODE -ne 0) { throw 'O docker compose falhou ao consultar o Mailpit.' }
            $abriuMailpit = -not $jaRodava
            Write-Host 'Subindo o Mailpit...'
            cmd /c "docker compose -p $projeto --profile email up -d --wait --wait-timeout 180 mailpit 2>&1"
            if ($LASTEXITCODE -ne 0) { throw "O Mailpit não subiu. Veja: docker compose -p $projeto logs mailpit" }
        }
    } finally { Pop-Location }

    # Backend: gera o jar e fecha o Maven, para gastar menos memória.
    Set-Ambiente 'JAVA_HOME' $javaHome
    if (-not $env:MAVEN_OPTS) { Set-Ambiente 'MAVEN_OPTS' '-Xmx512m' }
    Write-Host 'Compilando o backend...'
    Push-Location $backend
    try {
        cmd /c '.\mvnw.cmd -q -B -ntp -DskipTests package'
        if ($LASTEXITCODE -ne 0) { throw 'A compilação do backend falhou.' }
    } finally { Pop-Location }

    foreach ($linha in [IO.File]::ReadAllLines((Join-Path $raiz '.env'))) {
        if ($linha -match '^\s*([A-Z][A-Z0-9_]*)=(.*)$') { Set-Ambiente $Matches[1] $Matches[2].Trim() }
    }
    Set-Ambiente 'SPRING_PROFILES_ACTIVE' 'dev,demo'
    # Fora da faixa 0, as variáveis de ambiente passam por cima do application.yml e do .env.
    if ($Faixa -ne 0) {
        Set-Ambiente 'DB_URL' ($env:DB_URL -replace '^(jdbc:mysql://[^/:]+):\d+/', "`${1}:$portaMysql/")
        # Sem a porta trocada, esta cópia usaria o banco de outra. A mensagem não cita o valor.
        if ($env:DB_URL -notmatch ":$portaMysql/") {
            throw "Não foi possível pôr a porta $portaMysql na DB_URL do .env. Use o formato jdbc:mysql://servidor:porta/banco."
        }
        Set-Ambiente 'SERVER_PORT' "$portaApi"
        Set-Ambiente 'MANAGEMENT_SERVER_PORT' "$portaGestao"
        Set-Ambiente 'APP_URL_PORTA' "$portaSite"
    }
    if ($Email) {
        Set-Ambiente 'EMAIL_HOST' '127.0.0.1'
        Set-Ambiente 'EMAIL_PORTA' "$portaSmtp"
        Set-Ambiente 'EMAIL_USUARIO' ''
        Set-Ambiente 'EMAIL_SENHA' ''
        Set-Ambiente 'EMAIL_REMETENTE' 'avisos@horto.test'
    }
    $java = Join-Path $javaHome 'bin\java.exe'
    $procBackend = Start-Process $java -ArgumentList '-Xmx384m', '-Duser.timezone=UTC', '-jar', 'target\horto-backend.jar' `
        -WorkingDirectory $backend -NoNewWindow -PassThru
    $null = $procBackend.Handle
    $abertos += $procBackend
    # O Vite não precisa das senhas: tira tudo do ambiente antes de abri-lo.
    Restore-Ambiente
    Wait-Para 'o backend' 180 $procBackend {
        try { (Invoke-WebRequest "http://127.0.0.1:$portaGestao/interno/health" -UseBasicParsing -TimeoutSec 3).StatusCode -eq 200 }
        catch { $false }
    }

    # Frontend
    if (-not (Test-Path -LiteralPath (Join-Path $frontend 'node_modules'))) {
        Push-Location $frontend
        try {
            cmd /c 'npm ci'
            if ($LASTEXITCODE -ne 0) { throw 'O npm ci falhou.' }
        } finally { Pop-Location }
    }
    # Lidas pelo vite.config.ts.
    Set-Ambiente 'HORTO_PORTA_SITE' "$portaSite"
    Set-Ambiente 'HORTO_PORTA_API' "$portaApi"
    $argumentos = @('node_modules\vite\bin\vite.js')
    if ($Celular) { $argumentos += '--host', '0.0.0.0' }
    $procVite = Start-Process $node -ArgumentList $argumentos -WorkingDirectory $frontend -NoNewWindow -PassThru
    $null = $procVite.Handle
    $abertos += $procVite
    Wait-Para 'o Vite' 60 $procVite { Test-Porta $portaSite }

    Write-Host ''
    Write-Host 'Pronto:'
    Write-Host "  http://admin.localhost:$portaSite"
    Write-Host "  http://painel.localhost:$portaSite"
    Write-Host "  http://flordeexemplo.localhost:$portaSite"
    if ($Email) { Write-Host "  http://127.0.0.1:$portaCaixa  (e-mails do Mailpit)" }
    if ($Celular) {
        $ip = Get-NetIPConfiguration | Where-Object { $_.IPv4DefaultGateway -and $_.NetAdapter.Status -eq 'Up' } |
            ForEach-Object { $_.IPv4Address.IPAddress } | Select-Object -First 1
        if ($ip) {
            Write-Host 'No celular, na mesma rede Wi-Fi:'
            foreach ($parte in 'admin', 'painel', 'flordeexemplo') { Write-Host "  http://${ip}:$portaSite/_dev/$parte" }
            Write-Host 'Se não abrir, o Firewall do Windows pode estar bloqueando o Node nesta rede.'
        } else { Write-Host 'Nenhuma rede local encontrada para o celular.' }
    }
    Write-Host 'Ctrl+C encerra.'

    while (-not ($abertos | Where-Object { $_.HasExited })) { Start-Sleep -Seconds 1 }
    Write-Host 'Um dos programas parou. Encerrando o resto.'
} finally {
    Restore-Ambiente
    foreach ($processo in $abertos) {
        if (-not $processo.HasExited) { cmd /c "taskkill /PID $($processo.Id) /T /F >nul 2>&1" }
    }
    if ($abriuMailpit) {
        Push-Location $raiz
        try { cmd /c "docker compose -p $projeto --profile email stop mailpit 2>&1" } finally { Pop-Location }
    }
    if ($abriuMysql) {
        Push-Location $raiz
        try { cmd /c "docker compose -p $projeto stop mysql 2>&1" } finally { Pop-Location }
    }
    $env:PATH = $pathAntes
}
