import { useId } from "react"
import type { TFunction } from "i18next"
import { X } from "lucide-react"
import { useFieldArray, useFormContext, useWatch } from "react-hook-form"
import { useTranslation } from "react-i18next"
import { z } from "zod"

import { Counter } from "@/components/hobbyhub/Counter"
import { Button } from "@/components/ui/button"
import {
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form"
import { Input } from "@/components/ui/input"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import {
  EXTERNAL_GROUP_LIMITS,
  GENDERS,
  type ExternalGroup,
  type Gender,
} from "@/lib/externalGroups"

/** One group as the form holds it: the age is typed, the gender picked later. */
export type ExternalGroupValues = {
  count: number
  gender: Gender | null
  age: string
}

type ExternalGroupsFormValues = { externalGroups: ExternalGroupValues[] }

const NEW_GROUP: ExternalGroupValues = { count: 1, gender: null, age: "" }

const isAge = (value: string) => {
  const age = Number(value)
  return (
    /^\d+$/.test(value) &&
    age >= EXTERNAL_GROUP_LIMITS.ageMin &&
    age <= EXTERNAL_GROUP_LIMITS.ageMax
  )
}

/** #320, ADR-0039: the fields of every group; the total is checked by `refineExternalGroupsTotal`. */
export const externalGroupsSchema = (t: TFunction) =>
  z
    .array(
      z.object({
        count: z.number().int().min(1).max(EXTERNAL_GROUP_LIMITS.countMax),
        gender: z
          .enum(GENDERS)
          .nullable()
          .refine(
            (gender) => gender !== null,
            t("events.externalGroups.validation.genderRequired"),
          ),
        age: z
          .string()
          .trim()
          .refine(
            isAge,
            t("events.externalGroups.validation.ageInvalid", {
              min: EXTERNAL_GROUP_LIMITS.ageMin,
              max: EXTERNAL_GROUP_LIMITS.ageMax,
            }),
          ),
      }),
    )
    .max(EXTERNAL_GROUP_LIMITS.groupsMax)

const totalOf = (groups: readonly Pick<ExternalGroupValues, "count">[]) =>
  groups.reduce((total, group) => total + group.count, 0)

/**
 * The groups never hold more people than the seats outside the app (the server
 * checks the same). The message sits under the list, where the groups are.
 */
export const refineExternalGroupsTotal = (
  ctx: z.RefinementCtx,
  groups: readonly Pick<ExternalGroupValues, "count">[],
  seats: number,
  t: TFunction,
) => {
  const described = totalOf(groups)
  if (described > seats) {
    ctx.addIssue({
      code: "custom",
      // On the list itself: the resolver files it under `externalGroups.root`.
      path: ["externalGroups"],
      message: t("events.externalGroups.validation.tooMany", { described, seats }),
    })
  }
}

/** The groups of a saved event, as the form holds them. */
export const externalGroupValuesOf = (groups: readonly ExternalGroup[]): ExternalGroupValues[] =>
  groups.map(({ count, gender, age }) => ({ count, gender, age: String(age) }))

/** What is sent; called only on values that passed `externalGroupsSchema`. */
export const externalGroupsInputOf = (groups: readonly ExternalGroupValues[]): ExternalGroup[] =>
  groups.map(({ count, gender, age }) => {
    if (gender === null) throw new Error("ExternalGroupsField: submitted without a gender")
    return { count, gender, age: Number(age.trim()) }
  })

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
  /** The seats outside the app the groups describe. */
  readonly seats: number
}

/**
 * Složení lidí mimo aplikaci (#320, ADR-0039): groups such as "3× muž, 25 let"
 * inside a form whose values hold `externalGroups`. Optional, and may describe
 * only some of the seats: the rest shows as unknown in the composition.
 */
