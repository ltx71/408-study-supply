# 生成只转发 HTTPS 流量的站点配置，保留旧书签的端口。
function New-IslesCaddyfile {
    param([Parameter(Mandatory)][string]$Site, [switch]$Prepare)
    $Site = $Site.Trim().TrimEnd('.').ToLowerInvariant()
    $ip = $null
    if ([ipaddress]::TryParse($Site, [ref]$ip)) {
        if ($ip.AddressFamily -ne 'InterNetwork' -or $ip.ToString() -ne $Site -or
            $Site -match '^(0\.|10\.|127\.|169\.254\.|172\.(1[6-9]|2\d|3[01])\.|192\.168\.|100\.(6[4-9]|[78]\d|9\d|1[01]\d|12[0-7])\.)') {
            throw '请输入标准格式的公网 IPv4 地址。'
        }
        $profile = 'profile shortlived'
    } elseif ($Site.Length -le 253 -and $Site -match '^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}\z') {
        $profile = ''
    } else {
        throw '只接受域名或公网 IPv4 地址，不要包含协议、端口或路径。'
    }
    $listen = if ($Prepare) { "http://:80" } else { "http://:80, http://:4080" }
    $backend = if ($Prepare) { 4080 } else { 4082 }
    @"
{
    admin off
    auto_https disable_redirects
    default_sni $Site
}
$listen {
    @pages method GET HEAD
    redir @pages https://$Site{uri} 308
    respond "Use HTTPS" 400
}
https://$Site {
    tls {
        issuer acme {
            dir https://acme-v02.api.letsencrypt.org/directory
            $profile
        }
    }
    encode zstd gzip
    reverse_proxy 127.0.0.1:$backend
}
"@
}
