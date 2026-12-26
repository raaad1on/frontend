import { Badge, Group, Loader, Table, Text } from '@mantine/core'
import { memo, useMemo } from 'react'
import { useTranslation } from 'react-i18next'

import { useGetNodesBalancers } from '@shared/api/hooks'

interface IProps {
    nodeUuid: string
}

function aliveCount(members: { alive: boolean | null }[]): number {
    return members.filter((member) => member.alive === true).length
}

function countColor(alive: number, total: number): string {
    if (total === 0 || alive === 0) return 'red'
    if (alive === total) return 'teal'
    return 'yellow'
}

export const NodeBalancersSummary = memo((props: IProps) => {
    const { nodeUuid } = props
    const { t } = useTranslation()
    const { data, isLoading, isError } = useGetNodesBalancers()

    const node = useMemo(
        () => data?.nodes.find((item) => item.nodeUuid === nodeUuid),
        [data?.nodes, nodeUuid]
    )

    return (
        <>
            <Group justify="space-between" mb={6}>
                <Text c="dimmed" fw={600} size="xs" tt="uppercase">
                    {t('node-details-card.widget.balancers')}
                </Text>
            </Group>

            {isLoading && <Loader size="xs" />}

            {isError && (
                <Text c="red" size="xs">
                    {t('node-balancers-card.load-failed')}
                </Text>
            )}

            {!isLoading && !isError && !node && (
                <Text c="dimmed" size="xs">
                    {t('node-balancers-card.no-data')}
                </Text>
            )}

            {node && !node.ok && (
                <Text c="red" size="xs">
                    {node.error ?? t('node-balancers-card.unavailable')}
                </Text>
            )}

            {node?.ok && node.balancers.length === 0 && (
                <Text c="dimmed" size="xs">
                    {t('node-balancers-card.no-balancers')}
                </Text>
            )}

            {node?.ok && node.balancers.length > 0 && (
                <Table horizontalSpacing="xs" verticalSpacing={4} withRowBorders={false}>
                    <Table.Tbody>
                        {node.balancers.map((balancer) => {
                            const total = balancer.members.length
                            const alive = aliveCount(balancer.members)

                            return (
                                <Table.Tr key={balancer.tag}>
                                    <Table.Td>
                                        <Text ff="monospace" size="sm">
                                            {balancer.tag}
                                        </Text>
                                    </Table.Td>
                                    <Table.Td>
                                        <Group justify="flex-end">
                                            <Badge
                                                color={countColor(alive, total)}
                                                size="sm"
                                                variant="light"
                                            >
                                                {alive}/{total}
                                            </Badge>
                                        </Group>
                                    </Table.Td>
                                </Table.Tr>
                            )
                        })}
                    </Table.Tbody>
                </Table>
            )}
        </>
    )
})
