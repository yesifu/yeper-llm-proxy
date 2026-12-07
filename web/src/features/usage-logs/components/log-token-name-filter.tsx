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
import { queryOptions, useQuery } from '@tanstack/react-query'
import { useMemo, useState, type KeyboardEventHandler } from 'react'
import { useTranslation } from 'react-i18next'

import { ComboboxInput } from '@/components/ui/combobox-input'
import { useDebounce } from '@/hooks/use-debounce'
import { translateServerText } from '@/lib/server-error-message'
import { dateToUnixTimestamp } from '@/lib/time'
import { cn } from '@/lib/utils'
import { useAuthStore } from '@/stores/auth-store'

import { getLogTokenNames } from '../api'
import type { CommonLogFilters } from '../types'
import { useLogsViewScope } from './usage-logs-provider'

interface LogTokenNameFilterProps {
  filters: CommonLogFilters
  maskClassName?: string
  onValueChange: (name: string) => void
  onKeyDown: KeyboardEventHandler<HTMLInputElement>
}

export function LogTokenNameFilter(props: LogTokenNameFilterProps) {
  const { t } = useTranslation()
  const { isAdminView } = useLogsViewScope()
  const userId = useAuthStore((state) => state.auth.user?.id)
  const [activated, setActivated] = useState(false)
  const value = props.filters.token ?? ''
  const keyword = useDebounce(value.trim(), 250)
  const { startTime, endTime } = props.filters
  const start = startTime && dateToUnixTimestamp(startTime)
  const end = endTime && dateToUnixTimestamp(endTime)
  const namesQuery = (q: string) =>
    queryOptions({
      queryKey: ['log-token-names', userId, isAdminView, start, end, q],
      queryFn: ({ signal }) =>
        getLogTokenNames(
          isAdminView,
          { start_timestamp: start, end_timestamp: end, q },
          signal
        ),
      staleTime: 30_000,
    })
  const initial = useQuery({
    ...namesQuery(''),
    enabled: activated || !!value,
  })
  const matches = useQuery({
    ...namesQuery(keyword),
    // The endpoint returns up to 100 distinct names from the selected period.
    enabled: !!keyword && (initial.data?.length ?? 0) >= 100,
  })
  const options = useMemo(() => {
    const labels = new Map<string, string>()
    for (const name of [...(initial.data ?? []), ...(matches.data ?? [])]) {
      labels.set(
        name.token_name,
        name.system ? translateServerText(t, name.token_name) : name.token_name
      )
    }
    return Array.from(labels, ([value, label]) => ({ value, label }))
  }, [initial.data, matches.data, t])

  return (
    <div
      className={cn('min-w-0', props.maskClassName)}
      onFocus={() => setActivated(true)}
    >
      <ComboboxInput
        allowCustomValue
        showEmptyOnOpen
        aria-label={t('Token Name')}
        placeholder={t('Token Name')}
        emptyText={
          initial.isLoading || matches.isFetching
            ? t('Loading...')
            : t('No results found')
        }
        className='h-8 min-w-0 text-sm leading-5'
        popupClassName={props.maskClassName}
        value={value}
        options={options}
        onValueChange={props.onValueChange}
        onKeyDown={props.onKeyDown}
      />
    </div>
  )
}
