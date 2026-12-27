import {
    TNodesBalancer,
    TNodesBalancerMember,
    TNodesBalancersNode
} from '@shared/api/contracts/nodes-balancers.contract'

function members(alive: number, total: number): TNodesBalancerMember[] {
    return Array.from({ length: total }, (_, index) => ({
        alive: index < alive,
        cost: 1,
        delayMs: index < alive ? 42 : null,
        healthPing: null,
        score: null,
        status: index < alive ? 'IN' : 'DEAD',
        tag: `out-${index + 1}`
    }))
}

function balancer(tag: string, alive: number, total: number): TNodesBalancer {
    return {
        baselines: [],
        empty: false,
        expected: total,
        fallbackTag: null,
        maxRtt: '500ms',
        maxRttMs: 500,
        members: members(alive, total),
        selected: [],
        selector: [],
        strategy: 'leastLoad',
        tag,
        tolerance: 0
    }
}

const SCENARIOS: TNodesBalancer[][] = [
    [balancer('NL-Balancer', 4, 4), balancer('DE-Balancer', 8, 10)],
    [balancer('NL-Balancer', 1, 4), balancer('DE-Balancer', 9, 10)],
    [
        balancer('NL-Balancer', 1, 4),
        balancer('DE-Balancer', 2, 10),
        balancer('YT-Balancer', 0, 8),
        balancer('AI-Balancer', 2, 2)
    ],
    [
        balancer('NL-Balancer', 1, 6),
        balancer('DE-Balancer', 3, 10),
        balancer('SE-Balancer', 0, 4),
        balancer('CH-Balancer', 1, 6),
        balancer('YT-Balancer', 2, 8),
        balancer('RU-Balancer', 3, 3)
    ],
    [balancer('AI-Balancer', 0, 2)],
    []
]

export function isNodeCardMockEnabled(): boolean {
    return new URLSearchParams(window.location.search).get('cardMock') === '1'
}

export function mockNodeBalancers(nodes: { name: string; uuid: string }[]): {
    nodes: TNodesBalancersNode[]
} {
    return {
        nodes: nodes.map((node, index) => ({
            balancers: SCENARIOS[index % SCENARIOS.length],
            collectedAt: new Date().toISOString(),
            error: null,
            nodeName: node.name,
            nodeUuid: node.uuid,
            ok: true,
            profileName: null
        }))
    }
}
