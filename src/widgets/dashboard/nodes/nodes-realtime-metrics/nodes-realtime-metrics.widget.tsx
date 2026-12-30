import { Box, Group, Progress, SimpleGrid, Stack, Text, UnstyledButton } from '@mantine/core'
import { motion } from 'motion/react'
import { useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { PiArrowDownDuotone, PiArrowUpDuotone, PiPulse, PiTag } from 'react-icons/pi'
import { TbUsers } from 'react-icons/tb'

import { useGetSystemStats } from '@shared/api/hooks'
import { useIsMobile } from '@shared/hooks'
import { filterByTag, NO_TAG } from '@shared/ui'
import { IMetricCardProps, MetricCardShared } from '@shared/ui/metrics/metric-card'
import { prettySiRealtimeBytesUtil } from '@shared/utils/bytes'
import {
    bitsToBytesPerSec,
    channelColor,
    channelUtilization,
    effectiveChannelLimitBits,
    readChannelLimitBits
} from '@shared/utils/channel-limit/channel-limit'
import { formatInt } from '@shared/utils/misc'

import {
    useNodesActiveTag,
    useViewPreferencesStoreActions
} from '@entities/dashboard/view-preferences-store'

import {
    TNodeWithChannel,
    TDashboardNodes
} from '../../../../shared/api/contracts/nodes-channel-limit.contract'
import { isBalancerLiveOk, livePercent } from '../node-card/node-balancer-health'
import { useDashboardBalancers } from '../node-card/use-dashboard-balancers'

interface IProps {
    isLoading: boolean
    nodes: TDashboardNodes | undefined
}

type TNode = TNodeWithChannel

function utilizationPercent(speedBytesPerSec: number, ceilingBytesPerSec: number): number {
    if (ceilingBytesPerSec <= 0) return 0
    return Math.round((speedBytesPerSec / ceilingBytesPerSec) * 100)
}

function nodeSpeed(node: TNode) {
    const rxSpeed = node.system?.stats.interface?.rxBytesPerSec ?? 0
    const txSpeed = node.system?.stats.interface?.txBytesPerSec ?? 0
    return {
        rxSpeed,
        txSpeed,
        usedSpeed: Math.max(rxSpeed, txSpeed),
        ceilingBytes: bitsToBytesPerSec(effectiveChannelLimitBits(readChannelLimitBits(node)))
    }
}

function nodeHasIssue(
    node: TNode,
    balancers: { members: { alive: boolean | null }[] }[] | undefined
): boolean {
    if (node.isDisabled || !node.isConnected) return true

    const speed = nodeSpeed(node)
    if (channelUtilization(speed.rxSpeed, speed.txSpeed, speed.ceilingBytes).percent > 80) {
        return true
    }

    const load = node.system?.stats.loadAvg?.[0]
    const cpus = node.system?.info.cpus ?? 1
    if (typeof load === 'number' && load / cpus > 0.7) return true

    return (balancers ?? []).some((balancer) => !isBalancerLiveOk(livePercent(balancer.members)))
}

export function NodesRealtimeUsageMetrics(props: IProps) {
    const { nodes, isLoading } = props

    const { t } = useTranslation()
    const isMobile = useIsMobile()
    const activeTag = useNodesActiveTag()
    const { setNodesActiveTag } = useViewPreferencesStoreActions()
    const { data: systemInfo, isLoading: isStatsLoading } = useGetSystemStats()
    const { data: balancers } = useDashboardBalancers()

    const visibleNodes = useMemo(() => filterByTag(nodes ?? [], activeTag), [nodes, activeTag])
    const enabledVisibleNodes = useMemo(
        () => visibleNodes.filter((node) => !node.isDisabled),
        [visibleNodes]
    )

    const aggregated = useMemo(() => {
        if (!visibleNodes.length) return null

        return enabledVisibleNodes.reduce(
            (acc, curr) => ({
                rxSpeed: acc.rxSpeed + (curr.system?.stats.interface?.rxBytesPerSec ?? 0),
                txSpeed: acc.txSpeed + (curr.system?.stats.interface?.txBytesPerSec ?? 0),
                ceilingBytes:
                    acc.ceilingBytes +
                    bitsToBytesPerSec(effectiveChannelLimitBits(readChannelLimitBits(curr)))
            }),
            { rxSpeed: 0, txSpeed: 0, ceilingBytes: 0 }
        )
    }, [enabledVisibleNodes, visibleNodes.length])

    const ceilingLabel =
        prettySiRealtimeBytesUtil(aggregated?.ceilingBytes ?? 0, true, true) || '0 B/s'
    const downloadPercent = utilizationPercent(
        aggregated?.rxSpeed ?? 0,
        aggregated?.ceilingBytes ?? 0
    )
    const uploadPercent = utilizationPercent(
        aggregated?.txSpeed ?? 0,
        aggregated?.ceilingBytes ?? 0
    )

    const problemCount = useMemo(() => {
        if (!nodes?.length) return 0
        const byUuid = new Map((balancers?.nodes ?? []).map((node) => [node.nodeUuid, node]))
        return nodes.filter((node) => {
            const snapshot = byUuid.get(node.uuid)
            return nodeHasIssue(node, snapshot?.ok ? snapshot.balancers : undefined)
        }).length
    }, [balancers?.nodes, nodes])

    const tagCards = useMemo(() => {
        if (!nodes?.length) return []

        const groups = new Map<string, { ceilingBytes: number; count: number; usedSpeed: number }>()

        for (const node of nodes) {
            if (node.isDisabled) continue

            const speed = nodeSpeed(node)
            const tags = node.tags.length > 0 ? node.tags : [NO_TAG]

            for (const tag of tags) {
                const current = groups.get(tag) ?? { ceilingBytes: 0, count: 0, usedSpeed: 0 }
                current.ceilingBytes += speed.ceilingBytes
                current.count += 1
                current.usedSpeed += speed.usedSpeed
                groups.set(tag, current)
            }
        }

        return [...groups.entries()]
            .sort(([left], [right]) => {
                if (left === NO_TAG) return 1
                if (right === NO_TAG) return -1
                return left.localeCompare(right)
            })
            .map(([tag, group]) => ({
                tag,
                count: group.count,
                usedSpeed: group.usedSpeed,
                ceilingBytes: group.ceilingBytes,
                percent: utilizationPercent(group.usedSpeed, group.ceilingBytes)
            }))
    }, [nodes])

    const cards: IMetricCardProps[] = [
        {
            IconComponent: PiArrowDownDuotone,
            title: t('nodes-realtime-metrics.widget.download-speed'),
            value: prettySiRealtimeBytesUtil(aggregated?.rxSpeed, true, true) || '0 B/s',
            subtitle: aggregated
                ? t('nodes-realtime-metrics.widget.channel-capacity', {
                      ceiling: ceilingLabel,
                      percent: downloadPercent
                  })
                : undefined,
            iconVariant: 'soft',
            iconColor: 'teal'
        },
        {
            IconComponent: PiArrowUpDuotone,
            title: t('nodes-realtime-metrics.widget.upload-speed'),
            value: prettySiRealtimeBytesUtil(aggregated?.txSpeed ?? 0, true, true) || '0 B/s',
            subtitle: aggregated
                ? t('nodes-realtime-metrics.widget.channel-capacity', {
                      ceiling: ceilingLabel,
                      percent: uploadPercent
                  })
                : undefined,
            iconVariant: 'soft',
            iconColor: 'indigo'
        },
        {
            IconComponent: TbUsers,
            title: t('online-metrics.online-now'),
            value: formatInt(systemInfo?.onlineStats.onlineNow ?? 0) ?? 0,
            subtitle: t('nodes-realtime-metrics.widget.unique-online'),
            iconVariant: 'soft',
            iconColor: 'cyan',
            isLoading: isStatsLoading
        },
        {
            IconComponent: PiPulse,
            title: t('nodes-realtime-metrics.widget.problem-nodes'),
            value: `${problemCount} / ${nodes?.length ?? 0}`,
            subtitle: t('nodes-realtime-metrics.widget.problem-nodes-ok'),
            iconVariant: 'soft',
            iconColor: problemCount > 0 ? 'orange' : 'teal'
        }
    ]

    return (
        <Stack gap="xs">
            {isMobile ? (
                <SimpleGrid cols={2} spacing="xs">
                    {cards.map((card) => (
                        <Box
                            key={card.title}
                            p="xs"
                            style={{
                                border: '1px solid rgba(255,255,255,0.08)',
                                borderRadius: 8,
                                background: 'rgba(255,255,255,0.02)'
                            }}
                        >
                            <Text c="dimmed" size="xs" style={{ lineHeight: 1.3 }}>
                                {card.title}
                            </Text>
                            <Text ff="monospace" fw={700} size="sm">
                                {card.isLoading ? '…' : card.value}
                            </Text>
                            {card.subtitle && (
                                <Text c="dimmed" size="xs" style={{ lineHeight: 1.3 }}>
                                    {card.subtitle}
                                </Text>
                            )}
                        </Box>
                    ))}
                </SimpleGrid>
            ) : (
                <SimpleGrid cols={{ base: 1, xs: 2, sm: 2, xl: 2, '2xl': 4 }} spacing="xs">
                    {cards.map((card, index) => (
                        <motion.div
                            animate={{ opacity: 1, y: 0 }}
                            initial={{ opacity: 0, y: 0 }}
                            key={card.title}
                            transition={{
                                duration: 0.15,
                                delay: index * 0.03,
                                ease: 'easeIn'
                            }}
                        >
                            <MetricCardShared
                                iconColor={card.iconColor}
                                IconComponent={card.IconComponent}
                                iconVariant={card.iconVariant}
                                isLoading={card.isLoading ?? isLoading}
                                subtitle={card.subtitle}
                                title={card.title}
                                value={card.value}
                            />
                        </motion.div>
                    ))}
                </SimpleGrid>
            )}

            {tagCards.length > 0 && (
                <SimpleGrid cols={{ base: 2, xs: 2, sm: 2, xl: 4 }} spacing="xs">
                    {tagCards.map((card) => {
                        const isActive = activeTag === card.tag
                        return (
                            <UnstyledButton
                                key={card.tag}
                                onClick={() => setNodesActiveTag(isActive ? null : card.tag)}
                                style={{ width: '100%' }}
                            >
                                <Box
                                    p={isMobile ? 'xs' : 'sm'}
                                    style={{
                                        border: isActive
                                            ? '1px solid var(--mantine-color-cyan-5)'
                                            : '1px solid rgba(255,255,255,0.08)',
                                        borderRadius: 8,
                                        background: isActive
                                            ? 'rgba(34, 211, 238, 0.08)'
                                            : 'rgba(255,255,255,0.02)'
                                    }}
                                >
                                    <Stack gap={6}>
                                        <Group gap="xs" wrap="nowrap">
                                            <PiTag size={16} />
                                            <Stack gap={0} style={{ minWidth: 0 }}>
                                                <Text fw={600} size="sm" truncate>
                                                    {card.tag === NO_TAG
                                                        ? t('common.field.untagged')
                                                        : card.tag}
                                                </Text>
                                                <Text
                                                    ff="monospace"
                                                    fw={700}
                                                    size={isMobile ? 'sm' : 'lg'}
                                                >
                                                    {prettySiRealtimeBytesUtil(
                                                        card.usedSpeed,
                                                        true,
                                                        true
                                                    ) || '0 B/s'}
                                                </Text>
                                                <Text
                                                    c="dimmed"
                                                    size="xs"
                                                    style={{ lineHeight: 1.3 }}
                                                >
                                                    {t(
                                                        'nodes-realtime-metrics.widget.tag-capacity',
                                                        {
                                                            ceiling:
                                                                prettySiRealtimeBytesUtil(
                                                                    card.ceilingBytes,
                                                                    true,
                                                                    true
                                                                ) || '0 B/s',
                                                            count: card.count,
                                                            percent: card.percent
                                                        }
                                                    )}
                                                </Text>
                                            </Stack>
                                        </Group>
                                        <Progress
                                            color={channelColor(card.percent)}
                                            radius="xl"
                                            size="xs"
                                            value={Math.min(100, card.percent)}
                                        />
                                    </Stack>
                                </Box>
                            </UnstyledButton>
                        )
                    })}
                </SimpleGrid>
            )}
        </Stack>
    )
}
