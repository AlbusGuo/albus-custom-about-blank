type Bounds = Pick<DOMRect, "left" | "right" | "top" | "bottom">;
const MARGIN = 10;
const GAP = 11;
const INSET = 9;
const MIN_CELL = 85;
const CELL = 92;
const MAX_COLUMNS = 8;
// Allow two lines of label text and the pager before choosing a second row.
const ROW_HEIGHT = 96;
const PAGER_HEIGHT = 24;
const MIN_HEIGHT = 110;

export function measureShelf(
  card: Bounds,
  clip: Bounds | undefined,
  pane: Bounds | undefined,
  windowWidth: number,
  windowHeight: number,
  count: number,
) {
  const left = Math.max(0, pane?.left ?? 0);
  const top = Math.max(0, pane?.top ?? 0);
  const right = Math.min(windowWidth, pane?.right ?? windowWidth);
  const bottom = Math.min(windowHeight, pane?.bottom ?? windowHeight);
  const start = Math.max(left, clip?.left ?? left, card.left);
  const end = Math.min(right, clip?.right ?? right, card.right);
  const first = Math.max(top, clip?.top ?? top, card.top);
  const last = Math.min(bottom, clip?.bottom ?? bottom, card.bottom);
  if (!count || start >= end || first >= last) return null;

  // A very small split may not leave enough room for even one row. Use the
  // surrounding window in that case, never resize or scroll the underlying leaf.
  const narrow = right - left < MIN_CELL + 2 * (INSET + MARGIN);
  const minX = (narrow ? 0 : left) + MARGIN;
  const maxX = (narrow ? windowWidth : right) - MARGIN;
  const tight = Math.max(bottom - last, first - top) < MIN_HEIGHT + MARGIN + GAP;
  const minY = (tight ? 0 : top) + MARGIN;
  const maxY = (tight ? windowHeight : bottom) - MARGIN;
  const below = maxY - last - GAP;
  const above = first - GAP - minY;
  const available = maxX - minX;
  if (available <= 2 * INSET || maxY <= minY) return null;

  // Balance the rows so e.g. nine members form 5 + 4 instead of 8 + 1.
  const capacity = Math.max(1, Math.min(MAX_COLUMNS, Math.floor((available - INSET * 2) / MIN_CELL)));
  const twoRows = ROW_HEIGHT * 2 + INSET * 2 + (count > capacity * 2 ? PAGER_HEIGHT : 0);
  const rows = count > capacity && Math.max(above, below) >= twoRows ? 2 : 1;
  const columns = Math.min(capacity, Math.ceil(count / rows));
  const width = Math.min(available, columns * CELL + INSET * 2);
  const center = (start + end) / 2;
  const x = Math.max(minX, Math.min(Math.round(center - width / 2), maxX - width));
  const edge = Math.min(18, width / 2);
  const pointer = Math.max(edge, Math.min(center - x, width - edge));
  return { x, width, pointer, columns, pageSize: columns * rows, above, below, minY, maxY };
}

export type ShelfLayout = NonNullable<ReturnType<typeof measureShelf>>;

export function placeShelf(layout: ShelfLayout, contentHeight: number) {
  const { above, below, minY, maxY } = layout;
  const up = below < contentHeight && above > below;
  const maxHeight = Math.min(maxY - minY, Math.max(MIN_HEIGHT, up ? above : below));
  const height = Math.min(contentHeight, maxHeight);
  const desired = up ? minY + above - height : maxY - below;
  const y = Math.max(minY, Math.min(desired, maxY - height));
  return { up, maxHeight, y };
}
