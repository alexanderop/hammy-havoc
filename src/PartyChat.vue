<script setup lang="ts">
import { onMounted, onUnmounted, ref, watch } from 'vue'
import { Eye, EyeOff, MessageSquare, Send } from '@lucide/vue'
import { chatLimit, type ChatHistory } from './lobby'

const props = defineProps<{ history: ChatHistory; offline: boolean }>()
const emit = defineEmits<{ send: [message: string] }>()
const draft = ref('')
const visible = ref(true)
const log = ref<HTMLElement>()
const cooling = ref(false)
let timer = 0
let follow = true
function scroll() {
  const node = log.value
  if (node && follow) node.scrollTop = node.scrollHeight
}
function track() {
  const node = log.value
  if (node) follow = node.scrollHeight - node.clientHeight - node.scrollTop < 24
}
onMounted(() => {
  scroll()
  window.addEventListener('resize', scroll)
})
watch([() => props.history.at(-1)?.index, visible], scroll, { flush: 'post' })
onUnmounted(() => {
  window.removeEventListener('resize', scroll)
  clearTimeout(timer)
})
function send() {
  const text = draft.value.trim()
  if (!text || cooling.value || props.offline) return
  follow = true
  emit('send', text)
  draft.value = ''
  cooling.value = true
  timer = window.setTimeout(() => (cooling.value = false), 850)
}
</script>
<template>
  <section class="chat" aria-label="Room chat">
    <div class="section-title">
      <MessageSquare />Room chat
      <button :aria-label="visible ? 'Hide chat' : 'Show chat'" @click="visible = !visible">
        <EyeOff v-if="visible" /><Eye v-else />
      </button>
    </div>
    <template v-if="visible">
      <div
        role="log"
        aria-label="Chat messages"
        tabindex="0"
        ref="log"
        class="messages"
        @scroll="track"
      >
        <p class="note">
          Only players in this lobby can see chat. It clears when the match starts.
        </p>
        <p v-for="entry in history" :key="entry.index" :class="{ note: entry.kind !== 'chat' }">
          <bdi>{{ entry.name }}</bdi>
          <span v-if="entry.kind === 'chat'" dir="auto">{{ entry.text }}</span>
          <template v-else>{{
            entry.kind === 'joined' ? ' joined the room' : ' left the room'
          }}</template>
        </p>
      </div>
      <form @submit.prevent="send">
        <input
          v-model="draft"
          aria-label="Chat message"
          :maxlength="chatLimit"
          placeholder="Message the room…"
          autocomplete="off"
          enterkeyhint="send"
          :disabled="offline"
        />
        <button aria-label="Send message" :disabled="offline || cooling || !draft.trim()">
          <Send />
        </button>
      </form>
    </template>
    <p class="muted" v-else>Chat hidden</p>
  </section>
</template>
<style scoped>
.chat {
  grid-area: chat;
  display: flex;
  flex-direction: column;
  min-height: 0;
}
.section-title button {
  margin-left: auto;
  width: 38px;
  height: 36px;
  color: #bcdced;
  font-size: 15px;
}
.messages {
  flex: 1;
  overflow: auto;
  overflow-wrap: anywhere;
  padding: 8px 16px;
  scrollbar-width: thin;
  user-select: text;
}
p {
  margin: 0 0 6px;
  font-size: 14px;
  line-height: 1.4;
}
.note,
.muted {
  color: #b1ccdb;
  font-size: 13px;
}
.muted {
  margin: auto;
}
bdi {
  color: var(--ice);
  margin-right: 6px;
}
.note bdi {
  color: inherit;
  margin-right: 0;
}
form {
  display: flex;
  margin: 6px 12px 12px;
  border: 1px solid #6797ae;
  border-radius: 6px;
  background: #020e21bc;
}
form:focus-within {
  border-color: var(--ice);
}
input {
  min-width: 0;
  padding: 0 12px;
  font-size: 16px;
  margin: 0;
  background: none;
  outline: none;
  user-select: text;
}
input::placeholder {
  color: #b4cadd;
}
form button {
  flex: none;
  width: 44px;
  height: 42px;
  color: var(--ice);
  font-size: 16px;
}
form button:disabled {
  color: #8aa2b3;
  cursor: default;
}
</style>
