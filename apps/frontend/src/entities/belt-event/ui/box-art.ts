import type { EventType } from '@my-app/types';
import type { Palette } from '@/shared/lib/pixi/pixel-art';

export interface BoxArt {
    palette: Palette;
    rows: readonly string[];
}

const INK = '#1a1918';

const PAPER: Palette = {
    '#': INK, a: '#fcf5e0', b: '#ffffff', c: '#a39e91', d: '#433f39', e: '#dbd5c3', f: '#9a9280', g: '#817b6d',
};

const PAGE = [
    '###############',
    '#abbbbbbbbbbbc#',
    '#adddddddddddc#',
    '#adddddddddddc#',
    '#aeeeeeeeeeeec#',
    '#afffffegggggc#',
    '#afffffeeeeeec#',
    '#afffffegggggc#',
    '#afffffeeeeeec#',
    '#afffffegggggc#',
    '#aeeeeeeeeeeec#',
    '#ggggggggggggc#',
    '###############',
];

/** The boxes, redrawn pixel by pixel from docs/design.pdf. The shadow is added in the scene. */
export const BOX_ART: Record<EventType, BoxArt> = {
    edit: { palette: PAPER, rows: PAGE },
    big_edit: {
        palette: PAPER,
        rows: [...PAGE, '#ggggggggggggc#', '###############', '#ggggggggggggc#', '###############'],
    },
    new_article: {
        palette: { '#': INK, a: '#8bc686', b: '#a4e79e', c: '#5b8058', d: '#75a771', e: '#eaeeda', f: '#466543' },
        rows: [
            '###############',
            '#abbbbbbbbbbbc#',
            '#adddddddddddc#',
            '#addddeeeddddc#',
            '#addddeeeddddc#',
            '#addddeeeddddc#',
            '#adeeeeeeeeedc#',
            '#adeeeeeeeeedc#',
            '#adeeeeeeeeedc#',
            '#addddeeeddddc#',
            '#addddeeeddddc#',
            '#addddeeeddddc#',
            '#adddddddddddc#',
            '#ffffffffffffc#',
            '###############',
        ],
    },
    hot_topic: {
        palette: {
            '#': INK, a: '#af3b26', b: '#cc482f', c: '#71281a', d: '#93311f', e: '#f9bd45', f: '#f2942e', g: '#e77323',
            h: '#ffeb99', i: '#591c11',
        },
        rows: [
            '###############',
            '#abbbbbbbbbbbc#',
            '#adddddddddddc#',
            '#addddfeddfddc#',
            '#addddfegdfddc#',
            '#adddgfefgfddc#',
            '#adddgfefgfgdc#',
            '#addggfefggfdc#',
            '#addggfefggfdc#',
            '#addgfhhhfgfdc#',
            '#addgfhhhffgdc#',
            '#addffhhhfggdc#',
            '#addffhhhfggdc#',
            '#iiiiiiiiiiiic#',
            '###############',
        ],
    },
    ai_news: {
        palette: {
            p: '#c2b276', '#': INK, a: '#3a8580', b: '#2c6e69', c: '#1f4946', f: '#70ebd6', h: '#57bfad', j: '#183b39',
        },
        rows: [
            '...pp.pp.pp.pp...',
            '...pp.pp.pp.pp...',
            '..#############..',
            'pp#aaaaaaaaaac#pp',
            'pp#abbbbbbbbbc#pp',
            '..#ab#######bc#..',
            'pp#ab#fffhb#bc#pp',
            'pp#ab#fhhhb#bc#pp',
            '..#ab#fhhhb#bc#..',
            'pp#ab#hhhhb#bc#pp',
            'pp#ab#bbbbb#bc#pp',
            '..#ab#######bc#..',
            'pp#abbbbbbbbbc#pp',
            'pp#jjjjjjjjjjc#pp',
            '..#############..',
            '...pp.pp.pp.pp...',
            '...pp.pp.pp.pp...',
        ],
    },
    ai_release: {
        palette: { '#': INK, a: '#976317', b: '#ffc936', c: '#ffe53e', d: '#dba327', e: '#fffbdd', f: '#a67c1f', g: '#feefa9' },
        rows: [
            '#######aaa#######',
            '#bcccccaaacccccf#',
            '#bdddddaaadddddf#',
            '#bdeeddaaadddddf#',
            '#bdddddaaadddddf#',
            '#bdddddaaadddddf#',
            '#bddddgggggddddf#',
            'aaaaaagggggaaaaaa',
            'aaaaaagggggaaaaaa',
            'aaaaaagggggaaaaaa',
            '#bddddgggggddddf#',
            '#bdddddaaadddddf#',
            '#bdddddaaadddddf#',
            '#bdddddaaadddddf#',
            '#bdddddaaadddddf#',
            '#ffffffaaaffffff#',
            '#######aaa#######',
        ],
    },
    earthquake: {
        palette: { '#': INK, a: '#9a948c', b: '#b9b3aa', c: '#5b5650', d: '#7f7973', e: '#2b2826', f: '#46413c', g: '#98918a' },
        rows: [
            '###############',
            '#abbbbeebbbbbc#',
            '#adddddeedddgc#',
            '#addddddegdddc#',
            '#adddddeegdddc#',
            '#addddeegddddc#',
            '#adddeegeedddc#',
            '#adddegddeegdc#',
            '#adddeegdddegc#',
            '#addddeegddddc#',
            '#adddddeegdddc#',
            '#addgddeegdddc#',
            '#addddeegddddc#',
            '#ffffeeffffffc#',
            '###############',
        ],
    },
    rocket_launch: {
        palette: {
            '#': INK, b: '#2d3a68', c: '#1a2344', s: '#f4ecc8', w: '#f4f1e6', g: '#b9b6ab', r: '#cc482f', t: '#57bfad',
            y: '#ffe58a', o: '#f2942e', d: '#a67c1f', l: '#ffc936',
        },
        rows: [
            '#################',
            '#lllllllllllllld#',
            '#lbbbbbbrbbbsbbd#',
            '#lbsbbbrrrbbbbbd#',
            '#lbbbbrrrrrbbbbd#',
            '#lbbbbwwwwgbbsbd#',
            '#lbbbbwtttgbbbbd#',
            '#lbbsbwtttgbbbbd#',
            '#lbbbbwwwwgbbbbd#',
            '#lbbbbwwwwgbbbbd#',
            '#lbbbrwwwwgrbbsd#',
            '#lbbrrwwwwgrrbbd#',
            '#lbbrrrooorrrbbd#',
            '#lbsbbboyobbbbbd#',
            '#lcccccbybcccccd#',
            '#ldddddddddddddd#',
            '#################',
        ],
    },
};

/** Ten boxes from the packer. */
export const PACK_ART: BoxArt = {
    palette: { '#': INK, a: '#f0a864', b: '#b0804e', c: '#dfc085', d: '#c98f58', e: '#6b4a2c', f: '#ece4d0' },
    rows: [
        '#####################',
        '#aaaaaaacccccaaaaaae#',
        '#dbbbbbbcccccbbbbbbe#',
        '#dbbbbbbcccccbbbbbbe#',
        '#dbbbbbbcccccbbbbbbe#',
        '#dbbbbbbcccccbbbbbbe#',
        '#dbbbbbbcccccbbbbbbe#',
        '#ccccccccccccccccccc#',
        '#ccccccccccccccccccc#',
        '#ccccccccccccccccccc#',
        '#dbbbbbbcccccbbbbbbe#',
        '#dbbbbbbcccccbfffffe#',
        '#dbbbbbbcccccbf#f#fe#',
        '#dbbbbbbcccccbfffffe#',
        '#dbbbbbbcccccbfffffe#',
        '#eeeeeeecccccefffffe#',
        '#####################',
    ],
};
