import { Accordion, Badge, Group, Loader, Table, Text } from '@mantine/core'
import { memo, useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { PiTreeStructureDuotone } from 'react-icons/pi'

import {
    TNodesBalancer,
    TNodesBalancerMember,
    TNodesBalancerMemberStatus
} from '@shared/api/contracts/nodes-balancers.contract'
import { useGetNodesBalancers } from '@shared/api/hooks'
import { BaseOverlayHeader } from '@shared/ui/overlays/base-overlay-header'
import { SectionCard } from '@shared/ui/section-card'

import { healthColor, livePercent } from '../node-card/node-balancer-health'
import classes from './NodeBalancersCard.module.css'

const STATUS_COLOR: Record<TNodesBalancerMemberStatus, string> = {
    IN: 'teal',
    RANK: 'blue',
    RTT: 'orange',
    FAIL: 'yellow',
    DEAD: 'red',
    NODATA: 'gray'
}

interface IProps {
    nodeUuid: string
}

function formatDelay(delayMs: number | null): string {
    return delayMs === null ? '—' : `${delayMs} ms`
}

function formatStdev(member: TNodesBalancerMember): string {
    const deviationNs = member.healthPing?.deviationNs
    if (deviationNs === undefined || deviationNs === null) return '—'

    const deviationMs = deviationNs / 1_000_000
    const rounded = Math.round(deviationMs * 10) / 10
    return `${rounded} ms`
}

const BalancerBlock = memo(({ balancer }: { balancer: TNodesBalancer }) => {
    const { t } = useTranslation()

    return (
        <Accordion.Item value={balancer.tag}>
            <Accordion.Control>
                <Group gap="xs" wrap="wrap">
                    <Text fw={600} size="sm">
                        {balancer.tag}
                    </Text>
                    <Badge
                        color={balancer.empty ? 'red' : healthColor(livePercent(balancer.members))}
                        size="sm"
                        variant="light"
                    >
                        {balancer.empty
                            ? t('node-balancers-card.empty-pool')
                            : `${balancer.members.filter((member) => member.alive === true).length}/${balancer.members.length}`}
                    </Badge>
                    {balancer.maxRtt && (
                        <Badge color="gray" size="sm" variant="outline">
                            maxRTT {balancer.maxRtt}
                        </Badge>
                    )}
                </Group>
            </Accordion.Control>
            <Accordion.Panel>
                <Group gap="xs" mb="sm" wrap="wrap">
                    <Text c="dimmed" size="xs">
                        {t('node-balancers-card.selector')}: {balancer.selector.join(', ') || '—'}
                    </Text>
                    <Text c="dimmed" size="xs">
                        {t('node-balancers-card.expected')}: {balancer.expected}
                    </Text>
                    {balancer.fallbackTag && (
                        <Text c="dimmed" size="xs">
                            fallback: {balancer.fallbackTag}
                        </Text>
                    )}
                </Group>
                {balancer.selected.length > 0 && (
                    <Text mb="sm" size="xs">
                        {t('node-balancers-card.selected')}: {balancer.selected.join(', ')}
                    </Text>
                )}
                <div className={classes.tableWrap}>
                    <Table className={classes.table} highlightOnHover>
                        <Table.Thead>
                            <Table.Tr>
                                <Table.Th className={classes.tagCol}>
                                    {t('node-balancers-card.tag')}
                                </Table.Th>
                                <Table.Th className={classes.statusCol}>
                                    {t('node-balancers-card.status')}
                                </Table.Th>
                                <Table.Th className={classes.delayCol}>
                                    {t('node-balancers-card.delay')}
                                </Table.Th>
                                <Table.Th className={classes.costCol}>
                                    {t('node-balancers-card.cost')}
                                </Table.Th>
                                <Table.Th className={classes.stdevCol}>
                                    {t('node-balancers-card.stdev')}
                                </Table.Th>
                            </Table.Tr>
                        </Table.Thead>
                        <Table.Tbody>
                            {balancer.members.map((member) => (
                                <Table.Tr key={member.tag}>
                                    <Table.Td>
                                        <Text className={classes.tagText} size="xs">
                                            {member.tag}
                                        </Text>
                                    </Table.Td>
                                    <Table.Td>
                                        <Badge
                                            color={STATUS_COLOR[member.status]}
                                            size="xs"
                                            variant="light"
                                        >
                                            {member.status}
                                        </Badge>
                                    </Table.Td>
                                    <Table.Td>
                                        <Text className={classes.nowrap} size="xs">
                                            {formatDelay(member.delayMs)}
                                        </Text>
                                    </Table.Td>
                                    <Table.Td>
                                        <Text className={classes.nowrap} size="xs">
                                            {member.cost}
                                        </Text>
                                    </Table.Td>
                                    <Table.Td>
                                        <Text className={classes.nowrap} size="xs">
                                            {formatStdev(member)}
                                        </Text>
                                    </Table.Td>
                                </Table.Tr>
                            ))}
                        </Table.Tbody>
                    </Table>
                </div>
            </Accordion.Panel>
        </Accordion.Item>
    )
})

export const NodeBalancersCardWidget = memo((props: IProps) => {
    const { nodeUuid } = props
    const { t } = useTranslation()
    const { data, isLoading, isError } = useGetNodesBalancers()

    const node = useMemo(
        () => data?.nodes.find((item) => item.nodeUuid === nodeUuid),
        [data?.nodes, nodeUuid]
    )

    return (
        <SectionCard.Root gap="sm">
            <SectionCard.Section>
                <BaseOverlayHeader
                    iconColor="teal"
                    IconComponent={PiTreeStructureDuotone}
                    iconVariant="soft"
                    subtitle={
                        node?.collectedAt
                            ? t('node-balancers-card.collected-at', { time: node.collectedAt })
                            : undefined
                    }
                    title={t('node-balancers-card.title')}
                />
            </SectionCard.Section>
            <SectionCard.Section>
                {isLoading && <Loader size="sm" />}
                {isError && (
                    <Text c="red" size="sm">
                        {t('node-balancers-card.load-failed')}
                    </Text>
                )}
                {!isLoading && !isError && !node && (
                    <Text c="dimmed" size="sm">
                        {t('node-balancers-card.no-data')}
                    </Text>
                )}
                {node && !node.ok && (
                    <Text c="red" size="sm">
                        {node.error ?? t('node-balancers-card.unavailable')}
                    </Text>
                )}
                {node?.ok && node.balancers.length === 0 && (
                    <Text c="dimmed" size="sm">
                        {t('node-balancers-card.no-balancers')}
                    </Text>
                )}
                {node?.ok && node.balancers.length > 0 && (
                    <Accordion
                        defaultValue={node.balancers[0]?.tag}
                        multiple={false}
                        variant="separated"
                    >
                        {node.balancers.map((balancer) => (
                            <BalancerBlock balancer={balancer} key={balancer.tag} />
                        ))}
                    </Accordion>
                )}
            </SectionCard.Section>
        </SectionCard.Root>
    )
})
