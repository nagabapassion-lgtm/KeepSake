/**
 * Keepsake PNG renderer — draws the keepsake card directly onto a canvas.
 *
 * Why not html-to-image (the old renderer)?
 *  - it re-renders the DOM inside an SVG <foreignObject>, where font stacks,
 *    letter-spacing and line metrics resolve differently from the page —
 *    words drifted out of place (wrapped receipt rows, misaligned captions);
 *  - `cacheBust` appends a query string to `blob:` URLs, which browsers refuse
 *    to re-fetch, so the friend's locally-picked photo could vanish mid-render
 *    and take the layout with it;
 *  - every export re-embedded fonts and re-fetched images (slow, racy on
 *    mobile Safari), and the output size depended on the phone's screen.
 *
 * This renderer is deterministic instead:
 *  - a fixed logical size (330 × H @3x) no matter which device exports;
 *  - the exact webfont faces the card paints (JetBrains Mono 400/500) are
 *    awaited via document.fonts.load BEFORE any measuring, so canvas metrics
 *    match the DOM — no fallback fonts sneaking in;
 *  - letter-spacing is drawn char-by-char (no ctx.letterSpacing dependency);
 *  - photos are decoded through fetch→blob (CORS-safe with Supabase storage)
 *    or passed straight through for blob:/data: URLs — nothing to cache-bust;
 *  - captions wrap to two lines and long values wrap/ellipsize exactly like
 *    the DOM card instead of falling out of place;
 *  - transparent rounded export (the card only, no baked-in background).
 *
 * Geometry mirrors KeepsakeCard.tsx + the .wv-polaroid / .wv-receipt-rule CSS
 * (verified against the live DOM: computed fonts, dash pattern, line wraps).
 */

import type { ThemeId } from '../types/wrapped'
import { THEMES } from './themes'
import { fmtHour, fmtNumber } from './utils'

export interface KeepsakeRenderInput {
  theme: ThemeId
  year: number
  totalMessages: number
  longestStreakDays: number
  peakHour: number
  meNickname: string
  friendNickname: string
  hero: { url: string; caption?: string } | null
  you: { url: string; caption?: string } | null
}

// ------------------------- geometry (logical px) ---------------------------

const CARD_W = 330 // max-w-[330px]
const PAD = 20 // p-5
const GAP = 16 // gap-4 between the polaroids
const RADIUS = 16 // rounded-2xl
const CONTENT_W = CARD_W - PAD * 2

const POLA_W = (CONTENT_W - GAP) / 2 // two w-1/2 figures
const POLA_PAD_X = 8 // .wv-polaroid padding: 8px 8px 10px
const POLA_IMG_W = POLA_W - POLA_PAD_X * 2
const POLA_IMG_H = POLA_IMG_W * 1.25 // aspect-[4/5]
const CAPTION_GAP = 6 // figcaption pt-1.5
const CAPTION_LINE_H = 15 // 10px × 1.5 line-height (captions wrap to 2 lines)
const POLA_FRAME_V = 8 + 10 // .wv-polaroid top/bottom padding around content
const polaFrameH = (captionLines: number): number =>
  POLA_FRAME_V + POLA_IMG_H + CAPTION_GAP + captionLines * CAPTION_LINE_H
const POLA_GAP_TOP = 16 // mt-4 under the header

const HEADER_H = 15 // 10px × 1.5 line-height
const RECEIPT_GAP_TOP = 20 // mt-5 under the polaroids
const ROW_PAD_Y = 6 // py-1.5
const ROW_LINE_H = 16.5 // 11px × 1.5
const ROW_H = ROW_PAD_Y * 2 + ROW_LINE_H
const RULE_H = 1 // .wv-receipt-rule border-top
const FOOTER_GAP = 12 // mt-3
const FOOTER_H = 18 // 12px × 1.5

