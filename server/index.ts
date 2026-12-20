import express from 'express'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import app from './app.js'

if (process.env.NODE_ENV === 'production') {
  const dist = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../dist')
  app.use(express.static(dist, { maxAge: '7d', index: false }))
  app.get(/^(?!\/api).*/, (_req, res) => res.sendFile(path.join(dist, 'index.html')))
}

const port = Number(process.env.PORT || 8787)
app.listen(port, () => console.log(`Rankora API listening on http://localhost:${port}`))
