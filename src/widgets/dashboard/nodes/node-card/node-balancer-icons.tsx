import { Badge, Group, Stack, Text, Tooltip } from '@mantine/core'
import { memo, useMemo } from 'react'
import { useTranslation } from 'react-i18next'

import { healthColor, livePercent, problemBalancers, shortBalancerTag } from './node-balancer-health'
import { useDashboardBalancers } from './use-dashboard-balancers'

interface IProps {
    nodeUuid: string
}

export function useProblemBalancers(nodeUuid: string) {
    const { data } = useDashboardBalancers()

    return useMemo(() => {
        const node = data?.nodes.find((item) => item.nodeUuid === nodeUuid)
        if (!node?.ok) return []
        return problemBalancers(node.balancers)
    }, [data?.nodes, nodeUuid])
}

export const NodeBalancerIcons = memo((props: IProps) => {
    const { nodeUuid } = props
    const { t } = useTranslation()
    const { data } = useDashboardBalancers()
    const problems = useProblemBalancers(nodeUuid)

    const balancers = useMemo(() => {
        const node = data?.nodes.find((item) => item.nodeUuid === nodeUuid)
        if (!node?.ok) return []
        return node.balancers
    }, [data?.nodes, nodeUuid])

    if (problems.length === 0) return null

    return (
        <Tooltip
            label={
                <Stack gap={2}>
                    {balancers.map((balancer) => {
                        const alive = balancer.members.filter((member) => member.alive === true).length
                        const total = balancer.members.length
                        const percent = livePercent(balancer.members)
                        return (
                            <Text key={balancer.tag} size="xs">
                                {t('node-balancers-card.dashboard-icon', {
                                    tag: balancer.tag,
                                    alive,
                                    total,
                                    percent
                                })}
                            </Text>
                        )
                    })}
                </Stack>
            }
            multiline
            radius="md"
            w={260}
        >
            <Group gap={6} wrap="wrap">
                {problems.map((item) => (
                    <Badge color={healthColor(item.percent)} key={item.balancer.tag} size="sm" variant="light">
                        {shortBalancerTag(item.balancer.tag)} {item.alive}/{item.total}
                    </Badge>
                ))}
            </Group>
        </Tooltip>
    )
})
