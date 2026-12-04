import * as React from 'react'
import { describe, expect, it } from 'vitest'
import { screen } from '@testing-library/react'
import { renderWithSatin } from 'satin-test'
import { SegmentedControl } from '../components/segmented-control'

const items = [
  { value: 'list', label: 'List' },
  { value: 'board', label: 'Board' },
]

describe('SegmentedControl', () => {
  it('eases only the selected segment’s colour, so its stand-in fill never fades over the pill', () => {
    renderWithSatin(<SegmentedControl items={items} defaultValue="list" aria-label="View" />)
    const selected = screen.getByRole('radio', { name: 'List' })
    expect(selected.getAttribute('data-state')).toBe('on')
    expect(selected.className).toContain('data-[state=on]:transition-[color]')
    // The others keep their press and focus fills easing.
    expect(screen.getByRole('radio', { name: 'Board' }).className).toContain('transition-[color,background-color,box-shadow]')
  })
})
