// Servidor local das páginas, sem dependências. Uso: npm run dev (porta 4173).
import { createServer } from 'node:http'
import { readFile, stat } from 'node:fs/promises'
import { extname, join, normalize, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'

const raiz = resolve(fileURLToPath(new URL('.', import.meta.url)))
const porta = Number(process.env.PORT || 4173)
const tipos = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png',
  '.jpg': 'image/jpeg', '.webp': 'image/webp', '.ico': 'image/x-icon', '.woff2': 'font/woff2', '.mp3': 'audio/mpeg',
}

const atender = async (req, res) => {
  res.on('finish', () => console.log(res.statusCode, req.method, req.url, '|', req.headers.host))
  try {
    const caminho = decodeURIComponent(new URL(req.url, 'http://x').pathname)
    let arquivo = normalize(join(raiz, caminho))
    // Nada fora da pasta do projeto, e nada de pastas ocultas (.git, .claude).
    if ((arquivo !== raiz && !arquivo.startsWith(raiz + sep)) || caminho.split('/').some((p) => p.startsWith('.'))) {
      res.writeHead(403).end('Proibido'); return
    }
    let info = await stat(arquivo)
    if (info.isDirectory()) {
      if (!caminho.endsWith('/')) { res.writeHead(301, { Location: caminho + '/' }).end(); return }
      arquivo = join(arquivo, 'index.html'); info = await stat(arquivo)
    }
    const corpo = await readFile(arquivo)
    res.writeHead(200, { 'Content-Type': tipos[extname(arquivo)] || 'application/octet-stream', 'Cache-Control': 'no-cache' })
    res.end(corpo)
  } catch {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }).end('Não encontrado')
  }
}

// "localhost" pode virar 127.0.0.1 ou ::1 conforme o navegador: o servidor escuta nos dois.
for (const endereco of ['127.0.0.1', '::1']) {
  createServer(atender)
    .on('error', (erro) => { if (endereco === '127.0.0.1') throw erro })
    .listen(porta, endereco, () => { if (endereco === '127.0.0.1') console.log(`SETZ landing pages em http://localhost:${porta}`) })
}
