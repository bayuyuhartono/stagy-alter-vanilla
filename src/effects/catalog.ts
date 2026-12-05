export const filterNames = [
  "cyberpunk",
  "analog",
  "digicam",
  "negative",
  "posterize",
  "pixel",
] as const;
export type FilterName = (typeof filterNames)[number];
export type PixiFilterName = Exclude<FilterName, "negative" | "posterize">;

export function isFilterName(name: string | undefined): name is FilterName {
  return filterNames.some((filter) => filter === name);
}

export function isFunkyFilter(
  name: FilterName,
): name is "negative" | "posterize" {
  return name === "negative" || name === "posterize";
}
