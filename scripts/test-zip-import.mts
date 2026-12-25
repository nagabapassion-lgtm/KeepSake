// zip-import cleanup tests — extractChatFromZipBytes keeps ONLY the chat .txt
// and discards .vcf contacts, media and OS junk from a WhatsApp-style export zip.
// Run: npm run test:zip   (ts-resolve register resolves the src import)
import assert from 'node:assert/strict'
import { strToU8, zipSync } from 'fflate'
import { extractChatFromZipBytes, describeCleanup } from '../src/lib/zipChat.ts'

const CHAT = [
  '[12/01/2026, 09:14:52] Maya Okonkwo: happy new year!! first text of 2026',
  '[12/01/2026, 09:15:10] Dee Smith: hmm I was first actually',
  '[12/01/2026, 09:15:22] Maya Okonkwo: sure you were',
  '[14/01/2026, 22:03:41] Dee Smith: the call last night was too funny',
].join('\n')

let passed = 0
let failed = 0
function check(name, fn) {
  try {
    fn()
    passed++
    console.log(`  ok  ${name}`)
  } catch (e) {
    failed++
    console.error(`FAIL  ${name}\n      ${e.message}`)
  }
}

console.log('zip import cleanup')

// 1 — a realistic "attach media" zip: chat txt + vcf + photos + audio + junk + dirs
{
  const zip = zipSync({
    'WhatsApp Chat with Maya.txt': strToU8(CHAT),
    'Contact - Maya Okonkwo.vcf': strToU8('BEGIN:VCARD\nVERSION:3.0\nEND:VCARD\n'),
    'photos/': new Uint8Array(0),
    'photos/IMG-20260112-WA0001.jpg': new Uint8Array([1, 2, 3, 4]),
    'photos/IMG-20260114-WA0002.jpg': new Uint8Array([5, 6]),
    'stickers/STK-2026-WA0007.webp': new Uint8Array([7]),
    'audio/AUD-20260114-WA0002.opus': new Uint8Array([8, 9]),
    '__MACOSX/._WhatsApp Chat with Maya.txt': new Uint8Array([1, 1, 1]),
  })
  const r = extractChatFromZipBytes(zip)
  check('keeps the chat txt and its text', () => {
    assert.equal(r.keptName, 'WhatsApp Chat with Maya.txt')
    assert.ok(r.text.includes('happy new year!!'))
    assert.ok(r.text.startsWith('[12/01/2026'))
  })
  check('counts 1 contact, 4 media, 1 junk, 1 txt', () => {
    assert.equal(r.contacts, 1)
    assert.equal(r.media, 4)
    assert.equal(r.junk, 1)
    assert.equal(r.txtCount, 1)
    assert.equal(r.choseLargest, false)
  })
  check('directory entries are not counted as files', () => {
    assert.equal(r.contacts + r.media + r.junk, 6) // photos/ dir adds nothing
  })
}

// 2 — several txt files inside: the largest wins
{
  const zip = zipSync({
    '_chat.txt': strToU8('[01/02/2026, 10:00:00] A: tiny\n'),
    'WhatsApp Chat with Maya.txt': strToU8(CHAT),
    'Contact.vcf': strToU8('BEGIN:VCARD\nEND:VCARD\n'),
  })
  const r = extractChatFromZipBytes(zip)
  check('multiple txts — keeps the largest', () => {
    assert.equal(r.keptName, 'WhatsApp Chat with Maya.txt')
    assert.equal(r.txtCount, 2)
    assert.equal(r.choseLargest, true)
    assert.ok(r.text.includes('the call last night was too funny'))
  })
  check('describeCleanup mentions largest-of and the contact', () => {
    const s = describeCleanup('mayas-year.zip', r)
    assert.ok(s.includes('largest of 2 text files'))
    assert.ok(s.includes('1 contact'))
    assert.ok(s.includes('mayas-year.zip'))
  })
}

// 3 — media-only zip: friendly error
{
  const zip = zipSync({ 'IMG-2026.jpg': new Uint8Array([1, 2, 3]) })
  check('media-only zip throws a friendly error', () => {
    assert.throws(() => extractChatFromZipBytes(zip), /No chat \.txt inside this zip/)
  })
}

// 4 — garbage bytes are not a zip: friendly error
{
  check('garbage bytes throw a friendly error', () => {
    assert.throws(() => extractChatFromZipBytes(new Uint8Array([1, 2, 3, 4, 5])), /could not be read/i)
  })
}

// 5 — BOM stripped from the kept txt
{
  const zip = zipSync({ 'Chat.txt': strToU8('﻿' + CHAT) })
  const r = extractChatFromZipBytes(zip)
  check('UTF-8 BOM is stripped', () => assert.equal(r.text.charCodeAt(0), 0x5b /* '[' */))
}

// 6 — UTF-16LE txt with BOM decodes
{
  const zip = zipSync({ 'Chat.txt': new Uint8Array([0xff, 0xfe].concat([...strTo16LE(CHAT)])) })
  const r = extractChatFromZipBytes(zip)
  check('UTF-16LE with BOM decodes', () => assert.ok(r.text.includes('happy new year!!')))
}

// 7 — macOS AppleDouble dot-underscore file is junk, not a txt candidate
{
  const zip = zipSync({ '._Chat.txt': new Uint8Array([1]), 'Chat.txt': strToU8(CHAT) })
  const r = extractChatFromZipBytes(zip)
  check('._Chat.txt excluded from txt candidates', () => assert.equal(r.txtCount, 1))
  check('._Chat.txt counted as junk', () => assert.equal(r.junk, 1))
}

// 8 — a clean zip: nothing discarded
{
  const zip = zipSync({ 'Chat.txt': strToU8(CHAT) })
  const r = extractChatFromZipBytes(zip)
  const s = describeCleanup('clean.zip', r)
  check('clean zip — "already just the chat" wording', () => {
    assert.equal(r.contacts + r.media + r.junk, 0)
    assert.ok(s.includes('already just the chat'))
  })
}

function strTo16LE(s) {
  const out = []
  for (const ch of s) {
    const c = ch.codePointAt(0)
    out.push(c & 0xff, (c >> 8) & 0xff)
  }
  return out
}

console.log(`\n${passed} passed, ${failed} failed`)
process.exit(failed ? 1 : 0)