const MONO = '"JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, monospace' // --font-mono (the whole card, footer included, inherits it)
const RULE_INK = 'rgba(20, 18, 14, 0.25)' // .wv-receipt-rule (fixed ink, like the DOM)
const CAPTION_INK = '#737373' // text-neutral-500
const PLACEHOLDER_BG = '#f5f5f5' // bg-neutral-100
const PLACEHOLDER_INK = '#a3a3a3' // text-neutral-400
const SCALE = 3 // crisp on any phone; 990px-wide PNG

const rad = (deg: number): number => (deg * Math.PI) / 180

/** Bounding-box height of a POLA_W × h rect rotated by `deg`. */
function rotatedHeight(deg: number, h: number): number {
  return POLA_W * Math.abs(Math.sin(rad(deg))) + h * Math.abs(Math.cos(rad(deg)))
}

// ----------------------------- text helpers --------------------------------

type Ctx = CanvasRenderingContext2D

/** Width of `text` drawn with manual per-char letter-spacing. */
function trackedWidth(ctx: Ctx, text: string, ls: number): number {
  let w = 0
  for (const ch of Array.from(text)) w += ctx.measureText(ch).width + ls
  return Math.max(0, w - ls)
}

/** Draw text with letter-spacing, char by char (identical in every browser). */
function drawTracked(ctx: Ctx, text: string, x: number, y: number, ls: number, align: 'left' | 'center' | 'right'): void {
  const total = trackedWidth(ctx, text, ls)
  let cx = align === 'center' ? x - total / 2 : align === 'right' ? x - total : x
  ctx.textAlign = 'left'
  for (const ch of Array.from(text)) {
    ctx.fillText(ch, cx, y)
    cx += ctx.measureText(ch).width + ls
  }
}

/** Draw a small four-point sparkle for the celebratory footer. */
function drawSparkle(ctx: Ctx, cx: number, cy: number, r: number): void {
  ctx.beginPath()
  ctx.moveTo(cx, cy - r)
  ctx.lineTo(cx + r * 0.28, cy - r * 0.28)
  ctx.lineTo(cx + r, cy)
  ctx.lineTo(cx + r * 0.28, cy + r * 0.28)
  ctx.lineTo(cx, cy + r)
  ctx.lineTo(cx - r * 0.28, cy + r * 0.28)
  ctx.lineTo(cx - r, cy)
  ctx.lineTo(cx - r * 0.28, cy - r * 0.28)
  ctx.closePath()
  ctx.fill()
}

/** Truncate with an ellipsis until the tracked string fits `maxWidth`. */
function truncateTracked(ctx: Ctx, text: string, ls: number, maxWidth: number): string {
  if (trackedWidth(ctx, text, ls) <= maxWidth) return text
  const chars = Array.from(text)
  let out = ''
  for (const ch of chars) {
    const candidate = out + ch
    if (trackedWidth(ctx, candidate + '…', ls) > maxWidth) break
    out = candidate
  }
  return out ? out + '…' : ''
}

/** Wrap a tracked string into lines that each fit `maxWidth`. */
function wrapTracked(ctx: Ctx, text: string, ls: number, maxWidth: number, maxLines: number): string[] {
  const words = text.split(/\s+/).filter(Boolean)
  if (!words.length) return [text]
  const lines: string[] = []
  let current = ''
  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word
    if (trackedWidth(ctx, candidate, ls) <= maxWidth || !current) {
      current = candidate
    } else {
      lines.push(current)
      current = word
      if (lines.length === maxLines - 1) break
    }
  }
  if (current) lines.push(current)
  // still overflowing? ellipsize the last line
  if (lines.length && trackedWidth(ctx, lines[lines.length - 1], ls) > maxWidth) {
    lines[lines.length - 1] = truncateTracked(ctx, lines[lines.length - 1], ls, maxWidth)
  }
  return lines.slice(0, maxLines)
}

// ----------------------------- image loading -------------------------------

function loadImageEl(src: string, crossOrigin?: boolean): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    if (crossOrigin) img.crossOrigin = 'anonymous'
    img.onload = () => resolve(img)
    img.onerror = () => reject(new Error(`image failed to load: ${src.slice(0, 64)}`))
    img.src = src
  })
}

