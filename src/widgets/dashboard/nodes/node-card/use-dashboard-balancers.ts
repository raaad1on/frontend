import { useGetNodes, useGetNodesBalancers } from '@shared/api/hooks'

import { isNodeCardMockEnabled, mockNodeBalancers } from './node-card-mock'

export function useDashboardBalancers() {
    const query = useGetNodesBalancers()
    const nodesQuery = useGetNodes()

    if (!isNodeCardMockEnabled()) return query

    const raw = nodesQuery.data as
        | { name: string; uuid: string }[]
        | { nodes?: { name: string; uuid: string }[] }
        | undefined
    const nodes = Array.isArray(raw) ? raw : (raw?.nodes ?? [])

    return {
        ...query,
        data: mockNodeBalancers(nodes),
        isLoading: nodes.length === 0
    }
}
