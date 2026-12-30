import { Group, NumberInput, Select, Stack, Text } from '@mantine/core'
import { ForwardRefComponent, HTMLMotionProps, Variants } from 'motion/react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { PiGaugeDuotone } from 'react-icons/pi'

import { BaseOverlayHeader } from '@shared/ui/overlays/base-overlay-header'
import { SectionCard } from '@shared/ui/section-card'
import {
    channelLimitBitsFromInput,
    splitChannelLimit,
    TChannelUnit
} from '@shared/utils/channel-limit/channel-limit'

interface IChannelFormApi {
    setDirty: (values: { channelLimitBitsPerSec: boolean }) => void
    setFieldValue: (path: 'channelLimitBitsPerSec', value: number | null) => void
    setTouched: (values: { channelLimitBitsPerSec: boolean }) => void
}

interface IProps {
    cardVariants?: Variants
    form: IChannelFormApi
    initialBits?: number | null
    motionWrapper?: ForwardRefComponent<HTMLDivElement, HTMLMotionProps<'div'>>
}

export function NodeChannelLimitFields(props: {
    form: IChannelFormApi
    initialBits?: number | null
}) {
    const { form, initialBits = null } = props
    const { t } = useTranslation()
    const initial = splitChannelLimit(initialBits)
    const [value, setValue] = useState<number | string>(initial.value)
    const [unit, setUnit] = useState<TChannelUnit>(initial.unit)

    const commit = (nextValue: number | string, nextUnit: TChannelUnit) => {
        const bits = channelLimitBitsFromInput(nextValue, nextUnit)
        form.setFieldValue('channelLimitBitsPerSec', bits)
        form.setDirty({ channelLimitBitsPerSec: true })
        form.setTouched({ channelLimitBitsPerSec: true })
    }

    return (
        <Stack gap="xs">
            <Group align="flex-end" gap="sm" grow wrap="nowrap">
                <NumberInput
                    allowDecimal
                    allowNegative={false}
                    clampBehavior="strict"
                    decimalScale={2}
                    hideControls
                    label={t('base-node-form.channel-limit')}
                    min={0}
                    onChange={(next) => {
                        setValue(next)
                        commit(next, unit)
                    }}
                    placeholder="1"
                    styles={{ label: { fontWeight: 500 } }}
                    value={value}
                />
                <Select
                    allowDeselect={false}
                    data={['Mbit/s', 'Gbit/s']}
                    label={t('base-node-form.channel-unit')}
                    onChange={(next) => {
                        if (next === 'Mbit/s' || next === 'Gbit/s') {
                            setUnit(next)
                            commit(value, next)
                        }
                    }}
                    styles={{ label: { fontWeight: 500 } }}
                    value={unit}
                    w={120}
                />
            </Group>
            <Text c="dimmed" size="xs">
                {t('base-node-form.channel-limit-hint')}
            </Text>
        </Stack>
    )
}

export const NodeChannelLimitCard = (props: IProps) => {
    const { cardVariants, form, initialBits = null, motionWrapper } = props
    const { t } = useTranslation()
    const MotionWrapper = motionWrapper

    const card = (
        <SectionCard.Root>
            <SectionCard.Section>
                <BaseOverlayHeader
                    iconColor="teal"
                    IconComponent={PiGaugeDuotone}
                    iconVariant="soft"
                    title={t('base-node-form.guaranteed-channel')}
                    titleOrder={5}
                />
            </SectionCard.Section>
            <SectionCard.Section>
                <NodeChannelLimitFields form={form} initialBits={initialBits} />
            </SectionCard.Section>
        </SectionCard.Root>
    )

    if (!MotionWrapper || !cardVariants) return card

    return <MotionWrapper variants={cardVariants}>{card}</MotionWrapper>
}