/**
 * Decode an image safely for canvas export. blob:/data: URLs (the friend's
 * local pick) load directly — same-origin, cannot taint the canvas. Remote
 * URLs go through fetch→blob first (Supabase storage sends CORS headers), so
 * the canvas stays untainted; a direct crossOrigin load is the fallback.
 */
async function decodeImage(url: string): Promise<HTMLImageElement | null> {
  if (url.startsWith('blob:') || url.startsWith('data:')) {
    try {
      return await loadImageEl(url)
    } catch {
      return null
    }
  }
  try {
    const res = await fetch(url, { mode: 'cors' })
    if (!res.ok) throw new Error(`fetch ${res.status}`)
    const objUrl = URL.createObjectURL(await res.blob())
    try {
      return await loadImageEl(objUrl)
    } finally {
      setTimeout(() => URL.revokeObjectURL(objUrl), 5000)
    }
  } catch {
    try {
      return await loadImageEl(url, true)
    } catch {
      return null
    }
  }
}

/** Draw an image cover-cropped into the given box. */
function drawCover(ctx: Ctx, img: HTMLImageElement, x: number, y: number, w: number, h: number): void {
  const iw = img.naturalWidth
  const ih = img.naturalHeight
  if (!iw || !ih) return
  const s = Math.max(w / iw, h / ih)
  const sw = w / s
  const sh = h / s
  ctx.drawImage(img, (iw - sw) / 2, (ih - sh) / 2, sw, sh, x, y, w, h)
}

// ------------------------------- drawing -----------------------------------

function roundedPath(ctx: Ctx, x: number, y: number, w: number, h: number, r: number): void {
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.arcTo(x + w, y, x + w, y + h, r)
  ctx.arcTo(x + w, y + h, x, y + h, r)
  ctx.arcTo(x, y + h, x, y, r)
  ctx.arcTo(x, y, x + w, y, r)
  ctx.closePath()
}

/** 1px dashed receipt rule — same pattern the browser paints for `border-top: dashed`. */
function drawRule(ctx: Ctx, x: number, y: number, w: number): void {
  ctx.save()
  ctx.strokeStyle = RULE_INK
  ctx.lineWidth = RULE_H
  ctx.setLineDash([3, 3])
  ctx.beginPath()
  ctx.moveTo(x, y + RULE_H / 2)
  ctx.lineTo(x + w, y + RULE_H / 2)
  ctx.stroke()
  ctx.restore()
}

/**
 * One polaroid (white frame + photo + caption), drawn rotated around its
 * center. `frameH` is the stretched frame height — in the DOM both figures
 * share the flex row's tallest height (align-items: stretch).
 */
function drawPolaroid(
  ctx: Ctx,
  cx: number,
  cy: number,
  deg: number,
  frameH: number,
  photo: HTMLImageElement | null,
  captionLines: string[],
): void {
  ctx.save()
  ctx.translate(cx, cy)
  ctx.rotate(rad(deg))

  // white frame (.wv-polaroid)
  ctx.fillStyle = '#ffffff'
  ctx.fillRect(-POLA_W / 2, -frameH / 2, POLA_W, frameH)

  const imgX = -POLA_W / 2 + POLA_PAD_X
  const imgY = -frameH / 2 + 8
  if (photo) {
    ctx.fillStyle = '#e5e5e5'
    ctx.fillRect(imgX, imgY, POLA_IMG_W, POLA_IMG_H)
    drawCover(ctx, photo, imgX, imgY, POLA_IMG_W, POLA_IMG_H)
  } else {
    // the "you, here" placeholder (bg-neutral-100 + icon + label)
    ctx.fillStyle = PLACEHOLDER_BG
    ctx.fillRect(imgX, imgY, POLA_IMG_W, POLA_IMG_H)
    ctx.save()
    ctx.translate(imgX + POLA_IMG_W / 2, imgY + POLA_IMG_H / 2)
    ctx.strokeStyle = PLACEHOLDER_INK
    ctx.lineWidth = 1.5
    const s = 20 // matches the 20px lucide ImageIcon
    ctx.beginPath()
    ctx.rect(-s / 2, -s / 2, s, s)
    ctx.moveTo(-s / 2 + 3, s / 2 - 4)
    ctx.lineTo(-s / 2 + 7, s / 2 - 8)
    ctx.lineTo(-s / 2 + 10.5, s / 2 - 4)
    ctx.stroke()
    ctx.beginPath()
    ctx.arc(s / 2 - 6, -s / 2 + 6, 2, 0, Math.PI * 2)
    ctx.stroke()

    ctx.fillStyle = PLACEHOLDER_INK
    ctx.font = `400 9px ${MONO}`
    ctx.textBaseline = 'middle'
    drawTracked(ctx, 'you, here', 0, s / 2 + 10, 0.9, 'center')
    ctx.restore()
  }

  // caption (lowercase, mono 10px, tracking .14em, centered, up to 2 lines)
  ctx.font = `400 10px ${MONO}`
  ctx.fillStyle = CAPTION_INK
  ctx.textBaseline = 'middle'
  captionLines.forEach((line, i) => {
    const capY = imgY + POLA_IMG_H + CAPTION_GAP + CAPTION_LINE_H / 2 + i * CAPTION_LINE_H
    drawTracked(ctx, line, 0, capY, 1.4, 'center')
  })
  ctx.restore()
}

