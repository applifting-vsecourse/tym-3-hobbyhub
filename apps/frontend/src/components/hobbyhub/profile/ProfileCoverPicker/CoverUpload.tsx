import { useRef, useState } from "react"
import { Upload } from "lucide-react"
import { useTranslation } from "react-i18next"

import { Button } from "@/components/ui/button"
import { COVER_MAX_SIDE_PX, PhotoError, toWebpDataUrl, type PhotoProblem } from "@/lib/webpImage"

/** What an uploaded cover may be: JPG, PNG or WebP of any size; it is shrunk to 2 MB. */
const COVER_FILE_TYPES = ["image/jpeg", "image/png", "image/webp"] as const
const COVER_FILE_MAX_BYTES = 20 * 1024 * 1024

/** The person's own picture as a cover, handed back as a WebP data URL. */
export function CoverUpload({ onUpload }: { onUpload: (cover: string) => void }) {
  const { t } = useTranslation()
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [isBusy, setIsBusy] = useState(false)
  const [problem, setProblem] = useState<PhotoProblem | "type" | "size" | null>(null)

  const chooseFile = async (file: File) => {
    if (!(COVER_FILE_TYPES as readonly string[]).includes(file.type)) return setProblem("type")
    if (file.size > COVER_FILE_MAX_BYTES) return setProblem("size")
    const url = URL.createObjectURL(file)
    setIsBusy(true)
    try {
      onUpload(await toWebpDataUrl(url, COVER_MAX_SIDE_PX))
      setProblem(null)
    } catch (error) {
      setProblem(error instanceof PhotoError ? error.problem : "unreadable")
    } finally {
      setIsBusy(false)
      URL.revokeObjectURL(url)
    }
  }

  return (
    <div className="flex flex-col gap-2">
      <Button
        type="button"
        variant="outline"
        className="max-md:h-11"
        disabled={isBusy}
        onClick={() => fileInputRef.current?.click()}
      >
        <Upload className="size-4" />
        {t("hobbyhub.profileCover.upload")}
      </Button>
      {problem ? (
        <p
          role="alert"
          className="typo-small text-destructive"
        >
          {t(`hobbyhub.profileCover.problem.${problem}`)}
        </p>
      ) : null}
      <input
        ref={fileInputRef}
        type="file"
        accept={COVER_FILE_TYPES.join(",")}
        className="sr-only"
        tabIndex={-1}
        aria-label={t("hobbyhub.profileCover.upload")}
        onChange={(event) => {
          const file = event.target.files?.[0]
          if (file) void chooseFile(file)
          // The same file can be chosen again after a refusal.
          event.target.value = ""
        }}
      />
    </div>
  )
}
