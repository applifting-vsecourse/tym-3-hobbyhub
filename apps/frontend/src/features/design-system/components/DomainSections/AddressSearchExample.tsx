import { useState } from "react"

import { AddressSearch } from "@/components/hobbyhub/fields/AddressSearch"

export function AddressSearchExample() {
  const [address, setAddress] = useState("")
  return (
    <div className="w-full max-w-sm">
      <AddressSearch
        isStreetAllowed
        value={address}
        onSelect={(picked) => setAddress(picked.label)}
        placeholder="Najít adresu"
      />
    </div>
  )
}
