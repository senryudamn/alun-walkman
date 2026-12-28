import type { CassetteSkinId } from '../types/music';

export interface CassetteSkin {
  id: CassetteSkinId;
  name: string;
  shellBg: string;
  shellEdge: string;
  labelBg: string;
  labelInk: string;
  stripeA: string;
  stripeB: string;
  spineBg: string;
  spineInk: string;
  spinePattern: 'diagonal' | 'blocks' | 'checker' | 'brush' | 'clean' | 'hazard';
  grade: string;
}

export const CASSETTE_SKINS: CassetteSkin[] = [
  {
    id: 'walkman-a60',
    name: 'A/60 Chrome',
    shellBg: '#23272E',
    shellEdge: '#3C434F',
    labelBg: '#ECEAE4',
    labelInk: '#1A1C20',
    stripeA: '#6E8FBF',
    stripeB: '#E28FB1',
    spineBg: '#23272E',
    spineInk: '#F2EFE9',
    spinePattern: 'diagonal',
    grade: 'A/60',
  },
  {
    id: 'midnight-navy',
    name: 'Midnight Navy',
    shellBg: '#1D2D48',
    shellEdge: '#324B74',
    labelBg: '#F4DFC8',
    labelInk: '#162033',
    stripeA: '#D86A3B',
    stripeB: '#5DA69D',
    spineBg: '#1D2D48',
    spineInk: '#F7EFE6',
    spinePattern: 'blocks',
    grade: 'C-90',
  },
  {
    id: 'kraft-paper',
    name: 'Kraft Cream',
    shellBg: '#EBE4D5',
    shellEdge: '#C7BDA9',
    labelBg: '#FAF7F0',
    labelInk: '#25211D',
    stripeA: '#B84C22',
    stripeB: '#4A6E82',
    spineBg: '#EFEAE0',
    spineInk: '#1D1B18',
    spinePattern: 'clean',
    grade: 'C-45',
  },
  {
    id: 'cherry-bomb',
    name: 'Cherry Studio',
    shellBg: '#B82328',
    shellEdge: '#7C1519',
    labelBg: '#1B1A1D',
    labelInk: '#F5F0EA',
    stripeA: '#F2EFE9',
    stripeB: '#E34E52',
    spineBg: '#D43F44',
    spineInk: '#FAF7F2',
    spinePattern: 'checker',
    grade: 'HX-60',
  },
  {
    id: 'bubblegum',
    name: 'Pop Pink',
    shellBg: '#DF5D9A',
    shellEdge: '#A33C6C',
    labelBg: '#FFF7FA',
    labelInk: '#261722',
    stripeA: '#54C2C7',
    stripeB: '#FFD166',
    spineBg: '#E66AA4',
    spineInk: '#1F151A',
    spinePattern: 'brush',
    grade: 'POP-60',
  },
  {
    id: 'sky-mint',
    name: 'Sky Pastel',
    shellBg: '#9BD5E8',
    shellEdge: '#66A7BC',
    labelBg: '#F9FBFD',
    labelInk: '#1B2D36',
    stripeA: '#E88EB2',
    stripeB: '#284B63',
    spineBg: '#8CCBE0',
    spineInk: '#13242C',
    spinePattern: 'diagonal',
    grade: 'AIR-90',
  },
  {
    id: 'mustard-tape',
    name: 'Mustard Go',
    shellBg: '#D7A32A',
    shellEdge: '#9E7316',
    labelBg: '#1F2329',
    labelInk: '#F8F3E8',
    stripeA: '#3AA68D',
    stripeB: '#E0533C',
    spineBg: '#D7A32A',
    spineInk: '#181A1D',
    spinePattern: 'hazard',
    grade: 'GO-60',
  },
  {
    id: 'craftsman-red',
    name: 'Boxpark Black',
    shellBg: '#1B1C20',
    shellEdge: '#373A42',
    labelBg: '#D44242',
    labelInk: '#FAF6F0',
    stripeA: '#F2EFE9',
    stripeB: '#D86A3B',
    spineBg: '#1C1D22',
    spineInk: '#F2EFE9',
    spinePattern: 'blocks',
    grade: 'PRO-90',
  },
];

export const SKIN_ORDER: CassetteSkinId[] = CASSETTE_SKINS.map((s) => s.id);

export function getCassetteSkin(id?: CassetteSkinId, fallbackIdx = 0): CassetteSkin {
  if (id) {
    const found = CASSETTE_SKINS.find((s) => s.id === id);
    if (found) return found;
  }
  return CASSETTE_SKINS[Math.abs(fallbackIdx) % CASSETTE_SKINS.length];
}
