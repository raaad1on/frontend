import { OptimisticSortingPlugin } from '@dnd-kit/dom/sortable'
import { useSortable } from '@dnd-kit/react/sortable'
import { Avatar, Badge, Box, Flex, Progress, Stack, Text, Tooltip } from '@mantine/core'
import { useClipboard } from '@mantine/hooks'
import { notifications } from '@mantine/notifications'
import clsx from 'clsx'
import { CSSProperties, memo, useMemo } from 'react'
import ReactCountryFlag from 'react-country-flag'
import { useTranslation } from 'react-i18next'
import {
    PiArrowDownDuotone,
    PiArrowsCounterClockwise,
    PiArrowUpDuotone,
    PiCpuDuotone,
    PiDotsSixVertical,
    PiGlobeSimple,
    PiMemoryDuotone,
    PiUsersDuotone
} from 'react-icons/pi'
import { TbAlertCircle } from 'react-icons/tb'

import { Logo } from '@shared/ui/logo'
import { XrayLogo } from '@shared/ui/logos'
import { prettifyBytesUtil, prettySiRealtimeBytesUtil } from '@shared/utils/bytes'
import {
    bitsToBytesPerSec,
    effectiveChannelLimitBits,
    readChannelLimitBits
} from '@shared/utils/channel-limit/channel-limit'
import { faviconResolver, formatCompactCount, formatInt } from '@shared/utils/misc'
import { getNodeResetDaysUtil, getXrayUptimeUtil } from '@shared/utils/time-utils'

import { NodeChannelLimit } from '../node-channel-limit/node-channel-limit'
import { NodeStatusBadgeWidget } from '../node-status-badge'
import { IProps } from './interfaces'
import { isBalancerLiveOk, livePercent } from './node-balancer-health'
import { NodeBalancerIcons, useProblemBalancers } from './node-balancer-icons'
import classes from './NodeCard.module.css'
import { useDashboardBalancers } from './use-dashboard-balancers'

const getNodeColors = (node: IProps['node']) => {
    if (node.isDisabled) {
        return {
            backgroundColor: 'rgba(107, 114, 128, 0.15)',
            borderColor: 'rgba(107, 114, 128, 0.3)',
            boxShadow: 'rgba(107, 114, 128, 0.2)'
        }
    }
    if (node.isConnected) {
        return {
            backgroundColor: 'rgba(45, 212, 191, 0.15)',
            borderColor: 'rgba(45, 212, 191, 0.3)',
            boxShadow: 'rgba(45, 212, 191, 0.2)'
        }
    }
    if (node.isConnecting) {
        return {
            backgroundColor: 'rgba(245, 158, 11, 0.15)',
            borderColor: 'rgba(245, 158, 11, 0.3)',
            boxShadow: 'rgba(245, 158, 11, 0.2)'
        }
    }
    return {
        backgroundColor: 'rgba(239, 68, 68, 0.15)',
        borderColor: 'rgba(239, 68, 68, 0.3)',
        boxShadow: 'rgba(239, 68, 68, 0.2)'
    }
}

const getProgressColor = (percentage: number, fallback: boolean) => {
    if (fallback) return 'teal.6'
    if (percentage > 95) return 'red.6'
    if (percentage > 80) return 'yellow.6'
    return 'teal.6'
}

function NodeProviderBadge(props: {
    compact?: boolean
    faviconLink?: null | string
    labeled?: boolean
    name: string
}) {
    const { compact = false, faviconLink, labeled = !compact, name } = props

    return (
        <Tooltip events={{ focus: true, hover: true, touch: true }} label={name} withArrow>
            <Badge
                aria-label={name}
                className={classes.providerBadge}
                color="gray"
                leftSection={
                    <Avatar
                        alt={name}
                        color="initials"
                        imageProps={{
                            decoding: 'async',
                            loading: 'lazy'
                        }}
                        name={name}
                        onLoad={(event) => {
                            const img = event.target as HTMLImageElement
                            if (img.naturalWidth <= 16 && img.naturalHeight <= 16) {
                                img.src = ''
                            }
                        }}
                        radius="sm"
                        size={16}
                        src={faviconResolver(faviconLink ?? null)}
                    />
                }
                size={compact ? 'md' : 'lg'}
                variant="light"
            >
                {labeled && <span className={classes.providerLabel}>{name}</span>}
            </Badge>
        </Tooltip>
    )
}

