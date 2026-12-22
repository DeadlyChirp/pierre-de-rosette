const SIDE = 100;
const PAPER = '#f7faf1';
const EMPTY = '#cfdcc9';
const RIGHT = '#8fa98b';
const WRONG = '#bf1722';
const INK = '#1b2119';

export type Cell = 'empty' | 'right' | 'wrong';

/** One hundred by one hundred squares on a canvas, sharp at any pixel density. */
export class Field {
  private readonly cells: Cell[] = Array.from({ length: SIDE * SIDE }, () => 'empty');
  private readonly pen: CanvasRenderingContext2D;
  private readonly canvas: HTMLCanvasElement;
  private unit = 6;
  private selected: number;

  constructor(canvas: HTMLCanvasElement, selected: number, onSelect: (index: number) => void) {
    this.canvas = canvas;
    this.pen = canvas.getContext('2d')!;
    this.selected = selected;
    const choose = (index: number) => {
      this.select(index);
      onSelect(index);
    };
    canvas.addEventListener('click', (event) => {
      const box = canvas.getBoundingClientRect();
      const at = (offset: number, size: number) => Math.min(SIDE - 1, Math.max(0, Math.floor((offset / size) * SIDE)));
      choose(at(event.clientY - box.top, box.height) * SIDE + at(event.clientX - box.left, box.width));
    });
    canvas.addEventListener('keydown', (event) => {
      const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -SIDE, ArrowDown: SIDE }[event.key];
      if (step === undefined) return;
      event.preventDefault();
      choose(Math.min(SIDE * SIDE - 1, Math.max(0, this.selected + step)));
    });
    new ResizeObserver(() => this.fit()).observe(canvas.parentElement!);
    this.fit();
  }

  set(index: number, cell: Cell): void {
    this.cells[index] = cell;
    this.paint(index);
    if (Math.abs(index - this.selected) < 2 * SIDE + 2) this.ring();
  }
  clear(): void {
    this.cells.fill('empty');
    this.repaint();
  }
  select(index: number): void {
    this.selected = index;
    this.repaint();
  }

  private fit(): void {
    const width = this.canvas.parentElement!.clientWidth;
    const unit = Math.max(1, Math.floor((width * devicePixelRatio) / SIDE));
    if (unit === this.unit && this.canvas.width === unit * SIDE && this.canvas.style.width) return;
    this.unit = unit;
    this.canvas.width = this.canvas.height = unit * SIDE;
    this.canvas.style.width = `${(unit * SIDE) / devicePixelRatio}px`;
    this.repaint();
  }
  private repaint(): void {
    this.pen.fillStyle = PAPER;
    this.pen.fillRect(0, 0, this.canvas.width, this.canvas.height);
    for (let i = 0; i < this.cells.length; i++) this.paint(i);
    this.ring();
  }
  private paint(index: number): void {
    const cell = this.cells[index];
    const gap = this.unit > 3 ? 1 : 0;
    this.pen.fillStyle = cell === 'wrong' ? WRONG : cell === 'right' ? RIGHT : EMPTY;
    this.pen.fillRect((index % SIDE) * this.unit, Math.floor(index / SIDE) * this.unit, this.unit - gap, this.unit - gap);
  }
  /** Circles the salary whose two payslips are shown. */
  private ring(): void {
    const { pen, unit } = this;
    const x = ((this.selected % SIDE) + 0.5) * unit;
    const y = (Math.floor(this.selected / SIDE) + 0.5) * unit;
    for (const [style, width] of [[PAPER, 1.1], [INK, 0.5]] as const) {
      pen.beginPath();
      pen.arc(x, y, unit * 1.9, 0, Math.PI * 2);
      pen.strokeStyle = style;
      pen.lineWidth = Math.max(1.5, unit * width);
      pen.stroke();
    }
  }
}
