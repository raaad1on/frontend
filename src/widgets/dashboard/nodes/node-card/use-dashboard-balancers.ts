import { useGetNodesBalancers } from '@shared/api/hooks'

export function useDashboardBalancers() {
    return useGetNodesBalancers()
}