export const NodeCardWidget = memo((props: IProps) => {
    const { i18n, t } = useTranslation()
    const {
        handleViewNode,
        node,
        index,
        isDragOverlay = false,
        isMobile,
        disableReordering = false
    } = props

    const clipboard = useClipboard({ timeout: 500 })
    const { data: balancersSnapshot } = useDashboardBalancers()
    const problemBalancerCount = useProblemBalancers(node.uuid).length

    const sortable = useSortable({
        id: node.uuid,
        index,
        disabled: isDragOverlay || disableReordering,
        plugins: (defaults) => defaults.filter((plugin) => plugin !== OptimisticSortingPlugin)
    })

    const isDragging = !isDragOverlay && sortable.isDragging
    const { ref, handleRef } = sortable

    const style: CSSProperties = {
        opacity: isDragging ? 0 : 1,
        zIndex: isDragging ? 1000 : 'auto'
    }

    const prettyUsedData = prettifyBytesUtil(node.trafficUsedBytes || 0) || '0 B'
    const maxData = node.isTrafficTrackingActive
        ? prettifyBytesUtil(node.trafficLimitBytes || 0) || '∞'
        : '∞'

    const calcPercentage = () => {
        if (!node.isTrafficTrackingActive) return 0
        if (node.trafficLimitBytes === 0) return 100
        return Math.floor(((node.trafficUsedBytes ?? 0) * 100) / (node.trafficLimitBytes ?? 0))
    }
    const percentage = calcPercentage()
    const fallbackProgress = node.isTrafficTrackingActive && node.trafficLimitBytes === 0

    const isOnline = node.isConnected && node.xrayUptime !== 0 && !node.isDisabled
    const isConfigMissing =
        node.configProfile.activeConfigProfileUuid === null ||
        node.configProfile.activeInbounds.length === 0
    const { backgroundColor, borderColor, boxShadow } = getNodeColors(node)
    const progressColor = getProgressColor(percentage, fallbackProgress)

    const {
        ramPercentage,
        ramColor,
        memoryUsed,
        memoryFree,
        memoryTotal,
        rxSpeed,
        txSpeed,
        loadAvg,
        cpus,
        channelUsage
    } = useMemo(() => {
        if (!node.system)
            return {
                ramPercentage: null,
                ramColor: 'teal',
                memoryUsed: null,
                memoryFree: null,
                memoryTotal: null,
                rxSpeed: null,
                txSpeed: null,
                loadAvg: null,
                cpus: 1,
                channelUsage: null
            }
        const { memoryTotal, cpus } = node.system.info
        const { memoryUsed, memoryFree, loadAvg } = node.system.stats
        const infoKnown = memoryTotal > 0

        const ramPercentage = infoKnown ? Math.round((memoryUsed / memoryTotal) * 100) : null

        let ramColor = 'teal'
        if (ramPercentage !== null && ramPercentage > 70) ramColor = 'yellow'
        if (ramPercentage !== null && ramPercentage > 90) ramColor = 'red'

        if (!node.system.stats.interface)
            return {
                ramPercentage,
                ramColor,
                memoryUsed: infoKnown ? memoryUsed : null,
                memoryFree: infoKnown ? memoryFree : null,
                memoryTotal: infoKnown ? memoryTotal : null,
                rxSpeed: null,
                txSpeed: null,
                loadAvg: null,
                cpus: infoKnown ? cpus : 1,
                channelUsage: null
            }

        const rxBytesPerSec = node.system.stats.interface.rxBytesPerSec ?? 0
        const txBytesPerSec = node.system.stats.interface.txBytesPerSec ?? 0

        return {
            ramPercentage,
            ramColor,
            memoryUsed: infoKnown ? memoryUsed : null,
            memoryFree: infoKnown ? memoryFree : null,
            memoryTotal: infoKnown ? memoryTotal : null,
            rxSpeed: prettySiRealtimeBytesUtil(rxBytesPerSec, true, true),
            txSpeed: prettySiRealtimeBytesUtil(txBytesPerSec, true, true),
            loadAvg,
            cpus,
            channelUsage: {
                ceilingBytesPerSec: bitsToBytesPerSec(
                    effectiveChannelLimitBits(readChannelLimitBits(node))
                ),
                rxBytesPerSec,
                txBytesPerSec
            }
        }
    }, [node])

    const hasIssue = useMemo(() => {
        if (node.isDisabled || !node.isConnected) return true
        if (
            channelUsage &&
            Math.max(channelUsage.rxBytesPerSec, channelUsage.txBytesPerSec) /
                channelUsage.ceilingBytesPerSec >
                0.8
        ) {
            return true
        }
        if (loadAvg && loadAvg[0] / cpus > 0.7) return true
        const snapshot = balancersSnapshot?.nodes.find((item) => item.nodeUuid === node.uuid)
        if (!snapshot?.ok) return false
        return snapshot.balancers.some(
            (balancer) => !isBalancerLiveOk(livePercent(balancer.members))
        )
    }, [
        balancersSnapshot?.nodes,
        channelUsage,
        cpus,
        loadAvg,
        node.isConnected,
        node.isDisabled,
        node.uuid
    ])

    const handleCopy = (e: React.MouseEvent) => {
        e.stopPropagation()
        clipboard.copy(node.address)
        notifications.show({
            message: node.address,
            title: t('common.message.copied'),
            color: 'teal'
        })
    }

    const usersOnline = node.usersOnline
    const usersOnlineLabel =
        usersOnline === null || usersOnline === undefined
            ? '—'
            : formatCompactCount(usersOnline, {
                  million: i18n.language.startsWith('ru') ? 'М' : 'M',
                  thousand: i18n.language.startsWith('ru') ? 'К' : 'K'
              })
    const usersOnlineExact =
        usersOnline === null || usersOnline === undefined
            ? '—'
            : (formatInt(usersOnline) ?? String(usersOnline))

    const coreCount = Math.max(cpus, 1)
    const loadPercent = (load: number) => Math.round((load / coreCount) * 100)

    const getLoadColor = (load: number) => {
        const ratio = load / coreCount
        if (ratio > 1) return 'red'
        if (ratio > 0.7) return 'yellow'
        return 'dimmed'
    }

    const loadAverageLabel = loadAvg ? (
        <Stack gap={0}>
            <Text fw={600} size="xs">
                {`Load Average (${coreCount} ${coreCount === 1 ? 'core' : 'cores'})`}
            </Text>
            {(['1 min', '5 min', '15 min'] as const).map((window, index) => (
                <Text key={window} size="xs">
                    {`${window}: ${loadAvg[index].toFixed(2)} / ${coreCount} (${loadPercent(loadAvg[index])}%)`}
                </Text>
            ))}
            <Text c="dimmed" mt={4} size="xs">
                {'0–70% normal · 70–100% high · >100% overloaded'}
            </Text>
        </Stack>
    ) : (
        'No data'
    )

    const memoryLabel =
        ramPercentage !== null && memoryUsed !== null && memoryTotal !== null ? (
            <Stack gap={0}>
                <Text fw={600} size="xs">
                    Memory
                </Text>
                <Text size="xs">
                    {`Used: ${prettifyBytesUtil(memoryUsed) || '0 B'} (${ramPercentage}%)`}
                </Text>
                <Text size="xs">{`Free: ${prettifyBytesUtil(memoryFree ?? 0) || '0 B'}`}</Text>
                <Text size="xs">{`Total: ${prettifyBytesUtil(memoryTotal) || '0 B'}`}</Text>
                <Text c="dimmed" mt={4} size="xs">
                    {'0–70% normal · 70–90% high · >90% critical'}
                </Text>
            </Stack>
        ) : (
            'No data'
        )

    const loadAverageValue = (
        <span className={classes.loadSlots}>
            {(loadAvg ?? [null, null, null]).map((load, i) => (
                <Text
                    c={load === null ? 'dimmed' : getLoadColor(load)}
                    className={clsx(classes.slot, classes.slotPercent)}
                    ff="monospace"
                    key={i}
                    size="xs"
                >
                    {load === null ? '—' : `${loadPercent(load)}%`}
                </Text>
            ))}
        </span>
    )

    return (
        <Box
            className={clsx(classes.nodeRow, {
                [classes.nodeRowDragging]: isDragging
            })}
            data-drag-overlay={isDragOverlay}
            onClick={() => {
                if (isDragOverlay || isDragging) return
                handleViewNode(node.uuid)
            }}
            ref={isDragOverlay ? undefined : ref}
            style={{
                ...style,
                background: `linear-gradient(
                    135deg,
                    ${backgroundColor} 0%,
                    var(--mantine-color-dark-7) 100%
                )`,
                borderColor: hasIssue ? 'rgba(251, 146, 60, 0.7)' : borderColor,
                boxShadow
            }}
        >
            {!disableReordering && (
                <Box
                    className={clsx(classes.dragHandle, {
                        [classes.dragHandleActive]: isDragging
                    })}
                    onClick={(event) => event.stopPropagation()}
                    ref={isDragOverlay ? undefined : handleRef}
                >
                    <PiDotsSixVertical color="white" size="24px" />
                </Box>
            )}

            {!isMobile && (
                <>
                    <div className={classes.desktopGrid}>
                        <div className={classes.desktopIdentity}>
                            <Flex align="center" className={classes.identityRow} gap="sm">
                                {isConfigMissing ? (
                                    <Badge
                                        color="red"
                                        leftSection={<TbAlertCircle size={14} />}
                                        size="lg"
                                        variant="light"
                                    >
                                        DANGLING
                                    </Badge>
                                ) : (
                                    <>
                                        <NodeStatusBadgeWidget node={node} withText={false} />
                                        <Tooltip label={usersOnlineExact}>
                                            <Badge
                                                className={classes.usersBadge}
                                                color={(usersOnline ?? 0) > 0 ? 'teal' : 'gray'}
                                                leftSection={<PiUsersDuotone size={14} />}
                                                size="lg"
                                                variant="outline"
                                            >
                                                {usersOnlineLabel}
                                            </Badge>
                                        </Tooltip>
                                    </>
                                )}

                                <Flex align="center" className={classes.nameContainer} gap="xs">
                                    {node.countryCode && node.countryCode !== 'XX' && (
                                        <ReactCountryFlag
                                            countryCode={node.countryCode}
                                            style={{
                                                fontSize: '1.6em',
                                                borderRadius: '2px'
                                            }}
                                        />
                                    )}
                                    <Tooltip label={node.name} openDelay={400}>
                                        <Text className={classes.nodeName} fw={600} size="md">
                                            {node.name}
                                        </Text>
                                    </Tooltip>
                                </Flex>

                                {node.provider && (
                                    <NodeProviderBadge
                                        faviconLink={node.provider.faviconLink}
                                        name={node.provider.name}
                                    />
                                )}
                            </Flex>
                        </div>

                        <div className={classes.desktopAddress}>
                            <Flex align="center" gap="xs">
                                <PiGlobeSimple className={classes.icon} size={14} />
                                <Text
                                    c="dimmed"
                                    className={clsx(
                                        classes.addressText,
                                        classes.slot,
                                        classes.slotAddress
                                    )}
                                    onClick={handleCopy}
                                    size="sm"
                                    title={node.address}
                                >
                                    {node.address}
                                </Text>
                            </Flex>
                        </div>

                        <div className={classes.desktopTraffic}>
                            <Box>
                                <Flex direction="column" gap={4}>
                                    <Flex align="center" gap="sm" justify="space-between">
                                        <Text
                                            c="dimmed"
                                            className={clsx(classes.slot, classes.slotTrafficUsed)}
                                            ff="monospace"
                                            fw={600}
                                            size="sm"
                                        >
                                            {prettyUsedData}
                                        </Text>
                                        <Text
                                            c="dimmed"
                                            className={clsx(classes.slot, classes.slotTrafficLimit)}
                                            ff="monospace"
                                            size="xs"
                                        >
                                            {maxData}
                                        </Text>
                                    </Flex>
                                    {node.isTrafficTrackingActive && (
                                        <Progress
                                            color={progressColor}
                                            radius="sm"
                                            size="sm"
                                            value={percentage}
                                        />
                                    )}
                                </Flex>
                            </Box>
                        </div>

                        <div className={classes.desktopMeta}>
                            <Flex align="center" gap="xs" justify="space-between">
                                <Flex align="center" gap={4}>
                                    <PiArrowsCounterClockwise className={classes.icon} size={14} />
                                    <Text
                                        c="dimmed"
                                        className={clsx(classes.slot, classes.slotReset)}
                                        size="sm"
                                    >
                                        {node.isTrafficTrackingActive
                                            ? getNodeResetDaysUtil(node.trafficResetDay ?? 1)
                                            : '—'}
                                    </Text>
                                </Flex>

                                <Flex align="center" gap={4}>
                                    <XrayLogo size={14} />
                                    <Text
                                        c={isOnline ? 'teal' : 'dimmed'}
                                        className={clsx(classes.slot, classes.slotUptime)}
                                        fw={isOnline ? 600 : 500}
                                        size="sm"
                                    >
                                        {isOnline ? getXrayUptimeUtil(node.xrayUptime) : '—'}
                                    </Text>
                                </Flex>
                            </Flex>
                        </div>
                    </div>

                    <Flex align="center" className={classes.metricsLine} gap="md" mt={8}>
                        <Tooltip label={memoryLabel} multiline radius="md" w={250}>
                            <Flex align="center" gap={4} style={{ flexShrink: 0 }}>
                                <PiMemoryDuotone className={classes.icon} size={14} />
                                <Text
                                    c={ramColor}
                                    className={clsx(classes.slot, classes.slotPercent)}
                                    ff="monospace"
                                    size="xs"
                                >
                                    {ramPercentage !== null ? `${ramPercentage}%` : '—'}
                                </Text>
                            </Flex>
                        </Tooltip>
                        <Tooltip label={loadAverageLabel} multiline radius="md" w={250}>
                            <Flex align="center" gap={4}>
                                <PiCpuDuotone className={classes.icon} size={12} />
                                {loadAverageValue}
                            </Flex>
                        </Tooltip>
                        <Flex align="center" gap={4}>
                            <PiArrowDownDuotone color="var(--mantine-color-teal-5)" size={12} />
                            <Text
                                c="dimmed"
                                className={clsx(classes.slot, classes.slotSpeed)}
                                ff="monospace"
                                size="xs"
                            >
                                {rxSpeed ?? '—'}
                            </Text>
                        </Flex>
                        <Flex align="center" gap={4}>
                            <PiArrowUpDuotone color="var(--mantine-color-cyan-5)" size={12} />
                            <Text
                                c="dimmed"
                                className={clsx(classes.slot, classes.slotSpeed)}
                                ff="monospace"
                                size="xs"
                            >
                                {txSpeed ?? '—'}
                            </Text>
                        </Flex>
                        {channelUsage && (
                            <NodeChannelLimit
                                ceilingBytesPerSec={channelUsage.ceilingBytesPerSec}
                                compact
                                gaugeClassName={classes.channelGauge}
                                rxBytesPerSec={channelUsage.rxBytesPerSec}
                                txBytesPerSec={channelUsage.txBytesPerSec}
                            />
                        )}
                        <Flex align="center" className={classes.versionGroup} gap="md" ml="auto">
                            <Flex align="center" gap={4}>
                                <XrayLogo color="var(--mantine-color-dimmed)" size={12} />
                                <Text
                                    c="dimmed"
                                    className={clsx(classes.slot, classes.slotVersion)}
                                    ff="monospace"
                                    size="xs"
                                >
                                    {node.versions ? node.versions.xray : '—'}
                                </Text>
                            </Flex>
                            <Flex align="center" gap={4}>
                                <Logo color="var(--mantine-color-dimmed)" size={12} />
                                <Text
                                    c="dimmed"
                                    className={clsx(classes.slot, classes.slotNodeVersion)}
                                    ff="monospace"
                                    size="xs"
                                >
                                    {node.versions ? node.versions.node : '—'}
                                </Text>
                            </Flex>
                        </Flex>
                    </Flex>
                    {problemBalancerCount > 0 && (
                        <Flex mt={8}>
                            <NodeBalancerIcons nodeUuid={node.uuid} />
                        </Flex>
                    )}
                </>
            )}

            {isMobile && (
                <Box className={classes.mobileCard}>
                    <Flex align="center" className={classes.mobileHeader} gap={6} wrap="nowrap">
                        {isConfigMissing && (
                            <Badge
                                color="red"
                                leftSection={<TbAlertCircle size={14} />}
                                size="md"
                                variant="light"
                            >
                                DANGLING
                            </Badge>
                        )}

                        {!isConfigMissing && <NodeStatusBadgeWidget node={node} withText={false} />}

                        {!isConfigMissing && (
                            <Tooltip label={usersOnlineExact}>
                                <Badge
                                    className={classes.usersBadge}
                                    color={(usersOnline ?? 0) > 0 ? 'teal' : 'gray'}
                                    leftSection={<PiUsersDuotone size={14} />}
                                    size="md"
                                    variant="outline"
                                >
                                    {usersOnlineLabel}
                                </Badge>
                            </Tooltip>
                        )}

                        <PiGlobeSimple className={classes.icon} size={12} />
                        <Text
                            c="dimmed"
                            className={classes.addressText}
                            onClick={handleCopy}
                            size="xs"
                        >
                            {node.address}
                        </Text>
                        {node.provider && (
                            <Box className={classes.mobileProvider}>
                                <NodeProviderBadge
                                    compact
                                    faviconLink={node.provider.faviconLink}
                                    name={node.provider.name}
                                />
                            </Box>
                        )}
                    </Flex>

                    <Flex align="center" className={classes.mobileIdentityRow} gap="xs">
                        {node.countryCode && node.countryCode !== 'XX' && (
                            <ReactCountryFlag
                                countryCode={node.countryCode}
                                style={{
                                    fontSize: '1.2em',
                                    borderRadius: '2px'
                                }}
                            />
                        )}
                        <Tooltip label={node.name} openDelay={400}>
                            <Text
                                className={clsx(classes.nodeName, classes.nameContainer)}
                                fw={600}
                                size="sm"
                            >
                                {node.name}
                            </Text>
                        </Tooltip>
                    </Flex>

                    <Flex
                        align="center"
                        className={classes.mobileSpeedRow}
                        gap="sm"
                        justify="space-between"
                        wrap="nowrap"
                    >
                        <Flex align="center" gap={4}>
                            <PiArrowUpDuotone color="var(--mantine-color-cyan-5)" size={10} />
                            <Text
                                c="dimmed"
                                className={clsx(classes.slot, classes.slotSpeed)}
                                ff="monospace"
                                size="xs"
                            >
                                {txSpeed ?? '—'}
                            </Text>
                        </Flex>
                        <Flex align="center" gap={4}>
                            <PiArrowDownDuotone color="var(--mantine-color-teal-5)" size={10} />
                            <Text
                                c="dimmed"
                                className={clsx(classes.slot, classes.slotSpeed)}
                                ff="monospace"
                                size="xs"
                            >
                                {rxSpeed ?? '—'}
                            </Text>
                        </Flex>
                        {channelUsage && (
                            <NodeChannelLimit
                                ceilingBytesPerSec={channelUsage.ceilingBytesPerSec}
                                compact
                                rxBytesPerSec={channelUsage.rxBytesPerSec}
                                txBytesPerSec={channelUsage.txBytesPerSec}
                            />
                        )}
                    </Flex>

                    <Flex
                        align="center"
                        className={classes.mobileMetricsRow}
                        gap="sm"
                        wrap="nowrap"
                    >
                        <Tooltip label={memoryLabel} multiline radius="md" w={250}>
                            <Flex align="center" gap={4}>
                                <PiMemoryDuotone className={classes.icon} size={12} />
                                <Text
                                    c={ramColor}
                                    className={clsx(classes.slot, classes.slotPercent)}
                                    ff="monospace"
                                    size="xs"
                                >
                                    {ramPercentage !== null ? `${ramPercentage}%` : '—'}
                                </Text>
                            </Flex>
                        </Tooltip>
                        <Tooltip label={loadAverageLabel} multiline radius="md" w={250}>
                            <Flex align="center" gap={4}>
                                <PiCpuDuotone className={classes.icon} size={12} />
                                {loadAverageValue}
                            </Flex>
                        </Tooltip>
                        <Flex align="center" className={classes.versionGroup} gap="sm" ml="auto">
                            <Flex align="center" gap={4}>
                                <span className={classes.versionIcon}>
                                    <XrayLogo color="var(--mantine-color-dimmed)" size={12} />
                                </span>
                                <Text
                                    c="dimmed"
                                    className={clsx(classes.slot, classes.slotVersion)}
                                    ff="monospace"
                                    size="xs"
                                >
                                    {node.versions ? node.versions.xray : '—'}
                                </Text>
                            </Flex>
                            <Flex align="center" gap={4}>
                                <span className={classes.versionIcon}>
                                    <Logo color="var(--mantine-color-dimmed)" size={12} />
                                </span>
                                <Text
                                    c="dimmed"
                                    className={clsx(classes.slot, classes.slotNodeVersion)}
                                    ff="monospace"
                                    size="xs"
                                >
                                    {node.versions ? node.versions.node : '—'}
                                </Text>
                            </Flex>
                        </Flex>
                    </Flex>

                    {problemBalancerCount > 0 && <NodeBalancerIcons nodeUuid={node.uuid} />}
                </Box>
            )}
        </Box>
    )
})
