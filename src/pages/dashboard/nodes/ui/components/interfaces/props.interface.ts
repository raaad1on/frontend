import { GetNodeIntegrationsCommand, GetNodePluginsCommand } from '@remnawave/backend-contract'

import { TDashboardNodes } from '../../../../../../shared/api/contracts/nodes-channel-limit.contract'

export interface IProps {
    isLoading: boolean
    nodes: TDashboardNodes | undefined
    nodePlugins: GetNodePluginsCommand.Response['response'] | undefined
    nodeIntegrations: GetNodeIntegrationsCommand.Response['response'] | undefined
}
