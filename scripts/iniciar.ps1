# Sobe o ambiente de desenvolvimento. Ctrl+C encerra só o que este script abriu.
#   -Celular  aceita acesso pela rede local e mostra os endereços para o telefone
param([switch]$Celular)

$ErrorActionPreference = 'Stop'
$raiz = Split-Path $PSScriptRoot -Parent
$backend = Join-Path $raiz 'backend'
$frontend = Join-Path $raiz 'frontend'
$abertos = @()
$abriuMysql = $false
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
    foreach ($porta in 8091, 9090, 5181) {
        if (Test-Porta $porta) { throw "A porta $porta já está em uso. Feche o programa que a usa e tente de novo." }
    }
    $javaHome = Find-Java21
    $node = (Get-Command node.exe).Source

    # Banco
    Push-Location $raiz
    try {
        $jaRodava = cmd /c 'docker compose ps -q --status running mysql'
        if ($LASTEXITCODE -ne 0) { throw 'O docker compose falhou. Confira o .env.' }
        $abriuMysql = -not $jaRodava
        Write-Host 'Subindo o MySQL e esperando a saúde...'
        cmd /c 'docker compose up -d --wait --wait-timeout 180 mysql 2>&1'
        if ($LASTEXITCODE -ne 0) { throw 'O MySQL não ficou saudável. Veja: docker compose logs mysql' }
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
    $java = Join-Path $javaHome 'bin\java.exe'
    $procBackend = Start-Process $java -ArgumentList '-Xmx384m', '-Duser.timezone=UTC', '-jar', 'target\horto-backend.jar' `
        -WorkingDirectory $backend -NoNewWindow -PassThru
    $null = $procBackend.Handle
    $abertos += $procBackend
    # O Vite não precisa das senhas: tira tudo do ambiente antes de abri-lo.
    Restore-Ambiente
    Wait-Para 'o backend' 180 $procBackend {
        try { (Invoke-WebRequest 'http://127.0.0.1:9090/interno/health' -UseBasicParsing -TimeoutSec 3).StatusCode -eq 200 }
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
    $argumentos = @('node_modules\vite\bin\vite.js')
    if ($Celular) { $argumentos += '--host', '0.0.0.0' }
    $procVite = Start-Process $node -ArgumentList $argumentos -WorkingDirectory $frontend -NoNewWindow -PassThru
    $null = $procVite.Handle
    $abertos += $procVite
    Wait-Para 'o Vite' 60 $procVite { Test-Porta 5181 }

    Write-Host ''
    Write-Host 'Pronto:'
    Write-Host '  http://admin.localhost:5181'
    Write-Host '  http://painel.localhost:5181'
    Write-Host '  http://flordeexemplo.localhost:5181'
    if ($Celular) {
        $ip = Get-NetIPConfiguration | Where-Object { $_.IPv4DefaultGateway -and $_.NetAdapter.Status -eq 'Up' } |
            ForEach-Object { $_.IPv4Address.IPAddress } | Select-Object -First 1
        if ($ip) {
            Write-Host 'No celular, na mesma rede Wi-Fi:'
            foreach ($parte in 'admin', 'painel', 'flordeexemplo') { Write-Host "  http://${ip}:5181/_dev/$parte" }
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
    if ($abriuMysql) {
        Push-Location $raiz
        try { cmd /c 'docker compose stop mysql 2>&1' } finally { Pop-Location }
    }
    $env:PATH = $pathAntes
}
