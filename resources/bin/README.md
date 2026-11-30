# Binário Portátil do Ghostscript

Coloque neste diretório (`resources/bin/`) os arquivos portáteis do Ghostscript 64-bit para Windows:

- `gswin64c.exe`
- `gsdll64.dll`

Em produção, o `electron-builder` empacota esta pasta via `extraResources` para `process.resourcesPath/bin/`.
Em desenvolvimento, `getGhostscriptPath()` resolve diretamente para `resources/bin/gswin64c.exe`.
