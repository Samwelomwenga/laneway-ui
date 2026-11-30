type Holder = () => Promise<void>

export class FakeLocks {
  private readonly queues = new Map<string, Promise<void>>()
  readonly requested: string[] = []

  async request<T>(name: string, callback: () => Promise<T>): Promise<T> {
    this.requested.push(name)
    const previous = this.queues.get(name) ?? Promise.resolve()
    let release: () => void = () => {}
    const held = new Promise<void>((resolve) => {
      release = resolve
    })
    this.queues.set(name, previous.then(async () => held))
    await previous
    try {
      return await callback()
    }
    finally {
      release()
    }
  }

  async holdAsAnotherTab(name: string): Promise<{ release: () => void }> {
    let release: () => void = () => {}
    let granted: () => void = () => {}
    const acquired = new Promise<void>((resolve) => {
      granted = resolve
    })
    const holder: Holder = async () => {
      granted()
      await new Promise<void>((resolve) => {
        release = resolve
      })
    }
    void this.request(name, holder)
    await acquired
    return { release }
  }
}
