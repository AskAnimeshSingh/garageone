import fs from 'node:fs'
import path from 'node:path'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const root = path.resolve(__dirname, '..')
const pdfPath = path.join(root, 'docs', 'Untitled document (1).pdf')
const outPath = path.join(root, 'docs', '_extracted_client_feedback.txt')

const require = createRequire(import.meta.url)
const { PDFParse } = require('pdf-parse')

const parser = new PDFParse({ data: fs.readFileSync(pdfPath) })
const result = await parser.getText()
const text = typeof result === 'string' ? result : result.text
fs.writeFileSync(outPath, text, 'utf8')
console.log('pages', result.total ?? result.pages?.length)
console.log('wrote', outPath)
console.log(text)
await parser.destroy?.()
