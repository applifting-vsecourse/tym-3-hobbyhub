import { useForm } from "react-hook-form"

import { AppForm } from "@/components/form/AppForm"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"

export function UnsavedChangesExample() {
  const form = useForm({ defaultValues: { note: "" } })

  return (
    <AppForm
      form={form}
      onSubmit={() => form.reset()}
      className="flex flex-col gap-1.5"
    >
      <Label htmlFor="ds-unsaved">Rozpracované změny</Label>
      <Input
        id="ds-unsaved"
        placeholder="Napište něco a zkuste odejít na jinou stránku"
        {...form.register("note")}
      />
      <p className="typo-small text-muted-foreground">
        Každý formulář přes AppForm se před odchodem ze stránky zeptá, dokud změny nejsou odeslané.
      </p>
    </AppForm>
  )
}
