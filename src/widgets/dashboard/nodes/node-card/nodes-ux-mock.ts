import {
    TNodesBalancer,
    TNodesBalancersResponse
} from '@shared/api/contracts/nodes-balancers.contract'

const USER_COUNTS: Record<string, number> = {
    'RW-AL01-2HOP-OUT': 27_000,
    'RW-DE02-2HOP-OUT': 10_000,
    'RW-LV01-2HOP-OUT': 46_000,
    'RW-RU03-2HOP-IN': 7,
    'RW-RU04-2HOP-IN': 89,
    'RW-RU777-2HOP-IN': 4_789
}

const BAD_BALANCER_COUNTS: Record<string, number> = {
    'RW-AL01-2HOP-OUT': 4,
    'RW-DE02-2HOP-OUT': 3,
    'RW-LV01-2HOP-OUT': 1,
    'RW-RU03-2HOP-IN': 0,
    'RW-RU04-2HOP-IN': 1,
    'RW-RU777-2HOP-IN': 2
}

export function isNodesUxMock(): boolean {
    if (typeof window === 'undefined') return false
    return new URLSearchParams(window.location.search).get('uxMock') === '1'
}

export function mockUsersOnline(nodeName: string, usersOnline: number): number {
    if (!isNodesUxMock()) return usersOnline
    return USER_COUNTS[nodeName] ?? usersOnline
}

function markBalancerBad<T extends { members: { alive: boolean | null; status: string }[] }>(
    balancer: T,
    aliveTarget: number
): T {
    const aliveCount = Math.min(aliveTarget, balancer.members.length)
    return {
        ...balancer,
        members: balancer.members.map((member, index) => ({
            ...member,
            alive: index < aliveCount,
            status: index < aliveCount ? member.status : 'DEAD'
        }))
    }
}

function fakeBalancer(tag: string, alive: number, total: number): TNodesBalancer {
    return {
        baselines: [],
        empty: false,
        expected: total,
        fallbackTag: null,
        maxRtt: null,
        maxRttMs: null,
        members: Array.from({ length: total }, (_, index) => ({
            alive: index < alive,
            cost: 1,
            delayMs: null,
            healthPing: null,
            score: null,
            status: index < alive ? 'IN' : 'DEAD',
            tag: `${tag}-${index + 1}`
        })),
        selected: [],
        selector: [],
        strategy: 'mock',
        tag,
        tolerance: 0
    }
}

function syntheticBalancers(badCount: number): TNodesBalancer[] {
    const tags = ['CH-Balancer', 'NL-Balancer', 'DE-Balancer', 'AI-Balancer']
    return tags.slice(0, Math.max(badCount, 0)).map((tag, index) => fakeBalancer(tag, index === 0 ? 1 : 0, 4))
}

export function mockBalancersSnapshot(
    snapshot: TNodesBalancersResponse | undefined
): TNodesBalancersResponse | undefined {
    if (!snapshot || !isNodesUxMock()) return snapshot

    return {
        nodes: snapshot.nodes.map((node) => {
            const badCount = BAD_BALANCER_COUNTS[node.nodeName] ?? 0
            if (!node.ok || node.balancers.length < badCount) {
                return {
                    ...node,
                    balancers: badCount === 0 ? [] : syntheticBalancers(badCount),
                    error: null,
                    ok: true
                }
            }

            if (badCount === 0) {
                return {
                    ...node,
                    balancers: node.balancers.map((balancer) =>
                        markBalancerBad(balancer, balancer.members.length)
                    )
                }
            }

            return {
                ...node,
                balancers: node.balancers.map((balancer, index) => {
                    if (index >= badCount) {
                        return markBalancerBad(balancer, balancer.members.length)
                    }
                    const alive =
                        balancer.members.length >= 6 ? 2 : balancer.members.length >= 4 ? 1 : 0
                    return markBalancerBad(balancer, alive)
                })
            }
        })
    }
}
