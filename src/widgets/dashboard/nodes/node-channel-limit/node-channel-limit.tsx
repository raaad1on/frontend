import { Box, Flex, Group, Progress, Text } from '@mantine/core'
import { useTranslation } from 'react-i18next'
import { PiArrowDownDuotone, PiArrowUpDuotone, PiGaugeDuotone } from 'react-icons/pi'

import { prettySiRealtimeBytesUtil } from '@shared/utils/bytes'
import { channelColor, channelUtilization } from '@shared/utils/channel-limit/channel-limit'

interface IProps {
    ceilingBytesPerSec: number
    compact?: boolean
    gaugeClassName?: string
    rxBytesPerSec: number
    txBytesPerSec: number
}

export function NodeChannelLimit(props: IProps) {
    const {
        ceilingBytesPerSec,
        compact = false,
        gaugeClassName,
        rxBytesPerSec,
        txBytesPerSec
    } = props
    const { t } = useTranslation()
    const { percent } = channelUtilization(rxBytesPerSec, txBytesPerSec, ceilingBytesPerSec)
    const color = channelColor(percent)
    const rx = prettySiRealtimeBytesUtil(rxBytesPerSec, true, true)
    const tx = prettySiRealtimeBytesUtil(txBytesPerSec, true, true)
    const ceiling = prettySiRealtimeBytesUtil(ceilingBytesPerSec, true, true)

    if (compact) {
        return (
            <Flex align="center" gap={6} style={{ flexShrink: 0 }}>
                <PiGaugeDuotone
                    className={gaugeClassName}
                    color={`var(--mantine-color-${color}-5)`}
                    size={12}
                />
                <Progress color={color} radius="xl" size="xs" value={percent} w={42} />
                <Text
                    c={color}
                    ff="monospace"
                    size="xs"
                    style={{ width: '4ch', textAlign: 'right', flexShrink: 0 }}
                >
                    {percent}%
                </Text>
            </Flex>
        )
    }

    return (
        <Box>
            <Group justify="space-between" mb={6}>
                <Text c="dimmed" fw={600} size="xs" tt="uppercase">
                    {t('node-details-card.widget.channel')}
                </Text>
                <Text c={color} ff="monospace" fw={600} size="xs">
                    {percent}%
                </Text>
            </Group>

            <Progress color={color} radius="sm" size="sm" value={percent} />

            <Group gap="md" justify="space-between" mt={8}>
                <Flex align="center" gap={4}>
                    <PiArrowDownDuotone color="var(--mantine-color-teal-5)" size={14} />
                    <Text ff="monospace" size="xs">
                        {rx}
                    </Text>
                </Flex>
                <Flex align="center" gap={4}>
                    <PiArrowUpDuotone color="var(--mantine-color-cyan-5)" size={14} />
                    <Text ff="monospace" size="xs">
                        {tx}
                    </Text>
                </Flex>
                <Text c="dimmed" ff="monospace" size="xs">
                    {t('node-details-card.widget.channel-limit')} {ceiling}
                </Text>
            </Group>
        </Box>
    )
}
