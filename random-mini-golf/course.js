// Random Mini Golf: hole layouts and the course geometry shared by the physics, the 3D view and the party server.
// Each map row is a list of two-character tiles: a type, then a height level (0 to 9).
//   .  grass      S  start      H  cup        :  sand        ~  water
//   n e s w  ramp that rises one level towards north (-z), east (+x), south (+z) or west (-x)
//   #  solid block          o  bumper post
//   x X  windmill turning clockwise / anticlockwise     m M  sliding block moving along x / z
//   > < ^ v  boost pad pushing east / west / north / south      two spaces: nothing
//   i  ice (hardly slows the ball)      u  spring that throws the ball up      A B  a pair of linked portals
export const LEVEL = 0.35;
export const R = 0.08, CUP_R = 0.14, WT = 0.04, WALL_H = 0.2, BASE_Y = -0.45;
export const SPIN_L = 0.7, BAR_T = 0.04, HUB_R = 0.07, BUMP_R = 0.15;
export const SLIDE_A = 0.75, SLIDE_HX = 0.45, SLIDE_HZ = 0.11;

export const THEMES = [
  { sky: ['#7cc7ff', '#e4f5ff'], fog: '#d6eeff', grass: ['#5fcf6a', '#56c262'], ground: '#3f9a4c', wall: '#fbf7ee', rim: '#ff7a59', sun: '#fff3dc', hemi: ['#dff1ff', '#4f7d3a'] },
  { sky: ['#ffb168', '#ffe6bf'], fog: '#ffe1bd', grass: ['#7fcf55', '#74c24c'], ground: '#5a9a3c', wall: '#fff6e6', rim: '#e8574a', sun: '#ffd9a8', hemi: ['#ffe2c0', '#5b6b33'] },
  { sky: ['#4a3b8f', '#e08fb6'], fog: '#c98bb6', grass: ['#3fb889', '#37aa7d'], ground: '#2c6e5b', wall: '#f3ecff', rim: '#ffb347', sun: '#ffc8d8', hemi: ['#d7c6ff', '#2f3f52'] },
  { sky: ['#2f9bff', '#cdeeff'], fog: '#cfeeff', grass: ['#4fd25e', '#45c454'], ground: '#2aa6e8', wall: '#fbf4e6', rim: '#ff8c42', sun: '#fff6e0', hemi: ['#e6f6ff', '#3f8a7a'], sea: true },
  { sky: ['#8fc4ef', '#f3fbff'], fog: '#e9f5ff', grass: ['#e4f1fb', '#d6e8f6'], ground: '#c9deee', wall: '#ffffff', rim: '#3f8fe0', sun: '#fff8ee', hemi: ['#eef8ff', '#7f9fbf'], snow: true },
  { sky: ['#ff9ad5', '#ffe9f6'], fog: '#ffdff1', grass: ['#ffc4e1', '#ffb4d8'], ground: '#f58fc4', wall: '#fff7fb', rim: '#7b5cff', sun: '#fff2f8', hemi: ['#fff0fa', '#c06aa0'], candy: true },
  { sky: ['#070a24', '#2c1b5e'], fog: '#1c1546', grass: ['#5b6bd8', '#4f5ec9'], ground: '#2a2360', wall: '#dfe4ff', rim: '#37e6d0', sun: '#dfe6ff', hemi: ['#b9c4ff', '#3b2f7a'], space: true }
];

