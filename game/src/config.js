// Lantern Market GP — shared constants: canvas, race format, kart roster, palette.
export const W = 1280;
export const H = 720;

export const SEG_LEN = 200;          // world units per track segment
export const RUMBLE = 3;             // segments per colour band
export const ROAD_W = 2100;          // half-width of the road in world units
export const CAM_H = 1150;           // camera height
export const CAM_DEPTH = 0.84;       // 1 / tan(fov/2)
export const DRAW_DIST = 110;        // segments drawn ahead
export const PLAYER_Z = CAM_H * CAM_DEPTH;

export const MAX_SPEED = SEG_LEN * 42;      // world units per second
export const ACCEL = MAX_SPEED / 4.2;
export const BRAKE = -MAX_SPEED * 0.9;
export const DECEL = -MAX_SPEED / 6;
export const OFFROAD_DECEL = -MAX_SPEED * 0.85;
export const OFFROAD_LIMIT = MAX_SPEED * 0.32;
export const CENTRIFUGAL = 0.31;

export const TOTAL_LAPS = 3;
export const RACERS = 8;

// The field: you plus seven market regulars, each a distinct colour.
export const ROSTER = [
  { name: 'YOU',    body: '#e63b2e', trim: '#ffd23f', helmet: '#fff3d6' },
  { name: 'MOMO',   body: '#ff8fab', trim: '#ffffff', helmet: '#5b2a86' },
  { name: 'BAO',    body: '#2ec4b6', trim: '#073b4c', helmet: '#ffd23f' },
  { name: 'JUN',    body: '#4361ee', trim: '#caf0f8', helmet: '#ffffff' },
  { name: 'PIP',    body: '#ffb703', trim: '#7f4f24', helmet: '#e63b2e' },
  { name: 'SABLE',  body: '#5a189a', trim: '#e0aaff', helmet: '#10002b' },
  { name: 'TARO',   body: '#80b918', trim: '#ffff3f', helmet: '#283618' },
  { name: 'NOVA',   body: '#f1fa8c', trim: '#ff6b9d', helmet: '#4361ee' },
];

// Items that drop from the floating market crates.
export const ITEMS = {
  chili:     { label: 'CHILI BOOST', icon: '🌶', blurb: 'A mouthful of market chili. Hold on.' },
  shield:    { label: 'LANTERN SHIELD', icon: '🏮', blurb: 'One free hit, absorbed.' },
  cracker:   { label: 'FIRECRACKER', icon: '🧨', blurb: 'Spins the kart ahead of you.' },
  magnet:    { label: 'COIN MAGNET', icon: '🧲', blurb: 'Pulls you toward the racing line, faster.' },
};
export const ITEM_KEYS = Object.keys(ITEMS);

export const SKY = {
  top: '#0b1026', mid: '#1b2450', low: '#3d2c63', glow: '#ff9e5e',
};
