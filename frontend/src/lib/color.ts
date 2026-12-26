/** A category color as a chart fill: lifted in dark mode through `--category-keep`. */
export const categoryFill = (color: string) => `color-mix(in oklab, ${color} var(--category-keep), white)`;