export const HOLES = [
  { name: 'Warm Up', par: 2, theme: 0, map: [
    '.0.0.0',
    '.0H0.0',
    '.0.0.0',
    '.0.0.0',
    '.0.0.0',
    '.0.0.0',
    '.0S0.0',
    '.0.0.0'] },
  { name: 'Dogleg', par: 3, theme: 0, map: [
    '.0.0.0.0.0.0.0',
    '.0.0.0.0.0H0.0',
    '.0.0.0.0.0.0.0',
    '.0.0.0',
    '.0.0.0',
    '.0.0.0',
    '.0S0.0',
    '.0.0.0'] },
  { name: 'Up and Over', par: 3, theme: 0, map: [
    '.1.1.1.1.1',
    '.1.1H1.1.1',
    '.1.1.1.1.1',
    '  n0n0n0',
    '  .0.0.0',
    '  .0.0.0',
    '  .0S0.0',
    '  .0.0.0'] },
  { name: 'Windmill', par: 3, theme: 1, map: [
    '.0.0.0.0.0',
    '.0.0H0.0.0',
    '.0.0.0.0.0',
    '#0.0.0.0#0',
    '#0.0x0.0#0',
    '#0.0.0.0#0',
    '.0.0.0.0.0',
    '.0.0S0.0.0',
    '.0.0.0.0.0'] },
  { name: 'Sand and Water', par: 3, theme: 3, map: [
    '.0.0.0.0.0.0',
    '.0.0.0.0H0.0',
    '.0:0:0.0.0.0',
    '.0.0~0~0.0.0',
    '.0.0~0~0.0.0',
    '.0.0.0.0:0:0',
    '.0S0.0.0.0.0',
    '.0.0.0.0.0.0'] },
  { name: 'Pinball', par: 3, theme: 1, map: [
    '.0.0.0.0.0.0.0',
    '.0.0.0H0.0.0.0',
    '.0.0o0.0o0.0.0',
    '.0o0.0o0.0o0.0',
    '.0.0o0.0o0.0.0',
    '.0.0.0.0.0.0.0',
    '.0.0.0S0.0.0.0'] },
  { name: 'Sliding Doors', par: 3, theme: 2, map: [
    '.0.0.0.0.0',
    '.0.0H0.0.0',
    '.0.0.0.0.0',
    '.0.0m0.0.0',
    '.0.0.0.0.0',
    '.0.0.0.0.0',
    '.0.0.0.0.0',
    '.0.0m0.0.0',
    '.0.0.0.0.0',
    '.0.0S0.0.0'] },
  { name: 'Switchback', par: 3, theme: 2, map: [
    '.1.1.1.1.1.1',
    '.1H1.1.1.1.1',
    '.1.1.1.1.1.1',
    '#0#0#0#0n0n0',
    '.0.0.0.0.0.0',
    '.0S0.0>0>0.0',
    '.0.0.0.0.0.0'] },
  { name: 'Grand Finale', par: 4, theme: 2, map: [
    '.1.1.1.1.1.1.1',
    '.1.1.1.1.1H1.1',
    '.1.1o1.1.1.1.1',
    '.1.1.1.1.1.1.1',
    'n0n0n0#0#0#0#0',
    '.0.0.0.0.0.0.0',
    '.0.0.0.0.0.0.0',
    '.0.0.0x0.0.0.0',
    '.0.0.0.0.0.0.0',
    '~0~0.0.0.0.0.0',
    '~0~0.0.0.0S0.0',
    '~0~0.0.0.0.0.0'] },
  { name: 'Zigzag', par: 3, theme: 0, map: [
    '.0.0.0.0.0.0',
    '.0H0.0.0.0.0',
    '.0.0.0.0.0.0',
    '#0#0#0#0.0.0',
    '.0.0.0.0.0.0',
    '.0.0.0.0.0.0',
    '.0.0#0#0#0#0',
    '.0.0.0.0.0.0',
    '.0S0.0.0.0.0'] },
  { name: 'Twin Windmills', par: 3, theme: 1, map: [
    '.0.0.0.0.0',
    '.0.0H0.0.0',
    '.0.0.0.0.0',
    '.0.0.0.0.0',
    '.0x0.0.0.0',
    '.0.0.0.0.0',
    '.0.0.0X0.0',
    '.0.0.0.0.0',
    '.0.0.0.0.0',
    '.0.0S0.0.0'] },
  { name: 'Island Hop', par: 3, theme: 3, map: [
    '.0.0.0.0.0',
    '.0.0H0.0.0',
    '.0.0.0.0.0',
    '~0~0.0~0~0',
    '~0~0.0~0~0',
    '.0.0.0.0.0',
    '.0.0S0.0.0',
    '.0.0.0.0.0'] },
  { name: 'Long Drive', par: 4, theme: 3, map: [
    '.0.0.0.0.0.0.0.0',
    '.0H0.0.0.0.0.0.0',
    '.0.0.0~0~0.0.0.0',
    '.0.0.0~0~0.0.0.0',
    '#0#0#0#0#0#0.0.0',
    '.0.0.0.0.0.0.0.0',
    '.0.0.0.0.0.0.0.0',
    '.0.0#0#0#0#0#0#0',
    '.0.0.0.0.0.0.0.0',
    '.0S0.0.0.0.0.0.0'] },
  { name: 'Down and Up', par: 3, theme: 0, map: [
    '.1.1.1.1.1',
    '.1.1H1.1.1',
    '.1.1.1.1.1',
    '#1n0n0n0#1',
    '#0.0.0.0#0',
    '#0.0o0.0#0',
    '#1s0s0s0#1',
    '.1.1.1.1.1',
    '.1.1S1.1.1',
    '.1.1.1.1.1'] },
  { name: 'Staircase', par: 3, theme: 1, map: [
    '.2.2.2',
    '.2H2.2',
    '.2.2.2',
    'n1n1n1',
    '.1.1.1',
    '.1o1.1',
    'n0n0n0',
    '.0.0.0',
    '.0S0.0'] },
  { name: 'Pinwheel Plaza', par: 3, theme: 2, map: [
    '.0.0.0.0.0.0.0',
    '.0.0.0.0.0H0.0',
    '.0o0.0.0.0.0.0',
    '.0.0.0.0.0.0.0',
    '.0.0.0x0.0.0.0',
    '.0.0.0.0.0.0.0',
    '.0.0.0.0.0o0.0',
    '.0S0.0.0.0.0.0'] },
  { name: 'Gatekeepers', par: 3, theme: 2, map: [
    '.0.0.0.0.0.0.0',
    '.0.0.0H0.0.0.0',
    '.0.0.0.0.0.0.0',
    '.0.0.0m0.0.0.0',
    '.0.0.0.0.0.0.0',
    '.0.0.0m0.0.0.0',
    '.0.0.0.0.0.0.0',
    '.0.0.0S0.0.0.0'] },
  { name: 'Sandy Shores', par: 3, theme: 3, map: [
    '.0.0.0.0.0.0.0',
    '.0.0.0.0.0H0.0',
    '.0:0:0.0~0.0.0',
    '.0:0.0.0~0.0.0',
    '.0.0.0.0~0:0.0',
    '.0.0~0.0.0:0.0',
    '.0S0~0.0.0.0.0',
    '.0.0.0.0.0.0.0'] },
  { name: 'Boost Loop', par: 3, theme: 1, map: [
    '.0.0.0.0.0.0',
    '.0H0.0.0.0.0',
    '.0#0#0#0#0.0',
    '.0#0#0#0#0^0',
    '.0#0#0#0#0^0',
    '.0.0<0<0.0.0',
    '.0.0.0.0S0.0'] },
  { name: 'Summit', par: 4, theme: 2, map: [
    '.2.2.2.2.2.2.2',
    '.2.2.2.2.2H2.2',
    '.2.2x2.2.2.2.2',
    '.2.2.2.2.2.2.2',
    '#0#0#0#0n1n1n1',
    '.1.1.1.1.1.1.1',
    '.1.1.1.1.1.1.1',
    'n0n0n0#0#0#0#0',
    '.0.0.0.0.0.0.0',
    '.0.0.0.0.0S0.0'] },
  { name: 'Leap of Faith', par: 4, theme: 3, map: [
    '.1.1.1.1.1.1.1.1',
    '.1.1.1.1.1.1H1.1',
    '.1.1.1.1.1.1.1.1',
    '.1.1.1.1#1#1#1#1',
    '.1.1.1.1.1.1.1.1',
    '~1~1~1~1~1~1~1~1',
    '~1~1~1~1~1~1~1~1',
    '~1~1~1~1~1~1~1~1',
    '#0n0n0n0#0',
    '.0.0.0.0.0',
    '.0^0^0^0.0',
    '.0.0.0.0.0',
    '.0.0.0.0.0',
    '.0.0S0.0.0'] },
  { name: 'Ring Road', par: 4, theme: 0, map: [
    '.0.0.0.0.0.0.0.0',
    '.0.0.0.0.0.0H0.0',
    '.0.0#0#0#0#0.0.0',
    '.0.0#0#0#0#0.0.0',
    '.0o0#0#0#0#0.0.0',
    '.0.0#0#0#0#0o0.0',
    ':0:0#0#0#0#0.0.0',
    '.0.0#0#0#0#0.0.0',
    '.0.0.0.0.0.0.0.0',
    '.0.0.0.0.0.0.0.0',
    '.0S0.0.0.0.0.0.0'] },
  { name: 'Windmill Alley', par: 4, theme: 1, map: [
    '.0.0.0.0.0',
    '.0.0H0.0.0',
    '.0.0.0.0.0',
    '.0.0x0.0.0',
    ':0.0.0.0:0',
    ':0.0.0.0:0',
    '.0.0X0.0.0',
    '.0.0.0.0.0',
    '.0.0.0.0.0',
    '.0.0x0.0.0',
    '.0.0.0.0.0',
    '.0o0.0o0.0',
    '.0.0.0.0.0',
    '.0.0S0.0.0'] },
  { name: 'Sky Steps', par: 4, theme: 2, map: [
    '.3.3.3.3.3.3.3',
    '.3H3.3.3.3.3.3',
    '.3.3.3.3.3.3.3',
    '#2#2#2#2n2n2n2',
    '.2.2.2.2.2.2.2',
    '.2.2.2.2.2.2.2',
    'n1n1n1#1#1#1#1',
    '.1.1.1.1.1.1.1',
    '.1.1.1.1.1.1.1',
    '#0#0#0#0n0n0n0',
    '.0.0.0.0.0.0.0',
    '.0.0.0.0.0.0.0',
    '.0S0.0.0.0.0.0'] },
  { name: 'Crossroads', par: 4, theme: 0, map: [
    '          .0.0.0',
    '          .0H0.0',
    '          .0.0.0',
    '          .0m0.0',
    '          .0.0.0',
    '.0.0.0.0.0.0.0.0.0.0.0.0.0',
    '.0S0.0.0.0.0x0.0.0.0o0.0.0',
    '.0.0.0.0.0.0.0.0.0.0.0.0.0',
    '          .0.0.0',
    '          :0:0:0',
    '          .0o0.0',
    '          .0.0.0'] },
  { name: 'The Moat', par: 4, theme: 3, map: [
    '.0.0.0.0.0.0.0.0.0',
    '.0~0~0~0~0~0~0~0.0',
    '.0~0.0.0.0.0.0~0.0',
    '.0~0.0.0H0.0.0~0.0',
    '.0~0.0.0.0.0.0~0.0',
    '.0~0~0~0.0~0~0~0.0',
    '.0.0.0.0.0.0.0.0.0',
    '.0:0:0.0.0.0:0:0.0',
    '.0.0.0.0o0.0.0.0.0',
    '~0~0.0.0.0.0.0~0~0',
    '.0.0.0.0.0.0.0.0.0',
    '.0.0.0.0S0.0.0.0.0'] },
  { name: 'Boost Jump', par: 4, theme: 1, map: [
    '.1.1.1.1.1.1',
    '.1.1.1.1H1.1',
    '.1.1#1#1.1.1',
    '.1.1.1.1.1.1',
    ':1:1:1:1:1:1',
    ':1:1:1:1:1:1',
    '#0#0n0n0#0#0',
    '.0.0.0.0.0.0',
    '.0.0^0^0.0.0',
    '.0.0.0.0.0.0',
    '.0.0.0.0.0.0',
    '.0.0S0.0.0.0'] },
  { name: 'Snake', par: 5, theme: 1, map: [
    '.0.0.0.0.0.0',
    '.0H0.0.0.0.0',
    '.0.0.0.0.0.0',
    '.0.0#0#0#0#0',
    '.0.0.0o0.0.0',
    '.0.0.0.0.0.0',
    '#0#0#0#0.0.0',
    '.0.0:0:0.0.0',
    '.0.0.0.0.0.0',
    '.0.0#0#0#0#0',
    '.0.0.0.0o0.0',
    '.0.0.0.0.0.0',
    '#0#0#0#0.0.0',
    '.0.0.0.0.0.0',
    '.0.0.0.0S0.0'] },
  { name: 'Bumper Maze', par: 4, theme: 2, map: [
    '.0.0.0.0.0.0.0.0.0',
    '.0.0.0.0.0.0.0H0.0',
    '.0o0.0o0.0o0.0.0.0',
    '.0.0.0.0.0.0.0o0.0',
    '.0.0o0.0o0.0.0.0.0',
    '.0o0.0.0.0.0o0.0.0',
    '.0.0.0o0.0.0.0o0.0',
    '.0.0.0.0.0o0.0.0.0',
    '.0o0.0.0.0.0.0o0.0',
    '.0.0.0o0.0o0.0.0.0',
    '.0S0.0.0.0.0.0.0.0'] },
  { name: 'Grand Tour', par: 5, theme: 0, map: [
    '.2.2.2.2.2.2.2.2',
    '.2H2.2.2.2.2.2.2',
    '.2.2.2o2.2.2.2.2',
    '#1#1#1#1#1n1n1n1',
    '.1.1.1.1.1.1.1.1',
    '.1.1.1.1x1.1.1.1',
    '.1.1.1.1.1.1.1.1',
    'n0n0n0#0#0#0#0#0',
    '.0.0.0.0.0.0.0.0',
    '.0.0.0~0~0.0.0.0',
    '.0.0.0~0~0.0S0.0'] },
  { name: 'Serpentine', par: 6, theme: 0, map: [
    '.0.0.0.0.0.0.0',
    '.0H0.0.0.0.0.0',
    '.0.0.0.0.0.0.0',
    '#0#0#0#0#0.0.0',
    '.0.0.0.0.0.0.0',
    '.0.0.0x0.0.0.0',
    '.0.0.0.0.0.0.0',
    '.0.0#0#0#0#0#0',
    '.0.0.0.0.0.0.0',
    '.0.0:0:0.0o0.0',
    '.0.0.0.0.0.0.0',
    '#0#0#0#0#0.0.0',
    '.0.0.0.0.0.0.0',
    '.0o0.0.0.0.0.0',
    '.0.0.0.0.0.0.0',
    '.0.0#0#0#0#0#0',
    '.0.0.0.0.0.0.0',
    '.0.0.0.0.0S0.0'] },
  { name: 'Mountain Pass', par: 5, theme: 2, map: [
    '.3.3.3.3.3.3.3',
    '.3.3.3.3.3H3.3',
    '.3.3.3.3.3.3.3',
    '.3.3.3x3.3.3.3',
    '.3.3.3.3.3.3.3',
    'n2n2n2#2#2#2#2',
    '.2.2.2.2.2.2.2',
    '.2.2.2.2o2.2.2',
    '.2.2.2.2.2.2.2',
    '#1#1#1#1n1n1n1',
    '.1.1.1.1.1.1.1',
    '.1:1:1.1.1.1.1',
    '.1.1.1.1.1.1.1',
    'n0n0n0#0#0#0#0',
    '.0.0.0.0.0.0.0',
    '.0.0.0.0~0~0.0',
    '.0.0.0.0~0~0.0',
    '.0S0.0.0.0.0.0'] },
  { name: 'Archipelago', par: 5, theme: 3, map: [
    '.0.0.0.0.0.0.0.0',
    '.0.0.0.0.0.0H0.0',
    '.0.0.0.0.0.0.0.0',
    '~0~0~0.0.0~0~0~0',
    '~0~0~0.0.0~0~0~0',
    '.0.0.0.0.0.0.0.0',
    '.0o0.0.0.0.0o0.0',
    '.0.0.0.0.0.0.0.0',
    '.0.0~0~0~0~0.0.0',
    '.0.0~0~0~0~0.0.0',
    '.0.0.0.0.0.0.0.0',
    '.0:0:0.0.0:0:0.0',
    '.0.0.0.0.0.0.0.0',
    '~0~0~0.0.0~0~0~0',
    '.0.0.0.0.0.0.0.0',
    '.0.0.0.0.0.0.0.0',
    '.0S0.0.0.0.0.0.0'] },
  { name: 'The Gauntlet', par: 5, theme: 1, map: [
    '.0.0.0.0.0',
    '.0.0H0.0.0',
    '.0.0.0.0.0',
    '.0.0.0.0.0',
    '.0.0m0.0.0',
    '.0.0.0.0.0',
    '.0.0.0.0.0',
    '.0x0.0.0.0',
    '.0.0.0.0.0',
    '.0.0.0X0.0',
    '.0.0.0.0.0',
    '.0.0.0.0.0',
    ':0.0.0.0:0',
    '.0.0m0.0.0',
    ':0.0.0.0:0',
    '.0.0.0.0.0',
    '.0o0.0o0.0',
    '.0.0.0.0.0',
    '.0.0.0.0.0',
    '.0.0S0.0.0'] },
  { name: 'Boost Highway', par: 4, theme: 0, map: [
    '.0.0.0.0.0.0.0.0',
    '.0.0.0.0.0.0H0.0',
    '.0.0.0.0.0.0.0.0',
    '.0.0#0#0#0#0.0.0',
    '^0^0#0#0#0#0.0.0',
    '.0.0#0#0#0#0o0.0',
    '.0.0#0#0#0#0.0.0',
    '^0^0#0#0#0#0.0.0',
    '.0.0#0#0#0#0:0:0',
    '.0.0#0#0#0#0.0.0',
    '^0^0#0#0#0#0.0.0',
    '.0.0#0#0#0#0.0.0',
    '.0.0#0#0#0#0~0~0',
    '.0.0#0#0#0#0.0.0',
    '.0.0.0.0.0.0.0.0',
    '.0S0.0.0.0.0.0.0'] },
  { name: 'Over the Hill', par: 5, theme: 2, map: [
    '.0.0.0.0.0.0',
    '.0.0.0.0H0.0',
    '.0.0.0.0.0.0',
    '.0o0.0.0.0.0',
    '.0.0.0.0.0.0',
    '#1#1#1s0s0s0',
    '.1.1.1.1.1.1',
    '.1.1.1.1.1.1',
    '.1.1M1.1.1.1',
    '.1.1.1.1.1.1',
    '.1.1.1.1.1.1',
    'n0n0n0#0#0#0',
    '.0.0.0.0.0.0',
    '.0.0.0.0.0.0',
    '.0.0~0~0.0.0',
    '.0.0.0.0.0.0',
    '#0#0#0#0.0.0',
    '.0.0.0.0.0.0',
    '.0.0.0.0.0.0',
    '.0.0S0.0.0.0'] },
  { name: 'Frozen Pond', par: 3, theme: 4, map: [
    '.0.0.0.0.0.0',
    '.0.0.0.0H0.0',
    '.0i0i0i0.0.0',
    'i0i0i0i0i0.0',
    'i0i0i0i0i0.0',
    '.0i0i0i0.0.0',
    '.0S0.0.0.0.0',
    '.0.0.0.0.0.0'] },
  { name: 'Wormhole', par: 2, theme: 6, map: [
    '.0.0.0.0.0',
    '.0.0H0.0.0',
    '.0.0.0.0.0',
    '.0.0A0.0.0',
    '#0#0#0#0#0',
    '.0.0A0.0.0',
    '.0.0.0.0.0',
    '.0.0S0.0.0',
    '.0.0.0.0.0'] },
  { name: 'Over the Fence', par: 2, theme: 5, map: [
    '.0.0.0.0.0',
    '.0.0H0.0.0',
    '.0.0.0.0.0',
    '.0.0.0.0.0',
    '#0#0#0#0#0',
    '.0u0u0u0.0',
    '.0.0.0.0.0',
    '.0.0S0.0.0',
    '.0.0.0.0.0'] },
  { name: 'Ice Bend', par: 3, theme: 4, map: [
    '.0.0.0i0i0i0i0',
    '.0H0.0i0i0i0i0',
    '.0.0.0i0i0i0i0',
    '#0#0#0#0i0i0i0',
    '#0#0#0#0i0i0i0',
    '.0.0.0.0i0i0i0',
    '.0S0.0.0i0i0i0',
    '.0.0.0.0i0i0i0'] },
  { name: 'Gumdrop Garden', par: 3, theme: 5, map: [
    '.0.0.0.0.0.0.0',
    '.0.0.0H0.0.0.0',
    '.0o0.0.0.0o0.0',
    '.0.0.0o0.0.0.0',
    '.0.0o0.0o0.0.0',
    '.0o0.0.0.0o0.0',
    '.0.0.0u0.0.0.0',
    '.0.0.0.0.0.0.0',
    '.0.0.0S0.0.0.0'] },
  { name: 'Twin Portals', par: 3, theme: 6, map: [
    '.0.0.0#0.0.0.0',
    '.0H0.0#0.0A0.0',
    '.0.0.0#0.0.0.0',
    '.0B0.0#0.0.0.0',
    '.0.0.0#0.0B0.0',
    '.0.0.0#0.0.0.0',
    '#0#0#0#0#0#0#0',
    '.0.0.0.0.0.0.0',
    '.0.0.0A0.0.0.0',
    '.0.0.0.0.0.0.0',
    '.0.0.0S0.0.0.0',
    '.0.0.0.0.0.0.0'] },
  { name: 'Snow Mill', par: 3, theme: 4, map: [
    '.0.0.0.0.0.0.0',
    '.0.0.0H0.0.0.0',
    '.0.0.0.0.0.0.0',
    '.0i0i0i0i0i0.0',
    '.0i0i0x0i0i0.0',
    '.0i0i0i0i0i0.0',
    '.0.0.0.0.0.0.0',
    '.0.0.0S0.0.0.0',
    '.0.0.0.0.0.0.0'] },
  { name: 'Jelly Jump', par: 3, theme: 5, map: [
    '.1.1.1.1.1.1',
    '.1.1.1.1H1.1',
    '.1.1.1.1.1.1',
    '.1.1.1.1.1.1',
    '.0u0u0.0n0n0',
    '.0.0.0.0.0.0',
    '.0.0.0.0o0.0',
    '.0S0.0.0.0.0',
    '.0.0.0.0.0.0'] },
  { name: 'Zero Gravity', par: 3, theme: 6, map: [
    '.0.0.0.0.0',
    '.0.0H0.0.0',
    '.0.0.0.0.0',
    '.0.0.0.0.0',
    '~0~0~0~0~0',
    '~0~0~0~0~0',
    '.0u0u0u0.0',
    '.0.0.0.0.0',
    '.0.0.0.0.0',
    '.0.0S0.0.0',
    '.0.0.0.0.0'] },
  { name: 'Slalom', par: 4, theme: 4, map: [
    '.0.0.0.0.0',
    '.0.0H0.0.0',
    '.0.0.0.0.0',
    'i0i0i0#0#0',
    'i0i0i0i0i0',
    'i0i0i0i0i0',
    '#0#0i0i0i0',
    'i0i0i0i0i0',
    'i0i0i0i0i0',
    'i0i0i0#0#0',
    '.0.0.0.0.0',
    '.0.0S0.0.0',
    '.0.0.0.0.0'] },
  { name: 'Asteroid Belt', par: 3, theme: 6, map: [
    '.0.0.0.0.0.0.0',
    '.0.0.0.0.0H0.0',
    '.0.0.0.0.0.0.0',
    '.0.0.0m0.0.0.0',
    '.0.0.0.0.0.0.0',
    '.0o0.0o0.0o0.0',
    '.0.0.0.0.0.0.0',
    '.0.0.0m0.0.0.0',
    '.0.0.0.0.0.0.0',
    '.0S0.0.0.0.0.0',
    '.0.0.0.0.0.0.0'] },
  { name: 'Sugar Rush', par: 3, theme: 5, map: [
    '.0.0.0.0.0.0.0.0',
    '.0.0.0.0.0.0H0.0',
    '.0.0.0.0.0.0.0.0',
    '.0.0#0#0#0#0#0#0',
    '^0^0.0.0.0.0.0.0',
    '.0.0.0o0.0.0o0.0',
    '.0.0.0.0.0.0.0.0',
    '#0#0#0#0#0u0u0u0',
    '.0.0.0.0.0.0.0.0',
    '.0S0.0>0>0.0.0.0',
    '.0.0.0.0.0.0.0.0'] },
  { name: 'Glacier', par: 4, theme: 4, map: [
    '.2.2.2.2.2.2',
    '.2.2.2.2H2.2',
    '.2.2.2.2.2.2',
    'n1n1#1#1#1#1',
    'i1i1i1i1i1i1',
    'i1i1i1i1i1i1',
    'i1i1i1i1i1i1',
    '#0#0#0#0n0n0',
    '.0.0.0.0.0.0',
    '.0.0~0~0.0.0',
    '.0S0~0~0.0.0',
    '.0.0.0.0.0.0'] },
  { name: 'Portal Post', par: 4, theme: 6, map: [
    '.0.0.0.0.0.0.0.0',
    '.0A0.0.0.0.0H0.0',
    '.0.0.0.0o0.0.0.0',
    '.0.0.0.0.0.0.0.0',
    '#0#0#0#0#0#0#0#0',
    '.0.0.0.0.0.0.0.0',
    '.0.0.0.0x0.0A0.0',
    '.0.0.0.0.0.0.0.0',
    '.0.0#0#0#0#0#0#0',
    '.0.0.0.0.0.0.0.0',
    '.0.0.0.0.0.0S0.0',
    '.0.0.0.0.0.0.0.0'] },
  { name: 'Lollipop Lane', par: 4, theme: 5, map: [
    '.1.1.1.1.1.1.1',
    '.1H1.1.1.1.1.1',
    '.1.1.1.1.1.1.1',
    '#0#0#0#0n0n0n0',
    '.0.0.0.0.0.0.0',
    '.0o0.0.0.0o0.0',
    '.0.0u0u0.0.0.0',
    '#0#0#0#0#0#0#0',
    '.0.0u0u0u0.0.0',
    '.0.0.0.0.0.0.0',
    '.0.0.0S0.0.0.0',
    '.0.0.0.0.0.0.0'] },
  { name: 'Black Ice', par: 4, theme: 4, map: [
    '.0.0.0.0.0.0.0',
    '.0.0.0.0.0H0.0',
    '.0.0.0.0.0.0.0',
    '~0i0i0~0~0~0~0',
    '~0i0i0~0~0~0~0',
    'i0i0i0i0i0i0i0',
    'i0i0i0M0i0i0i0',
    'i0i0i0i0i0i0i0',
    '~0~0~0~0i0i0~0',
    '~0~0~0~0i0i0~0',
    '.0.0.0.0.0.0.0',
    '.0S0.0.0.0.0.0',
    '.0.0.0.0.0.0.0'] },
  { name: 'Milky Way', par: 5, theme: 6, map: [
    '.1.1.1.1.1.1.1.1',
    '.1H1.1.1.1.1.1.1',
    '.1.1.1.1x1.1.1.1',
    '.1.1.1.1.1.1.1.1',
    '#0#0#0#0#0n0n0n0',
    '.0.0.0.0.0.0.0.0',
    '.0A0.0.0o0.0.0.0',
    '.0.0.0.0.0.0.0.0',
    '~0~0~0~0~0~0~0~0',
    '.0.0.0.0.0.0.0.0',
    '.0.0.0.0.0.0A0.0',
    '.0u0.0o0.0.0.0.0',
    '.0.0.0.0.0.0.0.0',
    '.0.0.0S0.0.0.0.0',
    '.0.0.0.0.0.0.0.0'] }
];