export function ExternalGroupsField({ seats }: ExternalGroupsFieldProps) {
  const { t } = useTranslation()
  const headingId = useId()
  const { control, formState } = useFormContext<ExternalGroupsFormValues>()
  const { fields, append, remove } = useFieldArray({ control, name: "externalGroups" })
  const groups = useWatch({ control, name: "externalGroups" })
  const described = totalOf(groups ?? [])
  const totalError = formState.errors.externalGroups?.root?.message

  return (
    <section
      aria-labelledby={headingId}
      className="flex flex-col gap-3"
    >
      <div className="flex flex-col gap-1">
        <p
          id={headingId}
          className="typo-label-lg text-foreground"
        >
          {t("events.externalGroups.title")}
        </p>
        <p className="typo-small text-muted-foreground">{t("events.externalGroups.hint")}</p>
      </div>

      {fields.length > 0 ? (
        <ol className="flex flex-col">
          {fields.map((field, index) => (
            <li
              key={field.id}
              className="border-b border-border py-3 first:pt-0"
            >
              <ExternalGroupRow
                index={index}
                seats={seats}
                onRemove={() => remove(index)}
              />
            </li>
          ))}
        </ol>
      ) : null}

      <p
        role="status"
        className="typo-small text-muted-foreground"
      >
        {t("events.externalGroups.described", { described, count: seats })}
      </p>
      {totalError ? <p className="typo-small text-destructive">{totalError}</p> : null}

      {fields.length < EXTERNAL_GROUP_LIMITS.groupsMax ? (
        <Button
          type="button"
          variant="outline"
          className="self-start"
          onClick={() => append(NEW_GROUP)}
        >
          {t("events.externalGroups.add")}
        </Button>
      ) : null}
    </section>
  )
}

type ExternalGroupRowProps = {
  readonly index: number
  readonly seats: number
  readonly onRemove: () => void
}

function ExternalGroupRow({ index, seats, onRemove }: ExternalGroupRowProps) {
  const { t } = useTranslation()
  const groupLabelId = useId()
  const genderLabelId = useId()
  const { control } = useFormContext<ExternalGroupsFormValues>()
  const number = index + 1

  return (
    <div
      role="group"
      aria-labelledby={groupLabelId}
      className="flex flex-col gap-3"
    >
      <div className="flex items-center justify-between gap-2">
        <p
          id={groupLabelId}
          className="typo-label text-muted-foreground"
        >
          {t("events.externalGroups.group", { number })}
        </p>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label={t("events.externalGroups.remove", { number })}
          onClick={onRemove}
        >
          <X aria-hidden />
        </Button>
      </div>
      <FormField
        control={control}
        name={`externalGroups.${index}.count`}
        render={({ field }) => (
          <FormItem>
            <Counter
              label={t("events.externalGroups.count")}
              value={field.value}
              onValueChange={field.onChange}
              min={1}
              max={Math.max(seats, 1)}
            />
            <FormMessage />
          </FormItem>
        )}
      />
      <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_8rem]">
        <FormField
          control={control}
          name={`externalGroups.${index}.gender`}
          render={({ field }) => (
            <FormItem>
              <p
                id={genderLabelId}
                className="typo-label-lg text-foreground"
              >
                {t("events.externalGroups.gender")}
              </p>
              <ToggleGroup
                type="single"
                variant="chip"
                spacing={2}
                aria-labelledby={genderLabelId}
                value={field.value ?? ""}
                // A second tap would clear it; a picked gender stays picked.
                onValueChange={(value) => {
                  if (value) field.onChange(value)
                }}
                className="flex-wrap"
              >
                {GENDERS.map((gender) => (
                  <ToggleGroupItem
                    key={gender}
                    value={gender}
                    className="h-11 px-4 md:h-9"
                  >
                    {t(`events.externalGroups.genderOption.${gender}`)}
                  </ToggleGroupItem>
                ))}
              </ToggleGroup>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={control}
          name={`externalGroups.${index}.age`}
          render={({ field }) => (
            <FormItem>
              <FormLabel>{t("events.externalGroups.age")}</FormLabel>
              <FormControl>
                <Input
                  {...field}
                  inputMode="numeric"
                  autoComplete="off"
                  placeholder={t("events.externalGroups.agePlaceholder")}
                />
              </FormControl>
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
      </div>
    </div>
  )
}
