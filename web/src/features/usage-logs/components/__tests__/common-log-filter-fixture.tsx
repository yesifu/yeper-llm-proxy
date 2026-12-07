/*
Copyright (C) 2023-2026 QuantumNous

This program is free software: you can redistribute it and/or modify
it under the terms of the GNU Affero General Public License as
published by the Free Software Foundation, either version 3 of the
License, or (at your option) any later version.

This program is distributed in the hope that it will be useful,
but WITHOUT ANY WARRANTY; without even the implied warranty of
MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. See the
GNU Affero General Public License for more details.

You should have received a copy of the GNU Affero General Public License
along with this program. If not, see <https://www.gnu.org/licenses/>.

For commercial licensing, please contact support@quantumnous.com
*/
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  RouterProvider,
} from '@tanstack/react-router'
import { getCoreRowModel, useReactTable } from '@tanstack/react-table'
import { render } from '@testing-library/react'
import { vi } from 'vitest'

import { api } from '@/lib/api'

import { CommonLogsFilterBar } from '../common-logs-filter-bar'
import { UsageLogsProvider } from '../usage-logs-provider'

type FilterApiOptions = {
  groups?: Record<string, { desc: string; ratio: number }> | null
  tokenNames?: (request: URL) => { token_name: string; system: boolean }[]
}

export function renderCommonLogFilter(
  initialEntry = '/usage-logs/common',
  options: FilterApiOptions = {}
) {
  vi.spyOn(api, 'get').mockImplementation(async (url) => {
    const request = new URL(url, 'http://localhost')
    if (request.pathname.endsWith('/token-names')) {
      return {
        data: { success: true, data: options.tokenNames?.(request) ?? [] },
      }
    }
    if (url === '/api/user/self/groups' || url === '/api/group/') {
      if (options.groups === null) throw new Error('Group loading failed')
      const groups = options.groups ?? {}
      return {
        data: {
          success: true,
          data: url === '/api/group/' ? Object.keys(groups) : groups,
        },
      }
    }
    return { data: { success: true, data: { quota: 0, rpm: 0, tpm: 0 } } }
  })
  const root = createRootRoute()
  const auth = createRoute({ getParentRoute: () => root, id: '_authenticated' })
  const logs = createRoute({
    getParentRoute: () => auth,
    path: '/usage-logs/$section',
    component: function FilterFixture() {
      const table = useReactTable({
        data: [],
        columns: [],
        getCoreRowModel: getCoreRowModel(),
      })
      return (
        <UsageLogsProvider>
          <CommonLogsFilterBar table={table} />
        </UsageLogsProvider>
      )
    },
    validateSearch: (search: Record<string, unknown>) => search,
  })
  const router = createRouter({
    routeTree: root.addChildren([auth.addChildren([logs])]),
    history: createMemoryHistory({ initialEntries: [initialEntry] }),
  })
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
  render(
    <QueryClientProvider client={client}>
      <RouterProvider router={router} />
    </QueryClientProvider>
  )
  return router
}
