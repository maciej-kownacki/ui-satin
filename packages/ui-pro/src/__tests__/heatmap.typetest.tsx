/* Type test, never run: Heatmap's two variants, their props, shapes and lens, formatting, thresholds, its labels and its ref. */
import * as React from 'react'
import { SatinLabels } from '@uisatin/ui/labels'
import { Heatmap, heatmapLabels, heatmapLevel, type HeatmapDatum, type HeatmapLevel, type HeatmapProps } from '../components/heatmap'

const data: HeatmapDatum[] = [
  { date: '2026-11-19', value: 14 },
  { date: new Date(2026, 11, 13), value: 3 },
]
const ref = React.createRef<HTMLDivElement>()

export function Calendar() {
  return (
    <Heatmap
      ref={ref}
      data={data}
      now={new Date(2026, 11, 13)}
      start="2026-01-01"
      end={new Date(2026, 11, 31)}
      weekStart={0}
      label={(n: number) => (n === 1 ? 'update' : 'updates')}
      formatValue={(value: number, date?: Date) => `${value} on ${date?.getDate()}`}
      thresholds={[1, 5, 10, 20]}
      legend={false}
      shape="square"
      lens={false}
      aria-label="Updates by day"
      className="w-full"
    />
  )
}

export function Matrix() {
  return (
    <Heatmap
      variant="matrix"
      values={[
        [1, 2],
        [3, 4],
      ]}
      rows={['Mon', 'Tue']}
      columns={['9 AM', '10 AM']}
      columnLabelStep={1}
      shape="dot"
      lens
      label="runs"
      aria-labelledby="runs-title"
    />
  )
}

export function Translated() {
  return (
    <SatinLabels labels={{ heatmapUnit: (n: number) => (n === 1 ? 'zmiana' : 'zmian'), heatmapDay: (amount: string, date: string) => `${date}: ${amount}` }}>
      <Heatmap data={data} />
    </SatinLabels>
  )
}

export const level: HeatmapLevel = heatmapLevel(3, 10)
export const labelSet: string = heatmapLabels.heatmapLess

// @ts-expect-error a calendar needs data
export const missingData = <Heatmap />

// @ts-expect-error a matrix needs values
export const missingValues = <Heatmap variant="matrix" />

// @ts-expect-error variant is calendar or matrix
export const badVariant: HeatmapProps['variant'] = 'bars'

// @ts-expect-error thresholds are four numbers
export const badThresholds = <Heatmap data={data} thresholds={[1, 2]} />

// @ts-expect-error weekStart is a weekday, 0 to 6
export const badWeekStart = <Heatmap data={data} weekStart={7} />

// @ts-expect-error shape is square or dot
export const badShape = <Heatmap data={data} shape="ring" />
