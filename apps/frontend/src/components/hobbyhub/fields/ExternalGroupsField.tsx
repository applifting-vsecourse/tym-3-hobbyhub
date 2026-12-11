import { useId } from "react"
import type { TFunction } from "i18next"
import { useFormContext, useWatch } from "react-hook-form"
import { useTranslation } from "react-i18next"
import { z } from "zod"

import { Counter } from "@/components/hobbyhub/fields/Counter"
import {
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form"
import { Input } from "@/components/ui/input"
import { EXTERNAL_GROUP_LIMITS, type ExternalGroup } from "@/lib/externalGroups"

/**
 * The people outside the app as the form holds them: how many men, how many
 * women, and about how old the party is, one age for all of them. The age is
 * typed. Sent as at most two groups, so the server's groups (ADR-0039) stay.
 */
export type ExternalCompositionValues = {
  men: number
  women: number
  age: string
}

type ExternalGroupsFormValues = { externalGroups: ExternalCompositionValues }

export const EMPTY_COMPOSITION: ExternalCompositionValues = { men: 0, women: 0, age: "" }

const isAge = (value: string) => {
  const age = Number(value)
  return (
    /^\d+$/.test(value) &&
    age >= EXTERNAL_GROUP_LIMITS.ageMin &&
    age <= EXTERNAL_GROUP_LIMITS.ageMax
  )
}

const describedOf = ({ men, women }: Pick<ExternalCompositionValues, "men" | "women">) =>
  men + women

/**
 * #320, ADR-0039: the fields of the composition; the total is checked by
 * `refineExternalGroupsTotal`. The age counts only once someone is described.
 */
export const externalGroupsSchema = (t: TFunction) => {
  const people = z.number().int().min(0).max(EXTERNAL_GROUP_LIMITS.countMax)
  return z
    .object({ men: people, women: people, age: z.string().trim() })
    .superRefine((composition, ctx) => {
      if (describedOf(composition) > 0 && !isAge(composition.age)) {
        ctx.addIssue({
          code: "custom",
          path: ["age"],
          message: t("events.externalGroups.validation.ageInvalid", {
            min: EXTERNAL_GROUP_LIMITS.ageMin,
            max: EXTERNAL_GROUP_LIMITS.ageMax,
          }),
        })
      }
    })
}

/**
 * The composition never holds more people than the seats outside the app (the
 * server checks the same). The field says so as it happens; this only keeps
 * such a form from being sent.
 */
export const refineExternalGroupsTotal = (
  ctx: z.RefinementCtx,
  composition: Pick<ExternalCompositionValues, "men" | "women">,
  seats: number,
  t: TFunction,
) => {
  const described = describedOf(composition)
  if (described > seats) {
    ctx.addIssue({
      code: "custom",
      path: ["externalGroups", "total"],
      message: t("events.externalGroups.validation.tooMany", { described, seats }),
    })
  }
}

const countOf = (groups: readonly ExternalGroup[], gender: ExternalGroup["gender"]) =>
  groups.reduce((total, group) => total + (group.gender === gender ? group.count : 0), 0)

/**
 * The groups of a saved event, as the form holds them. Groups of other ages,
 * saved before the form had one age, come in as their average, rounded.
 */
export const externalGroupValuesOf = (
  groups: readonly ExternalGroup[],
): ExternalCompositionValues => {
  const men = countOf(groups, "MALE")
  const women = countOf(groups, "FEMALE")
  const people = men + women
  if (people === 0) return { ...EMPTY_COMPOSITION }
  const years = groups.reduce((total, group) => total + group.age * group.count, 0)
  return { men, women, age: String(Math.round(years / people)) }
}

/** What is sent; called only on values that passed `externalGroupsSchema`. */
export const externalGroupsInputOf = (composition: ExternalCompositionValues): ExternalGroup[] => {
  if (describedOf(composition) === 0) return []
  const age = Number(composition.age.trim())
  return (
    [
      { gender: "MALE", count: composition.men, age },
      { gender: "FEMALE", count: composition.women, age },
    ] as const
  ).filter((group) => group.count > 0)
}

/** "3× muž, 25 let", for a composition that can no longer change. */
export function ExternalGroupsSummary({ groups }: { readonly groups: readonly ExternalGroup[] }) {
  const { t } = useTranslation()
  if (groups.length === 0) {
    return <p className="typo-small text-muted-foreground">{t("events.externalGroups.empty")}</p>
  }
  return (
    <ul className="flex flex-col gap-1">
      {groups.map((group, index) => (
        <li
          // The groups have no id of their own and never move here.
          key={index}
          className="typo-body text-foreground"
        >
          {t("events.externalGroups.summary", {
            count: group.count,
            gender: t(`events.externalGroups.summaryGender.${group.gender}`),
            age: group.age,
          })}
        </li>
      ))}
    </ul>
  )
}

type ExternalGroupsFieldProps = {
  /** The seats outside the app the composition describes. */
  readonly seats: number
}

/**
 * Složení lidí mimo aplikaci (#320, ADR-0039): how many men and women, and
 * about how old they are, inside a form whose values hold `externalGroups`.
 * Optional, and may describe only some of the seats: the rest shows as
 * unknown in the composition.
 */
export function ExternalGroupsField({ seats }: ExternalGroupsFieldProps) {
  const { t } = useTranslation()
  const headingId = useId()
  const { control } = useFormContext<ExternalGroupsFormValues>()
  const composition = useWatch({ control, name: "externalGroups" })
  const described = describedOf(composition)
  const undescribed = seats - described

  // One counter never takes the seats the other one holds; a value already
  // above that (fewer seats since) stays until it is lowered.
  const counter = (name: "men" | "women", other: number) => (
    <FormField
      control={control}
      name={`externalGroups.${name}`}
      render={({ field }) => (
        // A track that may shrink: half a phone is narrower than a counter's
        // usual width, and its number field gives way instead of overflowing.
        <FormItem className="grid-cols-1">
          <Counter
            label={t(`events.externalGroups.${name}`)}
            value={field.value}
            onValueChange={field.onChange}
            min={0}
            max={Math.max(seats - other, field.value)}
          />
        </FormItem>
      )}
    />
  )

  return (
    <section
      aria-labelledby={headingId}
      className="flex flex-col gap-4"
    >
      <div className="flex flex-col gap-1">
        <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
          <p
            id={headingId}
            className="typo-label-lg text-foreground"
          >
            {t("events.externalGroups.title")}
          </p>
          <p
            role="status"
            className="typo-small text-muted-foreground"
          >
            {t("events.externalGroups.described", { described, count: seats })}
          </p>
        </div>
        <p className="typo-small text-muted-foreground">{t("events.externalGroups.hint")}</p>
      </div>

      <div className="grid grid-cols-2 gap-3">
        {counter("men", composition.women)}
        {counter("women", composition.men)}
      </div>

      <FormField
        control={control}
        name="externalGroups.age"
        render={({ field }) => (
          <FormItem>
            <FormLabel>{t("events.externalGroups.age")}</FormLabel>
            <div className="flex items-center gap-2">
              <FormControl>
                <Input
                  {...field}
                  className="w-24"
                  inputMode="numeric"
                  autoComplete="off"
                  placeholder={t("events.externalGroups.agePlaceholder")}
                />
              </FormControl>
              <span className="typo-body text-muted-foreground">
                {t("events.externalGroups.ageUnit")}
              </span>
            </div>
            <FormDescription className="sr-only">
              {t("events.externalGroups.ageHint", {
                min: EXTERNAL_GROUP_LIMITS.ageMin,
                max: EXTERNAL_GROUP_LIMITS.ageMax,
              })}
            </FormDescription>
            <FormMessage />
          </FormItem>
        )}
      />

      {undescribed < 0 ? (
        <p className="typo-small text-destructive">
          {t("events.externalGroups.validation.tooMany", { described, seats })}
        </p>
      ) : undescribed > 0 && described > 0 ? (
        <p className="typo-small text-muted-foreground">
          {t("events.externalGroups.undescribed", { count: undescribed })}
        </p>
      ) : null}
    </section>
  )
}
