import { TNodesBalancer } from '@shared/api/contracts/nodes-balancers.contract'

export function livePercent(members: { alive: boolean | null }[]): number {
    if (members.length === 0) return 0
    const alive = members.filter((member) => member.alive === true).length
    return Math.round((alive * 100) / members.length)
}

export function isBalancerLiveOk(percent: number): boolean {
    return percent >= 50
}

export function healthColor(percent: number): string {
    if (percent > 70) return 'teal'
    if (percent >= 70) return 'yellow'
    if (percent > 30) return 'orange'
    return 'red'
}

export function shortBalancerTag(tag: string): string {
    return tag.replace(/-Balancer$/i, '')
}

export function problemBalancers(balancers: TNodesBalancer[]): {
    alive: number
    balancer: TNodesBalancer
    percent: number
    total: number
}[] {
    return balancers
        .map((balancer) => {
            const alive = balancer.members.filter((member) => member.alive === true).length
            const total = balancer.members.length
            return {
                alive,
                balancer,
                percent: livePercent(balancer.members),
                total
            }
        })
        .filter((item) => !isBalancerLiveOk(item.percent))
        .sort(
            (left, right) =>
                left.percent - right.percent || left.balancer.tag.localeCompare(right.balancer.tag)
        )
}

export function worstBalancer(balancers: TNodesBalancer[]): {
    alive: number
    balancer: TNodesBalancer
    percent: number
    total: number
} | null {
    if (balancers.length === 0) return null

    return balancers
        .map((balancer) => {
            const alive = balancer.members.filter((member) => member.alive === true).length
            const total = balancer.members.length
            return {
                alive,
                balancer,
                percent: livePercent(balancer.members),
                total
            }
        })
        .sort((left, right) => left.percent - right.percent || left.balancer.tag.localeCompare(right.balancer.tag))[0]
}
