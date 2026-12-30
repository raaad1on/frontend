import { useEffect, useState } from 'react'
import { isAxiosError } from 'axios'

import { queryClient } from '@shared/api'
import { sToMs } from '@shared/utils/time-utils'

import { TNodeWithChannel } from '../../contracts/nodes-channel-limit.contract'
import { TNodesDashboardSnapshot } from '../../contracts/nodes-dashboard-snapshot.contract'
import { nodesQueryKeys, useGetNodes, useGetNodesDashboardSnapshot } from './nodes.query.hooks'

function isSnapshotRouteMissing(error: unknown): boolean {
    if (!isAxiosError(error)) {
        return false
    }

    const status = error.response?.status
    return status === 400 || status === 404 || status === 405
}

function overlaySnapshot(
    nodes: TNodeWithChannel[],
    snapshot: TNodesDashboardSnapshot
): TNodeWithChannel[] | null {
    if (nodes.length !== snapshot.length) {
        return null
    }

    const liveByUuid = new Map(snapshot.map((node) => [node.uuid, node]))
    const merged: TNodeWithChannel[] = []

    for (const node of nodes) {
        const live = liveByUuid.get(node.uuid)
        if (!live) {
            return null
        }

        merged.push({
            ...node,
            isConnected: live.isConnected,
            isConnecting: live.isConnecting,
            isDisabled: live.isDisabled,
            lastStatusChange: live.lastStatusChange,
            lastStatusMessage: live.lastStatusMessage,
            trafficUsedBytes: live.trafficUsedBytes,
            channelLimitBitsPerSec: live.channelLimitBitsPerSec,
            tags: live.tags,
            system: live.system,
            versions: live.versions,
            xrayUptime: live.xrayUptime,
            usersOnline: live.usersOnline
        })
    }

    return merged
}

export function useDashboardNodesLive(enabled: boolean) {
    const [fallbackToFullList, setFallbackToFullList] = useState(false)

    useGetNodes({
        rQueryParams: {
            enabled,
            refetchInterval: enabled && fallbackToFullList ? sToMs(5) : false
        }
    })

    const snapshotQuery = useGetNodesDashboardSnapshot({
        rQueryParams: {
            enabled: enabled && !fallbackToFullList,
            refetchInterval: enabled && !fallbackToFullList ? sToMs(5) : false,
            retry: false
        }
    })

    if (
        !fallbackToFullList &&
        snapshotQuery.isError &&
        (isSnapshotRouteMissing(snapshotQuery.error) || snapshotQuery.failureCount >= 2)
    ) {
        setFallbackToFullList(true)
    }

    useEffect(() => {
        if (!snapshotQuery.data) {
            return
        }

        const current = queryClient.getQueryData<TNodeWithChannel[]>(
            nodesQueryKeys.getAllNodes.queryKey
        )
        if (!current) {
            return
        }

        const merged = overlaySnapshot(current, snapshotQuery.data)
        if (!merged) {
            void queryClient.invalidateQueries({ queryKey: nodesQueryKeys.getAllNodes.queryKey })
            return
        }

        queryClient.setQueryData(nodesQueryKeys.getAllNodes.queryKey, merged)
    }, [snapshotQuery.data])
}
