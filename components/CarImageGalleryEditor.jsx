"use client"

import { useState } from "react"
import { ImagePlus, Trash2 } from "lucide-react"
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { MAX_CAR_IMAGES } from "@/lib/car-pricing"

const IMAGE_SLOTS = [
  { id: "front", title: "Front view", description: "Show the front of the car, centered and clearly visible." },
  { id: "rear", title: "Rear view", description: "Show the back of the car, including the tail lights and trunk." },
  { id: "left-side", title: "Left side", description: "Show the full driver-side profile of the car." },
  { id: "right-side", title: "Right side", description: "Show the full passenger-side profile of the car." },
  { id: "interior", title: "Interior", description: "Show the dashboard or a clear view of the cabin." },
]

export default function CarImageGalleryEditor({ images = [], uploading = false, onUpload, onSetImage, onRemove }) {
  const [urlDrafts, setUrlDrafts] = useState({})
  const [urlErrors, setUrlErrors] = useState({})

  const addImageUrl = (index) => {
    const url = (urlDrafts[index] || "").trim()
    if (!url) return
    try {
      const parsed = new URL(url)
      if (!["http:", "https:"].includes(parsed.protocol)) throw new Error()
    } catch {
      setUrlErrors((current) => ({ ...current, [index]: "Enter a valid image URL." }))
      return
    }

    if (onSetImage(index, url)) {
      setUrlDrafts((current) => ({ ...current, [index]: "" }))
      setUrlErrors((current) => ({ ...current, [index]: "" }))
    } else {
      setUrlErrors((current) => ({ ...current, [index]: "This image is already in the gallery." }))
    }
  }

  return (
    <section className="space-y-2">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-sm font-medium">Car photos</p>
          <p className="text-xs text-muted-foreground">Add up to five photos in order. The front view becomes the cover image.</p>
        </div>
        <span className="shrink-0 rounded-full bg-muted px-2.5 py-1 font-mono text-xs text-muted-foreground">
          {images.length} / {MAX_CAR_IMAGES}
        </span>
      </div>

      <Accordion type="single" collapsible defaultValue="front" className="rounded-lg border px-3">
        {IMAGE_SLOTS.map((slot, index) => {
          const image = images[index]
          const canEdit = index <= images.length

          return (
            <AccordionItem key={slot.id} value={slot.id}>
              <AccordionTrigger className="py-3 hover:no-underline">
                <span className="flex min-w-0 items-center gap-3">
                  <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-muted text-xs font-medium text-muted-foreground">
                    {index + 1}
                  </span>
                  <span className="min-w-0 text-left">
                    <span className="block font-medium">{slot.title}</span>
                    <span className="mt-0.5 block truncate text-xs font-normal text-muted-foreground">
                      {image ? "Photo added" : canEdit ? "Add this view" : "Complete the previous view first"}
                    </span>
                  </span>
                </span>
              </AccordionTrigger>
              <AccordionContent className="space-y-3 pl-10">
                <p className="text-xs leading-5 text-muted-foreground">{slot.description}</p>
                {canEdit ? (
                  <div className="grid items-start gap-4 sm:grid-cols-[8rem_minmax(0,1fr)]">
                    <div className="relative">
                      <label
                        htmlFor={`car-image-${slot.id}`}
                        aria-disabled={uploading}
                        className={`relative flex aspect-square w-32 flex-col items-center justify-center overflow-hidden rounded-lg border border-dashed bg-muted/30 text-center transition-colors ${
                          uploading ? "cursor-not-allowed opacity-60" : "cursor-pointer hover:border-primary hover:bg-muted/60"
                        }`}
                      >
                        {image ? (
                          <>
                            <img src={image} alt={`${slot.title} car photo`} className="absolute inset-0 size-full object-cover" />
                            <span className="absolute inset-x-0 bottom-0 bg-black/65 px-2 py-1.5 text-xs font-medium text-white">
                              {uploading ? "Uploading..." : "Change photo"}
                            </span>
                          </>
                        ) : (
                          <>
                            <ImagePlus className="mb-2 size-6 text-muted-foreground" />
                            <span className="px-2 text-xs font-medium text-muted-foreground">
                              {uploading ? "Uploading..." : "Upload photo"}
                            </span>
                          </>
                        )}
                        <input
                          id={`car-image-${slot.id}`}
                          type="file"
                          accept="image/*"
                          className="sr-only"
                          disabled={uploading}
                          onChange={(event) => {
                            if (event.target.files?.length) onUpload(index, event.target.files)
                            event.target.value = ""
                          }}
                        />
                      </label>
                      {image && (
                        <Button
                          type="button"
                          variant="secondary"
                          size="icon"
                          aria-label={`Remove ${slot.title.toLowerCase()} photo`}
                          disabled={uploading}
                          className="absolute right-1.5 top-1.5 size-7 rounded-full shadow-sm"
                          onClick={() => onRemove(index)}
                        >
                          <Trash2 className="size-3.5 text-destructive" />
                        </Button>
                      )}
                    </div>

                    <div className="space-y-1">
                      <div className="flex items-center border-b border-input transition-colors focus-within:border-primary">
                        <Input
                          aria-label={`${slot.title} image URL`}
                          type="url"
                          placeholder="Paste image link"
                          value={urlDrafts[index] || ""}
                          disabled={uploading}
                          className="h-9 rounded-none border-0 bg-transparent px-1 shadow-none focus-visible:ring-0 focus-visible:ring-offset-0"
                          onChange={(event) => {
                            setUrlDrafts((current) => ({ ...current, [index]: event.target.value }))
                            setUrlErrors((current) => ({ ...current, [index]: "" }))
                          }}
                        />
                        <Button type="button" variant="ghost" size="sm" className="h-8 px-2" disabled={uploading || !urlDrafts[index]?.trim()} onClick={() => addImageUrl(index)}>
                          Add
                        </Button>
                      </div>
                      <p className="text-xs text-muted-foreground">Or use a direct image URL.</p>
                      {urlErrors[index] && <p className="text-xs text-destructive">{urlErrors[index]}</p>}
                    </div>
                  </div>
                ) : (
                  <p className="text-xs text-muted-foreground">Add the earlier photo slots first to keep the gallery in order.</p>
                )}
              </AccordionContent>
            </AccordionItem>
          )
        })}
      </Accordion>
    </section>
  )
}
