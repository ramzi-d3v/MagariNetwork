"use client"

import * as React from "react"
import { DayPicker } from "react-day-picker"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { cn } from "@/lib/utils"

function CalendarDropdown({ options = [], value, onChange, disabled, "aria-label": ariaLabel }) {
  return (
    <Select
      value={String(value ?? "")}
      onValueChange={(nextValue) => onChange?.({ target: { value: nextValue } })}
      disabled={disabled}
    >
      <SelectTrigger size="sm" aria-label={ariaLabel} className="h-7 gap-1 px-2 text-xs font-medium">
        <SelectValue />
      </SelectTrigger>
      <SelectContent className="max-h-56">
        {options.map((option) => (
          <SelectItem
            key={option.value}
            value={String(option.value)}
            disabled={option.disabled}
            className="text-xs"
          >
            {option.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}

function Calendar({ className, classNames, showOutsideDays = true, components, ...props }) {
  return (
    <DayPicker
      showOutsideDays={showOutsideDays}
      className={cn("p-3", className)}
      components={{
        Dropdown: CalendarDropdown,
        ...components,
      }}
      classNames={{
        months: "flex flex-col gap-4 sm:flex-row",
        month: "relative flex flex-col gap-4",
        month_caption: "flex h-8 items-center justify-center px-9",
        caption_label: "inline-flex items-center gap-1 text-sm font-medium select-none",
        dropdowns: "flex items-center justify-center gap-1.5",
        dropdown_root: "relative inline-flex items-center rounded-md border border-input bg-background px-2 py-1 text-xs font-medium shadow-xs hover:bg-accent",
        dropdown: "absolute inset-0 z-10 w-full cursor-pointer opacity-0",
        button_previous: "absolute left-0 top-0.5 z-10 inline-flex size-7 items-center justify-center rounded-md border border-input bg-background p-0 opacity-70 hover:opacity-100",
        button_next: "absolute right-0 top-0.5 z-10 inline-flex size-7 items-center justify-center rounded-md border border-input bg-background p-0 opacity-70 hover:opacity-100",
        month_grid: "w-full border-collapse",
        weekdays: "flex",
        weekday: "w-8 rounded-md text-center text-[0.8rem] font-normal text-muted-foreground",
        week: "mt-2 flex w-full",
        day: "relative flex size-8 items-center justify-center p-0 text-center text-sm focus-within:z-20",
        day_button: "inline-flex size-8 items-center justify-center rounded-md p-0 font-normal hover:bg-accent hover:text-accent-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
        selected: "bg-primary text-primary-foreground hover:bg-primary hover:text-primary-foreground",
        today: "bg-accent text-accent-foreground",
        outside: "text-muted-foreground opacity-50",
        disabled: "text-muted-foreground opacity-50",
        range_middle: "bg-accent text-accent-foreground",
        range_start: "rounded-l-md",
        range_end: "rounded-r-md",
        hidden: "invisible",
        ...classNames,
      }}
      {...props}
    />
  )
}

export { Calendar }
