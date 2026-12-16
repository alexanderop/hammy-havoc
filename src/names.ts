export const nameLimit = 14

// Keep the room's UTF-16 limit without cutting an emoji in half.
function shorten(name: string, limit: number) {
  let text = ''
  for (const char of name) {
    if (text.length + char.length > limit) break
    text += char
  }
  return text.trimEnd()
}
export function cleanName(input: string) {
  return shorten(
    input.replaceAll(/[\p{Cc}\p{Cs}\u202A-\u202E\u2066-\u2069]/gu, '').trim(),
    nameLimit,
  )
}
export function availableName(
  preferred: string,
  id: number,
  others: Iterable<string>,
  separator = ' ',
) {
  const names = new Set(others)
  let result = preferred
  for (let n = id + 1; names.has(result); n++) {
    const suffix = separator + n
    result = shorten(preferred, nameLimit - suffix.length) + suffix
  }
  return result
}
