import { clsx } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs) {
  return twMerge(clsx(inputs));
}

export const localSettings = {
  permissions: {
    view: "view",
    add: "add",
    edit: "edit",
    delete: "delete",
  },
}
