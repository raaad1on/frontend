import { useGetNodesBalancers } from '@shared/api/hooks'

import { mockBalancersSnapshot } from './nodes-ux-mock'

export function useDashboardBalancers() {
    const query = useGetNodesBalancers()
    return {
        ...query,
        data: mockBalancersSnapshot(query.data)
    }
}
