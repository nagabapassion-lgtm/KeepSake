// ---------------------------------------------------------------------------
// KeepSake — browser-session chat source storage
//
// Raw chat exports are processed exclusively in the owner's browser tab.
// The raw text is kept in sessionStorage while the studio is active so that
// auto-highlight restoration and re-parsing work seamlessly during editing,
// without ever persisting raw messages or phone numbers to any database.
// ---------------------------------------------------------------------------

const PREFIX = 'keepsake_chat_'

export function setChatSource(wrappedId: string, content: string): void {
  if (!wrappedId) return
  try {
    sessionStorage.setItem(`${PREFIX}${wrappedId}`, content)
  } catch {
    // QuotaExceededError or sessionStorage disabled in private tab — fail soft
  }
}

export function getChatSource(wrappedId: string): string | null {
  if (!wrappedId) return null
  try {
    return sessionStorage.getItem(`${PREFIX}${wrappedId}`)
  } catch {
    return null
  }
}

export function clearChatSource(wrappedId: string): void {
  if (!wrappedId) return
  try {
    sessionStorage.removeItem(`${PREFIX}${wrappedId}`)
  } catch {
    // ignore
  }
}
