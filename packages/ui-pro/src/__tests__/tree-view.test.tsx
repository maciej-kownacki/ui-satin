import * as React from 'react'
import { describe, expect, it, vi } from 'vitest'
import { screen, within } from '@testing-library/react'
import { expectNoAxeViolations, renderWithSatin } from 'satin-test'
import { TreeView, type TreeNode, type TreeViewProps } from '../components/tree-view'

const ITEMS: TreeNode[] = [
  {
    id: 'packages',
    label: 'packages',
    count: 2,
    children: [
      {
        id: 'src',
        label: 'src',
        children: [
          { id: 'button', label: 'button.tsx' },
          { id: 'badge', label: 'badge.tsx' },
          { id: 'locked', label: 'checkbox.tsx', disabled: true },
        ],
      },
      { id: 'pkg', label: 'package.json' },
    ],
  },
  { id: 'lab', label: 'satin-lab', children: [{ id: 'nav', label: 'nav.ts' }] },
  { id: 'readme', label: 'README.md' },
]

const item = (name: string) => screen.getByRole('treeitem', { name: new RegExp(`^${name}`) })

function setup(props: Partial<TreeViewProps> = {}) {
  return renderWithSatin(<TreeView aria-label="Files" items={ITEMS} {...(props as object)} />)
}

