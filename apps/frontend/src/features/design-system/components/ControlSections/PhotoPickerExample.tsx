import { useEffect, useState } from "react"

import { PhotoPicker } from "@/components/hobbyhub/fields/PhotoPicker"

export function PhotoPickerExample() {
  const [photo, setPhoto] = useState<string>()

  // Release the object URL when it is replaced or the page unmounts.
  useEffect(() => {
    return () => {
      if (photo) URL.revokeObjectURL(photo)
    }
  }, [photo])

  return (
    <PhotoPicker
      value={photo}
      onFileSelect={(file) => setPhoto(URL.createObjectURL(file))}
    />
  )
}
