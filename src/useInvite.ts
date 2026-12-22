import { ref, type Ref } from 'vue'

/** Copies the room code or its link, and says so for a moment. */
export function useInvite(room: Readonly<Ref<string>>) {
  const copied = ref(false)
  const inviteCopied = ref(false)
  async function copyInvite() {
    const url = new URL(location.pathname, location.origin)
    url.searchParams.set('room', room.value)
    try {
      await navigator.clipboard.writeText(url.href)
      inviteCopied.value = true
      setTimeout(() => (inviteCopied.value = false), 1600)
    } catch {
      window.prompt('Invite link', url.href)
    }
  }
  async function copyCode() {
    try {
      await navigator.clipboard.writeText(room.value)
      copied.value = true
      setTimeout(() => (copied.value = false), 1600)
    } catch {
      window.prompt('Room code', room.value)
    }
  }
  return { copied, inviteCopied, copyCode, copyInvite }
}
