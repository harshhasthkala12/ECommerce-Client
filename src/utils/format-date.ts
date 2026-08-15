import { format } from "date-fns";

export function formatDate(date: Date | number | string, formatString = "PPP") {
  return format(new Date(date), formatString);
}
