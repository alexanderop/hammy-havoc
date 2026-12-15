export const stations = [
  {
    channel: 4,
    name: 'Market pier',
    speaker: 'Market keeper',
    clip: 'suspects',
    line: 'Market pier here. Six buns missing. Six very happy suspects.',
  },
  {
    channel: 11,
    name: 'Ranger HQ',
    speaker: 'Pip',
    clip: 'echo',
    line: 'Pip reporting. Was that you on the other channel? It’s playing our morning call.',
  },
  {
    channel: 2,
    name: 'Unknown signal',
    speaker: 'Unknown',
    clip: 'preserve',
    line: 'Port Marigold. Population counted. Preparing for preservation.',
  },
]
export class Receiver {
  channel = 7
  index = 0
  response = false
  get station() {
    return stations[this.index]
  }
  get strength() {
    return Math.max(1, 10 - Math.abs(this.station.channel - this.channel))
  }
  tune(delta: number) {
    if (!this.response) this.channel = (this.channel + delta + 12) % 12
  }
  answer() {
    if (!this.response) {
      this.response = this.channel === this.station.channel
    } else if (this.index === stations.length - 1) return true
    else {
      this.response = false
      this.index++
    }
    return false
  }
}
