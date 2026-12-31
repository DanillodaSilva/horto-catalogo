# Cria o .env com senhas aleatórias, só se ele ainda não existir. Não mostra nenhum valor.
$ErrorActionPreference = 'Stop'
$raiz = Split-Path $PSScriptRoot -Parent
$destino = Join-Path $raiz '.env'

if (Test-Path -LiteralPath $destino) {
    Write-Host "O .env já existe e não foi alterado: $destino"
    exit 0
}

function New-Senha {
    # Só letras e números: evita problema de escape no Compose e no JDBC.
    $letras = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789'
    $gerador = [Security.Cryptography.RandomNumberGenerator]::Create()
    $byte = New-Object byte[] 1
    $senha = ''
    while ($senha.Length -lt 28) {
        $gerador.GetBytes($byte)
        # Descarta a sobra para todas as letras terem a mesma chance.
        if ($byte[0] -lt 256 - (256 % $letras.Length)) { $senha += $letras[$byte[0] % $letras.Length] }
    }
    $gerador.Dispose()
    $senha
}

$linhas = foreach ($linha in [IO.File]::ReadAllLines((Join-Path $raiz '.env.example'))) {
    if ($linha -match '^[A-Z_]*SENHA[A-Z_]*=$') { $linha + (New-Senha) } else { $linha }
}
# Sem BOM, para o Docker Compose ler a primeira linha direito.
[IO.File]::WriteAllLines($destino, [string[]]$linhas, (New-Object Text.UTF8Encoding $false))
Write-Host "Criado: $destino"
Write-Host 'As senhas estão só nesse arquivo. Abra-o no editor quando precisar entrar.'
