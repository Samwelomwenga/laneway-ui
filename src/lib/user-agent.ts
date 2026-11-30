const BROWSERS = [
  { name: "Edge", pattern: /Edg(?:e|A|iOS)?\// },
  { name: "Opera", pattern: /OPR\/|OPT\/|Opera/ },
  { name: "Samsung Internet", pattern: /SamsungBrowser\// },
  { name: "Firefox", pattern: /Firefox\/|FxiOS\// },
  { name: "Chrome", pattern: /Chrome\/|CriOS\// },
  { name: "Safari", pattern: /Safari\// },
] as const

const SYSTEMS = [
  { name: "iOS", pattern: /iPhone|iPad|iPod/ },
  { name: "Android", pattern: /Android/ },
  { name: "ChromeOS", pattern: /CrOS/ },
  { name: "Windows", pattern: /Windows/ },
  { name: "macOS", pattern: /Macintosh|Mac OS X/ },
  { name: "Linux", pattern: /Linux/ },
] as const

export function describeUserAgent(userAgent: string): string {
  const browser = BROWSERS.find(({ pattern }) => pattern.test(userAgent))
  if (!browser) {
    return "Unknown browser"
  }
  const system = SYSTEMS.find(({ pattern }) => pattern.test(userAgent))
  return system
    ? `${browser.name} on ${system.name}`
    : browser.name
}
