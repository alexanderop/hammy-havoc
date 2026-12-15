// RMS amplitude of Nova's dialogue at 25 Hz, quantized to 0–9.
// Keep lip motion available when sound is muted or the browser blocks audio.
const mouth = new Map([
  [
    1,
    '18611078798895599985210000000000000000581136000998751025975102103765200000000000000299744013888610078533588765228899851000000',
  ],
  [
    3,
    '0677764686542000000000001863697721038799876631000000000006982785169811269211602799995300000000000',
  ],
  [5, '656786210375689983111000000059951369873110000000684381139994134760138788888888851000000'],
  [6, '0067655787869972000000000000000023322268114489995710156763200000000'],
  [7, '07999920059768738998867400000000001144620005500551111871011342110000000'],
])
export type NovaSpeech = { id: number; age: number; open: number }

export function novaSpeech(id: number, age: number): NovaSpeech | undefined {
  const track = mouth.get(id)
  if (!track) return
  const f = Math.max(0, age * 25),
    index = Math.floor(f),
    blend = f - index
  const a = Number(track[index] ?? 0),
    b = Number(track[index + 1] ?? 0)
  return { id, age, open: (a + (b - a) * blend) / 9 }
}
