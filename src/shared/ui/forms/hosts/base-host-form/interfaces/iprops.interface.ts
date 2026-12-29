import { UseFormReturnType } from '@mantine/form'
import {
    CreateHostCommand,
    GetHostsTagsCommand,
    GetConfigProfilesCommand,
    GetInternalSquadsCommand,
    GetSubscriptionSettingsCommand,
    GetSubscriptionTemplatesCommand,
    UpdateHostCommand,
    UpdateManyHostsCommand
} from '@remnawave/backend-contract'

import { TDashboardNodes } from '../../../../../api/contracts/nodes-channel-limit.contract'

export interface IProps<
    T extends
        | CreateHostCommand.RequestBody
        | UpdateHostCommand.RequestBody
        | UpdateManyHostsCommand.RequestBody
> {
    configProfiles: GetConfigProfilesCommand.Response['response']['configProfiles']
    form: UseFormReturnType<T>
    handleSubmit: () => void
    hostTags: GetHostsTagsCommand.Response['response']['tags']
    internalSquads: GetInternalSquadsCommand.Response['response']['internalSquads']
    isBulkEdit?: boolean
    isSubmitting: boolean
    nodes: TDashboardNodes
    removeRequiredFields?: boolean
    responseRules: NonNullable<
        GetSubscriptionSettingsCommand.Response['response']['responseRules']
    >['rules']
    subscriptionTemplates: GetSubscriptionTemplatesCommand.Response['response']['templates']
    hostUuid?: string
}
