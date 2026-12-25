// builds /tmp/keepsake-e2e-maya.zip — a WhatsApp "attach media"-style export:
// one big chat .txt, one tiny _chat.txt, a .vcf contact, photos, junk.
import { strToU8, zipSync } from 'fflate'
import { writeFileSync } from 'node:fs'

const lines = []
let day = 0
const senders = ['Maya Okonkwo', 'Dee Smith']
const texts = [
  'good morning!! did you sleep at all',
  'barely. the playlist argument needed finishing',
  'we argued about a PLAYLIST until 3am',
  'worth it though. track 7 is objectively the best',
  'objectively wrong but okay',
  'are we still on for friday',
  'obviously. bring the snacks you promised',
  'i always bring the snacks, that is my whole role',
  'sending you a photo from last night hold on',
  'hahaha that picture is so bad, delete it',
  'never. it is framed now',
  'okay that is fair. also call tonight?',
  'yes! i have gossip and it is big',
  'of course you do',
]
for (let i = 0; i < 28; i++) {
  day = (i / 2 | 0) + 3
  const d = String(day).padStart(2, '0')
  const m = '01'
  const h = 8 + (i % 12)
  const mm = String((i * 7) % 60).padStart(2, '0')
  lines.push(`[${d}/${m}/2026, ${String(h).padStart(2, '0')}:${mm}:${String((i * 13) % 60).padStart(2, '0')}] ${senders[i % 2]}: ${texts[i % texts.length]}`)
}
const chat = lines.join('\n')

const zip = zipSync({
  'WhatsApp Chat with Maya.txt': strToU8(chat),
  '_chat.txt': strToU8('[03/01/2026, 08:00:00] Maya Okonkwo: tiny stray file\n'),
  'Contact - Maya Okonkwo.vcf': strToU8('BEGIN:VCARD\nVERSION:3.0\nFN:Maya Okonkwo\nEND:VCARD\n'),
  'photos/': new Uint8Array(0),
  'photos/IMG-20260103-WA0001.jpg': new Uint8Array(1200).fill(0xff),
  'photos/IMG-20260104-WA0002.jpg': new Uint8Array(900).fill(0xd8),
  'video/VID-20260110-WA0001.mp4': new Uint8Array(2000).fill(0x00),
  '__MACOSX/._WhatsApp Chat with Maya.txt': new Uint8Array(10).fill(0x01),
})
writeFileSync('/tmp/keepsake-e2e-maya.zip', zip)
console.log('wrote /tmp/keepsake-e2e-maya.zip', zip.length, 'bytes — 2 txt, 1 vcf, 3 media, 1 junk, 1 dir')
