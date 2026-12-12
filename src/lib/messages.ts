/** Default copy. Every message can be overridden per event from the admin dashboard. */
export const DEFAULT_MESSAGES = {
  welcome:
    "A classified transmission has reached Manastu Space Mission Control. One gift. One explorer. One secret that must stay in orbit until Christmas Day.",
  reveal:
    "Your mission is simple, Explorer: make this person's Christmas shine. Choose a thoughtful gift, plan a little surprise, and launch a payload of pure happiness into their orbit.\n\nRemember: a Secret Santa runs on silent thrusters. Your identity stays classified until the big day.",
  revisit:
    "Your mission is already underway. No second chances to reveal another identity! The universe has spoken, and the coordinates are locked.\n\nKeep the secret. Spread the magic. Make someone's Christmas unforgettable!",
} as const;

export function firstName(full: string): string {
  return full.trim().split(/\s+/)[0] ?? full;
}
