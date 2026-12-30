import { TNodeWithChannel } from '../../../../shared/api/contracts/nodes-channel-limit.contract'

export interface IProps {
    fetchedNode?: TNodeWithChannel | undefined
    node: TNodeWithChannel
    style?: React.CSSProperties
    withText?: boolean
}
