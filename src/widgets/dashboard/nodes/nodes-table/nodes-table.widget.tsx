import { RestrictToVerticalAxis } from '@dnd-kit/abstract/modifiers'
import { move } from '@dnd-kit/helpers'
import {
    DragDropProvider,
    DragEndEvent,
    DragOverEvent,
    DragOverlay,
    DragStartEvent
} from '@dnd-kit/react'
import { Box, Container, Stack } from '@mantine/core'
import { useListState } from '@mantine/hooks'
import { useWindowVirtualizer } from '@tanstack/react-virtual'
import { memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { TbCpu } from 'react-icons/tb'

import { showModal } from '@shared/_modals/show-modal'
import { queryClient } from '@shared/api'
import { nodesQueryKeys, useGetNodes, useReorderNodes } from '@shared/api/hooks'
import { useIsMobile } from '@shared/hooks'
import { filterByTag } from '@shared/ui'
import { EmptyPageLayout } from '@shared/ui/layouts/empty-page'
import { sToMs } from '@shared/utils/time-utils'

import {
    useExperimentalFeature,
    useNodesActiveTag
} from '@entities/dashboard/view-preferences-store'

import { TNodeWithChannel } from '../../../../shared/api/contracts/nodes-channel-limit.contract'
import { NodeCardWidget } from '../node-card'
import { NodesSpotlightSearchWidget } from '../nodes-spotlight-search'
import { IProps } from './interfaces'
import styles from './NodesTable.module.css'

const EMPTY_NAMES: string[] = []

export const NodesTableWidget = memo((props: IProps) => {
    const { nodes, nodePlugins, nodeIntegrations } = props

    const activeTag = useNodesActiveTag()
    const isNodeIntegrationsEnabled = useExperimentalFeature('nodeIntegrations')

    const visibleNodes = useMemo(() => filterByTag(nodes ?? [], activeTag), [nodes, activeTag])

    const [state, handlers] = useListState(visibleNodes)

    const [isPollingEnabled, setIsPollingEnabled] = useState(true)
    const [draggedNode, setDraggedNode] = useState<TNodeWithChannel | null>(null)
    const [scrollMargin, setScrollMargin] = useState(0)
    const listRef = useRef<HTMLDivElement | null>(null)
    const prevStateRef = useRef(state)
    const isDraggingRef = useRef(false)
    const suppressNodeOpenRef = useRef(false)
    const dragSnapshotRef = useRef<typeof state | null>(null)
    const activeTagRef = useRef(activeTag)
    // eslint-disable-next-line react-hooks/exhaustive-deps
    activeTagRef.current = activeTag
    const isMobile = useIsMobile()

    useGetNodes({
        rQueryParams: {
            enabled: isPollingEnabled,
            refetchInterval: isPollingEnabled ? sToMs(5) : false
        }
    })

    const { mutate: reorderNodes } = useReorderNodes({
        mutationFns: {
            onSuccess: (data) => {
                queryClient.setQueryData(nodesQueryKeys.getAllNodes.queryKey, data)
            },
            onError: () => {
                queryClient.invalidateQueries({ queryKey: nodesQueryKeys.getAllNodes.queryKey })
            }
        }
    })

    const virtualizer = useWindowVirtualizer({
        count: state.length,
        estimateSize: () => (isMobile ? 160 : 122),
        overscan: 16,
        scrollMargin,
        getItemKey: (index) => state[index]?.uuid ?? index
    })

    useEffect(() => {
        ;(async () => {
            if (!state || state.length === 0) {
                return
            }

            if (isDraggingRef.current) {
                return
            }

            if (activeTagRef.current !== null) {
                prevStateRef.current = state
                return
            }

            const updatedNodes = state.map((node, index) => ({
                uuid: node.uuid,
                viewPosition: index
            }))

            const hasOrderChanged = prevStateRef.current?.some(
                (node, index) => state[index] && node.uuid !== state[index].uuid
            )

            if (hasOrderChanged) {
                reorderNodes({ variables: { nodes: updatedNodes } })
            }

            prevStateRef.current = state
        })()
    }, [state])

    useEffect(() => {
        if (isDraggingRef.current) {
            return
        }

        handlers.setState(visibleNodes)
        prevStateRef.current = visibleNodes
    }, [visibleNodes])

    useLayoutEffect(() => {
        const updateScrollMargin = () => {
            if (!listRef.current) return
            const nextMargin = Math.round(
                listRef.current.getBoundingClientRect().top + window.scrollY
            )
            setScrollMargin((current) => (current === nextMargin ? current : nextMargin))
        }

        updateScrollMargin()

        const resizeObserver = new ResizeObserver(updateScrollMargin)
        resizeObserver.observe(document.body)
        if (listRef.current?.parentElement) {
            resizeObserver.observe(listRef.current.parentElement)
        }

        window.addEventListener('resize', updateScrollMargin)
        return () => {
            resizeObserver.disconnect()
            window.removeEventListener('resize', updateScrollMargin)
        }
    }, [isMobile, nodes?.length, state.length])

    const handleDragStart = useCallback(
        (event: DragStartEvent) => {
            setIsPollingEnabled(false)
            isDraggingRef.current = true
            suppressNodeOpenRef.current = true
            dragSnapshotRef.current = state
            const draggedItem = state.find((item) => item.uuid === event.operation.source?.id)
            setDraggedNode(draggedItem || null)
        },
        [state]
    )

    const handleDragOver = useCallback(
        (event: DragOverEvent) => {
            handlers.setState((prev) => {
                const ids = prev.map((node) => node.uuid)
                const newIds = move(ids, event)
                if (newIds === ids) return prev

                const nodesByUuid = new Map(prev.map((node) => [node.uuid, node]))
                return newIds.map((uuid) => nodesByUuid.get(uuid)!)
            })
        },
        [handlers]
    )

    const handleDragEnd = useCallback(
        (event: DragEndEvent) => {
            isDraggingRef.current = false
            setIsPollingEnabled(true)
            setDraggedNode(null)

            const snapshot = dragSnapshotRef.current
            dragSnapshotRef.current = null

            window.setTimeout(() => {
                suppressNodeOpenRef.current = false
            }, 50)

            if (event.canceled) {
                if (snapshot) {
                    prevStateRef.current = snapshot
                    handlers.setState(snapshot)
                }
                return
            }

            handlers.setState((prev) => [...prev])
        },
        [handlers]
    )

    const nodeNames = useMemo(() => {
        const pluginNameByUuid = new Map(
            (nodePlugins?.nodePlugins ?? []).map((plugin) => [plugin.uuid, plugin.name])
        )
        const integrationNameByUuid = isNodeIntegrationsEnabled
            ? new Map(
                  (nodeIntegrations?.nodeIntegrations ?? []).map((integration) => [
                      integration.uuid,
                      integration.name
                  ])
              )
            : null

        return new Map(
            (nodes ?? []).map((node) => [
                node.uuid,
                {
                    integrationsNames: integrationNameByUuid
                        ? (node.integrationUuids ?? [])
                              .map((uuid) => integrationNameByUuid.get(uuid))
                              .filter((name): name is string => name !== undefined)
                        : EMPTY_NAMES,
                    pluginsName: node.activePluginUuid
                        ? pluginNameByUuid.get(node.activePluginUuid)
                        : undefined
                }
            ])
        )
    }, [nodes, nodePlugins, nodeIntegrations, isNodeIntegrationsEnabled])

    const handleViewNode = (nodeUuid: string) => {
        if (isDraggingRef.current || suppressNodeOpenRef.current) {
            return
        }

        showModal('nodes_editNodeModal', { nodeUuid })
    }

    if (!nodes || !nodePlugins || !nodeIntegrations) {
        return null
    }

    if (nodes.length === 0) {
        return <EmptyPageLayout icon={<TbCpu size={32} />} />
    }

    return (
        <>
            <DragDropProvider
                modifiers={[RestrictToVerticalAxis]}
                onDragEnd={handleDragEnd}
                onDragOver={handleDragOver}
                onDragStart={handleDragStart}
            >
                <div ref={listRef}>
                    <div
                        style={{
                            height: `${virtualizer.getTotalSize()}px`,
                            width: '100%',
                            position: 'relative'
                        }}
                    >
                        <Container fluid>
                            <Stack gap={0}>
                                {virtualizer.getVirtualItems().map((virtualItem) => {
                                    const item = state[virtualItem.index]
                                    if (!item) return null

                                    const names = nodeNames.get(item.uuid)

                                    return (
                                        <Box
                                            data-index={virtualItem.index}
                                            key={item.uuid}
                                            ref={virtualizer.measureElement}
                                            style={{
                                                position: 'absolute',
                                                marginLeft: isMobile ? '0px' : '16px',
                                                marginRight: isMobile ? '0px' : '16px',
                                                top: 0,
                                                left: 0,
                                                right: 0,
                                                transform: `translateY(${
                                                    virtualItem.start -
                                                    virtualizer.options.scrollMargin
                                                }px)`,
                                                willChange: 'transform'
                                            }}
                                        >
                                            <div className={styles.nodeItem}>
                                                <NodeCardWidget
                                                    disableReordering={activeTag !== null}
                                                    handleViewNode={handleViewNode}
                                                    index={virtualItem.index}
                                                    isMobile={isMobile}
                                                    node={item}
                                                    integrationsNames={
                                                        names?.integrationsNames ?? EMPTY_NAMES
                                                    }
                                                    pluginsName={names?.pluginsName}
                                                />
                                            </div>
                                        </Box>
                                    )
                                })}
                            </Stack>
                        </Container>
                    </div>
                </div>
                <DragOverlay>
                    {draggedNode && (
                        <Container fluid pl={0} pr={0}>
                            <NodeCardWidget
                                handleViewNode={handleViewNode}
                                index={0}
                                integrationsNames={
                                    nodeNames.get(draggedNode.uuid)?.integrationsNames ??
                                    EMPTY_NAMES
                                }
                                isDragOverlay
                                isMobile={isMobile}
                                node={draggedNode}
                                pluginsName={nodeNames.get(draggedNode.uuid)?.pluginsName}
                            />
                        </Container>
                    )}
                </DragOverlay>
            </DragDropProvider>
            {nodes && nodes.length > 0 && <NodesSpotlightSearchWidget nodes={nodes} />}
        </>
    )
})
