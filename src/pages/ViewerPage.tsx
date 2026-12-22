import { useEffect, useMemo, useState } from 'react'
import { useParams } from 'react-router-dom'
import { Eye, Gift } from 'lucide-react'
import { buildDemoWrapped } from '../lib/sampleData'
import { useRepo } from '../lib/repository'
import type { PublicMeta, WrappedRecord } from '../types/wrapped'
import PhoneShell from '../components/shared/PhoneShell'
import WrappedExperience from '../components/viewer/WrappedExperience'
import PasscodeGate from '../components/viewer/PasscodeGate'
import ThemeScope from '../components/shared/ThemeScope'

type Phase = 'loading' | 'notfound' | 'gate' | 'owner' | 'ready'

export default function ViewerPage() {
  const { slug = '' } = useParams()
  const { repo } = useRepo()
  const isDemo = slug === 'demo'

  const [phase, setPhase] = useState<Phase>(isDemo ? 'ready' : 'loading')
  const [meta, setMeta] = useState<PublicMeta | null>(null)
  const [record, setRecord] = useState<WrappedRecord | null>(null)
  const [passcode, setPasscode] = useState<string | null>(null)

  const demoRecord = useMemo(() => (isDemo ? buildDemoWrapped() : null), [isDemo])

  // fetch public meta (never the payload) for real slugs
  useEffect(() => {
    if (isDemo) return
    let cancelled = false
    repo
      .getMeta(slug)
      .then(async (m) => {
        if (cancelled) return
        setMeta(m)
        if (!m.exists) {
          // owner-preview fallback: an unpublished/draft wrapped still opens
          // for its owner, so the studio's "open preview" always works
          try {
            const own = (await repo.list()).find((r) => r.slug === slug.toLowerCase())
            if (!cancelled && own) {
              setRecord(own)
              setPhase('owner')
              return
            }
          } catch {
            /* not the owner, or offline — fall through */
          }
          setPhase('notfound')
          return
        }
        if (m.requiresPasscode) setPhase('gate')
        else
          return repo.unlock(slug, null).then((res) => {
            if (cancelled) return
            if (res.payload) {
              setRecord({
                id: res.wrappedId ?? '',
                slug,
                friendName: m.friendName,
                status: 'published',
                hasPasscode: false,
                payload: res.payload,
                createdAt: '',
                updatedAt: '',
              })
              setPhase('ready')
            } else setPhase('notfound')
          })
      })
      .catch(() => !cancelled && setPhase('notfound'))
    return () => {
      cancelled = true
    }
  }, [slug, repo, isDemo])

  if (isDemo && demoRecord) {
    return (
      <PhoneShell>
        <WrappedExperience record={demoRecord} mode="live" replyHandler={demoReplyHandler} />
      </PhoneShell>
    )
  }

  if (phase === 'loading') {
    return (
      <PhoneShell>
        <div className="flex h-full items-center justify-center bg-[var(--wv-card)]">
          <p className="font-mono text-xs uppercase tracking-[0.3em] text-[var(--wv-muted)]">loading…</p>
        </div>
      </PhoneShell>
    )
  }

  if (phase === 'notfound') {
    return (
      <PhoneShell>
        <ThemeScope theme="aurora" className="flex h-full flex-col items-center justify-center gap-4 px-10 text-center">
          <div className="flex h-16 w-16 items-center justify-center rounded-full border border-[var(--wv-line)] bg-[var(--wv-card)]">
            <Gift className="h-7 w-7 text-[var(--wv-accent)]" strokeWidth={1.5} />
          </div>
          <p className="text-lg font-semibold text-[var(--wv-fg)]">This wrapped isn&apos;t available.</p>
          <p className="font-mono text-xs leading-relaxed text-[var(--wv-muted)]">
            the link may be wrong, or it isn&apos;t published yet
          </p>
        </ThemeScope>
      </PhoneShell>
    )
  }

  if (phase === 'owner' && record) {
    return (
      <div className="flex min-h-[100dvh] flex-col">
        <div className="flex flex-none items-center justify-center gap-2 bg-amber-300 px-4 py-1.5 text-center text-[12px] font-medium text-amber-950">
          <Eye className="h-3.5 w-3.5" />
          owner preview —{' '}
          {record.status === 'draft' ? 'still a draft, only you can open it' : 'you are seeing what your friend sees'}
        </div>
        <PhoneShell>
          <WrappedExperience record={record} mode="preview" />
        </PhoneShell>
      </div>
    )
  }

  if (phase === 'gate' && meta) {
    return (
      <PhoneShell>
        <ThemeScope theme={meta.theme} className="h-full">
          <PasscodeGate
            heroUrl={meta.heroPhoto}
            heroCaption={null}
            friendName={meta.friendName}
            teaser={meta.heroTeaser}
            year={2026}
            passcode={{
              onSubmit: async (code) => {
                try {
                  const res = await repo.unlock(slug, code)
                  if (res.payload) {
                    setPasscode(code)
                    setRecord({
                      id: res.wrappedId ?? '',
                      slug,
                      friendName: meta.friendName,
                      status: 'published',
                      hasPasscode: true,
                      payload: res.payload,
                      createdAt: '',
                      updatedAt: '',
                    })
                    setPhase('ready')
                    return true
                  }
                  return false
                } catch {
                  return false
                }
              },
            }}
          />
        </ThemeScope>
      </PhoneShell>
    )
  }

  if (phase === 'ready' && record) {
    return (
      <PhoneShell>
        <WrappedExperience
          record={record}
          mode="live"
          replyHandler={(message) => repo.submitReply(slug, passcode, message)}
        />
      </PhoneShell>
    )
  }

  return null
}

/** Demo replies are kept purely in this browser (localStorage). */
async function demoReplyHandler(message: string): Promise<void> {
  const key = 'wv:demo-replies'
  const list: Array<{ message: string; createdAt: string }> = JSON.parse(localStorage.getItem(key) ?? '[]')
  list.push({ message, createdAt: new Date().toISOString() })
  localStorage.setItem(key, JSON.stringify(list))
}
