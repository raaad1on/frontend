import { z } from 'zod'

const NodeSystemSchema = z.object({
    info: z.object({
        arch: z.string(),
        cpus: z.number(),
        cpuModel: z.string(),
        memoryTotal: z.number(),
        hostname: z.string(),
        platform: z.string(),
        release: z.string(),
        type: z.string(),
        version: z.string(),
        networkInterfaces: z.array(z.string())
    }),
    stats: z.object({
        memoryFree: z.number(),
        memoryUsed: z.number(),
        uptime: z.number(),
        loadAvg: z.array(z.number()),
        interface: z.nullable(
            z.object({
                interface: z.string(),
                rxBytesPerSec: z.number(),
                txBytesPerSec: z.number(),
                rxTotal: z.number(),
                txTotal: z.number()
            })
        )
    })
})

export const NODES_DASHBOARD_SNAPSHOT_URL = '/api/nodes/snapshot'

export const GetNodesDashboardSnapshotCommand = {
    ResponseSchema: z.object({
        response: z.array(
            z.object({
                uuid: z.uuid(),
                isConnected: z.boolean(),
                isConnecting: z.boolean(),
                isDisabled: z.boolean(),
                lastStatusChange: z.nullable(z.iso.datetime().transform((str) => new Date(str))),
                lastStatusMessage: z.nullable(z.string()),
                trafficUsedBytes: z.nullable(z.number()),
                channelLimitBitsPerSec: z.nullable(z.number()),
                tags: z.array(z.string()),
                system: z.nullable(NodeSystemSchema),
                versions: z.nullable(
                    z.object({
                        xray: z.string(),
                        node: z.string()
                    })
                ),
                xrayUptime: z.number(),
                usersOnline: z.nullable(z.number())
            })
        )
    })
} as const

export type TNodesDashboardSnapshot = z.infer<
    typeof GetNodesDashboardSnapshotCommand.ResponseSchema
>['response']
export type TNodeDashboardSnapshot = TNodesDashboardSnapshot[number]
