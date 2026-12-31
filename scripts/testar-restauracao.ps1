<#
.SYNOPSIS
Prova que uma cópia de segurança serve: restaura em um MySQL descartável, compara as contagens e confere as fotos.
.DESCRIPTION
Não toca no banco em uso. O conteúdo aberto só existe dentro do contêiner de teste, sem rede, que some no fim.
.PARAMETER Pasta
Pasta da cópia, já baixada (horto-AAAAMMDDTHHMMSSZ-...).
.PARAMETER ChavePrivada
Arquivo com a chave privada do age.
.PARAMETER SoConferir
Só confere os arquivos da cópia e mostra o hash, sem Docker e sem abrir nada.
#>
param([Parameter(Mandatory = $true)][string]$Pasta, [string]$ChavePrivada, [switch]$SoConferir)

$ErrorActionPreference = 'Stop'
$raiz = Split-Path $PSScriptRoot -Parent
$Pasta = (Resolve-Path -LiteralPath $Pasta).ProviderPath
$windows = [bool]$env:SystemRoot

# Programa comum. No PowerShell 5.1, o que o docker escreve em stderr não pode virar erro.
function Invoke-Programa($descricao, $programa, [string[]]$argumentos) {
    $ErrorActionPreference = 'Continue'
    & $programa @argumentos
    if ($LASTEXITCODE -ne 0) { throw "$descricao falhou (código $LASTEXITCODE)." }
}

# Linha com "|", sem passar pelo PowerShell 5.1, que estraga arquivos binários.
function Invoke-Fluxo($descricao, $linha) {
    $ErrorActionPreference = 'Continue'
    if ($windows) { & "$env:SystemRoot\System32\cmd.exe" /d /s /c $linha }
    else { & /bin/bash -o pipefail -c $linha }
    if ($LASTEXITCODE -ne 0) { throw "$descricao falhou (código $LASTEXITCODE)." }
}

# Arquivos da cópia: os da lista, sem faltar, sobrar nem mudar.
$lista = Join-Path $Pasta 'SHA256SUMS'
if (-not (Test-Path -LiteralPath $lista)) { throw 'Falta o arquivo SHA256SUMS na cópia.' }
$listados = @('SHA256SUMS')
foreach ($linha in [IO.File]::ReadAllLines($lista)) {
    if ($linha -notmatch '^([0-9a-f]{64})  ([A-Za-z0-9._-]+)$') { throw 'O arquivo SHA256SUMS está estragado.' }
    $soma = $Matches[1]; $arquivo = $Matches[2]
    $listados += $arquivo
    if ((Get-FileHash -LiteralPath (Join-Path $Pasta $arquivo) -Algorithm SHA256).Hash -ne $soma) {
        throw "O arquivo $arquivo da cópia está corrompido."
    }
}
foreach ($arquivo in Get-ChildItem -LiteralPath $Pasta -Force) {
    if ($listados -notcontains $arquivo.Name) { throw "A cópia tem um arquivo fora da lista: $($arquivo.Name)." }
}
$hashDaCopia = (Get-FileHash -LiteralPath $lista -Algorithm SHA256).Hash.ToLowerInvariant()
if ($SoConferir) {
    Write-Host 'Os arquivos são os da lista.'
    Write-Host "Hash da cópia: $hashDaCopia"
    return
}

if (-not $ChavePrivada) { throw 'Informe -ChavePrivada, o arquivo com a chave privada do backup.' }
$ChavePrivada = (Resolve-Path -LiteralPath $ChavePrivada).ProviderPath
if (-not (Get-Command age -ErrorAction SilentlyContinue)) { throw 'Falta instalar o age: winget install FiloSottile.age' }
$conteudo = @{}
foreach ($linha in [IO.File]::ReadAllLines((Join-Path $Pasta 'conteudo.txt'))) {
    $soma, $arquivo = $linha -split '  ', 2
    $conteudo[$arquivo] = $soma
}
$esperadas = @([IO.File]::ReadAllLines((Join-Path $Pasta 'contagens.txt')))
if ($esperadas.Count -eq 0) { throw 'A cópia não tem nenhuma tabela. É a de antes da primeira publicação?' }

$compose = [IO.File]::ReadAllText((Join-Path $raiz 'infra/compose.prod.yml'))
$imagem = [regex]::Match($compose, 'image: (mysql@sha256:[0-9a-f]{64})').Groups[1].Value
$conteiner = 'horto-restauracao-' + [Guid]::NewGuid().ToString('N').Substring(0, 12)
$entrada = @('-h', '127.0.0.1', '-u', 'root')