describe('TreeView', () => {
  it('renders a named tree with levels, positions and one tab stop', () => {
    setup({ defaultExpanded: ['packages'] })
    const tree = screen.getByRole('tree', { name: 'Files' })
    expect(tree.getAttribute('aria-multiselectable')).toBeNull()
    const packages = item('packages')
    expect(packages.getAttribute('aria-level')).toBe('1')
    expect(packages.getAttribute('aria-posinset')).toBe('1')
    expect(packages.getAttribute('aria-setsize')).toBe('3')
    expect(packages.getAttribute('aria-expanded')).toBe('true')
    expect(item('README.md').getAttribute('aria-expanded')).toBeNull()
    const src = item('src')
    expect(src.getAttribute('aria-level')).toBe('2')
    expect(src.getAttribute('aria-expanded')).toBe('false')
    expect(within(packages).getByRole('group')).toBeTruthy()
    // The name is the row's own label and count, not its folder's rows.
    expect(packages.getAttribute('aria-labelledby')).toBeTruthy()
    expect(screen.getAllByRole('treeitem').filter((e) => e.tabIndex === 0)).toEqual([packages])
  })

  it('mounts a folder’s rows the first time it opens, and keeps them, inert, once folded', async () => {
    const { user } = setup()
    expect(screen.queryByRole('treeitem', { name: 'nav.ts' })).toBeNull()
    await user.click(within(item('satin-lab')).getByText('satin-lab').parentElement!.querySelector('[data-slot="tree-view-chevron"]')!)
    expect(item('satin-lab').getAttribute('aria-expanded')).toBe('true')
    expect(screen.getByRole('treeitem', { name: 'nav.ts' })).toBeTruthy()
    await user.click(item('satin-lab').querySelector('[data-slot="tree-view-chevron"]')!)
    expect(item('satin-lab').getAttribute('aria-expanded')).toBe('false')
    const nav = document.querySelector('[data-slot="tree-view-item"] [inert] [role="treeitem"]')
    expect(nav?.textContent).toBe('nav.ts')
  })

  it('walks the rows with the arrow keys, Home and End', async () => {
    const { user } = setup()
    await user.tab()
    expect(document.activeElement).toBe(item('packages'))
    await user.keyboard('{ArrowDown}')
    expect(document.activeElement).toBe(item('satin-lab'))
    await user.keyboard('{End}')
    expect(document.activeElement).toBe(item('README.md'))
    await user.keyboard('{ArrowDown}')
    expect(document.activeElement).toBe(item('README.md'))
    await user.keyboard('{Home}')
    expect(document.activeElement).toBe(item('packages'))
    await user.keyboard('{ArrowUp}')
    expect(document.activeElement).toBe(item('packages'))
    // One tab stop: Tab leaves the tree.
    await user.tab()
    expect(document.activeElement).toBe(document.body)
  })

  it('opens with →, goes in with →, folds with ← and goes up with ←', async () => {
    const onExpandedChange = vi.fn()
    const { user } = setup({ onExpandedChange })
    await user.tab()
    await user.keyboard('{ArrowRight}')
    expect(onExpandedChange).toHaveBeenLastCalledWith(['packages'])
    expect(document.activeElement).toBe(item('packages'))
    await user.keyboard('{ArrowRight}')
    expect(document.activeElement).toBe(item('src'))
    await user.keyboard('{ArrowRight}{ArrowRight}')
    expect(document.activeElement).toBe(item('button.tsx'))
    // A file: → does nothing.
    await user.keyboard('{ArrowRight}')
    expect(document.activeElement).toBe(item('button.tsx'))
    await user.keyboard('{ArrowLeft}')
    expect(document.activeElement).toBe(item('src'))
    await user.keyboard('{ArrowLeft}')
    expect(item('src').getAttribute('aria-expanded')).toBe('false')
    expect(document.activeElement).toBe(item('src'))
    await user.keyboard('{ArrowLeft}')
    expect(document.activeElement).toBe(item('packages'))
    // packages is still open: down goes into it.
    await user.keyboard('{ArrowDown}{ArrowDown}')
    expect(document.activeElement).toBe(item('package.json'))
  })

  it('mirrors → and ← right to left', async () => {
    const { user } = renderWithSatin(<TreeView aria-label="Files" items={ITEMS} />, { dir: 'rtl' })
    await user.tab()
    await user.keyboard('{ArrowLeft}')
    expect(item('packages').getAttribute('aria-expanded')).toBe('true')
    await user.keyboard('{ArrowRight}')
    expect(item('packages').getAttribute('aria-expanded')).toBe('false')
  })

  it('opens every folder beside the focused one with *', async () => {
    const { user } = setup()
    await user.tab()
    await user.keyboard('*')
    expect(item('packages').getAttribute('aria-expanded')).toBe('true')
    expect(item('satin-lab').getAttribute('aria-expanded')).toBe('true')
    // Not deeper.
    expect(item('src').getAttribute('aria-expanded')).toBe('false')
  })

  it('moves to a row by typing its name', async () => {
    let now = 1_000_000
    const clock = vi.spyOn(Date, 'now').mockImplementation(() => now)
    const { user } = setup({ defaultExpanded: ['packages', 'src'] })
    await user.tab()
    await user.keyboard('r')
    expect(document.activeElement).toBe(item('README.md'))
    now += 1000
    await user.keyboard('b')
    expect(document.activeElement).toBe(item('button.tsx'))
    // Typed together, letters build one prefix.
    now += 1000
    await user.keyboard('ba')
    expect(document.activeElement).toBe(item('badge.tsx'))
    clock.mockRestore()
  })

  it('folding a folder with focus inside moves focus onto the folder', async () => {
    const { user } = setup({ defaultExpanded: ['packages', 'src'] })
    await user.click(screen.getByText('badge.tsx'))
    expect(document.activeElement).toBe(item('badge.tsx'))
    await user.click(item('packages').querySelector('[data-slot="tree-view-chevron"]')!)
    expect(item('packages').getAttribute('aria-expanded')).toBe('false')
    expect(document.activeElement).toBe(item('packages'))
    expect(item('packages').tabIndex).toBe(0)
  })

  describe('single selection', () => {
    it('selects on click, Space and Enter on a file, not on a disabled row', async () => {
      const onSelectedChange = vi.fn()
      const { user } = setup({ defaultExpanded: ['packages', 'src'], onSelectedChange })
      await user.click(screen.getByText('button.tsx'))
      expect(onSelectedChange).toHaveBeenLastCalledWith('button')
      expect(item('button.tsx').getAttribute('aria-selected')).toBe('true')
      expect(item('badge.tsx').getAttribute('aria-selected')).toBe('false')
      await user.keyboard('{ArrowDown} ')
      expect(item('badge.tsx').getAttribute('aria-selected')).toBe('true')
      await user.keyboard('{ArrowDown} ')
      expect(item('checkbox.tsx').getAttribute('aria-disabled')).toBe('true')
      expect(item('badge.tsx').getAttribute('aria-selected')).toBe('true')
      await user.keyboard('{ArrowDown}{Enter}')
      expect(onSelectedChange).toHaveBeenLastCalledWith('pkg')
    })

    it('is controlled by selected', async () => {
      function Controlled() {
        const [selected, setSelected] = React.useState<string | null>('readme')
        return (
          <>
            <TreeView aria-label="Files" items={ITEMS} selected={selected} onSelectedChange={setSelected} />
            <output>{selected ?? 'none'}</output>
          </>
        )
      }
      const { user } = renderWithSatin(<Controlled />)
      expect(item('README.md').getAttribute('aria-selected')).toBe('true')
      // Tab lands on the selected row.
      await user.tab()
      expect(document.activeElement).toBe(item('README.md'))
      await user.click(screen.getByText('satin-lab'))
      expect(screen.getByRole('status').textContent).toBe('lab')
    })

    it('a controlled tree only changes when the app says so', async () => {
      const onSelectedChange = vi.fn()
      const onExpandedChange = vi.fn()
      const { user } = setup({ selected: null, onSelectedChange, expanded: [], onExpandedChange })
      await user.click(screen.getByText('README.md'))
      expect(onSelectedChange).toHaveBeenCalledWith('readme')
      expect(item('README.md').getAttribute('aria-selected')).toBe('false')
      await user.keyboard('{Home}{ArrowRight}')
      expect(onExpandedChange).toHaveBeenCalledWith(['packages'])
      expect(item('packages').getAttribute('aria-expanded')).toBe('false')
    })
  })

  describe('onAction and double-click', () => {
    it('Enter and double-click call onAction, and never toggle the folder', async () => {
      const onAction = vi.fn()
      const onExpandedChange = vi.fn()
      const { user } = setup({ onAction, onExpandedChange })
      await user.dblClick(screen.getByText('packages'))
      expect(onAction).toHaveBeenCalledTimes(1)
      expect(onAction).toHaveBeenLastCalledWith('packages')
      expect(onExpandedChange).not.toHaveBeenCalled()
      expect(item('packages').getAttribute('aria-selected')).toBe('true')
      await user.keyboard('{End}{Enter}')
      expect(onAction).toHaveBeenLastCalledWith('readme')
    })

    it('without onAction, double-click opens or folds a folder once', async () => {
      const { user } = setup()
      await user.dblClick(screen.getByText('packages'))
      expect(item('packages').getAttribute('aria-expanded')).toBe('true')
      await user.dblClick(screen.getByText('packages'))
      expect(item('packages').getAttribute('aria-expanded')).toBe('false')
      await user.keyboard('{Enter}')
      expect(item('packages').getAttribute('aria-expanded')).toBe('true')
    })

    it('the chevron only opens and folds, once per double-click', async () => {
      const onAction = vi.fn()
      const onSelectedChange = vi.fn()
      const { user } = setup({ onAction, onSelectedChange })
      const chevron = item('packages').querySelector('[data-slot="tree-view-chevron"]')!
      await user.click(chevron)
      expect(item('packages').getAttribute('aria-expanded')).toBe('true')
      await user.dblClick(chevron)
      expect(item('packages').getAttribute('aria-expanded')).toBe('false')
      expect(onAction).not.toHaveBeenCalled()
      expect(onSelectedChange).not.toHaveBeenCalled()
    })

    it('a disabled row is not acted on', async () => {
      const onAction = vi.fn()
      const { user } = setup({ onAction, defaultExpanded: ['packages', 'src'] })
      await user.dblClick(screen.getByText('checkbox.tsx'))
      expect(onAction).not.toHaveBeenCalled()
    })
  })

  describe('multiple selection', () => {
    const multiple = (props: Partial<Extract<TreeViewProps, { selectionMode: 'multiple' }>> = {}) =>
      renderWithSatin(<TreeView aria-label="Sync" selectionMode="multiple" items={ITEMS} defaultExpanded={['packages', 'src']} {...props} />)

    it('checks rows on click and Space, with a drawn-only checkbox', async () => {
      const onSelectedChange = vi.fn()
      const { user } = multiple({ onSelectedChange })
      // Checked rows say so with aria-checked; aria-multiselectable is for aria-selected trees.
      expect(screen.getByRole('tree').getAttribute('aria-multiselectable')).toBeNull()
      expect(item('button.tsx').getAttribute('aria-checked')).toBe('false')
      expect(item('button.tsx').getAttribute('aria-selected')).toBeNull()
      const box = item('button.tsx').querySelector('[data-slot="checkbox"]') as HTMLElement
      expect(box.tabIndex).toBe(-1)
      expect(box.getAttribute('aria-hidden')).toBe('true')
      await user.click(screen.getByText('button.tsx'))
      expect(onSelectedChange).toHaveBeenLastCalledWith(['button'])
      expect(item('button.tsx').getAttribute('aria-checked')).toBe('true')
      expect(item('src').getAttribute('aria-checked')).toBe('mixed')
      expect(item('packages').getAttribute('aria-checked')).toBe('mixed')
      await user.keyboard('{ArrowDown} ')
      expect(onSelectedChange).toHaveBeenLastCalledWith(['button', 'badge'])
    })

    it('a folder checks and unchecks everything under it, skipping disabled rows', async () => {
      const onSelectedChange = vi.fn()
      const { user } = multiple({ onSelectedChange })
      await user.click(screen.getByText('src'))
      // The disabled row stays off, so src is partly checked.
      expect(onSelectedChange).toHaveBeenLastCalledWith(['button', 'badge'])
      expect(item('src').getAttribute('aria-checked')).toBe('mixed')
      await user.click(screen.getByText('package.json'))
      expect(item('packages').getAttribute('aria-checked')).toBe('mixed')
      // Every enabled row on: the folder's click turns them off.
      await user.click(screen.getByText('src'))
      expect(onSelectedChange).toHaveBeenLastCalledWith(['pkg'])
      await user.click(screen.getByText('satin-lab'))
      expect(onSelectedChange).toHaveBeenLastCalledWith(['pkg', 'lab', 'nav'])
      expect(item('satin-lab').getAttribute('aria-checked')).toBe('true')
    })

    it('a folder id passed in checks its rows; the value lists every checked id', async () => {
      const onSelectedChange = vi.fn()
      const { user } = multiple({ defaultSelected: ['packages'], onSelectedChange })
      expect(item('packages').getAttribute('aria-checked')).toBe('true')
      expect(item('checkbox.tsx').getAttribute('aria-checked')).toBe('true')
      await user.click(screen.getByText('badge.tsx'))
      expect(onSelectedChange).toHaveBeenLastCalledWith(['button', 'locked', 'pkg'])
      expect(item('packages').getAttribute('aria-checked')).toBe('mixed')
      expect(item('src').getAttribute('aria-checked')).toBe('mixed')
    })

    it('a double-click checks once and acts', async () => {
      const onAction = vi.fn()
      const onSelectedChange = vi.fn()
      const { user } = multiple({ onAction, onSelectedChange })
      await user.dblClick(screen.getByText('README.md'))
      expect(onSelectedChange).toHaveBeenCalledTimes(1)
      expect(item('README.md').getAttribute('aria-checked')).toBe('true')
      expect(onAction).toHaveBeenCalledWith('readme')
    })

    it('is controlled by selected', async () => {
      function Controlled() {
        const [selected, setSelected] = React.useState<string[]>(['nav'])
        return (
          <>
            <TreeView aria-label="Sync" selectionMode="multiple" items={ITEMS} selected={selected} onSelectedChange={setSelected} />
            <output>{selected.join(',')}</output>
          </>
        )
      }
      const { user } = renderWithSatin(<Controlled />)
      expect(item('satin-lab').getAttribute('aria-checked')).toBe('true')
      await user.click(screen.getByText('satin-lab'))
      expect(screen.getByRole('status').textContent).toBe('')
      expect(item('satin-lab').getAttribute('aria-checked')).toBe('false')
    })
  })

  it('names each row by its own label, whatever its id', () => {
    renderWithSatin(
      <TreeView
        aria-label="Files"
        items={[
          { id: 'a b', label: 'Spaced' },
          { id: 'a_b', label: 'Underscored' },
          { id: 'a\tb', label: 'Tabbed' },
        ]}
      />,
    )
    const ids = screen.getAllByRole('treeitem').map((li) => li.getAttribute('aria-labelledby'))
    expect(new Set(ids).size).toBe(3)
    expect(screen.getByRole('treeitem', { name: 'Spaced' })).toBeTruthy()
    expect(screen.getByRole('treeitem', { name: 'Underscored' })).toBeTruthy()
    expect(screen.getByRole('treeitem', { name: 'Tabbed' })).toBeTruthy()
  })

  it('draws the chevron at the icons’ weight and hovers as other Pro rows', () => {
    setup()
    const path = item('packages').querySelector('[data-slot="tree-view-chevron"] path')!
    expect(path.getAttribute('stroke-width')).toBe('1.875')
    expect(path.closest('svg')!.getAttribute('viewBox')).toBe('0 0 24 24')
    const row = item('packages').querySelector('[data-slot="tree-view-row"]')!
    expect(row.className).toContain('satin-hover:bg-bg-hover')
    expect(row.className).not.toMatch(/(^|\s)hover:/)
  })

  it('draws guides only when asked', () => {
    const { unmount } = setup({ defaultExpanded: ['packages'] })
    expect(item('packages').querySelector('span[aria-hidden].absolute')).toBeTruthy()
    unmount()
    setup({ defaultExpanded: ['packages'], guides: false })
    expect(item('packages').querySelector('span[aria-hidden].absolute')).toBeNull()
  })

  it('leads with the deepest open level’s guide and steps the ones behind it back', () => {
    setup({ defaultExpanded: ['packages', 'src', 'lab'] })
    const guide = (name: string) => item(name).querySelector('[data-slot="tree-view-guide"]')!
    expect(guide('packages').hasAttribute('data-deepest')).toBe(false)
    expect(guide('src').hasAttribute('data-deepest')).toBe(true)
    expect(guide('satin-lab').hasAttribute('data-deepest')).toBe(true)
  })

  it.each(['light', 'dark'] as const)('has no axe violations in %s, single', async (theme) => {
    renderWithSatin(<TreeView aria-label="Files" items={ITEMS} defaultExpanded={['packages', 'src']} defaultSelected="button" />, { theme })
    await expectNoAxeViolations()
  })

  it.each(['light', 'dark'] as const)('has no axe violations in %s, multiple (no nested interactive)', async (theme) => {
    renderWithSatin(
      <TreeView aria-label="Sync" selectionMode="multiple" items={ITEMS} defaultExpanded={['packages', 'src']} defaultSelected={['button']} />,
      { theme },
    )
    await expectNoAxeViolations()
  })
})