// ------------------------------ entry point --------------------------------

/**
 * Every font face the card paints, preloaded before any measuring happens.
 * The whole card — footer line included — inherits JetBrains Mono; requesting
 * the exact face+size makes the browser fetch the webfonts NOW, so canvas
 * text metrics match the DOM exactly. The drift that plagued the old renderer
 * came from fallback fonts sneaking in here.
 */
const FONT_FACES = [
  '400 9px "JetBrains Mono"',
  '400 10px "JetBrains Mono"',
  '400 11px "JetBrains Mono"',
  '500 12px "JetBrains Mono"',
]

async function ensureFonts(): Promise<void> {
  try {
    await Promise.all(FONT_FACES.map((face) => document.fonts.load(face)))
  } catch {
    /* fall back to whatever is available */
  }
  await document.fonts.ready
}

/**
 * Render the keepsake card exactly as designed and return it as a PNG Blob.
 * Fixed 330px logical width @3x — independent of the device that exports.
 */
export async function renderKeepsakePng(input: KeepsakeRenderInput): Promise<Blob> {
  await ensureFonts()
  const t = THEMES[input.theme]

  const canvas = document.createElement('canvas')
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('canvas 2d unavailable')

  // ---- layout (needs the measuring context, so fonts must be ready) ----
  const heroRot = input.hero ? -2 : 0
  const youRot = input.hero ? 2 : -1

  // captions wrap to at most two lines, like the DOM figcaption (lowercase class)
  ctx.font = `400 10px ${MONO}`
  const heroLines = input.hero
    ? wrapTracked(ctx, (input.hero.caption || 'us').toLowerCase(), 1.4, POLA_IMG_W, 2)
    : []
  const youLines = input.you
    ? wrapTracked(ctx, (input.you.caption || 'you').toLowerCase(), 1.4, POLA_IMG_W, 2)
    : ['you'] // the placeholder figure keeps its "you" caption
  const frameH = Math.max(
    polaFrameH(heroLines.length || 1),
    polaFrameH(youLines.length || 1),
  )
  const polaBlockH = Math.max(rotatedHeight(heroRot, frameH), rotatedHeight(youRot, frameH))

  const headerCenterY = PAD + HEADER_H / 2
  const polaBlockTop = PAD + HEADER_H + POLA_GAP_TOP
  const polaCenterY = polaBlockTop + polaBlockH / 2
  const receiptTop = polaBlockTop + polaBlockH + RECEIPT_GAP_TOP

  const rows: Array<{ label: string; value: string }> = [
    { label: 'texts exchanged', value: fmtNumber(input.totalMessages) },
    { label: 'longest streak', value: `${input.longestStreakDays} days` },
    { label: 'peak hour', value: fmtHour(input.peakHour) },
    { label: 'made', value: `${input.meNickname} & ${input.friendNickname}` },
  ]

  ctx.font = `400 11px ${MONO}`
  const rowLayout = rows.map((row) => {
    const labelW = trackedWidth(ctx, row.label, 0)
    const avail = CONTENT_W - labelW - 12
    const lines = wrapTracked(ctx, row.value, 0, avail, 2)
    return { ...row, lines, extraH: (lines.length - 1) * ROW_LINE_H }
  })

  const receiptH = RULE_H + rowLayout.reduce((sum, r) => sum + ROW_H + r.extraH + RULE_H, 0)
  const footerTop = receiptTop + receiptH + FOOTER_GAP
  const cardH = Math.round(footerTop + FOOTER_H + PAD)

  canvas.width = CARD_W * SCALE
  canvas.height = cardH * SCALE
  ctx.scale(SCALE, SCALE)

  // card surface, clipped to rounded corners (transparent outside the card)
  roundedPath(ctx, 0, 0, CARD_W, cardH, RADIUS)
  ctx.save()
  ctx.clip()
  ctx.fillStyle = t.card
  ctx.fillRect(0, 0, CARD_W, cardH)

  // ---- header row: "keepsake" / year ----
  ctx.font = `400 10px ${MONO}`
  ctx.fillStyle = t.muted
  ctx.textBaseline = 'middle'
  const headerRight = PAD + CONTENT_W
  drawTracked(ctx, 'keepsake'.toUpperCase(), PAD, headerCenterY, 2.5, 'left')
  drawTracked(ctx, String(input.year), headerRight, headerCenterY, 2.5, 'right')

  // ---- polaroids ----
  const heroImg = input.hero ? await decodeImage(input.hero.url) : null
  const youImg = input.you ? await decodeImage(input.you.url) : null

  if (input.hero) {
    drawPolaroid(ctx, PAD + POLA_W / 2, polaCenterY, heroRot, frameH, heroImg, heroLines)
    drawPolaroid(ctx, PAD + CONTENT_W - POLA_W / 2, polaCenterY, youRot, frameH, youImg, youLines)
  } else {
    drawPolaroid(ctx, PAD + CONTENT_W / 2, polaCenterY, youRot, frameH, youImg, youLines)
  }

  // ---- receipt rows ----
  let y = receiptTop
  drawRule(ctx, PAD, y, CONTENT_W)
  y += RULE_H
  for (const row of rowLayout) {
    const rowH = ROW_H + row.extraH
    const baseline = y + ROW_PAD_Y + ROW_LINE_H / 2

    ctx.font = `400 11px ${MONO}`
    ctx.textBaseline = 'middle'
    ctx.fillStyle = t.fg
    ctx.globalAlpha = 0.6
    drawTracked(ctx, row.label, PAD, baseline, 0, 'left')
    ctx.globalAlpha = 1

    // value: right-aligned; wrapped second line sits under the first
    row.lines.forEach((line, i) => {
      drawTracked(ctx, line, PAD + CONTENT_W, baseline + i * ROW_LINE_H, 0, 'right')
    })

    y += rowH
    drawRule(ctx, PAD, y, CONTENT_W)
    y += RULE_H
  }

  // ---- footer (inherits the mono stack in the DOM, weight 500) ----
  ctx.font = `500 12px ${MONO}`
  ctx.fillStyle = t.accent
  ctx.textBaseline = 'middle'
  const footerText = 'HAPPY NEW YEAR!'
  const footerWidth = trackedWidth(ctx, footerText, 3.6)
  const footerCenterX = PAD + CONTENT_W / 2
  drawSparkle(ctx, footerCenterX - footerWidth / 2 - 10, footerTop + FOOTER_H / 2, 3.5)
  drawTracked(ctx, footerText, footerCenterX, footerTop + FOOTER_H / 2, 3.6, 'center')
  drawSparkle(ctx, footerCenterX + footerWidth / 2 + 10, footerTop + FOOTER_H / 2, 3.5)

  ctx.restore() // un-clip

  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('PNG encoding failed'))), 'image/png')
  })
  return blob
}
