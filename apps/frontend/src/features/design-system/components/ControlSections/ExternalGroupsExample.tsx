import { useForm } from "react-hook-form"

import { AppForm } from "@/components/form/AppForm"
import { ExternalGroupsField } from "@/components/hobbyhub/fields/ExternalGroupsField"

// #320: who the people outside the app are, inside a form of its own here.
export function ExternalGroupsExample() {
  const form = useForm({
    defaultValues: {
      externalGroups: { men: 3, women: 2, age: "28" },
    },
  })

  return (
    <AppForm
      form={form}
      isGuarded={false}
      onSubmit={() => form.reset()}
    >
      <ExternalGroupsField seats={6} />
    </AppForm>
  )
}
