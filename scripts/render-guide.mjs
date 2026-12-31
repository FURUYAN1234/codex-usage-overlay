import {writeFile} from 'node:fs/promises'
import {markup} from '../dist/renderer/deluxe/guide.js'
import {readFileSync} from 'node:fs'
const body=markup()
const {version:pkgVersion}=JSON.parse(readFileSync(new URL('../package.json',import.meta.url)))
const version=process.argv[2]||body.match(/<b>AI Usage<\/b>　\/　(\d+\.\d+\.\d+)/)?.[1]||pkgVersion
const html='<!doctype html><html lang="ja"><head><meta charset="utf-8"><title>AI Usage '+version+' · 操作ガイド / Manual</title><link rel="stylesheet" href="guide.css"></head><body>'+body+'</body></html>'
await writeFile(new URL('../dist/renderer/deluxe/guide.html',import.meta.url),html+'\n')
