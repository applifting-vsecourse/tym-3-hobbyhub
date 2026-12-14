import { useState, type ReactNode } from "react"
import { keepPreviousData, useInfiniteQuery } from "@tanstack/react-query"
import { RefreshCw } from "lucide-react"
import { useTranslation } from "react-i18next"

import { SearchField } from "@/components/hobbyhub/fields/SearchField"
import { Loader } from "@/components/hobbyhub/Loader"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { useDebouncedValue } from "@/hooks/useDebouncedValue"

import { friendSearchQueryOptions } from "@/features/friendship/api/friendshipQueryOptions"
import {
  FRIEND_SEARCH_MAX_LENGTH,
  FRIEND_SEARCH_MIN_LENGTH,
} from "@/features/friendship/api/friendshipSchemas"
import { PersonCard } from "@/features/friendship/components/PersonCard"

const SEARCH_DELAY_MS = 300

/** A person found, as much as another feature needs to act on them. */
export type PickedPerson = { id: string; name: string }

type PeoplePickerProps = {
  /** Accessible name of the field. */
  label: string
  /** What another feature offers for each person found, e.g. "Pozvat". */
  renderAction: (person: PickedPerson) => ReactNode
}

/**
 * The people search of the friends, for another feature's action: by part of the
 * nickname, never by e-mail, as a card per person with that feature's button.
 * The search runs once typing pauses.
 */
export function PeoplePicker({ label, renderAction }: PeoplePickerProps) {
  const { t } = useTranslation()
  const [typed, setTyped] = useState("")
  const text = useDebouncedValue(typed.trim(), SEARCH_DELAY_MS)
  const isLongEnough = text.length >= FRIEND_SEARCH_MIN_LENGTH
  const search = useInfiniteQuery({
    ...friendSearchQueryOptions(text),
    placeholderData: keepPreviousData,
  })
  const people = isLongEnough ? search.data?.pages.flatMap((page) => page.items) : undefined

  let results: ReactNode
  if (!isLongEnough) {
    results = (
      <p className="typo-small text-muted-foreground">
        {t("friends.search.hint", { count: FRIEND_SEARCH_MIN_LENGTH })}
      </p>
    )
  } else if (search.isPending) {
    results = (
      <div className="flex justify-center py-4">
        <Loader
          variant="ball"
          label={t("friends.search.loading")}
        />
      </div>
    )
  } else if (search.isError && !people) {
    results = (
      <Alert variant="destructive">
        <AlertDescription className="flex items-center justify-between gap-3">
          <span>{t("friends.search.error")}</span>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="max-md:h-11"
            onClick={() => void search.refetch()}
          >
            <RefreshCw className="size-4" />
            {t("friends.search.retry")}
          </Button>
        </AlertDescription>
      </Alert>
    )
  } else if (!people || people.length === 0) {
    results = <p className="typo-small text-muted-foreground">{t("friends.search.noResults")}</p>
  } else {
    results = (
      <ul
        aria-label={t("friends.search.results")}
        className="flex flex-col gap-3"
      >
        {people.map((person) => (
          <li key={person.id}>
            <PersonCard
              person={person}
              action={renderAction({ id: person.id, name: person.name })}
            />
          </li>
        ))}
      </ul>
    )
  }

  return (
    <div className="flex flex-col gap-3">
      <SearchField
        label={label}
        placeholder={t("friends.search.placeholder")}
        maxLength={FRIEND_SEARCH_MAX_LENGTH}
        value={typed}
        onChange={(event) => setTyped(event.target.value)}
      />
      {results}
    </div>
  )
}
