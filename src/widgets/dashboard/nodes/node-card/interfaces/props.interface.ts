import { TNodeWithChannel } from '../../../../../shared/api/contracts/nodes-channel-limit.contract'

export interface IProps {
    disableReordering?: boolean
    handleViewNode: (nodeUuid: string) => void
    index: number
    isDragOverlay?: boolean
    isMobile: boolean
    node: TNodeWithChannel
    integrationsNames: string[]
    pluginsName: string | undefined
}
