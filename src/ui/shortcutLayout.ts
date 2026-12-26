type Offset = [number, number];

interface Row {
  first: number;
  last: number;
  top: number;
  bottom: number;
}

const center = (rect: DOMRect) => rect.left + rect.width / 2;

/** Hit testing always uses the original rows, even while neighbours are moving. */
export class ShortcutLayout {
  private readonly rows: Row[] = [];
  private readonly left: number;
  private readonly right: number;
  private readonly direction: number;
  private readonly offsets: Offset[];
  private target: number;

  constructor(
    private readonly items: HTMLElement[],
    private readonly rects: DOMRect[],
    private readonly from: number,
  ) {
    this.target = from;
    this.offsets = items.map(() => [0, 0]);
    this.left = Math.min(...rects.map(r => r.left));
    this.right = Math.max(...rects.map(r => r.right));
    this.direction = items[0].ownerDocument.defaultView?.getComputedStyle(items[0]).direction === "rtl" ? -1 : 1;
    rects.forEach((rect, i) => {
      const row = this.rows[this.rows.length - 1];
      if (!row || rect.top >= row.bottom) {
        this.rows.push({ first: i, last: i, top: rect.top, bottom: rect.bottom });
      } else {
        row.last = i;
        row.bottom = Math.max(row.bottom, rect.bottom);
      }
    });
  }

  move(dx: number, dy: number) {
    const source = this.rects[this.from];
    const x = center(source) + dx;
    const y = source.top + source.height / 2 + dy;
    let row = this.rows[0];
    for (let i = 1; i < this.rows.length; i++) {
      const next = this.rows[i];
      if (y < (row.bottom + next.top) / 2) break;
      row = next;
    }

    // In the original row use the same neighbour midpoints as the view tabs.
    // When crossing rows, enter the slot nearest to the dragged centre.
    let index = this.from;
    if (index < row.first || index > row.last) {
      index = row.first;
      for (let i = row.first + 1; i <= row.last; i++) {
        if (Math.abs(center(this.rects[i]) - x) < Math.abs(center(this.rects[index]) - x)) index = i;
      }
    } else {
      while (index < row.last && (x - center(this.rects[index + 1])) * this.direction > 0) index++;
      while (index > row.first && (x - center(this.rects[index - 1])) * this.direction < 0) index--;
    }
    if (this.target !== index) {
      this.measure(index);
      this.target = index;
    }
    const offsetX = Math.max(this.left - source.left, Math.min(dx, this.right - source.right));
    const offsetY = this.rows.length === 1 ? 0 : Math.max(
      this.rows[0].top - source.top,
      Math.min(dy, this.rows[this.rows.length - 1].bottom - source.bottom),
    );
    return { index, offsetX, offsetY, offsets: this.offsets };
  }

  private measure(to: number): void {
    if (to === this.from) {
      this.offsets.fill([0, 0]);
      return;
    }
    // Ask flexbox for the true landing positions of unequal cards. offsetLeft/Top
    // ignore in-flight translations. Restore order before paint without moving DOM.
    const positions = this.items.map(el => ({ x: el.offsetLeft, y: el.offsetTop, order: el.style.order }));
    const next = this.items.slice();
    next.splice(to, 0, next.splice(this.from, 1)[0]);
    next.forEach((el, i) => { el.style.order = String(i); });
    try {
      this.items.forEach((el, i) => {
        this.offsets[i] = [el.offsetLeft - positions[i].x, el.offsetTop - positions[i].y];
      });
    } finally {
      this.items.forEach((el, i) => { el.style.order = positions[i].order; });
    }
  }
}
