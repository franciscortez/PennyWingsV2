const graphemes = typeof Intl.Segmenter === 'function' ? new Intl.Segmenter() : null

export function profileInitial(displayName: string) {
  const name = displayName.trim()
  return (graphemes?.segment(name).containing(0)?.segment ?? Array.from(name)[0] ?? 'P').toUpperCase()
}
