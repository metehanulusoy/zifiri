import { addBuilding, addProp, fillGround, road } from './builder.ts';
import { createWorld, Edge, Ground, setEdge, Side, type World } from './grid.ts';

/** The street from the cover picture: scenery of the title screen, and the test piece for the renderer. */
export function targetStreet(): World {
  const w = createWorld(7);
  fillGround(w, 0, 0, 256, 256, Ground.Grass);
  road(w, 40, 142, 200, true);
  road(w, 147, 60, 160, false);
  // Fire station with its yard.
  const st = addBuilding(w, {
    kind: 'station',
    region: 0,
    x: 125,
    y: 121,
    w: 12,
    l: 8,
    wall: 'brick',
    trim: 'bone',
    inner: 'ash',
    frame: 'bone',
    pattern: 'brick',
    roof: 'flat',
    roofColor: 'slate',
    height: 32,
    floor: Ground.Concrete,
    signs: [{ text: 'İTFAİYE', side: Side.S, from: 3, width: 6, back: 'brick2', ink: 'cream', lit: true }],
    openings: [
      { side: Side.S, at: 1, kind: Edge.Garage },
      { side: Side.S, at: 2, kind: Edge.Garage },
      { side: Side.S, at: 3, kind: Edge.Garage },
      { side: Side.S, at: 5, kind: Edge.Garage },
      { side: Side.S, at: 6, kind: Edge.Garage },
      { side: Side.S, at: 7, kind: Edge.Garage },
      { side: Side.S, at: 9, kind: Edge.Door },
      { side: Side.S, at: 10, kind: Edge.Window },
      { side: Side.W, at: 2, kind: Edge.Window },
      { side: Side.W, at: 5, kind: Edge.Window },
      { side: Side.E, at: 3, kind: Edge.Window },
    ],
  });
  st.lit = true;
  fillGround(w, 125, 129, 19, 10, Ground.Yard);
  for (let x = 125; x < 144; x++) if (x < 131 || x > 133) setEdge(w, x, 139, Side.N, Edge.Fence);
  for (let y = 129; y < 139; y++) setEdge(w, 125, y, Side.W, Edge.Fence);
  for (let y = 129; y < 139; y++) setEdge(w, 144, y, Side.W, y > 133 ? Edge.StoneWall : Edge.Fence);
  addProp(w, 'acUnit', 133 * 16, 124 * 16, 0, 0, 32);
  addProp(w, 'crates', 138.4 * 16, 130.2 * 16, 0, 0);
  addProp(w, 'bin', 142.6 * 16, 130.5 * 16, 0, 0);
  // Shops across the road.
  const shop = (
    x: number,
    y: number,
    text: string,
    wall: 'cream' | 'coral',
    back: 'signblue' | 'signgreen',
    aw: 'red' | 'signgreen',
  ): void => {
    addBuilding(w, {
      kind: 'grocery',
      region: 1,
      x,
      y,
      w: 9,
      l: 7,
      wall,
      trim: 'snow',
      frame: 'bone',
      roof: 'flat',
      roofColor: 'roof',
      height: 30,
      floor: Ground.Tiles,
      signs: [{ text, side: Side.S, from: 1, width: 5, back, ink: 'snow', lit: false }],
      awnings: [{ side: Side.S, from: 0, width: 7, color: aw }],
      openings: [
        ...[0, 1, 2, 3, 4].map(at => ({ side: Side.S, at, kind: Edge.Shop })),
        { side: Side.S, at: 6, kind: Edge.DoorOpen },
        { side: Side.W, at: 2, kind: Edge.Boarded },
        { side: Side.W, at: 4, kind: Edge.Boarded },
      ],
    });
    addProp(w, 'acUnit', (x + 6) * 16, (y + 2) * 16, 0, 1, 30);
  };
  shop(154, 122, 'BAKKAL', 'cream', 'signblue', 'red');
  shop(168, 122, 'FIRIN', 'coral', 'signgreen', 'signgreen');
  const house = (
    x: number,
    y: number,
    ww: number,
    l: number,
    wall: 'peach' | 'rose' | 'mint' | 'bone',
    roof: 'gableX' | 'gableY',
    color: 'tile' | 'slate' | 'tile2',
  ): void => {
    const b = addBuilding(w, {
      kind: 'house',
      region: 2,
      x,
      y,
      w: ww,
      l,
      wall,
      trim: 'bone',
      frame: 'bone',
      roof,
      roofColor: color,
      height: 30,
      openings: [
        { side: Side.S, at: 1, kind: Edge.Window },
        { side: Side.S, at: 3, kind: Edge.Window },
        { side: Side.S, at: ww - 2, kind: Edge.Door },
        { side: Side.W, at: 1, kind: Edge.Window },
        { side: Side.W, at: l - 2, kind: Edge.Window },
        { side: Side.E, at: 2, kind: Edge.Window },
        { side: Side.N, at: 2, kind: Edge.Window },
      ],
    });
    addProp(w, 'chimney', (x + ww * 0.7) * 16, (y + l * 0.35) * 16, 0, 0, b.height + 12);
  };
  house(154, 148, 9, 6, 'peach', 'gableX', 'tile');
  house(168, 148, 7, 7, 'rose', 'gableY', 'slate');
  house(126, 149, 8, 6, 'mint', 'gableX', 'tile2');
  house(110, 122, 7, 7, 'bone', 'gableY', 'tile2');
  house(109, 135, 8, 6, 'rose', 'gableX', 'slate');
  // Trees, traffic and street furniture.
  const pines = [
    [121, 118],
    [119, 121],
    [122, 124],
    [139, 117],
    [142, 119],
    [144, 116],
    [119, 131],
    [121, 134],
    [165, 119],
    [178, 128],
    [150, 158],
    [166, 146],
    [151, 147],
    [120, 140],
    [136, 152],
    [139, 150],
  ];
  pines.forEach(([x, y], i) => addProp(w, 'pine', x * 16 + 4, y * 16 + 4, 0, i));
  addProp(w, 'car', 152 * 16, 143 * 16, 0, 0);
  addProp(w, 'car', 149 * 16, 133 * 16, 1, 1);
  addProp(w, 'car', 158 * 16, 145 * 16, 1, 2);
  addProp(w, 'minibus', 141 * 16, 144.6 * 16, 0, 0);
  addProp(w, 'truckWreck', 156 * 16, 142.8 * 16, 0, 0);
  addProp(w, 'crates', 164.5 * 16, 128 * 16, 0, 1);
  addProp(w, 'bin', 166 * 16, 130 * 16, 0, 0);
  addProp(w, 'lampPost', 146 * 16 + 8, 141 * 16 + 8, 2, 0);
  addProp(w, 'lampPost', 163 * 16, 141 * 16 + 8, 3, 0);
  return w;
}