export const RAMP = { n: [0, -1], e: [1, 0], s: [0, 1], w: [-1, 0] };
export const BOOST = { '>': [1, 0], '<': [-1, 0], '^': [0, -1], 'v': [0, 1] };
const FLAT = new Set(['.', 'S', 'H', ':', '~', 'o', 'x', 'X', 'm', 'M', '>', '<', '^', 'v', 'i', 'u', 'A', 'B']);
const SIDES = [
  { d: [0, -1], n: [0, -1], ends: (c, r) => [c, r, c + 1, r], own: false },     // north
  { d: [1, 0], n: [1, 0], ends: (c, r) => [c + 1, r, c + 1, r + 1], own: true }, // east
  { d: [0, 1], n: [0, 1], ends: (c, r) => [c, r + 1, c + 1, r + 1], own: true }, // south
  { d: [-1, 0], n: [-1, 0], ends: (c, r) => [c, r, c, r + 1], own: false }      // west
];

export const playable = (t) => !!t && t.k !== '#';
export const isRamp = (t) => !!RAMP[t.k];
export function tileAt(P, x, z) {
  const c = Math.floor(x), r = Math.floor(z);
  return c < 0 || r < 0 || c >= P.w || r >= P.h ? null : P.tiles[r * P.w + c];
}
const cell = (P, c, r) => (c < 0 || r < 0 || c >= P.w || r >= P.h ? null : P.tiles[r * P.w + c]);
// Floor height of a tile at a point (clamped to the tile), in tile units.
export function tileHeight(t, x, z) {
  const d = RAMP[t.k];
  if (!d) return t.h * LEVEL;
  let f = d[0] === 1 ? x - t.c : d[0] === -1 ? t.c + 1 - x : d[1] === 1 ? z - t.r : t.r + 1 - z;
  f = f < 0 ? 0 : f > 1 ? 1 : f;
  return (t.h + f) * LEVEL;
}
export function heightAt(P, x, z) {
  const t = tileAt(P, x, z);
  return t && t.k !== '#' ? tileHeight(t, x, z) : 0;
}
export function groundAt(P, x, z) {
  const t = tileAt(P, x, z);
  if (!t) return BASE_Y;
  return t.k === '#' ? P.blockTop[t.r * P.w + t.c] : tileHeight(t, x, z);
}
export function grad(t) {
  const d = RAMP[t.k];
  return d ? [d[0] * LEVEL, d[1] * LEVEL] : [0, 0];
}
const same = (a, b) => Math.abs(a - b) < 1e-6;

