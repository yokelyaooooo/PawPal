// Keep only the previous aggregate sample. No key events, key codes or text.
struct TypingPulse {
    private var count: UInt32?
    private var sampledAt: Double = 0
    private var latest: Double = 0
    private var age: Double = 0

    mutating func sample(count next: UInt32, age seconds: Double, now: Double) -> Bool {
        defer {
            count = next
            sampledAt = now
            age = seconds
        }
        guard let previous = count, now >= sampledAt, now - sampledAt < 1 else {
            latest = now
            return false
        }
        // Ignore a counter reset. A zero age is valid for a new press, but
        // some sessions always report zero, so it cannot be a pulse by itself.
        let delta = next &- previous
        if delta > 0 && delta < 10000 {
            latest = now
            return true
        }
        // Auto-repeat may only advance the last-event time. Compare the
        // estimated event time with a tolerance for sampling jitter.
        guard seconds > 0, seconds < 0.25, seconds != age,
              now - seconds > latest + 0.014 else { return false }
        latest = now - seconds
        return true
    }
}
