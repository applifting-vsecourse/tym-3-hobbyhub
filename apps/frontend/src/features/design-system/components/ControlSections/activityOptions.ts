const BALL = { id: "micove-sporty", name: "Míčové sporty", icon: "micove-sporty", order: 1 }
const PRECISION = { id: "presnost", name: "Přesnost a míření", icon: "presnost", order: 3 }
const BOARD = {
  id: "deskovky",
  name: "Deskové a karetní hry",
  icon: "deskove-a-karetni-hry",
  order: 11,
}

export const ACTIVITY_OPTIONS = [
  { id: "florbal", label: "Florbal", icon: "florbal", category: BALL },
  { id: "volejbal", label: "Volejbal", icon: "volejbal", category: BALL },
  { id: "lukostrelba", label: "Lukostřelba", icon: "lukostrelba", category: PRECISION },
  { id: "sipky", label: "Šipky", icon: "sipky", category: PRECISION },
  { id: "sachy", label: "Šachy", icon: "sachy", category: BOARD },
  { id: "deskove-hry", label: "Deskové hry", icon: "deskove-hry", category: BOARD },
]
