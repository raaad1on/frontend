import {
    CreateNodeCommand,
    DisableNodeCommand,
    EnableNodeCommand,
    GetNodeCommand,
    ReorderNodesCommand,
    UpdateNodeCommand
} from '@remnawave/backend-contract'
import { z } from 'zod'

export const CHANNEL_LIMIT_BITS_MAX = 100_000_000_000_000

export const ChannelLimitBitsPerSecSchema = z
    .number()
    .int()
    .positive()
    .max(CHANNEL_LIMIT_BITS_MAX)
    .nullable()
    .optional()

const PublishedNodeSchema = GetNodeCommand.ResponseSchema.shape.response

export const NodeWithChannelSchema = PublishedNodeSchema.extend({
    channelLimitBitsPerSec: ChannelLimitBitsPerSecSchema,
    usersOnline: z.number().nullable()
})

export const GetNodesWithChannelCommand = {
    ResponseSchema: z.object({
        response: z.array(NodeWithChannelSchema)
    })
} as const

export const GetNodeWithChannelCommand = {
    ResponseSchema: z.object({
        response: NodeWithChannelSchema
    })
} as const

export const CreateNodeWithChannelCommand = {
    RequestBodySchema: CreateNodeCommand.RequestBodySchema.extend({
        channelLimitBitsPerSec: ChannelLimitBitsPerSecSchema
    }),
    ResponseSchema: GetNodeWithChannelCommand.ResponseSchema
} as const

export const UpdateNodeWithChannelCommand = {
    RequestBodySchema: UpdateNodeCommand.RequestBodySchema.extend({
        channelLimitBitsPerSec: ChannelLimitBitsPerSecSchema
    }),
    ResponseSchema: GetNodeWithChannelCommand.ResponseSchema
} as const

export const EnableNodeWithChannelCommand = {
    ResponseSchema: EnableNodeCommand.ResponseSchema.extend({
        response: NodeWithChannelSchema
    })
} as const

export const DisableNodeWithChannelCommand = {
    ResponseSchema: DisableNodeCommand.ResponseSchema.extend({
        response: NodeWithChannelSchema
    })
} as const

export const ReorderNodesWithChannelCommand = {
    ResponseSchema: ReorderNodesCommand.ResponseSchema.extend({
        response: z.array(NodeWithChannelSchema)
    })
} as const

export type TNodeWithChannel = z.infer<typeof NodeWithChannelSchema>
export type TDashboardNodes = TNodeWithChannel[]
export type TCreateNodeWithChannel = z.infer<typeof CreateNodeWithChannelCommand.RequestBodySchema>
export type TUpdateNodeWithChannel = z.infer<typeof UpdateNodeWithChannelCommand.RequestBodySchema>
export type TGetNodesWithChannelResponse = z.infer<typeof GetNodesWithChannelCommand.ResponseSchema>
export type TGetNodeWithChannelResponse = z.infer<typeof GetNodeWithChannelCommand.ResponseSchema>
