// ---------------------------------------------------------------------------
// Deterministic sample chat + ready-to-view demo wrapped.
// The sample text is generated, then run through the REAL parser so the demo
// always behaves exactly like a genuine import.
// ---------------------------------------------------------------------------

import { parseWhatsAppChat } from './chatParser'
import { mapParsedStats } from './statsMap'
import type { ParsedChatResult, QuizItem, SpikeAnnotation, WrappedPayload, WrappedRecord } from '../types/wrapped'

// --------------------------- seeded randomness ------------------------------

function mulberry32(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export const SAMPLE_ME = 'Alex'
export const SAMPLE_FRIEND = 'Maya'

// ------------------------------ content pools -------------------------------

const MAYA_LINES = [
  'ok but why is the coffee at that place so GOOD',
  'I found a playlist that is aggressively our vibe',
  'today a customer asked me where our website was. I said the internet',
  'my plant has three new leaves and I have photos obviously',
  'did you eat anything today or are you surviving on coffee again',
  'the bus driver today waved at me. just waved. made my whole week',
  'I cannot decide if I want noodles or soup for dinner. this is my personality now',
  'started a book. got distracted by the bookshop instead. classic',
  'reminder that I owe you exactly one smoothie',
  'new rule: whoever laughs first at their own joke loses',
  'I had a dream we missed our flight because we stopped for pastries',
  'the moon is doing that thing tonight. you know the thing',
  'if I send you a voice note at 7am do NOT listen to it in public',
  'my manager said "bold choice" and I think that was a threat',
  'guess who reorganized their entire bookshelf instead of doing taxes',
  'I tried the recipe. the kitchen survived. barely',
  'walking past the flower shop and they had the tiny ones you like',
  'this documentary about puffins is ruining me emotionally',
  'I have opinions about the bakery situation in this city',
  'we need to talk about the fact that you still haven\'t seen the show',
]

const ALEX_LINES = [
  'not yet, was saving it for the weekend honestly',
  'but MAYBE I can be convinced to start tonight',
  'good morning to the most chaotic person I know',
  'I will bring the snacks and zero rational decisions',
  'define "okay" in this context',
  'the lab results came in and they\'re INSANE',
  'heading out in ten, do you want anything from the shop',
  'I have SO much to tell you, drop everything and call me',
  'I don\'t want to alarm you but the cat has claimed my keyboard',
  'deal, but I\'m choosing the music and you have to cope',
  'the weather app said "partially angry" and honestly accurate',
  'new personal record for fastest reply, someone give me a medal',
  'I have made a spreadsheet. it is beautiful. you\'ll weep',
  'ok but consider: we both call in sick and go to the coast',
  'still thinking about that sandwich from tuesday',
  'fair point. counterpoint: snacks',
  'my deadline moved itself to friday. it has evolved',
  'you were right about the series and I\'m not saying it twice',
  'I have become the kind of person who owns a thermos now',
  'the thermos is midnight blue before you ask',
]

const LAUGHTER_LINES = ['hahahaha', 'LMAOO', 'bruh', 'lol ok', 'hehehe', 'xd', 'lmao', 'hahahaha no way', 'LOL']
const EMOJI_LINES = ['🔥🔥🔥', '😭😭😭', '🤣🤣', '💀💀💀', '✨✨✨', '😭', '🔥']
const URL_LINES = [
  'https://open.spotify.com/playlist/made-for-us-check-it',
  'listen to this immediately www.youtube.com/watch?v=somewhere',
]

// guaranteed quote-worthy lines injected on spike dates
const INJECTED_QUOTES: Array<{ date: string; time: string; sender: string; text: string; laughter?: boolean }> = [
  { date: '2026-02-08', time: '21:12', sender: SAMPLE_FRIEND, text: 'reminder that I owe you exactly one smoothie, and I am a woman of my word', laughter: true },
  { date: '2026-03-14', time: '09:12', sender: SAMPLE_ME, text: 'HAPPY BIRTHDAY you absolute legend, 25 looks outrageously good on you already!', laughter: true },
  { date: '2026-06-20', time: '22:41', sender: SAMPLE_FRIEND, text: 'ok Lisbon was the best decision we have EVER made, already planning the return trip', laughter: true },
  { date: '2026-09-12', time: '23:58', sender: SAMPLE_ME, text: 'the encore was INSANE, my ears are still ringing and I have zero regrets', laughter: true },
  { date: '2026-11-27', time: '03:12', sender: SAMPLE_FRIEND, text: 'why are we both awake at 3am again... this is becoming an actual problem' },
  { date: '2026-12-30', time: '21:30', sender: SAMPLE_FRIEND, text: 'New Year Eve prep squad assemble!! to my favourite person on this entire planet', laughter: true },
  { date: '2026-12-31', time: '10:04', sender: SAMPLE_ME, text: 'Happy almost-New-Year Maya!! open your wrapped already, I have been holding this in for WEEKS', laughter: true },
]

const MULTILINE_SENDERS: Array<{ sender: string; first: string; cont: string[] }> = [
  {
    sender: SAMPLE_FRIEND,
    first: 'planning the weekend:',
    cont: ['saturday market', 'then the coast road', 'maybe the lighthouse'],
  },
  {
    sender: SAMPLE_ME,
    first: 'grocery run proposal:',
    cont: ['coffee (non negotiable)', 'the good bread', 'one impulse plant'],
  },
]

// ------------------------------ day activity -------------------------------

/** Forced spike days: date -> message count */
const SPIKES: Record<string, number> = {
  '2026-02-08': 16,
  '2026-03-14': 24, // birthday
  '2026-04-02': 18,
  '2026-06-20': 26, // Lisbon
  '2026-09-12': 24, // concert
  '2026-11-27': 20, // 3am summit
  '2026-12-30': 22, // new year prep
  '2026-12-31': 26, // new year finale
}

const START = new Date(2026, 0, 8)
const END = new Date(2026, 11, 31)

function isoOf(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

const HOUR_WEIGHTS: Array<[number, number]> = [
  [8, 1], [9, 2], [12, 2], [14, 1], [16, 2], [17, 2], [18, 4], [19, 5], [20, 6], [21, 7], [22, 6], [23, 4],
]

function pickHour(rand: () => number, isWeekend: boolean): number {
  const pool: number[] = []
  for (const [h, w] of HOUR_WEIGHTS) for (let i = 0; i < w; i++) pool.push(h)
  if (isWeekend) pool.push(0, 0, 1, 1, 2, 3)
  return pool[Math.floor(rand() * pool.length)]
}

function ddmmyyyy(d: Date): string {
  return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`
}

// ------------------------------ chat generator ------------------------------

export function generateSampleChat(): string {
  const rand = mulberry32(20261225)
  const lines: string[] = [
    '08/01/2026, 19:04 - Messages and calls are end-to-end encrypted. No one outside of this chat, not even WhatsApp, can read or listen to them. Tap to learn more.',
    '08/01/2026, 19:05 - Maya changed their phone number to a new number',
  ]

  const injected = new Map<string, typeof INJECTED_QUOTES>()
  for (const q of INJECTED_QUOTES) {
    const list = injected.get(q.date) ?? []
    list.push(q)
    injected.set(q.date, list)
  }

  let day = new Date(START)
  let dayIndex = 0
  while (day <= END) {
    const dateIso = isoOf(day)
    const dow = day.getDay()
    const isWeekend = dow === 0 || dow === 6

    // 54-day unbroken streak: Mar 3 -> Apr 25
    const inStreak = dateIso >= '2026-03-03' && dateIso <= '2026-04-25'
    const spike = SPIKES[dateIso]
    const active = inStreak || spike !== undefined || rand() < (isWeekend ? 0.86 : 0.74)

    if (active) {
      let count = spike ?? (isWeekend ? 4 + Math.floor(rand() * 5) : 3 + Math.floor(rand() * 4))
      // long multi-hour sessions sometimes get a late-night tail (23:00+)
      const lateTail = rand() < 0.14 || dateIso === '2026-11-27'
      let hour = pickHour(rand, isWeekend)
      if (dateIso === '2026-11-27') hour = 23
      let minute = Math.floor(rand() * 55)
      let lastSender = rand() < 0.5 ? SAMPLE_ME : SAMPLE_FRIEND
      const startLen = lines.length

      for (let i = 0; i < count; i++) {
        // advance clock
        minute += 1 + Math.floor(rand() * 9)
        if (minute >= 60) {
          minute -= 60
          hour += 1
        }
        if (hour >= 24) {
          hour = 23
          minute = 59
        }
        const senderSwitch = rand()
        if (senderSwitch < 0.62) lastSender = lastSender === SAMPLE_ME ? SAMPLE_FRIEND : SAMPLE_ME

        const ts = `${ddmmyyyy(day)}, ${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`

        const roll = rand()
        if (roll < 0.07) {
          lines.push(`${ts} - ${lastSender}: <Media omitted>`)
        } else if (roll < 0.13) {
          lines.push(`${ts} - ${lastSender}: ${LAUGHTER_LINES[Math.floor(rand() * LAUGHTER_LINES.length)]}`)
        } else if (roll < 0.18) {
          lines.push(`${ts} - ${lastSender}: ${EMOJI_LINES[Math.floor(rand() * EMOJI_LINES.length)]}`)
        } else if (roll < 0.2 && i > 2 && i < count - 2) {
          lines.push(`${ts} - ${lastSender}: ${URL_LINES[Math.floor(rand() * URL_LINES.length)]}`)
        } else {
          const pool = lastSender === SAMPLE_ME ? ALEX_LINES : MAYA_LINES
          lines.push(`${ts} - ${lastSender}: ${pool[Math.floor(rand() * pool.length)]}`)
        }
      }

      // late-night tail (23:00-02:59) on marked days
      if (lateTail && hour < 23) {
        let tailCount = 3 + Math.floor(rand() * 4)
        let thour = 23
        let tminute = Math.floor(rand() * 40)
        for (let i = 0; i < tailCount; i++) {
          tminute += 1 + Math.floor(rand() * 6)
          if (tminute >= 60) {
            tminute -= 60
            thour = (thour + 1) % 24
          }
          const who = rand() < 0.5 ? SAMPLE_ME : SAMPLE_FRIEND
          const pool = who === SAMPLE_ME ? ALEX_LINES : MAYA_LINES
          lines.push(
            `${ddmmyyyy(day)}, ${String(thour).padStart(2, '0')}:${String(tminute).padStart(2, '0')} - ${who}: ${pool[Math.floor(rand() * pool.length)]}`,
          )
        }
      }

      // multi-line message occasionally
      if (rand() < 0.12) {
        const ml = MULTILINE_SENDERS[Math.floor(rand() * MULTILINE_SENDERS.length)]
        const h = Math.min(23, hour + 1)
        lines.push(`${ddmmyyyy(day)}, ${String(h).padStart(2, '0')}:${String(Math.floor(rand() * 50)).padStart(2, '0')} - ${ml.sender}: ${ml.first}`)
        for (const c of ml.cont) lines.push(c)
      }

      // injected quote-worthy lines at their exact moments
      for (const q of injected.get(dateIso) ?? []) {
        const [hh, mm] = q.time.split(':').map(Number)
        lines.push(`${ddmmyyyy(day)}, ${q.time} - ${q.sender}: ${q.text}`)
        if (q.laughter) {
          const other = q.sender === SAMPLE_ME ? SAMPLE_FRIEND : SAMPLE_ME
          const laugher = rand() < 0.6 ? other : q.sender
          lines.push(
            `${ddmmyyyy(day)}, ${String(hh).padStart(2, '0')}:${String(Math.min(59, mm + 1)).padStart(2, '0')} - ${laugher}: ${LAUGHTER_LINES[Math.floor(rand() * 4)]}`,
          )
        }
      }
      void startLen
    }
    day = new Date(day.getFullYear(), day.getMonth(), day.getDate() + 1)
    dayIndex++
  }
  void dayIndex
  return lines.join('\n')
}

// ------------------------------ SVG photo cards -----------------------------

function svgDataUrl(svg: string): string {
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg.replace(/\n\s*/g, ' '))}`
}

function heroPhoto(): string {
  return svgDataUrl(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 1000">
  <defs>
    <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#1d3b2c"/><stop offset="1" stop-color="#2b5540"/>
    </linearGradient>
    <radialGradient id="sun" cx="0.5" cy="0.5" r="0.5">
      <stop offset="0" stop-color="#e8cf9a"/><stop offset="1" stop-color="#c9a86a" stop-opacity="0"/>
    </radialGradient>
    <filter id="grain"><feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2"/><feColorMatrix type="saturate" values="0"/><feBlend in2="SourceGraphic" mode="overlay" result="n"/><feComposite in="n" in2="SourceGraphic" operator="in"/></filter>
  </defs>
  <rect width="800" height="1000" fill="url(#sky)"/>
  <circle cx="560" cy="300" r="180" fill="url(#sun)"/>
  <circle cx="560" cy="300" r="46" fill="#e8cf9a"/>
  <path d="M0 720 Q200 620 400 700 T800 660 L800 1000 L0 1000 Z" fill="#15301f" opacity="0.9"/>
  <path d="M0 800 Q260 700 520 780 T800 740 L800 1000 L0 1000 Z" fill="#0f2417" opacity="0.95"/>
  <rect x="120" y="180" width="2" height="1000" fill="#c9a86a" opacity="0.12"/>
  <rect x="680" y="140" width="2" height="1000" fill="#c9a86a" opacity="0.08"/>
  <rect width="800" height="1000" filter="url(#grain)" opacity="0.5"/>
</svg>`)
}

function closingPhoto(): string {
  return svgDataUrl(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 900 900">
  <defs>
    <linearGradient id="night" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#0f2417"/><stop offset="1" stop-color="#1d3b2c"/>
    </linearGradient>
    <filter id="grain"><feTurbulence type="fractalNoise" baseFrequency="0.8" numOctaves="2"/><feColorMatrix type="saturate" values="0"/><feBlend in2="SourceGraphic" mode="overlay" result="n"/><feComposite in="n" in2="SourceGraphic" operator="in"/></filter>
  </defs>
  <rect width="900" height="900" fill="url(#night)"/>
  <circle cx="640" cy="240" r="110" fill="#f1efe2" opacity="0.92"/>
  <circle cx="600" cy="220" r="110" fill="#0f2417" opacity="0.85"/>
  <circle cx="180" cy="150" r="3" fill="#f1efe2"/><circle cx="320" cy="90" r="2" fill="#f1efe2"/><circle cx="760" cy="120" r="2.5" fill="#f1efe2"/>
  <circle cx="130" cy="330" r="2" fill="#c9a86a"/><circle cx="520" cy="70" r="2" fill="#c9a86a"/><circle cx="820" cy="380" r="3" fill="#c9a86a"/>
  <path d="M0 620 Q225 560 450 610 T900 580 L900 900 L0 900 Z" fill="#15301f"/>
  <path d="M0 720 Q300 650 600 700 T900 680 L900 900 L0 900 Z" fill="#0c1c11"/>
  <rect width="900" height="900" filter="url(#grain)" opacity="0.45"/>
</svg>`)
}

function annotationPhoto(): string {
  return svgDataUrl(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 900 700">
  <defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#2b5540"/><stop offset="1" stop-color="#15301f"/></linearGradient>
  <filter id="grain"><feTurbulence type="fractalNoise" baseFrequency="0.8" numOctaves="2"/><feColorMatrix type="saturate" values="0"/><feBlend in2="SourceGraphic" mode="overlay" result="n"/><feComposite in="n" in2="SourceGraphic" operator="in"/></filter></defs>
  <rect width="900" height="700" fill="url(#g)"/>
  <circle cx="180" cy="120" r="60" fill="#c9a86a" opacity="0.7"/>
  <path d="M0 480 Q240 380 480 460 T900 420 L900 700 L0 700 Z" fill="#0f2417"/>
  <rect width="900" height="700" filter="url(#grain)" opacity="0.4"/>
</svg>`)
}

// ------------------------------ demo wrapped --------------------------------

function buildQuiz(parsed: ParsedChatResult): QuizItem[] {
  const picks: QuizItem[] = []
  for (const inj of INJECTED_QUOTES) {
    const found = parsed.candidateQuotes.find((c) => c.text === inj.text)
    if (found) {
      picks.push({
        id: `demo-${inj.date}`,
        text: inj.text,
        sender: inj.sender === SAMPLE_ME ? 'me' : 'friend',
        date: inj.date,
        monthLabel: found.monthLabel,
      })
    }
  }
  if (picks.length >= 5) return picks.slice(0, 6)
  // fallback: top scored candidates
  const rest = parsed.candidateQuotes
    .filter((c) => !picks.some((p) => p.text === c.text))
    .slice(0, 6 - picks.length)
  for (const c of rest) {
    picks.push({ id: c.id, text: c.text, sender: c.sender === SAMPLE_ME ? 'me' : 'friend', date: c.date, monthLabel: c.monthLabel })
  }
  return picks.slice(0, 6)
}

const DEMO_QUIZ_NOTES: Record<string, string> = {
  '2026-03-14': 'sent at 9am sharp. she did NOT forget',
  '2026-06-20': 'from the hostel bunk, clearly emotional',
  '2026-09-12': 'ears genuinely ringing',
  '2026-11-27': 'the 3am parliament in session',
  '2026-12-30': 'the countdown has officially started',
  '2026-12-31': 'the man waited WEEKS to send this',
  '2026-02-08': 'the smoothie debt stands at exactly one',
}

export function buildDemoWrapped(): WrappedRecord {
  const raw = generateSampleChat()
  const parsed = parseWhatsAppChat(raw, { year: 2026, dateFormat: 'auto' })
  const stats = mapParsedStats(parsed, SAMPLE_ME, SAMPLE_FRIEND, 2026)

  const annotations: SpikeAnnotation[] = [
    { date: '2026-03-14', title: 'Maya\'s birthday', caption: '24 messages before 10am. The smoothie debt was mentioned.' },
    { date: '2026-06-20', title: 'Lisbon, day one', caption: 'The pastel shops. The hills. The wrong bus.', photoUrl: annotationPhoto() },
    { date: '2026-09-12', title: 'The concert', caption: 'Ears ringing, hearts full.' },
    { date: '2026-11-27', title: 'The 3am summit', caption: 'Puffins, taxes, the meaning of time.' },
    { date: '2026-12-31', title: 'New Year\'s Eve', caption: 'You opened this. That\'s the point.' },
  ]

  const quiz = buildQuiz(parsed).map((q) => ({ ...q, note: DEMO_QUIZ_NOTES[q.date ?? ''] }))

  const letter = [
    `Maya,`,
    `I exported our chat in November and then I exported it again in December, because the numbers kept surprising me and I wanted to be sure. ${stats.totalMessages.toLocaleString('en-US')} messages, one year. A ${stats.longestStreakDays}-day streak. Peak hour ${String(stats.peakHour).padStart(2, '0')}:00, which we both know is code for "neither of us sleeps properly".`,
    `Somewhere in there is the 3am summit about puffins and taxes. Somewhere is Lisbon, where we got on the wrong bus twice and decided that was the plan all along. And somewhere is every single "did you eat today" you sent me, which I did not always deserve and always needed.`,
    `I won't say you're the best thing about this year, because that phrase is bigger than one letter. But I will say: the heatmap is green because of you, and so is everything else.`,
    `Happy New Year, Maya. Same time next year. Bring the smoothie.`,
    `— Alex`,
  ].join('\n\n')

  const payload: WrappedPayload = {
    version: 1,
    generatedAt: new Date('2026-12-23T10:00:00').toISOString(),
    friendName: SAMPLE_FRIEND,
    meNickname: SAMPLE_ME,
    friendNickname: SAMPLE_FRIEND,
    theme: 'evergreen',
    stats,
    cardOverrides: {},
    annotations,
    quiz,
    photos: {
      hero: { url: heroPhoto(), caption: 'the Lisbon run' },
      closing: { url: closingPhoto(), caption: 'december, obviously' },
    },
    keepsakeEnabled: true,
    letter,
    song: {
      title: 'Fairytale of New York',
      artist: 'The Pogues',
      url: 'https://www.youtube.com/results?search_query=the+pogues+fairytale+of+new+york',
    },
  }

  return {
    id: 'demo-wrapped',
    slug: 'demo',
    friendName: SAMPLE_FRIEND,
    status: 'published',
    hasPasscode: false,
    passcodeHash: null,
    payload,
    createdAt: '2026-11-01T09:00:00.000Z',
    updatedAt: '2026-12-20T09:00:00.000Z',
  }
}
