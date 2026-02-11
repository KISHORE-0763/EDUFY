
Write-Host "==================================================" -ForegroundColor Cyan
Write-Host "   GUARDIAED PORTAL - NETWORK LAUNCHER" -ForegroundColor Cyan
Write-Host "==================================================" -ForegroundColor Cyan
Write-Host ""

Write-Host "1. DETECTING NETWORK INTERFACES..." -ForegroundColor Yellow
$ips = Get-NetIPAddress -AddressFamily IPv4 | Where-Object { $_.InterfaceAlias -notmatch "Loopback" -and $_.InterfaceAlias -notmatch "vEthernet" } | Select-Object IPAddress, InterfaceAlias

if ($ips) {
    Write-Host "   Found the following IP addresses for this machine:" -ForegroundColor Green
    foreach ($ip in $ips) {
        Write-Host "   -> $($ip.InterfaceAlias): http://$($ip.IPAddress):3000" -ForegroundColor Green
    }
}

Write-Host ""
Write-Host "2. FIREWALL TROUBLESHOOTING" -ForegroundColor Yellow
Write-Host "   If the link above doesn't open on other devices, run this command in" -ForegroundColor White
Write-Host "   an ADMIN PowerShell window to open Port 3000:" -ForegroundColor White
Write-Host ""
Write-Host "   netsh advfirewall firewall add rule name='GuardiaEd-3000' dir=in action=allow protocol=TCP localport=3000" -ForegroundColor Cyan
Write-Host ""

Write-Host "3. STARTING VITE SERVER..." -ForegroundColor Yellow
Write-Host "   Access the app on your phone/other PC using the links above." -ForegroundColor Gray
Write-Host "   (Ensure Windows Firewall allows 'Node.js' to accept connections)" -ForegroundColor Gray
Write-Host ""

npm run dev
