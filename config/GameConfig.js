export const R = 11;
export const PW = 900, PH = 450;
export const BORDER = 46;
export const UI_AREA = 90;
export const CW = PW + BORDER * 2;
export const CH = PH + BORDER * 2 + UI_AREA;

export const SPIN_UI   = { x: 85,  y: CH - 55, r: 38 };
export const POWER_BAR = { x: 190, y: CH - 62, w: CW - 250, h: 18 };

export const canvas = document.getElementById("game");
export const ctx = canvas.getContext("2d");
canvas.width = CW;
canvas.height = CH;

// Física
export const ROLLING_DECEL = 200;   // atrito de rolamento (baixo)
export const SLIDING_DECEL = 950;   // atrito de deslizamento (alto)
export const ROLLING_THRESH = 280;  // abaixo disso é rolamento puro
export const WALL_E = 0.72;
export const BALL_E = 0.96;
export const MAX_SPEED = 1950;
export const MIN_SPEED = 320;
export const STOP_EPS = 6;

// Spin
export const SPIN_CURVE_RATE = 0.42;  // rad/s de curva por unidade de side spin
export const SPIN_KICK       = 620;   // px/s de "follow/draw" por unidade de spin
export const SPIN_DECAY      = 0.55;  // decaimento por segundo

export const POCKETS = [
  { x: 0,      y: 0,      r: 23 },
  { x: PW/2,   y: -2,     r: 20 },
  { x: PW,     y: 0,      r: 23 },
  { x: 0,      y: PH,     r: 23 },
  { x: PW/2,   y: PH+2,   r: 20 },
  { x: PW,     y: PH,     r: 23 },
];

export const COLORS = {
  1:"#f5c518", 2:"#1a52d4", 3:"#d92f2f", 4:"#7b2fa8",
  5:"#f07d18", 6:"#199c4b", 7:"#8f1f2b", 8:"#1a1a1a"
};
export const FIXED_STEP = 1 / 240;
