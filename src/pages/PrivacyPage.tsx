import { Link } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'

/**
 * The public privacy page. Google's OAuth consent screen requires a real
 * privacy-policy URL before an app can be published from testing mode — this
 * page is that URL: `https://<your-site>/privacy`. Written to match what the
 * app actually does (see AGENTS.md house rules): chat exports are parsed in
 * the owner's browser and never uploaded; only curated wrapped content is
 * stored; friend pages are gated by secret link.
 */

type Section = { title: string; body: string[] }

const SECTIONS: Section[] = [
  {
    title: 'What this covers',
    body: [
      'KeepSake turns a WhatsApp chat export into a private, gift-style page you can share with one friend. This page explains what information the site handles when you do that.',
    ],
  },
  {
    title: 'Your chat export never leaves your browser',
    body: [
      'The chat file you import is read and analyzed in your own browser, inside that tab, while the studio is open. It is never uploaded to any server — no part of your raw chat history, messages, or contacts is stored by KeepSake.',
    ],
  },
  {
    title: 'What the site does store',
    body: [
      'Your account: when you sign in with Google, your Google account email (and the name Google shows on that account) is stored to identify you as the owner.',
      'Your wrappeds: the finished page you choose to share — the friend\u2019s name, the stats and photos you picked, your letter, and your quiz. Only what you curate is saved.',
      'Friend replies: messages a friend writes back to your wrapped page.',
      'Usage counts: anonymous totals such as how many times a wrapped page was opened or unlocked — no names attached.',
    ],
  },
  {
    title: 'Where it lives',
    body: [
      'Account details and wrapped content are stored in the site\u2019s Supabase backend, and photos you upload go to its private storage bucket. Supabase and Google (for sign-in) act as processors for this data — it is not sold or shared with anyone else.',
    ],
  },
  {
    title: 'Who can see a wrapped',
    body: [
      'A wrapped page is reachable only through its unlisted share link, and can be protected with a secret password set by you. You can turn a link off at any time, which hides the page immediately.',
    ],
  },
  {
    title: 'Sign-in sessions',
    body: [
      'Signing in sets a session token in your browser so the site remembers you are the owner. Signing out clears it.',
    ],
  },
  {
    title: 'Your choices',
    body: [
      'You can delete any wrapped, its photos, and the replies to it at any time from the studio. To have your account and everything under it removed, contact the site owner — they can delete it from the backend.',
    ],
  },
]

export default function PrivacyPage() {
  return (
    <div className="flex min-h-[100dvh] flex-col items-center justify-center px-5 py-10 bg-[#f5f7fb] bg-[radial-gradient(ellipse_75%_45%_at_50%_0%,rgba(30,64,175,0.10),transparent_70%)]">
      <div className="w-full max-w-[560px]">
        <div className="mb-5 px-1">
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 no-underline transition-colors hover:text-slate-900"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to home
          </Link>
        </div>

        <article className="rounded-[28px] border border-slate-200/80 bg-white p-7 shadow-[0_24px_60px_-24px_rgba(15,23,42,0.16)] sm:p-9">
          <div className="flex flex-col items-center text-center">
            <img
              src="/favicon.svg"
              alt="KeepSake logo"
              className="h-12 w-12 rounded-2xl shadow-[0_10px_22px_-10px_rgba(30,64,175,0.55)]"
            />
            <h1 className="mt-4 text-xl font-semibold tracking-tight text-slate-900">KeepSake privacy</h1>
            <p className="mt-1 text-sm text-slate-500">A private gift, not a data grab.</p>
          </div>

          <div className="mt-8 space-y-7">
            {SECTIONS.map((section) => (
              <section key={section.title}>
                <h2 className="text-sm font-semibold text-slate-900">{section.title}</h2>
                <div className="mt-2 space-y-2">
                  {section.body.map((para, i) => (
                    <p key={i} className="text-sm leading-relaxed text-slate-600">
                      {para}
                    </p>
                  ))}
                </div>
              </section>
            ))}
          </div>
        </article>

        <p className="mt-5 text-center text-[11px] font-medium tracking-[0.08em] text-slate-400">
          KeepSake · Private by link
        </p>
      </div>
    </div>
  )
}
