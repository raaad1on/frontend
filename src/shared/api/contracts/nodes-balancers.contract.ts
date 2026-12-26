import { z } from 'zod'

const HealthPingSchema = z.object({
    all: z.number(),
    fail: z.number(),
    averageNs: z.number(),
    deviationNs: z.number(),
    minNs: z.number(),
    maxNs: z.number()
})

export const NODES_BALANCER_MEMBER_STATUS = ['IN', 'RANK', 'RTT', 'FAIL', 'DEAD', 'NODATA'] as const

export const GetNodesBalancersResponseSchema = z.object({
    response: z.object({
        nodes: z.array(
            z.object({
                nodeUuid: z.string(),
                nodeName: z.string(),
                profileName: z.nullable(z.string()),
                ok: z.boolean(),
                error: z.nullable(z.string()),
                collectedAt: z.nullable(z.string()),
                balancers: z.array(
                    z.object({
                        tag: z.string(),
                        selector: z.array(z.string()),
                        fallbackTag: z.nullable(z.string()),
                        strategy: z.string(),
                        expected: z.number(),
                        maxRtt: z.nullable(z.string()),
                        maxRttMs: z.nullable(z.number()),
                        baselines: z.array(z.string()),
                        tolerance: z.number(),
                        empty: z.boolean(),
                        selected: z.array(z.string()),
                        members: z.array(
                            z.object({
                                tag: z.string(),
                                status: z.enum(NODES_BALANCER_MEMBER_STATUS),
                                alive: z.nullable(z.boolean()),
                                delayMs: z.nullable(z.number()),
                                cost: z.number(),
                                score: z.nullable(z.number()),
                                healthPing: z.nullable(HealthPingSchema)
                            })
                        )
                    })
                )
            })
        )
    })
})

export const NODES_BALANCERS_URL = '/api/system/nodes/balancers'

export type TNodesBalancersResponse = z.infer<typeof GetNodesBalancersResponseSchema>['response']
export type TNodesBalancersNode = TNodesBalancersResponse['nodes'][number]
export type TNodesBalancer = TNodesBalancersNode['balancers'][number]
export type TNodesBalancerMember = TNodesBalancer['members'][number]
export type TNodesBalancerMemberStatus = (typeof NODES_BALANCER_MEMBER_STATUS)[number]
