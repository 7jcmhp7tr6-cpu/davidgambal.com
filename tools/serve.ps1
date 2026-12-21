# Serves the website (../site) at http://localhost:8410/ for testing. The editor is at http://localhost:8410/admin/
# Windows:  powershell -ExecutionPolicy Bypass -File tools/serve.ps1
# Mac/Linux: any static server works, e.g.  python3 -m http.server 8410 --directory site
# Close the window (or press Ctrl+C) to stop.
param([int]$Port = 8410, [switch]$NoOpen)
$root = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..\site'))
$listener = New-Object System.Net.HttpListener
$prefix = "http://localhost:$Port/"
$listener.Prefixes.Add($prefix)
try { $listener.Start() } catch {
  Write-Host "Couldn't start on port $Port. It may already be running in another window."
  exit 1
}
Write-Host ""
Write-Host "  Website: $prefix"
Write-Host "  Editor:  ${prefix}admin/"
Write-Host ""
Write-Host "  Keep this window open while testing. Close it to stop."
if (-not $NoOpen) { Start-Process $prefix }
$types = @{
  '.html' = 'text/html; charset=utf-8'; '.js' = 'text/javascript; charset=utf-8'; '.css' = 'text/css; charset=utf-8'
  '.svg' = 'image/svg+xml'; '.png' = 'image/png'; '.jpg' = 'image/jpeg'; '.jpeg' = 'image/jpeg'; '.json' = 'application/json'
  '.ico' = 'image/x-icon'; '.txt' = 'text/plain; charset=utf-8'; '.webp' = 'image/webp'
}
while ($listener.IsListening) {
  $ctx = $listener.GetContext()
  $res = $ctx.Response
  try {
    $rel = [Uri]::UnescapeDataString($ctx.Request.Url.AbsolutePath.TrimStart('/'))
    $file = [IO.Path]::GetFullPath((Join-Path $root $rel))
    if ($file.StartsWith($root, [StringComparison]::OrdinalIgnoreCase) -and (Test-Path -LiteralPath $file -PathType Container) -and $rel -ne '' -and -not $rel.EndsWith('/')) {
      $res.StatusCode = 301; $res.RedirectLocation = '/' + $rel + '/'   # /admin -> /admin/, as GitHub Pages does
    } else {
      if ($rel -eq '' -or $rel.EndsWith('/')) { $file = Join-Path $file 'index.html' }
      if ($file.StartsWith($root, [StringComparison]::OrdinalIgnoreCase) -and (Test-Path -LiteralPath $file -PathType Leaf)) {
        $bytes = [IO.File]::ReadAllBytes($file)
        $ext = [IO.Path]::GetExtension($file).ToLower()
        if ($types.ContainsKey($ext)) { $res.ContentType = $types[$ext] } else { $res.ContentType = 'application/octet-stream' }
        $res.Headers.Add('Cache-Control', 'no-store')
        $res.ContentLength64 = $bytes.Length
        $res.OutputStream.Write($bytes, 0, $bytes.Length)
      } else {
        $nf = Join-Path $root '404.html'
        $res.StatusCode = 404
        if (Test-Path -LiteralPath $nf) { $bytes = [IO.File]::ReadAllBytes($nf); $res.ContentType = 'text/html; charset=utf-8'; $res.OutputStream.Write($bytes, 0, $bytes.Length) }
      }
    }
  } catch { $res.StatusCode = 500 }
  $res.Close()
}
