import {writeFile} from 'node:fs/promises'
import {markup} from '../dist/renderer/deluxe/guide.js'
import {readFileSync} from 'node:fs'
const {version}=JSON.parse(readFileSync(new URL('../package.json',import.meta.url)))
const html='<!doctype html><html lang="ja"><head><meta charset="utf-8"><title>AI Usage '+version+' · 操作ガイド / Manual</title><link rel="stylesheet" href="guide.css"></head><body>'+markup()+'</body></html>'
await writeFile(new URL('../dist/renderer/deluxe/guide.html',import.meta.url),html+'\n')