# Abre uma parte da cópia dentro do contêiner e confere se é o conteúdo anotado no backup.
function Send-Parte($arquivo) {
    $origem = Join-Path $Pasta "$arquivo.age"
    Invoke-Fluxo "Abrir $arquivo" "age -d -i `"$ChavePrivada`" `"$origem`" | docker exec -i $conteiner sh -c `"cat > /var/lib/restauracao/$arquivo`""
    $veio = "$(& docker exec $conteiner sha256sum "/var/lib/restauracao/$arquivo")".Split(' ')[0]
    if (-not $conteudo[$arquivo] -or $veio -cne $conteudo[$arquivo]) { throw "O conteúdo de $arquivo não é o anotado na cópia." }
}

try {
    # Sem rede: a senha vazia não importa, ninguém de fora alcança os dados.
    Invoke-Programa 'Criar o MySQL descartável' 'docker' @('run', '-d', '--rm', '--name', $conteiner, '--network', 'none',
        '--memory', '512m', '-v', '/var/lib/restauracao', '-e', 'MYSQL_ALLOW_EMPTY_PASSWORD=yes', $imagem,
        '--innodb-buffer-pool-size=64M', '--performance-schema=OFF', '--mysqlx=OFF', '--skip-log-bin') | Out-Null
    Write-Host 'Esperando o MySQL descartável...'
    $pronto = $false
    foreach ($tentativa in 1..90) {
        # Por TCP: o servidor provisório da primeira partida não escuta a rede.
        & docker exec $conteiner sh -c 'mysqladmin ping -h 127.0.0.1 --silent >/dev/null 2>&1'
        if ($LASTEXITCODE -eq 0) { $pronto = $true; break }
        Start-Sleep -Seconds 2
    }
    if (-not $pronto) { throw 'O MySQL descartável não ficou pronto.' }
    foreach ($programa in 'contar.sh', 'fotos.sh') {
        Invoke-Programa 'Preparar a conferência' 'docker' @('cp', '-q', (Join-Path $raiz "infra/banco/$programa"), "${conteiner}:/tmp/$programa")
    }

    Write-Host 'Restaurando o banco...'
    Send-Parte 'banco.sql.gz'
    Invoke-Programa 'Restaurar o banco' 'docker' @('exec', $conteiner, 'bash', '-o', 'pipefail', '-c',
        'mysql -h 127.0.0.1 -u root -e ''CREATE DATABASE horto_teste'' && gunzip -c /var/lib/restauracao/banco.sql.gz | mysql -h 127.0.0.1 -u root --default-character-set=utf8mb4 horto_teste')
    $restauradas = @(Invoke-Programa 'Contar as linhas' 'docker' (@('exec', $conteiner, 'bash', '/tmp/contar.sh', 'horto_teste') + $entrada))
    if (($restauradas -join "`n") -cne ($esperadas -join "`n")) { throw 'As contagens não batem com as da cópia.' }
    Write-Host "Banco confere: $($esperadas.Count) tabelas, com o mesmo número de linhas."

    Write-Host 'Conferindo as fotos...'
    $citadas = @(Invoke-Programa 'Listar as fotos do banco' 'docker' (@('exec', $conteiner, 'bash', '/tmp/fotos.sh', 'horto_teste') + $entrada))
    if (Test-Path -LiteralPath (Join-Path $Pasta 'fotos.tar.gz.age')) {
        Send-Parte 'fotos.tar.gz'
        # Lê o arquivo inteiro: uma cópia cortada ou estragada falha aqui.
        $detalhes = @(Invoke-Programa 'Abrir as fotos' 'docker' @('exec', $conteiner, 'tar', '-tzvf', '/var/lib/restauracao/fotos.tar.gz'))
    }
    else { $detalhes = @() }
    $guardadas = @{}
    foreach ($linha in $detalhes) {
        if ($linha -match '^-\S+\s+\S+\s+([1-9]\d*)\s.*\s\./(\S+)$') { $guardadas[$Matches[2]] = $true }
    }
    $faltando = @($citadas | Where-Object { $_ -and -not $guardadas.ContainsKey($_) })
    if ($faltando.Count -gt 0) { throw "Faltam $($faltando.Count) arquivos de foto que o banco cita." }
    Write-Host "Fotos conferem: $($citadas.Count) arquivos citados no banco, todos na cópia."
}
finally {
    $ErrorActionPreference = 'Continue'
    & docker stop $conteiner 2>$null | Out-Null
}
Write-Host 'A cópia serve: tudo foi restaurado e conferido.'
Write-Host "Hash da cópia: $hashDaCopia"
