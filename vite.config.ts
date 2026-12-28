import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import http from 'node:http'
import { execFile } from 'node:child_process'
import os from 'node:os'

const BACKEND = 'http://127.0.0.1:9000'
const UID = String(os.userInfo().uid)

function probeBackend(timeoutMs = 1200): Promise<{ ok: boolean; latencyMs: number; health?: unknown; error?: string }> {
  return new Promise((resolve) => {
    const started = Date.now()
    const req = http.get(`${BACKEND}/health`, { timeout: timeoutMs }, (res) => {
      let body = ''
      res.on('data', (chunk) => { body += chunk })
      res.on('end', () => {
        let health: unknown = body
        try { health = JSON.parse(body) } catch { /* keep raw */ }
        resolve({ ok: res.statusCode === 200, latencyMs: Date.now() - started, health })
      })
    })
    req.on('timeout', () => { req.destroy(new Error('backend health timeout')) })
    req.on('error', (err) => resolve({ ok: false, latencyMs: Date.now() - started, error: String(err.message || err) }))
  })
}

function runLaunchctl(action: 'kickstart', label: string): Promise<string> {
  return new Promise((resolve, reject) => {
    execFile('launchctl', [action, '-k', `gui/${UID}/${label}`], { timeout: 10000 }, (err, stdout, stderr) => {
      if (err) reject(new Error(`${err.message}${stderr ? `: ${stderr}` : ''}`))
      else resolve(stdout || 'ok')
    })
  })
}

function envMonitorPlugin(): Plugin {
  return {
    name: 'nsfwxo-env-monitor',
    configureServer(server) {
      server.middlewares.use('/__env/status', async (_req, res) => {
        const backend = await probeBackend()
        const payload = {
          ts: Date.now(),
          backend: { ok: backend.ok, latencyMs: backend.latencyMs, health: backend.health ?? null, error: backend.error ?? null },
          frontend: { ok: true, port: 5173, pid: process.pid },
        }
        res.statusCode = 200
        res.setHeader('Content-Type', 'application/json; charset=utf-8')
        res.setHeader('Cache-Control', 'no-store')
        res.end(JSON.stringify(payload))
      })

      server.middlewares.use('/__env/restart', (req, res) => {
        if (req.method !== 'POST') {
          res.statusCode = 405
          res.end(JSON.stringify({ ok: false, error: 'POST only' }))
          return
        }
        let raw = ''
        req.on('data', (chunk) => { raw += chunk })
        req.on('end', () => {
          let target: 'backend' | 'frontend' | 'all' = 'backend'
          try {
            const body = JSON.parse(raw || '{}')
            if (body.target === 'frontend' || body.target === 'all') target = body.target
          } catch { /* use default */ }
          const labels = target === 'all'
            ? ['com.nsfwxo.backend', 'com.nsfwxo.vite']
            : target === 'frontend'
              ? ['com.nsfwxo.vite']
              : ['com.nsfwxo.backend']

          res.statusCode = 200
          res.setHeader('Content-Type', 'application/json; charset=utf-8')
          res.end(JSON.stringify({ ok: true, target, labels }))

          // 响应写出后再执行重启；重启 Vite 时延迟久一点，保证本次响应到达页面。
          const restart = async () => {
            for (const label of labels) {
              try { await runLaunchctl('kickstart', label) } catch (e) { console.error('[env-restart]', label, e) }
              await new Promise((r) => setTimeout(r, 250))
            }
          }
          setTimeout(() => { void restart() }, target === 'backend' ? 80 : 600)
        })
      })
    },
  }
}

export default defineConfig({
  plugins: [react(), envMonitorPlugin()],
  server: {
    host: true,
    port: 5173,
    strictPort: true,
    proxy: {
      '/api': {
        target: 'http://localhost:9000',
        changeOrigin: true,
        secure: false,
        timeout: 120000,
        proxyTimeout: 120000,
      },
      '/api/proxy': {
        target: 'https://rh-images.xiaoyaoyou.com',
        changeOrigin: true,
        secure: true,
        rewrite: (path) => path.replace(/^\/api\/proxy/, ''),
      },
    },
  },
  build: {
    target: 'es2018',
    cssCodeSplit: true,
    minify: 'esbuild',
    rollupOptions: {
      output: {
        manualChunks: {
          'react-vendor': ['react', 'react-dom'],
          'icons': ['lucide-react'],
        },
      },
    },
    chunkSizeWarningLimit: 1500,
  },
})
