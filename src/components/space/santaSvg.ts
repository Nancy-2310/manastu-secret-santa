/** Original artwork: Santa in his sleigh pulled by two reindeer, facing right. */
function reindeer(x: number, nose: string) {
  return `
  <g transform="translate(${x} 0)">
    <g class="leg leg-a"><path d="M8 44 l-6 12 M12 44 l-3 13" /></g>
    <g class="leg leg-b"><path d="M30 44 l7 11 M34 43 l3 13" /></g>
    <path d="M-2 36 q-6 -4 -8 0 q3 3 8 2" fill="#F5F7FB" />
    <ellipse cx="20" cy="38" rx="21" ry="8.5" fill="#8B5A2B" />
    <ellipse cx="22" cy="41" rx="12" ry="4" fill="#B07A45" />
    <path d="M34 33 q6 -10 10 -14 l6 4 q-6 6 -10 14 z" fill="#8B5A2B" />
    <path d="M45 15 l-2 -10 M45 9 l-5 -3 M47 15 l4 -9 M50 8 l4 -2" stroke="#E2C08D" stroke-width="2" fill="none" stroke-linecap="round" />
    <ellipse cx="50" cy="20" rx="8" ry="5.5" fill="#8B5A2B" />
    <circle cx="48" cy="18" r="1.3" fill="#020313" />
    <circle cx="58" cy="21" r="2.6" fill="${nose}" />
    <path d="M41 30 q-4 3 -2 6" stroke="#D7263D" stroke-width="3" fill="none" />
    <circle cx="40" cy="35" r="1.8" fill="#F2C14E" />
  </g>`;
}

export const SANTA_SLEIGH_SVG = `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 262 80" role="img" aria-label="Santa riding his sleigh pulled by reindeer">
  <style>
    .leg path{stroke:#6B4220;stroke-width:3;stroke-linecap:round;fill:none}
    .leg{transform-box:fill-box;transform-origin:50% 0}
    .leg-a{animation:gallopA .5s ease-in-out infinite alternate}
    .leg-b{animation:gallopB .5s ease-in-out infinite alternate}
    .wave{transform-box:fill-box;transform-origin:10% 90%;animation:wave 1s ease-in-out infinite alternate}
    @keyframes gallopA{from{transform:rotate(28deg)}to{transform:rotate(-22deg)}}
    @keyframes gallopB{from{transform:rotate(-26deg)}to{transform:rotate(24deg)}}
    @keyframes wave{from{transform:rotate(-12deg)}to{transform:rotate(18deg)}}
    @media (prefers-reduced-motion:reduce){.leg-a,.leg-b,.wave{animation:none}}
  </style>
  <path d="M90 47 L128 40 M90 47 L192 40" stroke="#F2C14E" stroke-width="1.6" fill="none" />
  <ellipse cx="24" cy="30" rx="13" ry="11" fill="#2E7D4F" />
  <path d="M18 21 q6 -5 12 0" stroke="#F2C14E" stroke-width="2" fill="none" />
  <rect x="14" y="10" width="10" height="9" rx="1.5" fill="#38B6FF" />
  <rect x="18" y="10" width="2" height="9" fill="#F5F7FB" />
  <g class="wave"><path d="M64 30 q8 -6 10 -16" stroke="#D7263D" stroke-width="5" stroke-linecap="round" fill="none" /><circle cx="74" cy="13" r="3" fill="#F5F7FB" /></g>
  <circle cx="57" cy="32" r="12" fill="#D7263D" />
  <rect x="46" y="33" width="22" height="3.5" fill="#020313" />
  <rect x="55" y="32.5" width="4.5" height="4.5" fill="#F2C14E" />
  <circle cx="60" cy="17" r="7.5" fill="#F4C9A8" />
  <path d="M53 18 q7 14 15 0 q-1 -3 -3 -2 q-4 3 -9 0 q-2 -1 -3 2 z" fill="#F5F7FB" />
  <circle cx="63" cy="15.5" r="1.1" fill="#020313" />
  <path d="M52 12 q8 -16 20 -2 z" fill="#D7263D" />
  <rect x="51" y="10" width="19" height="4" rx="2" fill="#F5F7FB" />
  <circle cx="51" cy="5" r="3" fill="#F5F7FB" />
  <path d="M6 36 h74 q12 0 12 11 q0 15 -16 15 h-50 q-20 0 -20 -26 z" fill="#D7263D" />
  <path d="M8 44 h83" stroke="#F2C14E" stroke-width="2.5" />
  <path d="M10 36 h70" stroke="#A8122A" stroke-width="3" />
  <path d="M22 62 v8 M70 62 v8" stroke="#F2C14E" stroke-width="2.5" />
  <path d="M2 64 q2 8 12 7 h74 q10 0 12 -9" stroke="#F2C14E" stroke-width="3" fill="none" stroke-linecap="round" />
  ${reindeer(132, "#2B1A0E")}
  ${reindeer(196, "#D7263D")}
</svg>`;
