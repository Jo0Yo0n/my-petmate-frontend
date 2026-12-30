import {
  isPainted,
  paint,
  PERIODS,
  type TimeSlot,
} from '@/domain/guardian/timeSlots';

export type Point = { x: number; y: number };
export type GridLayout = {
  /** 왼쪽 요일 이름 칸의 폭 */
  labelWidth: number;
  width: number;
  rows: readonly { y: number; height: number }[];
};
export type Cell = { row: number; column: number };

// 가장 작은 칸(44)보다 촘촘하게 짚어 칸을 건너뛰지 않는다.
const STEP = 12;

function cellAt(layout: GridLayout, { x, y }: Point): Cell | undefined {
  const cellWidth = (layout.width - layout.labelWidth) / PERIODS.length;
  const column = Math.floor((x - layout.labelWidth) / cellWidth);
  const row = layout.rows.findIndex(
    (candidate) => y >= candidate.y && y < candidate.y + candidate.height,
  );
  if (row < 0 || column < 0 || column >= PERIODS.length) return undefined;
  return { row, column };
}

/** 앞 점에서 지금 점까지 지나간 칸. 손가락이 빨라 점 사이가 멀어도 빠짐없이 돌려준다. */
export function cellsAlong(layout: GridLayout, from: Point, to: Point): Cell[] {
  const steps = Math.max(
    1,
    Math.ceil(Math.hypot(to.x - from.x, to.y - from.y) / STEP),
  );
  const cells: Cell[] = [];
  for (let step = 0; step <= steps; step += 1) {
    const ratio = step / steps;
    const cell = cellAt(layout, {
      x: from.x + (to.x - from.x) * ratio,
      y: from.y + (to.y - from.y) * ratio,
    });
    const last = cells.at(-1);
    if (cell && (cell.row !== last?.row || cell.column !== last?.column))
      cells.push(cell);
  }
  return cells;
}

/** 한 번 끄는 동안의 상태 */
export type Painting = {
  slots: TimeSlot[];
  last: Point;
  /** 처음 닿은 칸이 정한다. 손을 뗄 때까지 고르기만 하거나 풀기만 한다. */
  on?: boolean;
  /** 이미 지나간 칸. 다시 지나가도 바꾸지 않는다. */
  done: readonly string[];
};

/** 손가락이 point까지 움직였을 때의 다음 상태 */
export function paintTo(
  painting: Painting,
  rows: readonly (readonly number[])[],
  layout: GridLayout,
  point: Point,
): Painting {
  let { slots, on } = painting;
  const done = [...painting.done];
  for (const { row, column } of cellsAlong(layout, painting.last, point)) {
    const key = `${row}-${column}`;
    if (done.includes(key)) continue;
    done.push(key);
    const period = PERIODS[column].key;
    on ??= !isPainted(slots, rows[row], period);
    slots = paint(slots, rows[row], period, on);
  }
  return { slots, on, done, last: point };
}
