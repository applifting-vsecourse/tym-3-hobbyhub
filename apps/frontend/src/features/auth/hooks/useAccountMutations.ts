import { useMutation, useQueryClient } from "@tanstack/react-query"
import { useNavigate } from "@tanstack/react-router"
import { useTranslation } from "react-i18next"
import { toast } from "sonner"

import { ROUTES } from "@/app/routes"
import { authKeys } from "@/lib/auth-keys"

import { deleteAccount, downloadAccountData } from "@/features/auth/api/accountRequests"
import type { DeleteAccountInput } from "@/features/auth/api/accountSchemas"

/** Hands the browser the ZIP as a file to save. */
const saveFile = (blob: Blob, name: string) => {
  const url = URL.createObjectURL(blob)
  const link = document.createElement("a")
  link.href = url
  link.download = name
  document.body.append(link)
  link.click()
  link.remove()
  // Not at once: Safari and iOS WebKit read the file after the click, and a
  // blob revoked by then is saved empty or not at all.
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

/** #307: downloads the person's own data as `hobbyhub-data-<date>.zip`. */
export function useDownloadAccountData() {
  return useMutation({
    mutationFn: async () => {
      const blob = await downloadAccountData()
      const date = new Date().toISOString().slice(0, 10)
      saveFile(blob, `hobbyhub-data-${date}.zip`)
    },
  })
}

/**
 * #307, ADR-0036: deletes the account. The server ends every session with
 * it, so afterwards the app forgets everything it cached, as after signing
 * out, and goes home.
 */
export function useDeleteAccount() {
  const queryClient = useQueryClient()
  const navigate = useNavigate()
  const { t } = useTranslation()

  return useMutation({
    mutationFn: (input: DeleteAccountInput) => deleteAccount(input),
    onSuccess: async () => {
      queryClient.setQueryData(authKeys.session(), null)
      queryClient.removeQueries({ predicate: (query) => query.queryKey[0] !== authKeys.all()[0] })
      await queryClient.invalidateQueries({ queryKey: authKeys.session() })
      await navigate({ to: ROUTES.home })
      toast.success(t("account.delete.deleted"))
    },
  })
}