const cache = new Map();
export function getHole(i) {
  if (!cache.has(i)) cache.set(i, parseHole(HOLES[i], i));
  return cache.get(i);
}

export function parseHole(def, index = 0) {
  const fail = (m) => { throw new Error(`Hole ${index + 1}: ${m}`); };
  const h = def.map.length, w = Math.max(...def.map.map((row) => Math.ceil(row.length / 2)));
  const P = { index, name: def.name, par: def.par, theme: def.theme || 0, w, h, tiles: new Array(w * h).fill(null),
    walls: [], blocks: [], bumpers: [], spinners: [], sliders: [], boosts: [], springs: [], portals: [], water: [], start: null, cup: null };
  for (let r = 0; r < h; r++) {
    for (let c = 0; c < w; c++) {
      const k = def.map[r][c * 2] || ' ', d = def.map[r][c * 2 + 1] || ' ';
      if (k === ' ') { if (d !== ' ') fail(`stray height at ${c},${r}`); continue; }
      if (!FLAT.has(k) && !RAMP[k] && k !== '#') fail(`unknown tile "${k}" at ${c},${r}`);
      if (!/^[0-9]$/.test(d)) fail(`bad height at ${c},${r}`);
      P.tiles[r * w + c] = { k, h: Number(d), c, r };
    }
  }
  const cx = (t) => t.c + 0.5, cz = (t) => t.r + 0.5;
  const plain = (t, lv) => t && FLAT.has(t.k) && t.k !== '~' && t.h === lv;
  const roomy = (t) => {
    for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
      const n = cell(P, t.c + dc, t.r + dr);
      if (!plain(n, t.h) || ((dc || dr) && 'oxXmMHuAB'.includes(n.k))) return false;
    }
    return true;
  };
  for (const t of P.tiles) {
    if (!t) continue;
    if (t.k === 'S') { if (P.start) fail('two starts'); P.start = { x: cx(t), z: cz(t) }; }
    if (t.k === 'H') { if (P.cup) fail('two cups'); P.cup = { x: cx(t), z: cz(t), y: t.h * LEVEL }; }
    if (t.k === 'o') P.bumpers.push({ x: cx(t), z: cz(t), y: t.h * LEVEL });
    if (t.k === 'x' || t.k === 'X') {
      if (!roomy(t)) fail(`windmill at ${t.c},${t.r} needs open flat ground all round`);
      P.spinners.push({ x: cx(t), z: cz(t), y: t.h * LEVEL, dir: t.k === 'x' ? 1 : -1, phase: (t.c * 1.31 + t.r * 0.77) % 6.283 });
    }
    if (t.k === 'm' || t.k === 'M') {
      if (!roomy(t)) fail(`slider at ${t.c},${t.r} needs open flat ground all round`);
      P.sliders.push({ x: cx(t), z: cz(t), y: t.h * LEVEL, axis: t.k === 'm' ? 0 : 1, phase: (t.c * 0.9 + t.r * 1.7) % 6.283 });
    }
    if (BOOST[t.k]) P.boosts.push({ x: cx(t), z: cz(t), y: t.h * LEVEL, d: BOOST[t.k] });
    if (t.k === 'u') P.springs.push({ x: cx(t), z: cz(t), y: t.h * LEVEL });
    if (t.k === 'A' || t.k === 'B') P.portals.push({ x: cx(t), z: cz(t), y: t.h * LEVEL, k: t.k });
    if (t.k === '~') P.water.push({ c: t.c, r: t.r, y: t.h * LEVEL });
  }
  if (!P.start) fail('no start');
  if (!P.cup) fail('no cup');
  for (const p of P.portals) { const q = P.portals.filter((o) => o !== p && o.k === p.k); if (q.length !== 1) fail(`portal ${p.k} needs exactly one twin`); p.tx = q[0].x; p.tz = q[0].z; }

  P.blockTop = new Float64Array(w * h).fill(BASE_Y);
  for (const t of P.tiles) {
    if (!t || t.k !== '#') continue;
    let top = t.h;
    for (const s of SIDES) { const n = cell(P, t.c + s.d[0], t.r + s.d[1]); if (playable(n)) top = Math.max(top, n.h + (isRamp(n) ? 1 : 0)); }
    P.blocks.push({ c: t.c, r: t.r, bot: t.h * LEVEL, top: top * LEVEL + WALL_H + 0.06 });
    P.blockTop[t.r * w + t.c] = top * LEVEL + WALL_H + 0.06;
  }
  for (const t of P.tiles) {
    if (!t || t.k === '#') continue;
    for (const s of SIDES) {
      const [x1, z1, x2, z2] = s.ends(t.c, t.r), n = cell(P, t.c + s.d[0], t.r + s.d[1]);
      const a1 = tileHeight(t, x1, z1), a2 = tileHeight(t, x2, z2);
      if (playable(n)) {
        const b1 = tileHeight(n, x1, z1), b2 = tileHeight(n, x2, z2);
        if (same(a1, b1) && same(a2, b2)) continue;
        if (isRamp(t) && (s.d[0] === RAMP[t.k][0] && s.d[1] === RAMP[t.k][1] || s.d[0] === -RAMP[t.k][0] && s.d[1] === -RAMP[t.k][1])) fail(`ramp at ${t.c},${t.r} does not meet the ground at its ends`);
        if (!s.own) continue;
        P.walls.push({ x1, z1, x2, z2, bot: Math.min(a1, a2, b1, b2), t1: Math.max(a1, b1) + WALL_H, t2: Math.max(a2, b2) + WALL_H, outer: false });
      } else {
        if (isRamp(t) && (s.d[0] === RAMP[t.k][0] && s.d[1] === RAMP[t.k][1] || s.d[0] === -RAMP[t.k][0] && s.d[1] === -RAMP[t.k][1])) fail(`ramp at ${t.c},${t.r} has a wall across it`);
        const bt = n ? P.blockTop[n.r * w + n.c] : 0;
        P.walls.push({ x1, z1, x2, z2, bot: Math.min(a1, a2), t1: Math.max(a1 + WALL_H, bt), t2: Math.max(a2 + WALL_H, bt), outer: true, nx: s.n[0], nz: s.n[1], block: !!n });
      }
    }
  }
  P.seg = new Float64Array(P.walls.length * 4);
  P.walls.forEach((wl, i) => P.seg.set([wl.x1, wl.z1, wl.x2, wl.z2], i * 4));
  // Wall top heights at each end, so a ball flying higher than a wall passes over it.
  P.segTop = new Float64Array(P.walls.length * 2);
  P.walls.forEach((wl, i) => P.segTop.set([wl.t1, wl.t2], i * 2));
  return P;
}
