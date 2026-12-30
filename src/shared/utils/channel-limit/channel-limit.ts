export const DEFAULT_CHANNEL_LIMIT_BITS = 1_000_000_000

export type TChannelUnit = 'Gbit/s' | 'Mbit/s'

export function readChannelLimitBits(node: object): number | null {
    if (!('channelLimitBitsPerSec' in node)) return null

    const value = (node as { channelLimitBitsPerSec?: unknown }).channelLimitBitsPerSec
    if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0) return null

    return value
}

export function effectiveChannelLimitBits(storedBits: number | null): number {
    return storedBits && storedBits > 0 ? storedBits : DEFAULT_CHANNEL_LIMIT_BITS
}

export function bitsToBytesPerSec(bitsPerSec: number): number {
    return bitsPerSec / 8
}

export function splitChannelLimit(bitsPerSec: number | null): {
    unit: TChannelUnit
    value: number | ''
} {
    if (bitsPerSec === null || bitsPerSec <= 0) {
        return { unit: 'Gbit/s', value: '' }
    }

    const mbit = bitsPerSec / 1_000_000
    if (mbit >= 1000) {
        return { unit: 'Gbit/s', value: Number((mbit / 1000).toFixed(2)) }
    }

    return { unit: 'Mbit/s', value: Number(mbit.toFixed(2)) }
}

export function channelLimitBitsFromInput(
    value: number | string,
    unit: TChannelUnit
): number | null {
    if (value === '' || value === null || value === undefined) return null

    const amount = Number(value)
    if (!Number.isFinite(amount) || amount <= 0) return null

    const bits = unit === 'Gbit/s' ? amount * 1_000_000_000 : amount * 1_000_000
    return Math.round(bits)
}

export function channelUtilization(
    rxBytesPerSec: number,
    txBytesPerSec: number,
    ceilingBytesPerSec: number
): { percent: number; usedBytesPerSec: number } {
    if (ceilingBytesPerSec <= 0) {
        return { percent: 0, usedBytesPerSec: 0 }
    }

    const usedBytesPerSec = Math.max(rxBytesPerSec, txBytesPerSec)
    const percent = Math.min(100, Math.round((usedBytesPerSec / ceilingBytesPerSec) * 100))
    return { percent, usedBytesPerSec }
}

export function channelColor(percent: number): string {
    if (percent > 95) return 'red'
    if (percent > 80) return 'yellow'
    return 'teal'
}
