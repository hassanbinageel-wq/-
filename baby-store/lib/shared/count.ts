/** العدد مع معدوده: طلب واحد، طلبان، 5 طلبات، 12 طلباً */
export const countAr = (n: number, [one, two, few, many]: [string, string, string, string]) =>
  n === 1 ? one : n === 2 ? two : `${n} ${n % 100 >= 3 && n % 100 <= 10 ? few : many}`
