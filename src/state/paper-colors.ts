const colors = [
  '#1765ab', '#a84710', '#167653', '#9b3d7c', '#b52534',
  '#006e79', '#5b44a8', '#826300', '#4b7620', '#963c5a',
] as const;

/** Drawing IDs follow creation order, so undo and redo preserve the assigned color. */
export const paperColor = (id:number) => colors[(id-1)%colors.length];
