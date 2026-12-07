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
import { cleanup, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import i18next from 'i18next'
import { afterEach, expect, it, vi } from 'vitest'

import zh from '@/i18n/locales/zh.json'
import { useAuthStore } from '@/stores/auth-store'

import { renderCommonLogFilter } from './common-log-filter-fixture'

afterEach(async () => {
  cleanup()
  vi.restoreAllMocks()
  useAuthStore.getState().auth.setUser(null)
  await i18next.changeLanguage('en')
})

it('shows system names in Chinese and submits their stored values from the administrator log range', async () => {
  i18next.addResourceBundle('zh', 'translation', zh.translation)
  await i18next.changeLanguage('zh')
  useAuthStore.getState().auth.setUser({ id: 1, username: 'admin', role: 10 })
  const router = renderCommonLogFilter(
    '/usage-logs/common?page=3&startTime=1796659200000&endTime=1796722800000',
    {
      tokenNames: (request) => {
        if (
          request.pathname !== '/api/log/token-names' ||
          request.searchParams.get('start_timestamp') !== '1796659200' ||
          request.searchParams.get('end_timestamp') !== '1796722800'
        ) {
          return []
        }
        return [
          { token_name: 'Model test', system: true },
          { token_name: 'Search', system: false },
        ]
      },
    }
  )
  const input = await screen.findByRole('combobox', { name: '令牌名称' })
  await userEvent.click(input)
  expect(await screen.findByRole('option', { name: 'Search' })).toBeVisible()
  await userEvent.click(screen.getByRole('option', { name: '模型测试' }))
  await userEvent.click(input)
  expect(input).toHaveAttribute('aria-expanded', 'true')
  expect(input).toHaveValue('模型测试')
  await userEvent.keyboard('{Enter}')
  expect(input).toHaveAttribute('aria-expanded', 'false')
  expect(input).toHaveValue('模型测试')
  expect(router.state.location.search).not.toHaveProperty('token')
  await userEvent.click(screen.getByRole('button', { name: '搜索' }))
  await waitFor(() =>
    expect(router.state.location.search).toMatchObject({
      token: 'Model test',
      page: 1,
    })
  )
})

it('finds a personal token outside the initial choices from another log page and masks its name', async () => {
  useAuthStore.getState().auth.setUser({ id: 7, username: 'viewer', role: 1 })
  const router = renderCommonLogFilter('/usage-logs/common?page=4', {
    tokenNames: (request) => {
      if (request.pathname !== '/api/log/self/token-names') return []
      return request.searchParams.get('q') === 'archive'
        ? [{ token_name: 'archive-key', system: false }]
        : Array.from({ length: 100 }, (_, index) => ({
            token_name: `daily-key-${index}`,
            system: false,
          }))
    },
  })
  const input = await screen.findByRole('combobox', { name: 'Token Name' })
  await userEvent.click(screen.getByRole('button', { name: 'Hide' }))
  await userEvent.click(input)
  expect(
    await screen.findByRole('option', { name: 'daily-key-0' })
  ).toBeVisible()
  await userEvent.type(input, 'archive')
  const option = await screen.findByRole('option', { name: 'archive-key' })
  const mask = '.\\[-webkit-text-security\\:disc\\]'
  expect(input.closest(mask)).not.toBeNull()
  expect(option.closest(mask)).not.toBeNull()
  await userEvent.click(option)
  await userEvent.click(screen.getByRole('button', { name: 'Search' }))
  await waitFor(() =>
    expect(router.state.location.search).toMatchObject({
      token: 'archive-key',
      page: 1,
    })
  )
})

it('shows the localized empty state before typing and accepts a manual name', async () => {
  i18next.addResourceBundle('zh', 'translation', zh.translation)
  await i18next.changeLanguage('zh')
  const router = renderCommonLogFilter()
  const input = await screen.findByRole('combobox', { name: '令牌名称' })
  await userEvent.click(input)
  const status = await screen.findByText('搜索无结果')
  expect(status).toHaveAttribute('role', 'status')
  expect(status).toBeVisible()
  expect(input).toHaveAttribute('aria-controls', screen.getByRole('listbox').id)
  await userEvent.type(input, 'historical-token')
  await userEvent.click(screen.getByRole('button', { name: '搜索' }))
  await waitFor(() =>
    expect(router.state.location.search).toMatchObject({
      token: 'historical-token',
    })
  )
})

it('allows manual historical names and clearing the filter when choices are unavailable', async () => {
  const router = renderCommonLogFilter('/usage-logs/common?token=retired', {
    tokenNames: () => {
      throw new Error('Token names unavailable')
    },
  })
  const input = await screen.findByRole('combobox', { name: 'Token Name' })
  expect(input).toHaveValue('retired')
  await userEvent.clear(input)
  await userEvent.type(input, 'old-deleted-key')
  await userEvent.click(screen.getByRole('button', { name: 'Search' }))
  await waitFor(() =>
    expect(router.state.location.search).toMatchObject({
      token: 'old-deleted-key',
    })
  )
  await userEvent.clear(input)
  await userEvent.click(screen.getByRole('button', { name: 'Search' }))
  await waitFor(() =>
    expect(router.state.location.search).not.toHaveProperty('token')
  )
})
